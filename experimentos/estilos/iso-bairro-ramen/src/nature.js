/**
 * Natureza do bairro: cerejeiras floridas (tronco + copa em cachos de
 * esferas rosadas, oclusao cozida no chao), tapete de petalas no chao e
 * petalas caindo.
 *
 * Fluxo de dados: scene.js chama `createNature()` e recebe { group, update }.
 * Cada petala que cai e uma instancia de um InstancedMesh; `update(t)` calcula
 * a posicao a partir de u = ramp(t, n, fase) com n inteiro (a petala desce
 * da copa ao chao, nasce e some por escala), entao t = DURATION repete t = 0.
 * Parte das petalas (DRIFTERS) e levada pelo vento para fora da base e cai na
 * frente do corte em camadas, ate abaixo do topo, para o efeito ser visto
 * tambem fora do miolo do bairro.
 */

import * as THREE from 'three';
import { COLORS, HALF, SEED, makeRng, ramp } from './config.js';
import { ball, groundDecal, mat, shadowed } from './kit.js';

/** Cerejeiras: posicao (x, z) e porte. */
const TREES = [
  { x: 0.1, z: -1.3, s: 1.0 }, { x: 0.1, z: 3.1, s: 1.05 }, { x: -3.6, z: 1.85, s: 0.75 },
  { x: 1.6, z: -3.15, s: 0.9 }, { x: -2.3, z: -3.45, s: 0.85 }, { x: -1.9, z: -5.3, s: 0.9 },
  { x: 2.2, z: -5.3, s: 0.95 }, { x: -5.4, z: 4.6, s: 0.8 }, { x: 3.7, z: -5.4, s: 0.7 },
];
/**
 * Petalas caindo: total, quantas vao para fora da base, raio (legivel no
 * celular: ~6 px em 1080 de largura) e cor rosa saturada o bastante para se
 * destacar do chao claro e do ceu pastel.
 */
const PETALS = 170;
const DRIFTERS = 50;
const PETAL_RADIUS = 0.1;
const PETAL_COLOR = 0xf27fa6;
/** Vento leve: deslocamento total de cada petala durante a queda. */
const WIND = new THREE.Vector3(0.55, 0, 0.35);
/** Altura final das petalas que caem fora da base (na frente das camadas). */
const DRIFT_FLOOR = -3.2;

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
  shadowed(g, true, true);
  // Oclusao cozida sob a copa (adicionada depois do shadowed: decalque nao projeta sombra).
  g.add(groundDecal(1.9 * s, 1.9 * s, x, z, { opacity: 0.28, round: true }));
  return { group: g, crownY, x, z, s };
}

/**
 * Semente de uma petala: ponto de partida na copa, vento total, altura final,
 * ciclos de queda por laco (inteiro) e giro. A que sai da base (`drifter`)
 * recebe vento ate passar da borda +x ou +z e cai ate DRIFT_FLOOR.
 */
function makePetalSeed(drifter, tree, rng) {
  const a = rng() * Math.PI * 2; const d = rng() * 0.6 * tree.s;
  const x = tree.x + Math.cos(a) * d; const z = tree.z + Math.sin(a) * d;
  let wind = WIND;
  if (drifter) {
    // Sai pela borda mais proxima entre +x e +z, ate 0.4..1.4 alem dela.
    const out = 0.4 + rng();
    wind = HALF - x < HALF - z
      ? new THREE.Vector3(HALF + out - x, 0, 0.3 + rng() * 0.6)
      : new THREE.Vector3(0.3 + rng() * 0.6, 0, HALF + out - z);
  }
  return {
    drifter, x, z, y: tree.crownY + (rng() - 0.5) * 0.3, wind, floor: drifter ? DRIFT_FLOOR + rng() : 0.04,
    n: drifter ? 1 + Math.floor(rng() * 2) : 1 + Math.floor(rng() * 3),
    phase: rng(), spin: 2 + Math.floor(rng() * 4), sway: 0.08 + rng() * 0.12,
  };
}

export function createNature() {
  const rng = makeRng(SEED * 31 + 5);
  const group = new THREE.Group();
  const trees = TREES.map((t) => makeTree(t, rng));
  for (const t of trees) group.add(t.group);
  const petalGeo = new THREE.CircleGeometry(PETAL_RADIUS, 6);
  petalGeo.scale(1, 0.6, 1);
  const petalMat = new THREE.MeshBasicMaterial({ color: PETAL_COLOR, side: THREE.DoubleSide });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, PETALS);
  // Arvores perto das bordas visiveis (+x/+z) soltam as petalas que saem da base.
  const edgeTrees = trees.filter((t) => t.x > 1.5 || t.z > 1.5);
  const seeds = Array.from({ length: PETALS }, (_, i) => makePetalSeed(i < DRIFTERS, i < DRIFTERS ? edgeTrees[i % edgeTrees.length] : trees[i % trees.length], rng));
  group.add(petals);
  const dummy = new THREE.Object3D();
  function update(t) {
    seeds.forEach((p, i) => {
      const u = ramp(t, p.n, p.phase);
      const k = u * Math.PI * 2;
      const sway = Math.sin(k * 2) * p.sway;
      // Quem sai da base anda rapido na horizontal (ease-out) e cai devagar no
      // inicio (ease-in): cruza a borda ainda acima da grama, sem atravessar o chao.
      const h = p.drifter ? 1 - (1 - u) ** 3 : u;
      const v = p.drifter ? u * u : u;
      dummy.position.set(p.x + p.wind.x * h + sway, p.y + (p.floor - p.y) * v, p.z + p.wind.z * h - sway * 0.5);
      dummy.rotation.set(k * p.spin, k * (p.spin - 1), k);
      dummy.scale.setScalar(Math.min(1, u * 10, (1 - u) * 10));
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}
