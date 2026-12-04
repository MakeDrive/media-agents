/**
 * Vegetacao e miudezas da Ilha Flutuante: arvores redondas e pinheirinhos de
 * copa macia, arbustos, flores silvestres (instanciadas, varias cores),
 * tufos de grama, pedrinhas e o caminho de pedras do chale ate o lago.
 *
 * Fluxo de dados: scene.js passa `layout` (zonas reservadas: chale, moinho,
 * lago, riacho e o corredor do caminho) e o rng; `createFlora` sorteia as
 * posicoes por rejeicao dentro do contorno de island.js e devolve um grupo
 * com `update(t)`, que balanca as copas com ciclos inteiros (laco exato).
 * Arvores ficam preferencialmente atras e nas laterais para nao tapar o
 * chale, o moinho e a cachoeira na vista isometrica.
 */

import * as THREE from 'three';
import { COLORS, cycles } from './config.js';
import { islandRadiusAt } from './island.js';
import { toyMaterial, withShadow } from './materials.js';

const TREE_COUNT = 13;
const FLOWER_COUNT = 260;
const TUFT_COUNT = 70;
const FLOWER_COLORS = [0xff8fb3, 0xffd75e, 0xffffff, 0xc9a0ff, 0xff9f6e, 0x8fd3ff];
const CROWN_GREENS = [0x5fb35a, 0x79c86a, 0x4f9e55, 0x8fd474];
/** Profundidade (para a camera) acima da qual nao nasce arvore: frente livre. */
const FRONT_LIMIT = 1.2;

/** Distancia (x,z) entre pontos. */
function dist2d(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

/** Distancia de um ponto ao segmento AB (no plano xz). */
function distToSegment(px, pz, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz || 1;
  const k = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / len2));
  return dist2d(px, pz, a.x + k * dx, a.z + k * dz);
}

/** Verdadeiro se (x,z) cai numa zona reservada do layout (com folga `pad`). */
function blocked(layout, x, z, pad) {
  if (layout.zones.some((zn) => dist2d(x, z, zn.x, zn.z) < zn.r + pad)) return true;
  return layout.paths.some((p) => distToSegment(x, z, p.a, p.b) < p.w + pad);
}

/** Ponto aleatorio dentro do contorno (fracao `inner` do raio) fora das zonas reservadas. */
function samplePoint(rng, layout, inner, pad, extraReject) {
  for (let tries = 0; tries < 400; tries++) {
    const th = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * islandRadiusAt(th) * inner;
    const x = r * Math.cos(th);
    const z = r * Math.sin(th);
    if (blocked(layout, x, z, pad) || (extraReject && extraReject(x, z))) continue;
    return { x, z };
  }
  return null;
}

/** Arvore redonda: tronco afunilado e copa de 3 esferas macias. */
function roundTree(rng, scale) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.7, 8), toyMaterial(COLORS.woodDark));
  trunk.position.y = 0.35;
  g.add(trunk);
  const crown = new THREE.Group();
  crown.position.y = 0.7;
  const green = CROWN_GREENS[Math.floor(rng() * CROWN_GREENS.length)];
  const blobs = [[0, 0.35, 0, 0.5], [0.28, 0.18, 0.1, 0.34], [-0.22, 0.22, -0.12, 0.36], [0.02, 0.68, 0.05, 0.32]];
  for (const [x, y, z, r] of blobs) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 3), toyMaterial(green));
    b.position.set(x, y, z);
    crown.add(b);
  }
  g.add(crown);
  g.scale.setScalar(scale);
  return { g, crown };
}

/** Pinheirinho fofo: tres cones arredondados empilhados. */
function pineTree(rng, scale) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.4, 8), toyMaterial(COLORS.woodDark));
  trunk.position.y = 0.2;
  g.add(trunk);
  const crown = new THREE.Group();
  crown.position.y = 0.35;
  const mat = toyMaterial(rng() < 0.5 ? 0x4f9e66 : 0x5cad6c);
  for (let i = 0; i < 3; i++) {
    const tier = new THREE.Mesh(new THREE.ConeGeometry(0.5 - i * 0.12, 0.62, 14), mat);
    tier.position.y = 0.3 + i * 0.36;
    crown.add(tier);
  }
  g.add(crown);
  g.scale.setScalar(scale);
  return { g, crown };
}

/** Arbusto: duas ou tres esferas baixas. */
function bush(rng) {
  const g = new THREE.Group();
  const mat = toyMaterial(CROWN_GREENS[Math.floor(rng() * CROWN_GREENS.length)]);
  const n = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + rng() * 0.1, 2), mat);
    b.position.set((rng() - 0.5) * 0.35, 0.12, (rng() - 0.5) * 0.35);
    g.add(b);
  }
  return g;
}

/** Flores silvestres instanciadas (bolinha colorida sobre um caule curto). */
function flowers(rng, layout) {
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), toyMaterial(0xffffff, { roughness: 0.7 }), FLOWER_COUNT);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 4), toyMaterial(COLORS.grassDark), FLOWER_COUNT);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  for (let i = 0; i < FLOWER_COUNT; i++) {
    const p = samplePoint(rng, layout, 0.95, 0.05) || { x: 0, z: -3 };
    const h = 0.1 + rng() * 0.08;
    m.makeTranslation(p.x, h, p.z);
    head.setMatrixAt(i, m);
    head.setColorAt(i, c.set(FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)]));
    m.makeTranslation(p.x, h / 2, p.z);
    stem.setMatrixAt(i, m);
  }
  head.castShadow = true;
  head.receiveShadow = true;
  return [head, stem];
}

/** Tufos de grama (cones finos verde-escuros), instanciados. */
function tufts(rng, layout) {
  const mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.22, 5), toyMaterial(COLORS.grassDark), TUFT_COUNT * 3);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < TUFT_COUNT; i++) {
    const p = samplePoint(rng, layout, 0.97, 0.02) || { x: 0, z: -3 };
    for (let j = 0; j < 3; j++) {
      e.set((rng() - 0.5) * 0.6, 0, (rng() - 0.5) * 0.6);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(p.x + (j - 1) * 0.05, 0.09, p.z + (rng() - 0.5) * 0.06), q, s);
      mesh.setMatrixAt(i * 3 + j, m);
    }
  }
  return mesh;
}

/** Caminho de pedras chatas entre dois pontos. */
function steppingStones(a, b, count) {
  const g = new THREE.Group();
  const mat = toyMaterial(COLORS.stone);
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.06, 14), mat);
    s.position.set(a.x + (b.x - a.x) * k + (i % 2 ? 0.07 : -0.07), 0.02, a.z + (b.z - a.z) * k);
    s.scale.set(1, 1, 0.8);
    g.add(s);
  }
  return g;
}

/** Vegetacao completa com balanco das copas em `update(t)`. */
export function createFlora(rng, layout) {
  const group = new THREE.Group();
  const crowns = [];
  const depth = (x, z) => (x + z) / Math.SQRT2; // positivo = mais perto da camera
  const trees = [];
  for (let i = 0; i < TREE_COUNT; i++) {
    const p = samplePoint(rng, layout, 0.9, 0.55, (x, z) => depth(x, z) > FRONT_LIMIT || trees.some((q) => dist2d(x, z, q.x, q.z) < 0.85));
    if (!p) continue;
    trees.push(p);
    const scale = 0.85 + rng() * 0.45;
    const t = rng() < 0.62 ? roundTree(rng, scale) : pineTree(rng, scale);
    t.g.position.set(p.x, 0, p.z);
    t.g.rotation.y = rng() * Math.PI * 2;
    group.add(t.g);
    crowns.push({ crown: t.crown, phase: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 9; i++) {
    const p = samplePoint(rng, layout, 0.93, 0.15);
    if (!p) continue;
    const b = bush(rng);
    b.position.set(p.x, 0, p.z);
    group.add(b);
  }
  for (let i = 0; i < 8; i++) {
    const th = layout.pond.angleStart + i * 0.75;
    const pebble = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 + rng() * 0.06, 1), toyMaterial(i % 2 ? COLORS.stone : 0xb3aab8, { flat: true }));
    pebble.position.set(layout.pond.x + Math.cos(th) * (layout.pond.rx + 0.08), 0.04, layout.pond.z + Math.sin(th) * (layout.pond.rz + 0.08));
    pebble.scale.y = 0.6;
    group.add(pebble);
  }
  group.add(...flowers(rng, layout), tufts(rng, layout), steppingStones(layout.stonePath.a, layout.stonePath.b, 5));
  withShadow(group);
  group.update = (t) => {
    for (const c of crowns) {
      // Brisa: 3 ciclos no laco, fase propria por arvore.
      c.crown.rotation.z = 0.035 * Math.sin(cycles(t, 3) + c.phase);
      c.crown.rotation.x = 0.025 * Math.sin(cycles(t, 2) + c.phase * 1.7);
    }
  };
  return group;
}
