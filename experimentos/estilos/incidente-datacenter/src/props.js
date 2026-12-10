/**
 * Objetos de cena por batida do "incidente-datacenter": barreiras de vidro
 * entre as regioes (trincam e se partem no domino), envelopes (correio que
 * volta a fluir; o anzol so aparece se pedido), chave de reparo, vigias das pontes, medidor de LEDs sem texto (fracao de gateways
 * fora) e bancada de teste com bloco sob carga de pico e escudo hexagonal.
 *
 * Fluxo de dados: scene.js cria tudo com `createProps(campus)`, liga as
 * barreiras as pontes com `attachBarriers(traffic.curves)` e chama `update(t, estado)` por quadro. Campos de estado lidos (clips.js):
 * `barriers[i] = { visible, crack, shatter }`, `envelopes[i] = { p, target }`,
 * `meter = { visible, frac }`, `bench = { visible, load, shield, fail, blockScale, appear }`,
 * `wrench = { island, p }` (chave de reparo) e `beacons` (0..1, vigias das pontes).
 * Envelopes aceitam `hook: true` (anzol) e `enter` (correio legitimo entrando na porta).
 * O bloco de teste usa `createGatewayBlock`/`applyGatewayState` do campus (DRY).
 * Nenhum objeto leva texto, numero ou logotipo (RN-MID-13/14, RO-03).
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { roundedBox, toyMaterial, withShadow } from '../../iso-ilha-flutuante/src/materials.js';
import { CAM_RIGHT, CAM_TO, CAM_UP, COLORS, LAYOUT, screenToWorld } from './config.js';
import { clamp, easeOutBack, hash01 } from './anim.js';
import { applyGatewayState, createGatewayBlock } from './campus.js';

const PANE = 1.75;
const PANE_TURN = 1.3; // quanto o vidro gira para a camera (0 = perpendicular a ponte)
const SHARD_RING = 0.42;
const SPOKES = 11;
const METER_SEGMENTS = 10;
const ENVELOPE_COUNT = 7;
const up = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const COL_EMPTY = new THREE.Color(0xdfe2ee);
const COL_FULL = new THREE.Color(COLORS.ledFail);

// ---------------------------------------------------------------- barreiras
/** Pontos da borda do painel (quadrado) para um angulo, com leve irregularidade. */
function rimPoint(a, h) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = h / Math.max(Math.abs(c), Math.abs(s));
  return new THREE.Vector2(c * k, s * k);
}

/** Cacos do vidro: leque a partir do ponto de impacto, com um anel interno (triangulos + quadrilateros). */
function buildShards(salt) {
  const h = PANE / 2;
  const impact = new THREE.Vector2(-0.12, 0.05);
  const shards = [];
  const lines = [];
  const angles = Array.from({ length: SPOKES }, (_, i) => ((i + 0.3 * hash01(i, salt)) / SPOKES) * Math.PI * 2);
  const inner = angles.map((a, i) => new THREE.Vector2(impact.x + Math.cos(a) * SHARD_RING * (0.75 + 0.5 * hash01(i, salt + 3)), impact.y + Math.sin(a) * SHARD_RING * (0.75 + 0.5 * hash01(i, salt + 3))));
  const outer = angles.map((a) => rimPoint(a, h));
  for (let i = 0; i < SPOKES; i++) {
    const j = (i + 1) % SPOKES;
    shards.push([impact, inner[i], inner[j]]);
    // Quadrilatero externo: cobre do anel interno ate a borda, incluindo o canto do quadrado.
    const poly = [inner[i], outer[i]];
    const a0 = angles[i];
    let a1 = angles[j];
    if (a1 < a0) a1 += Math.PI * 2;
    for (const corner of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4, (9 * Math.PI) / 4]) {
      if (corner > a0 && corner < a1) poly.push(rimPoint(corner, h));
    }
    poly.push(outer[j], inner[j]);
    shards.push(poly);
    lines.push(impact, inner[i], inner[i], outer[i], inner[i], inner[j]);
  }
  return { shards, lines };
}

/** Barreira de vidro no meio de uma ponte: moldura de dois postes + painel em cacos + linhas de trinca. */
function createBarrier(curve, salt) {
  const g = new THREE.Group();
  curve.getPoint(0.5, g.position);
  // Normal do painel: atravessa a ponte, mas girada para a camera; senao, na ponte
  // horizontal do 16:9, o vidro ficaria de perfil (invisivel).
  const tangent = curve.getTangent(0.5).setY(0).normalize();
  const camFlat = new THREE.Vector3(CAM_TO[0], 0, CAM_TO[2]).normalize();
  const normal = tangent.multiplyScalar(Math.sign(tangent.dot(camFlat)) || 1).add(camFlat.multiplyScalar(PANE_TURN)).normalize();
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  g.scale.setScalar(LAYOUT.islandScale);
  const glassMat = new THREE.MeshStandardMaterial({ color: COLORS.glass, emissive: COLORS.glass, emissiveIntensity: 0.25, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, roughness: 0.15 });
  const { shards, lines } = buildShards(salt);
  const pieces = shards.map((pts, i) => {
    const centroid = pts.reduce((acc, p) => acc.add(p), new THREE.Vector2()).multiplyScalar(1 / pts.length);
    const shape = new THREE.Shape(pts.map((p) => p.clone().sub(centroid)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), glassMat.clone());
    m.position.set(centroid.x, centroid.y, 0);
    m.userData = { home: new THREE.Vector3(centroid.x, centroid.y, 0), dir: new THREE.Vector3(centroid.x + 0.12, centroid.y - 0.05, 0).normalize(), spin: hash01(i, salt + 9) - 0.5, push: 0.4 + hash01(i, salt + 5) };
    g.add(m);
    return m;
  });
  const crackGeo = new THREE.BufferGeometry().setFromPoints(lines.map((p) => new THREE.Vector3(p.x, p.y, 0.01)));
  const crack = new THREE.LineSegments(crackGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  g.add(crack);
  // Moldura: postes laterais e trilho de cima (ficam depois que o vidro cai).
  const h = PANE / 2;
  for (const x of [-h - 0.08, h + 0.08]) {
    const post = roundedBox(0.16, PANE + 0.5, 0.16, 0.06, 0xf2f4fb);
    post.position.set(x, -0.1, 0);
    g.add(post);
  }
  const rail = roundedBox(PANE + 0.32, 0.12, 0.16, 0.05, 0xf2f4fb);
  rail.position.set(0, h + 0.1, 0);
  g.add(rail);
  g.visible = false;
  return { group: g, pieces, crack };
}

function updateBarrier(b, st) {
  b.group.visible = !!(st && st.visible);
  if (!b.group.visible) return;
  const crack = clamp(st.crack || 0);
  const s = clamp(st.shatter || 0);
  b.crack.material.opacity = crack * (1 - s);
  for (const m of b.pieces) {
    const u = m.userData;
    m.position.copy(u.home).addScaledVector(u.dir, s * u.push * 1.3);
    m.position.y -= 3.2 * s * s;
    m.position.z += 0.6 * s * u.spin;
    m.rotation.set(s * u.spin * 3, s * u.spin * 2, s * u.spin * 4);
    m.material.opacity = 0.5 * (1 - s) + 0.15 * crack * (1 - s);
    m.visible = s < 0.999;
  }
}

// ---------------------------------------------------------------- envelopes
/** Envelope de brinquedo com aba, selo redondo e anzol pendurado (sem texto). */
function createEnvelope() {
  const g = new THREE.Group();
  const body = roundedBox(0.92, 0.62, 0.08, 0.04, COLORS.envelope);
  const flapShape = new THREE.Shape([new THREE.Vector2(-0.44, 0.29), new THREE.Vector2(0.44, 0.29), new THREE.Vector2(0, -0.05)]);
  const flap = new THREE.Mesh(new THREE.ShapeGeometry(flapShape), toyMaterial(0xf1dfc4));
  flap.position.z = 0.045;
  const edge = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.44, 0.29, 0.05), new THREE.Vector3(0, -0.05, 0.05), new THREE.Vector3(0.44, 0.29, 0.05)]), new THREE.LineBasicMaterial({ color: 0xc9a980 }));
  const seal = new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), toyMaterial(COLORS.seal, { emissive: COLORS.seal, emissiveIntensity: 0.2 }));
  seal.position.set(0, -0.02, 0.055);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6), toyMaterial(COLORS.hook));
  line.position.set(0, -0.52, 0);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 24, Math.PI * 1.35), toyMaterial(COLORS.hook, { roughness: 0.35 }));
  hook.rotation.z = Math.PI * 0.82;
  hook.position.set(0.0, -0.86, 0);
  const barb = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 8), toyMaterial(COLORS.hook, { roughness: 0.35 }));
  barb.position.set(0.13, -0.8, 0);
  barb.rotation.z = -0.3;
  const dangle = new THREE.Group();
  dangle.add(line, hook, barb);
  g.add(withShadow(body), flap, edge, seal, dangle);
  g.userData.dangle = dangle;
  g.visible = false;
  return g;
}

// ---------------------------------------------------------------- chave de reparo
/** Chave de boca de brinquedo (cabo + cabeca em anel aberto), simbolo da atualizacao de reparo. */
function createWrench() {
  const g = new THREE.Group();
  const mat = toyMaterial(COLORS.capStripe, { emissive: COLORS.capStripe, emissiveIntensity: 0.25, roughness: 0.5 });
  const handle = new THREE.Mesh(new RoundedBoxGeometry(0.26, 1.25, 0.16, 2, 0.08), mat);
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.12, 10, 24, Math.PI * 1.45), mat);
  head.position.y = 0.82;
  head.rotation.z = Math.PI * 0.27 + Math.PI / 2;
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.08, 8, 20), mat);
  tail.position.y = -0.72;
  g.add(withShadow(handle), withShadow(head), withShadow(tail));
  g.visible = false;
  return g;
}

// ---------------------------------------------------------------- vigia das pontes
/** Vigia de redirecionamento: esfera ciano sobre a ponte com anel que pulsa devagar (0,5 Hz). */
function createBeacon(curve) {
  const g = new THREE.Group();
  curve.getPoint(0.27, g.position);
  g.position.y += 0.45 * LAYOUT.islandScale;
  g.scale.setScalar(LAYOUT.islandScale);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), toyMaterial(COLORS.shield, { emissive: COLORS.shield, emissiveIntensity: 0.6 }));
  const ringMat = new THREE.MeshBasicMaterial({ color: COLORS.shield, transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 32), ringMat);
  faceCamera(ring);
  g.add(eye, ring);
  g.visible = false;
  g.userData = { ring, ringMat };
  return g;
}

// ---------------------------------------------------------------- medidor
/** Base da camera como rotacao: x = direita da tela, y = cima da tela, z = para a camera. */
function faceCamera(obj) {
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...CAM_RIGHT), new THREE.Vector3(...CAM_UP), new THREE.Vector3(...CAM_TO)));
  return obj;
}

/**
 * Medidor de 10 gomos de frente para a camera (sem texto): gomo cheio =
 * vermelho, aceso e saltado para a frente; vazio = palido e rente a placa.
 */
function createMeter() {
  const g = faceCamera(new THREE.Group());
  const { sx, sy, vertical } = LAYOUT.meter;
  screenToWorld(sx, sy, 6, g.position);
  g.scale.setScalar(LAYOUT.islandScale * 1.1);
  const step = 0.5;
  const len = METER_SEGMENTS * step + 0.25;
  const plate = roundedBox(vertical ? 0.72 : len, vertical ? len : 0.72, 0.22, 0.1, COLORS.bench);
  plate.position.z = -0.15;
  g.add(plate);
  const segs = [];
  for (let i = 0; i < METER_SEGMENTS; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: COL_EMPTY, emissive: COLORS.ledFail, emissiveIntensity: 0, roughness: 0.5 });
    const seg = new THREE.Mesh(new RoundedBoxGeometry(vertical ? 0.5 : 0.4, vertical ? 0.4 : 0.5, 0.16, 2, 0.06), mat);
    const off = (i - (METER_SEGMENTS - 1) / 2) * step;
    // Vertical: enche de baixo para cima; horizontal: da esquerda para a direita.
    if (vertical) seg.position.y = off; else seg.position.x = off;
    g.add(seg);
    segs.push(seg);
  }
  g.visible = false;
  return { group: g, segs };
}

function updateMeter(m, st) {
  m.group.visible = !!(st && st.visible);
  if (!m.group.visible) return;
  const filled = clamp(st.frac) * METER_SEGMENTS;
  m.segs.forEach((seg, i) => {
    const f = clamp(filled - i);
    seg.material.color.copy(COL_EMPTY).lerp(COL_FULL, f);
    seg.material.emissiveIntensity = 0.45 * f;
    seg.scale.set(1 + 0.1 * f, 1 + 0.1 * f, 1 + 1.6 * f);
    seg.position.z = 0.14 * f;
  });
}

// ---------------------------------------------------------------- bancada
/** Bancada de teste: pedestal listrado, bloco de teste (igual ao do campus) e escudo hexagonal. */
function createBench() {
  const g = new THREE.Group();
  screenToWorld(LAYOUT.bench.sx, LAYOUT.bench.sy, 4, g.position);
  g.scale.setScalar(LAYOUT.islandScale * 1.15);
  const base = roundedBox(1.7, 0.42, 1.7, 0.14, COLORS.bench);
  base.position.y = -0.21;
  const band = roundedBox(1.74, 0.1, 1.74, 0.04, COLORS.capStripe);
  band.position.y = -0.2;
  const under = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.1, 4), toyMaterial(COLORS.rock, { flat: true }));
  under.rotation.set(Math.PI, Math.PI / 4, 0);
  under.position.y = -0.95;
  g.add(base, band, withShadow(under));
  const block = createGatewayBlock();
  g.add(block.group);
  const shield = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: COLORS.shield, emissive: COLORS.shield, emissiveIntensity: 0.35, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.5, 6, 1, true), wallMat);
  wall.position.y = 0.75;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.45, 6, 1, true), wallMat);
  roof.position.y = 1.72;
  const rimMat = new THREE.MeshStandardMaterial({ color: COLORS.shield, emissive: COLORS.shield, emissiveIntensity: 0.8 });
  const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 6, 6), rimMat);
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.y = 1.5;
  const rimLow = rimTop.clone();
  rimLow.position.y = 0.02;
  shield.add(wall, roof, rimTop, rimLow);
  shield.visible = false;
  g.add(shield);
  g.visible = false;
  g.updateMatrixWorld(true);
  const door = new THREE.Vector3(0, 0.32, 0.45).applyMatrix4(block.group.matrixWorld);
  return { group: g, block, shield, door };
}

function updateBench(b, st, t) {
  b.group.visible = !!(st && st.visible);
  if (!b.group.visible) return;
  applyGatewayState(b.block.parts, { fail: st.fail, load: st.load, shake: st.load * (1 - st.shield), ring: st.ring ?? -1 }, t, 0.3);
  // Maquina de laboratorio menor (03a) x bloco de tamanho real (06).
  b.block.group.scale.setScalar(st.blockScale ?? 1);
  b.group.scale.setScalar(LAYOUT.islandScale * 1.15 * clamp(st.appear ?? 1, 0.001, 1));
  const s = clamp(st.shield);
  b.shield.visible = s > 0.001;
  const e = easeOutBack(s);
  b.shield.scale.set(Math.max(0.001, e), Math.max(0.001, e), Math.max(0.001, e));
  b.shield.position.y = (1 - clamp(s * 1.4)) * 2.5;
}

export function createProps(campus) {
  const group = new THREE.Group();
  const barriers = [];
  /** As barreiras dependem das curvas das pontes (traffic.js), criado depois da bancada. */
  function attachBarriers(curves) {
    curves.forEach((c, i) => {
      const b = createBarrier(c, 40 + i * 13);
      barriers.push(b);
      const beacon = createBeacon(c);
      beacons.push(beacon);
      group.add(b.group, beacon);
    });
  }
  const envelopes = Array.from({ length: ENVELOPE_COUNT }, () => createEnvelope());
  for (const e of envelopes) group.add(e);
  const meter = createMeter();
  const bench = createBench();
  const wrench = createWrench();
  const beacons = [];
  group.add(meter.group, bench.group, wrench);
  const camTo = new THREE.Vector3(...CAM_TO);

  /** Envelope i: voa de fora da tela (arco) ate a frente da porta do gateway alvo e fica balancando. */
  function updateEnvelope(e, st, t, i) {
    e.visible = !!st && st.p > 0;
    if (!e.visible) return;
    const target = campus.blocks[st.target];
    const end = tmp.copy(target.door).addScaledVector(camTo, 1.4).add(up.clone().multiplyScalar(0.75 * LAYOUT.islandScale));
    const side = hash01(i, 77) < 0.5 ? -1 : 1;
    const start = screenToWorld(side * (LAYOUT.halfWidth + 2), 2 + 6 * hash01(i, 78), 6, tmp2);
    const p = clamp(st.p);
    const k = 1 - (1 - p) * (1 - p);
    e.position.lerpVectors(start, end, k);
    e.position.y += Math.sin(Math.PI * k) * 1.5 + (p >= 1 ? 0.08 * Math.sin(2 * Math.PI * 0.6 * t + i) : 0);
    faceCamera(e);
    e.rotateZ(0.18 * Math.sin(2 * Math.PI * 0.5 * t + i * 1.7) + side * 0.25 * (1 - k));
    // Correio legitimo (05-recovery): sem anzol e entra na porta (encolhe) depois de chegar.
    const enter = clamp(st.enter ?? 0);
    e.userData.dangle.visible = st.hook === true;
    e.scale.setScalar(LAYOUT.islandScale * (st.size ?? 1.25) * clamp(p * 5) * (1 - enter));
    e.visible = e.visible && enter < 0.999;
    e.userData.dangle.rotation.z = 0.25 * Math.sin(2 * Math.PI * 0.7 * t + i);
  }

  /** Chave de reparo: desce sobre o centro da ilha `island`, gira um quarto de volta e some. */
  function updateWrench(st) {
    wrench.visible = !!st && st.p > 0 && st.p < 1;
    if (!wrench.visible) return;
    const c = campus.islands[st.island].group.position;
    const drop = clamp(st.p / 0.45);
    const out = clamp((st.p - 0.75) / 0.25);
    wrench.position.copy(c).add(tmp.set(0, (3.2 + 3 * (1 - easeOutBack(drop))) * LAYOUT.islandScale, 0)).addScaledVector(camTo, 2);
    faceCamera(wrench);
    wrench.rotateZ(-0.6 + 1.2 * clamp((st.p - 0.4) / 0.3));
    wrench.scale.setScalar(LAYOUT.islandScale * 1.3 * (1 - out) + 0.001);
  }

  function updateBeacons(st, t) {
    beacons.forEach((b) => {
      const v = clamp(st ?? 0);
      b.visible = v > 0.001;
      if (!b.visible) return;
      b.scale.setScalar(LAYOUT.islandScale * easeOutBack(v) + 0.001);
      const r = (0.5 * t) % 1;
      b.userData.ring.scale.setScalar(1 + 1.6 * r);
      b.userData.ringMat.opacity = 0.7 * (1 - r) * v;
    });
  }

  function update(t, st) {
    barriers.forEach((b, i) => updateBarrier(b, st.barriers?.[i]));
    envelopes.forEach((e, i) => updateEnvelope(e, st.envelopes?.[i], t, i));
    updateMeter(meter, st.meter);
    updateBench(bench, st.bench, t);
    updateWrench(st.wrench);
    updateBeacons(st.beacons, t);
  }

  return { group, update, bench, attachBarriers };
}
