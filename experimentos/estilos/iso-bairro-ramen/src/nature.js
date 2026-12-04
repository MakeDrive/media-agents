/**
 * Natureza do bairro: cerejeiras floridas (tronco + copa em cachos de
 * esferas rosadas), tapete de petalas no chao e petalas caindo.
 *
 * Fluxo de dados: scene.js chama `createNature()` e recebe { group, update }.
 * Cada petala que cai e uma instancia de um InstancedMesh; `update(t)` calcula
 * a posicao a partir de u = ramp(t, n, fase) com n inteiro (a petala desce
 * da copa ao chao, nasce e some por escala), entao t = DURATION repete t = 0.
 */

import * as THREE from 'three';
import { COLORS, SEED, makeRng, ramp } from './config.js';
import { ball, mat, shadowed } from './kit.js';

/** Cerejeiras: posicao (x, z) e porte. */
const TREES = [
  { x: 0.1, z: -1.3, s: 1.0 }, { x: 0.1, z: 3.1, s: 1.05 }, { x: -3.6, z: 1.85, s: 0.75 },
  { x: 1.6, z: -3.15, s: 0.9 }, { x: -2.3, z: -3.45, s: 0.85 }, { x: -1.9, z: -5.3, s: 0.9 },
  { x: 2.2, z: -5.3, s: 0.95 }, { x: -5.4, z: 4.6, s: 0.8 }, { x: 3.7, z: -5.4, s: 0.7 },
];
const PETALS = 90;
/** Vento leve: deslocamento total de cada petala durante a queda. */
const WIND = new THREE.Vector3(0.55, 0, 0.35);

function makeTree({ x, z, s }, rng) {
  const g = new THREE.Group();
  const trunkMat = mat(COLORS.trunk);
  const trunkH = 0.95 * s;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.11 * s, trunkH, 8), trunkMat);
  trunk.position.set(x, trunkH / 2, z);
  trunk.rotation.z = (rng() - 0.5) * 0.25;
  g.add(trunk);
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.05 * s, 0.5 * s, 6), trunkMat);
  branch.position.set(x + 0.15 * s, trunkH * 0.8, z + 0.05);
  branch.rotation.z = -0.9;
  g.add(branch);
  const tones = [COLORS.blossom, COLORS.blossomLight, COLORS.blossomDeep];
  const crownY = trunkH + 0.35 * s;
  const lumps = 7;
  for (let i = 0; i < lumps; i++) {
    const a = (i / lumps) * Math.PI * 2 + rng();
    const rad = i === 0 ? 0 : 0.38 * s;
    const r = (i === 0 ? 0.55 : 0.36 + rng() * 0.12) * s;
    g.add(ball(r, mat(tones[i % 3]), x + Math.cos(a) * rad, crownY + (i === 0 ? 0.12 : (rng() - 0.3) * 0.3) * s, z + Math.sin(a) * rad, 1, 0.82, 1, 12));
  }
  // Petalas assentadas no chao em volta da arvore (tapete rosado).
  const carpet = mat(COLORS.blossomLight);
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2; const d = 0.2 + rng() * 0.75 * s;
    const p = new THREE.Mesh(new THREE.CircleGeometry(0.05 + rng() * 0.05, 7), carpet);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x + Math.cos(a) * d, 0.035, z + Math.sin(a) * d);
    g.add(p);
  }
  return { group: shadowed(g, true, true), crownY, x, z, s };
}

export function createNature() {
  const rng = makeRng(SEED * 31 + 5);
  const group = new THREE.Group();
  const trees = TREES.map((t) => makeTree(t, rng));
  for (const t of trees) group.add(t.group);
  const petalGeo = new THREE.CircleGeometry(0.045, 5);
  petalGeo.scale(1, 0.6, 1);
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xf9c6d6, side: THREE.DoubleSide });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, PETALS);
  const seeds = Array.from({ length: PETALS }, (_, i) => {
    const tree = trees[i % trees.length];
    const a = rng() * Math.PI * 2; const d = rng() * 0.6 * tree.s;
    return {
      x: tree.x + Math.cos(a) * d, z: tree.z + Math.sin(a) * d, y: tree.crownY + (rng() - 0.5) * 0.3,
      n: 1 + Math.floor(rng() * 3), phase: rng(), spin: 2 + Math.floor(rng() * 4), sway: 0.08 + rng() * 0.12,
    };
  });
  group.add(petals);
  const dummy = new THREE.Object3D();
  function update(t) {
    seeds.forEach((p, i) => {
      const u = ramp(t, p.n, p.phase);
      const k = u * Math.PI * 2;
      const sway = Math.sin(k * 2) * p.sway;
      dummy.position.set(p.x + WIND.x * u + sway, p.y * (1 - u) + 0.04, p.z + WIND.z * u - sway * 0.5);
      dummy.rotation.set(k * p.spin, k * (p.spin - 1), k);
      dummy.scale.setScalar(Math.min(1, u * 10, (1 - u) * 10));
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}
