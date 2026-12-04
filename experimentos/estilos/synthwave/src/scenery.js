/**
 * Cenario 3D do "Synthwave Drive": montanhas wireframe em silhueta no
 * horizonte e palmeiras/postes low-poly que passam dos dois lados da estrada.
 *
 * Fluxo de dados: scene.js chama `createMountains(rng)` e `createRoadside(rng)`
 * uma vez; a cada quadro, `updateRoadside(roadside, t, scroll)` posiciona os
 * objetos. As montanhas ficam paradas (estao "no infinito"). Os objetos da
 * beira da estrada ocupam vagas a cada SCENERY_TILE; a vaga k fica em
 * z = -k*TILE + scroll e o giro/escala de cada palmeira vem do indice ABSOLUTO
 * da vaga modulo SCENERY_PERIODS, entao nada "salta" quando o scroll volta a
 * zero e o laco fecha exatamente.
 */

import * as THREE from 'three';
import { COLORS, FAR_Z, SCENERY_PERIODS, SCENERY_TILE, SPEED } from './config.js';
import { ROAD_HALF } from './ground.js';

const MOUNTAIN_ROWS = 5;
const MOUNTAIN_COLS = 56;
const MOUNTAIN_SPAN = 820;
const MOUNTAIN_NEAR_Z = -235;
const MOUNTAIN_ROW_GAP = 18;
const PALM_X = ROAD_HALF + 6.5; // longe o bastante para a copa nao cruzar o ceu ao passar
const LAMP_X = ROAD_HALF + 0.9;
/** Folhas em magenta bem escuro (preto puro parecia buraco contra o sol). */
const FROND_FILL = 0x3a0c4a;
const SLOT_COUNT = Math.ceil(FAR_Z / SCENERY_TILE) + 1;

const fillMaterial = () => new THREE.MeshBasicMaterial({ color: COLORS.silhouette, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const lineMaterial = (color, opacity = 1) => new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });

/** Malha preenchida + contorno neon (arestas) para a mesma geometria. */
function neonSolid(geometry, edgeColor, edges, fill = COLORS.silhouette) {
  const group = new THREE.Group();
  const solid = fillMaterial();
  solid.color.setHex(fill);
  group.add(new THREE.Mesh(geometry, solid));
  const lines = edges ? new THREE.EdgesGeometry(geometry, 25) : new THREE.WireframeGeometry(geometry);
  group.add(new THREE.LineSegments(lines, lineMaterial(edgeColor)));
  return group;
}

/** Altura da cordilheira em x: vale no centro (deixa o sol aparecer), picos nas laterais. */
function ridgeHeight(x, row, rng) {
  const side = THREE.MathUtils.smoothstep(Math.abs(x), 25, 190);
  const jag = 0.45 + 0.55 * rng();
  return 4 + side * (20 + 36 * jag) * (0.55 + 0.45 * (row / (MOUNTAIN_ROWS - 1)));
}

/** Montanhas wireframe: grade de alturas em varias fileiras, fundo escuro + arestas ciano. */
export function createMountains(rng) {
  const positions = [];
  const index = [];
  for (let r = 0; r < MOUNTAIN_ROWS; r++) {
    const z = MOUNTAIN_NEAR_Z - r * MOUNTAIN_ROW_GAP;
    for (let c = 0; c <= MOUNTAIN_COLS; c++) {
      const x = -MOUNTAIN_SPAN / 2 + (c / MOUNTAIN_COLS) * MOUNTAIN_SPAN;
      const edgeRow = r === 0;
      positions.push(x, edgeRow ? 0 : ridgeHeight(x, r, rng), z);
    }
  }
  const stride = MOUNTAIN_COLS + 1;
  for (let r = 0; r < MOUNTAIN_ROWS - 1; r++) {
    for (let c = 0; c < MOUNTAIN_COLS; c++) {
      const a = r * stride + c;
      index.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const group = neonSolid(geometry, COLORS.neonCyan, false);
  group.children.forEach((m) => { m.material.fog = false; });
  group.children[1].material.transparent = true;
  group.children[1].material.opacity = 0.75;
  return group;
}

/** Folha de palmeira: tira afinando que sobe, arqueia e cai. */
function frondGeometry() {
  const segs = 5;
  const length = 4.2;
  const positions = [];
  const index = [];
  for (let i = 0; i <= segs; i++) {
    const s = i / segs;
    const x = s * length;
    const y = Math.sin(s * Math.PI * 0.9) * 0.9 - s * s * 2.2;
    const w = 0.85 * Math.sin(Math.PI * Math.min(0.95, s + 0.12));
    positions.push(x, y, -w, x, y - 0.12, w);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  return g;
}

/** Palmeira low-poly: tronco curvo em gomos + coroa de folhas, silhueta com contorno neon. */
function createPalm() {
  const height = 7.5;
  const bend = 1.4;
  const trunk = new THREE.CylinderGeometry(0.16, 0.3, height, 5, 7);
  trunk.translate(0, height / 2, 0);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = p.getY(i) / height;
    p.setX(i, p.getX(i) + bend * k * k);
  }
  const palm = new THREE.Group();
  palm.add(neonSolid(trunk, COLORS.neonCyan, true));
  const frond = frondGeometry();
  const crown = new THREE.Group();
  crown.position.set(bend, height, 0);
  const leaves = 9;
  for (let i = 0; i < leaves; i++) {
    const leaf = neonSolid(frond, COLORS.gridMagenta, true, FROND_FILL);
    leaf.rotation.y = (i / leaves) * Math.PI * 2;
    crown.add(leaf);
  }
  palm.add(crown);
  return palm;
}

/** Poste de luz: haste, braco sobre a estrada e lampada ciano. */
function createLamp(side) {
  const lamp = new THREE.Group();
  const pole = new THREE.BoxGeometry(0.14, 6.2, 0.14);
  pole.translate(0, 3.1, 0);
  lamp.add(neonSolid(pole, COLORS.gridMagenta, true));
  const arm = new THREE.BoxGeometry(1.8, 0.1, 0.1);
  arm.translate(-side * 0.9, 6.15, 0);
  lamp.add(neonSolid(arm, COLORS.gridMagenta, true));
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: 0xbffcff }));
  bulb.position.set(-side * 1.6, 6.05, 0);
  lamp.add(bulb);
  return lamp;
}

/** Cria as vagas da beira da estrada: palmeira dos dois lados e poste a meio periodo. */
export function createRoadside(rng) {
  const slots = [];
  const variety = Array.from({ length: SCENERY_PERIODS }, () => ({ rot: rng() * Math.PI * 2, scale: 0.85 + rng() * 0.35 }));
  for (let k = 0; k < SLOT_COUNT; k++) {
    const left = createPalm();
    const right = createPalm();
    left.position.x = -PALM_X;
    right.position.x = PALM_X;
    const lampL = createLamp(-1);
    const lampR = createLamp(1);
    lampL.position.x = -LAMP_X;
    lampR.position.x = LAMP_X;
    slots.push({ k, left, right, lampL, lampR });
  }
  const group = new THREE.Group();
  slots.forEach((s) => group.add(s.left, s.right, s.lampL, s.lampR));
  return { group, slots, variety };
}

/** Posiciona as vagas para o tempo t; variedade por indice absoluto da vaga (laco exato). */
export function updateRoadside(roadside, t, scroll) {
  const passed = Math.round((SPEED * t - scroll) / SCENERY_TILE); // vagas inteiras ja percorridas
  for (const s of roadside.slots) {
    const z = -s.k * SCENERY_TILE + scroll;
    const absolute = (s.k + passed) % SCENERY_PERIODS; // o mesmo objeto do mundo mantem o mesmo indice
    const v = roadside.variety[absolute];
    const v2 = roadside.variety[(absolute + 7) % SCENERY_PERIODS];
    s.left.position.z = z;
    s.right.position.z = z - SCENERY_TILE * 0.08;
    s.left.rotation.y = v.rot;
    s.right.rotation.y = v2.rot;
    s.left.scale.setScalar(v.scale);
    s.right.scale.setScalar(v2.scale);
    s.lampL.position.z = z - SCENERY_TILE / 2;
    s.lampR.position.z = z - SCENERY_TILE / 2;
  }
}
