/**
 * Trafego do "incidente-datacenter": pontes de luz entre as ilhas (tubos
 * translucidos em arco), pacotes (cubinhos luminosos) correndo nas pontes nos
 * dois sentidos, pacotes de entrada que descem do alto ate a porta de cada
 * gateway, a faixa de carga de pico da bancada de teste e o orbe de falha
 * que atravessa as pontes no efeito domino.
 *
 * Fluxo de dados: scene.js cria com `createTraffic(campus, bench)` e, a cada
 * quadro, chama `update(t, estado)` com o estado de clips.js:
 * `lanes` (densidade 0..4 por ponte e sentido), `laneHot` (0..1, pacote fica
 * ambar e maior no despejo), `inbound` (0..2 por ilha), `blocks` (gateway em
 * falha segura o pacote parado na porta, acinzentado), `bench` e `orb`.
 * Todos os pacotes sao UMA InstancedMesh: posicao/escala/cor por instancia,
 * calculadas so a partir de t (render deterministico, sem estado entre quadros).
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CAM_TO, COLORS, LAYOUT, screenToWorld } from './config.js';
import { clamp, hash01, lerp } from './anim.js';
import { haloSprite } from './campus.js';

/** Pontes: pares de ilhas ligadas (a ilha 1 e a compartilhada, no meio). */
export const BRIDGES = [[0, 1], [1, 2]];
const LANE_SLOTS = 26;
const INBOUND_SLOTS = 2;
const BENCH_SLOTS = 22;
const PACKET = 0.2;
const LANE_GAP = 0.09;
const LANE_PERIOD = 3.2; // segundos para um pacote cruzar a ponte em densidade normal
const INBOUND_PERIOD = 1.7;
const INBOUND_DROP = 2.4;
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpA = new THREE.Vector3();
const tmpC = new THREE.Color();
const COL_COOL = new THREE.Color(COLORS.packet);
const COL_HOT = new THREE.Color(COLORS.packetHot);
const COL_STALL = new THREE.Color(COLORS.ledOff);

/** Curva em arco entre o centro de duas ilhas, saindo pela borda do tampo e passando a frente (para a camera). */
function bridgeCurve(a, b) {
  const flat = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
  const edge = 1.75 * LAYOUT.islandScale;
  const p0 = a.clone().addScaledVector(flat, edge).add(new THREE.Vector3(0, 0.15, 0));
  const p2 = b.clone().addScaledVector(flat, -edge).add(new THREE.Vector3(0, 0.15, 0));
  const mid = p0.clone().lerp(p2, 0.5).add(new THREE.Vector3(0, 0.9, 0)).addScaledVector(new THREE.Vector3(...CAM_TO), 2.2);
  return new THREE.QuadraticBezierCurve3(p0, mid, p2);
}

/** Tubo de luz da ponte (nucleo + brilho largo), com opacidade controlada pelo fluxo. */
function bridgeMesh(curve) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.07, 10), new THREE.MeshStandardMaterial({
    color: COLORS.bridge, emissive: COLORS.bridge, emissiveIntensity: 0.7, transparent: true, opacity: 0.85, depthWrite: false,
  }));
  const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.2, 12), new THREE.MeshBasicMaterial({
    color: COLORS.bridge, transparent: true, opacity: 0.18, depthWrite: false,
  }));
  g.add(glow, core);
  g.userData = { core, glow };
  return g;
}

/** Faixa de entrada da bancada: vem de fora da tela pela esquerda ate a porta do bloco de teste. */
function benchCurve(benchDoor) {
  const start = screenToWorld(LAYOUT.bench.sx - 6, LAYOUT.bench.sy + 2.2, 3, new THREE.Vector3());
  const mid = start.clone().lerp(benchDoor, 0.5).add(new THREE.Vector3(0, 0.8, 0));
  return new THREE.QuadraticBezierCurve3(start, mid, benchDoor.clone());
}

export function createTraffic(campus, bench) {
  const group = new THREE.Group();
  const islandCenters = campus.islands.map((i) => i.group.position);
  const curves = BRIDGES.map(([a, b]) => bridgeCurve(islandCenters[a], islandCenters[b]));
  const bridgeMeshes = curves.map((c) => bridgeMesh(c));
  for (const m of bridgeMeshes) group.add(m);
  const bCurve = bench ? benchCurve(bench.door) : null;

  const total = BRIDGES.length * 2 * LANE_SLOTS + campus.blocks.length * INBOUND_SLOTS + BENCH_SLOTS;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.4 });
  const packets = new THREE.InstancedMesh(new RoundedBoxGeometry(PACKET, PACKET, PACKET, 2, 0.05), mat, total);
  packets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  packets.frustumCulled = false;
  for (let i = 0; i < total; i++) packets.setColorAt(i, COL_COOL);
  group.add(packets);

  const orb = new THREE.Group();
  const orbCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({
    color: COLORS.orb, emissive: COLORS.orb, emissiveIntensity: 0.55, flatShading: true, roughness: 0.5,
  }));
  const orbHalo = haloSprite(COLORS.ledFail, 1.9);
  orbHalo.material.opacity = 0.55;
  orb.add(orbHalo, orbCore);
  orb.visible = false;
  group.add(orb);

  let n = 0;
  /** Grava um pacote (posicao, escala uniforme, cor); escala 0 esconde. */
  function put(pos, scale, color) {
    tmpS.setScalar(Math.max(0.0001, scale));
    tmpM.compose(pos, tmpQ.identity(), tmpS);
    packets.setMatrixAt(n, tmpM);
    packets.setColorAt(n, color);
    n++;
  }

  /** Pacotes de uma faixa: slot k visivel se hash < densidade/4; entra e sai encolhendo nas pontas. */
  function lane(curve, reverse, density, hot, t, salt, speedK = 1) {
    const vis = density / 4;
    for (let k = 0; k < LANE_SLOTS; k++) {
      const u0 = (t * speedK) / LANE_PERIOD + k / LANE_SLOTS + hash01(k, salt) * 0.02;
      const u = u0 - Math.floor(u0);
      const show = clamp((vis - hash01(k, salt + 7)) * 6);
      const ends = clamp(Math.min(u, 1 - u) * 12);
      curve.getPoint(reverse ? 1 - u : u, tmpP);
      tmpP.y += reverse ? -LANE_GAP : LANE_GAP; // dois sentidos em duas alturas
      tmpC.copy(COL_COOL).lerp(COL_HOT, hot);
      put(tmpP, show * ends * (1 + 0.45 * hot), tmpC);
    }
  }

  /** Pacotes que descem ate a porta de cada gateway; porta em falha segura o pacote parado e cinza. */
  function inbound(t, st) {
    campus.blocks.forEach((b, i) => {
      const dens = st.inbound[b.island] ?? 1;
      const bs = st.blocks[i];
      const closed = Math.max(bs.fail || 0, bs.off || 0, bs.cap || 0);
      for (let j = 0; j < INBOUND_SLOTS; j++) {
        const show = clamp((dens - j - hash01(i, 31 + j) * 0.5) * 3);
        const u0 = t / INBOUND_PERIOD + hash01(i, 11 + j) + j * 0.5;
        let u = u0 - Math.floor(u0);
        // Porta fechada: o pacote para antes da porta e espera, acinzentado (a porta nao responde).
        const stop = lerp(1, 0.55, clamp(closed));
        const waiting = u > stop;
        u = Math.min(u, stop);
        tmpA.copy(b.door).add(tmpP.set(0, INBOUND_DROP * LAYOUT.islandScale, 0.9 * LAYOUT.islandScale));
        tmpP.copy(tmpA).lerp(b.door, u * u * (3 - 2 * u));
        const bob = waiting ? 0.05 * Math.sin(2 * Math.PI * 0.8 * t + i) : 0;
        tmpP.y += bob;
        const ends = clamp(u * 8) * (waiting ? 1 : clamp((1 - u) * 6));
        tmpC.copy(COL_COOL).lerp(COL_STALL, clamp(closed));
        put(tmpP, show * ends * (1 - (bs.cap || 0)), tmpC);
      }
    });
  }

  function benchLane(t, b) {
    for (let k = 0; k < BENCH_SLOTS; k++) {
      if (!bCurve || !b || !b.visible) { put(tmpP.set(0, -999, 0), 0, COL_COOL); continue; }
      const u0 = (t * (1 + b.speed)) / 2.2 + k / BENCH_SLOTS;
      const u = u0 - Math.floor(u0);
      const show = clamp((b.density / 4 - hash01(k, 51)) * 6);
      bCurve.getPoint(u, tmpP);
      tmpC.copy(COL_COOL).lerp(COL_HOT, b.hot);
      put(tmpP, show * clamp(Math.min(u, 1 - u) * 10) * (1 + 0.4 * b.hot), tmpC);
    }
  }

  function update(t, st) {
    n = 0;
    BRIDGES.forEach((_, bi) => {
      const [ab, ba] = st.lanes[bi];
      const hot = st.laneHot[bi] || [0, 0];
      const flow = Math.max(ab, ba);
      const m = bridgeMeshes[bi].userData;
      m.core.material.opacity = 0.25 + 0.6 * clamp(flow);
      m.core.material.emissiveIntensity = 0.2 + 0.6 * clamp(flow);
      m.glow.material.opacity = 0.06 + 0.14 * clamp(flow);
      lane(curves[bi], false, ab, hot[0], t, bi * 2 + 1, 1 + 0.6 * hot[0]);
      lane(curves[bi], true, ba, hot[1], t, bi * 2 + 2, 1 + 0.6 * hot[1]);
    });
    inbound(t, st);
    benchLane(t, st.bench);
    packets.count = n;
    packets.instanceMatrix.needsUpdate = true;
    packets.instanceColor.needsUpdate = true;
    // Orbe de falha: anda pela ponte `orb.bridge` no parametro `orb.u`, girando devagar.
    orb.visible = !!(st.orb && st.orb.visible);
    if (orb.visible) {
      curves[st.orb.bridge].getPoint(clamp(st.orb.u), orb.position);
      orb.position.y += 0.15;
      orb.scale.setScalar(Math.max(0.001, st.orb.scale ?? 1) * LAYOUT.islandScale);
      orbCore.rotation.set(t * 0.9, t * 1.3, 0);
    }
  }

  return { group, update, curves };
}
