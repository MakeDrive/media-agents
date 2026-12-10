/**
 * Campus de rede do "incidente-datacenter": tres ilhas flutuantes (regioes),
 * cada uma com 12 gateways (blocos de servidor de brinquedo com LED), porta
 * de entrada na face +z, grelha de ventilacao na face +x, tampa de manutencao,
 * pulso de anel e borda de protecao ("guarda") por ilha.
 *
 * Fluxo de dados: scene.js chama `createCampus()` uma vez; a cada quadro chama
 * `applyBlock(i, estado, t, fase)` para cada gateway (estado vindo de clips.js) e
 * `setGuard(k, g)` por ilha. `createGatewayBlock` tambem e usado pela bancada
 * de teste (props.js), para o bloco de teste ser identico aos do campus (DRY).
 *
 * Legibilidade para daltonicos (pedido do roteiro 002): o estado nunca e so
 * cor. OK = cupula redonda verde acesa FIXA; falha = X vermelho deitado no topo
 * piscando devagar (1 Hz, cosseno suave) com o corpo escurecido; carga = cupula
 * ambar pulsando devagar (0,5 Hz); desligado = cupula cinza sem brilho.
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { roundedBox, softDotTexture, toyMaterial, withShadow } from '../../iso-ilha-flutuante/src/materials.js';
import {
  BLOCK_HEIGHT, BLOCK_PITCH, BLOCK_SIZE, COLORS, GRID_COLS, GRID_ROWS, ISLAND_COUNT, LAYOUT, SLAB_D, SLAB_W, screenToWorld,
} from './config.js';
import { blink, clamp, lerp } from './anim.js';

const LED_RADIUS = 0.17;
const X_LEN = 0.5;
const X_THICK = 0.13;
const HALO_SIZE = 1.05;
const FAIL_BLINK_HZ = 1.0; // <= 2 Hz (pedido) e suave
const LOAD_PULSE_HZ = 0.5;
const CAP_DROP = 7;
/** Onde fica o losango ambar do defeito latente (face +x, abaixo da grelha). */
export const AMBER_LOCAL = new THREE.Vector3(BLOCK_SIZE / 2 + 0.03, 0.22, 0.12); // altura (mundo) de onde a tampa cai
const tmpColor = new THREE.Color();
const C = (hex) => new THREE.Color(hex);
const COL = {
  ok: C(COLORS.ledOk), fail: C(COLORS.ledFail), load: C(COLORS.ledLoad), off: C(COLORS.ledOff),
  body: C(COLORS.body), dead: C(COLORS.bodyDead),
};

/** Material proprio (nao compartilhado) para partes que mudam de cor por quadro. */
function ownMaterial(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...opts });
}

/** Sprite de brilho macio (mistura normal: aditivo estoura sobre fundo claro). */
export function haloSprite(color, size) {
  const m = new THREE.SpriteMaterial({ map: softDotTexture(), color, transparent: true, depthWrite: false, opacity: 0 });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

/**
 * Um gateway de brinquedo: corpo arredondado, porta escura (+z), grelha (+x),
 * cupula do LED, X de falha, halo, marcador ambar opcional, tampa e anel.
 * Devolve { group, parts } com origem na base do bloco.
 */
export function createGatewayBlock({ amberMarker = false } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(BLOCK_SIZE, BLOCK_HEIGHT, BLOCK_SIZE, 3, 0.09), ownMaterial(COLORS.body, { roughness: 0.85 }));
  body.position.y = BLOCK_HEIGHT / 2;
  withShadow(body);
  const door = roundedBox(0.34, 0.5, 0.06, 0.03, COLORS.door);
  door.position.set(0, 0.32, BLOCK_SIZE / 2);
  const lintel = roundedBox(0.44, 0.06, 0.07, 0.02, 0xc9cfe0);
  lintel.position.set(0, 0.6, BLOCK_SIZE / 2);
  group.add(body, door, lintel);
  for (let k = 0; k < 3; k++) {
    const vent = roundedBox(0.05, 0.05, 0.46, 0.02, 0xc2c8db);
    vent.position.set(BLOCK_SIZE / 2, 0.45 + k * 0.14, 0);
    group.add(vent);
  }
  const ledMat = ownMaterial(COLORS.ledOk, { emissive: COLORS.ledOk, emissiveIntensity: 0.9, roughness: 0.35 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(LED_RADIUS, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), ledMat);
  dome.position.y = BLOCK_HEIGHT;
  const ledBase = roundedBox(0.42, 0.04, 0.42, 0.02, 0xd6dbe8);
  ledBase.position.y = BLOCK_HEIGHT + 0.005;
  const xMat = ownMaterial(COLORS.ledFail, { emissive: COLORS.ledFail, emissiveIntensity: 1 });
  const cross = new THREE.Group();
  for (const s of [1, -1]) {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(X_LEN, X_THICK, X_THICK, 2, 0.04), xMat);
    bar.rotation.y = (s * Math.PI) / 4;
    cross.add(bar);
  }
  cross.position.y = BLOCK_HEIGHT + 0.09;
  const halo = haloSprite(COLORS.ledOk, HALO_SIZE);
  halo.position.y = BLOCK_HEIGHT + 0.25;
  group.add(ledBase, dome, cross, halo);

  let amber = null;
  if (amberMarker) {
    // Defeito latente: losango ambar pequeno na face +x, perto da base (escondido, mas a camera chega nele).
    amber = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), ownMaterial(COLORS.ledLoad, { emissive: COLORS.ledLoad, emissiveIntensity: 0.8 }));
    amber.position.copy(AMBER_LOCAL);
    amber.scale.set(0.6, 1, 1);
    const amberHalo = haloSprite(COLORS.ledLoad, 0.45);
    amberHalo.position.copy(amber.position).x += 0.06;
    amber.userData.halo = amberHalo;
    group.add(amber, amberHalo);
  }

  const cap = new THREE.Group();
  const capBody = roundedBox(BLOCK_SIZE + 0.16, BLOCK_HEIGHT + 0.32, BLOCK_SIZE + 0.16, 0.12, COLORS.cap);
  capBody.position.y = (BLOCK_HEIGHT + 0.32) / 2;
  const stripe = roundedBox(BLOCK_SIZE + 0.2, 0.16, BLOCK_SIZE + 0.2, 0.05, COLORS.capStripe);
  stripe.position.y = 0.42;
  const knob = roundedBox(0.3, 0.12, 0.3, 0.05, 0x9c95c2);
  knob.position.y = BLOCK_HEIGHT + 0.38;
  cap.add(capBody, stripe, knob);
  cap.visible = false;
  group.add(cap);

  const ringMat = new THREE.MeshBasicMaterial({ color: COLORS.ledOk, transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 40), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.05;
  ring.visible = false;
  group.add(ring);

  return { group, parts: { body, dome, cross, halo, ledMat, xMat, amber, cap, ring, ringMat } };
}

/**
 * Aplica o estado de um gateway no instante t.
 * estado: { fail, load, off, cap, shake, ring } todos 0..1 (ring < 0 = sem anel).
 */
export function applyGatewayState(parts, st, t, phase = 0) {
  const fail = clamp(st.fail || 0);
  const load = clamp(st.load || 0) * (1 - fail);
  const off = clamp(st.off || 0);
  const dark = Math.max(off, fail);
  // Cupula: verde fixo -> ambar pulsando -> cinza (apagado ou trocado pelo X).
  tmpColor.copy(COL.ok).lerp(COL.load, load).lerp(COL.off, dark);
  parts.ledMat.color.copy(tmpColor);
  parts.ledMat.emissive.copy(tmpColor);
  const loadPulse = blink(t, LOAD_PULSE_HZ, 0.35, phase);
  parts.ledMat.emissiveIntensity = lerp(lerp(0.95, 0.95 * loadPulse, load), 0, dark);
  parts.dome.scale.setScalar(lerp(1, 0.55, fail));
  // X de falha: aparece com escala e pisca a 1 Hz (forma + brilho, nao so cor).
  const failBlink = blink(t, FAIL_BLINK_HZ, 0.18, phase);
  parts.cross.visible = fail > 0.01;
  parts.cross.scale.setScalar(Math.max(0.001, fail));
  parts.xMat.emissiveIntensity = 0.25 + 1.0 * failBlink;
  parts.xMat.color.copy(COL.fail).multiplyScalar(0.55 + 0.45 * failBlink);
  // Halo acompanha o estado (verde fixo, ambar pulsando, vermelho piscando, nada quando apagado).
  const haloCol = tmpColor.copy(COL.ok).lerp(COL.load, load).lerp(COL.fail, fail);
  parts.halo.material.color.copy(haloCol);
  parts.halo.material.opacity = (1 - off) * lerp(lerp(0.55, 0.6 * loadPulse, load), 0.75 * failBlink, fail);
  // Corpo escurece quando falha/apaga: contraste de brilho alem do matiz.
  parts.body.material.color.copy(COL.body).lerp(COL.dead, Math.max(fail * 0.85, off * 0.55));
  // Tremor de sobrecarga (lento, pequeno; nunca estroboscopico).
  const sh = clamp(st.shake || 0);
  parts.body.position.x = sh * 0.035 * Math.sin(2 * Math.PI * 3 * t + phase * 6);
  parts.body.rotation.z = sh * 0.04 * Math.sin(2 * Math.PI * 2.5 * t + phase * 4);
  // Tampa de manutencao caindo do alto (cap 0 = fora, 1 = assentada).
  const cap = clamp(st.cap || 0);
  parts.cap.visible = cap > 0.001;
  parts.cap.position.y = (1 - cap) * CAP_DROP;
  // Anel de reacendimento: expande e some (sem clarao).
  const r = st.ring ?? -1;
  parts.ring.visible = r >= 0 && r < 1;
  if (parts.ring.visible) {
    parts.ring.scale.setScalar(0.6 + 1.1 * r);
    parts.ringMat.opacity = 0.85 * (1 - r);
  }
  if (parts.amber) {
    // Losango so existe enquanto amber > 0 (o defeito "chega" com a atualizacao de julho).
    const a = clamp(st.amber || 0);
    parts.amber.visible = a > 0.01;
    parts.amber.userData.halo.visible = a > 0.01;
    parts.amber.scale.set(0.6 * Math.min(1, a * 3), Math.min(1, a * 3), Math.min(1, a * 3));
    parts.amber.material.emissiveIntensity = 0.3 + 0.9 * a;
    parts.amber.userData.halo.material.opacity = 0.7 * a;
  }
}

/** Uma ilha: tampo pastel, estrato lateral, base de rocha invertida, trilhas de cabo e arbustos lilas. */
function createIslandBase(k) {
  const g = new THREE.Group();
  const top = roundedBox(SLAB_W, 0.34, SLAB_D, 0.14, COLORS.slabTop[k]);
  top.position.y = -0.17;
  const side = roundedBox(SLAB_W - 0.2, 0.5, SLAB_D - 0.2, 0.16, COLORS.slabSide[k]);
  side.position.y = -0.55;
  g.add(top, side);
  const rock = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1), toyMaterial(COLORS.rock, { flat: true }));
  rock.rotation.set(Math.PI, Math.PI / 4, 0);
  rock.scale.set((SLAB_W - 0.5) * 0.7, 1.7, (SLAB_D - 0.5) * 0.7);
  rock.position.y = -0.8 - 0.85;
  const rock2 = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1), toyMaterial(COLORS.rockDeep, { flat: true }));
  rock2.rotation.set(Math.PI, Math.PI / 4 + 0.3, 0);
  rock2.scale.set(0.9, 0.9, 0.8);
  rock2.position.set(0.5, -2.75, -0.3);
  g.add(withShadow(rock), withShadow(rock2));
  // Trilhas de cabo entre as fileiras (cor de tampo mais escura).
  for (let r = 0; r < GRID_ROWS - 1; r++) {
    const tray = roundedBox(SLAB_W - 0.7, 0.04, 0.12, 0.02, COLORS.slabSide[k]);
    tray.position.set(0, 0.01, (r - (GRID_ROWS - 2) / 2) * BLOCK_PITCH);
    g.add(tray);
  }
  for (const [x, z, s] of [[-SLAB_W / 2 + 0.3, -SLAB_D / 2 + 0.3, 0.26], [SLAB_W / 2 - 0.28, -SLAB_D / 2 + 0.32, 0.2]]) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 10), toyMaterial(0xe9b8d8));
    bush.position.set(x, s * 0.8, z);
    g.add(withShadow(bush));
  }
  return g;
}

/** Borda de protecao de uma ilha (guarda): moldura translucida baixa em volta do tampo. */
function createGuard() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: COLORS.shield, emissive: COLORS.shield, emissiveIntensity: 0.5, transparent: true, opacity: 0, depthWrite: false });
  const h = 0.55;
  for (const [w, d, x, z] of [[SLAB_W + 0.2, 0.06, 0, SLAB_D / 2 + 0.1], [SLAB_W + 0.2, 0.06, 0, -SLAB_D / 2 - 0.1], [0.06, SLAB_D + 0.2, SLAB_W / 2 + 0.1, 0], [0.06, SLAB_D + 0.2, -SLAB_W / 2 - 0.1, 0]]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    wall.position.set(x, h / 2, z);
    g.add(wall);
  }
  g.userData.mat = mat;
  g.visible = false;
  return g;
}

/**
 * Monta as tres ilhas na posicao de tela do LAYOUT da proporcao atual.
 * Devolve { group, islands, blocks } onde blocks[i] = { parts, world, island, row, col }.
 */
export function createCampus({ amberBlock = -1 } = {}) {
  const group = new THREE.Group();
  const islands = [];
  const blocks = [];
  for (let k = 0; k < ISLAND_COUNT; k++) {
    const ig = new THREE.Group();
    const [sx, sy] = LAYOUT.islands[k];
    screenToWorld(sx, sy, 0, ig.position);
    ig.scale.setScalar(LAYOUT.islandScale);
    ig.add(createIslandBase(k));
    const guard = createGuard();
    ig.add(guard);
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const i = blocks.length;
        const b = createGatewayBlock({ amberMarker: i === amberBlock });
        b.group.position.set((c - (GRID_COLS - 1) / 2) * BLOCK_PITCH, 0, (r - (GRID_ROWS - 1) / 2) * BLOCK_PITCH);
        ig.add(b.group);
        blocks.push({ parts: b.parts, group: b.group, island: k, row: r, col: c });
      }
    }
    group.add(ig);
    islands.push({ group: ig, guard });
  }
  group.updateMatrixWorld(true);
  for (const b of blocks) {
    b.world = new THREE.Vector3(0, 0, 0).applyMatrix4(b.group.matrixWorld);
    b.door = new THREE.Vector3(0, 0.32, BLOCK_SIZE / 2 + 0.05).applyMatrix4(b.group.matrixWorld);
    b.top = new THREE.Vector3(0, BLOCK_HEIGHT, 0).applyMatrix4(b.group.matrixWorld);
    b.amber = AMBER_LOCAL.clone().applyMatrix4(b.group.matrixWorld);
  }
  /** Liga a guarda da ilha k (0..1: opacidade e altura crescendo). */
  function setGuard(k, g) {
    const guard = islands[k].guard;
    guard.visible = g > 0.001;
    guard.scale.y = Math.max(0.001, g);
    guard.userData.mat.opacity = 0.42 * g;
  }
  /** Aplica o estado do gateway i (ver applyGatewayState). */
  const applyBlock = (i, st, t, phase) => applyGatewayState(blocks[i].parts, st, t, phase);
  return { group, islands, blocks, setGuard, applyBlock };
}
