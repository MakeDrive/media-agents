/**
 * Pecas fixas do diorama: trilho (dormentes, trilhos, lastro e para-choque no
 * fim, ao lado da estacao), ponte em arco com guarda-corpo, chale com chamine,
 * janelas acesas e sombra de contato, cerca, plataforma da estacao, lanternas
 * de pedra, cerejeiras, arvores redondas, pedras da margem, flores e tapetes
 * de petalas no chao. Medidas compartilhadas (CHALET, STATION, BRIDGE_HALF)
 * vem de config.js, porque motion.js as usa como chao das petalas.
 *
 * Fluxo de dados: scene.js chama `createProps(rng)` uma vez e recebe
 * { group, chimneyTop, glowMaterials }. `chimneyTop` (Vector3) e a origem da
 * fumaca em motion.js; `glowMaterials` sao os materiais de luz quente (janelas
 * e lanternas) cujo brilho `updateProps(props, t)` faz pulsar (respiracao
 * visivel de dia) com ciclos inteiros do laco. Nada aqui se move: so o brilho muda.
 *
 * Zonas livres (trilho em x = TRACK_X, rio em |z| < RIVER.halfWidth, chale,
 * morro) sao respeitadas pela dispersao de flores e pedras em `isFree`.
 */

import * as THREE from 'three';
import { BASE_HALF, BRIDGE_HALF, CHALET, COLORS, RIVER, STATION, TRACK_X, TUNNEL_Z, cycles } from './config.js';
import { box, contactShadow, mat, mesh, pick, slab } from './kit.js';

/** Fim do trilho (para-choque) um pouco antes da face cortada: o trem para ao lado da estacao. */
const TRACK_END = BASE_HALF - 0.22;
const CHERRY_SPOTS = [[0.45, -2.15, 1.05], [-3.6, -2.05, 1.0], [3.7, 2.35, 1.1], [-3.75, 3.45, 0.95], [1.35, 3.95, 0.9]];
const ROUND_TREES = [[4.25, -4.3, 0.9], [0.75, -4.35, 0.75], [-4.3, -4.35, 0.8], [4.3, 4.3, 0.7]];

/** Ponto livre para enfeites (fora do trilho, do rio, do chale, do morro e da estacao). */
function isFree(x, z) {
  if (Math.abs(x - TRACK_X) < 0.75) return false;
  if (Math.abs(z) < RIVER.halfWidth + 0.2) return false;
  if (x > CHALET.x - CHALET.w / 2 - 0.35 && x < CHALET.x + CHALET.w / 2 + 0.35 && z > CHALET.z - CHALET.d / 2 - 0.35 && z < CHALET.z + CHALET.d / 2 + 0.45) return false;
  if (z < TUNNEL_Z + 0.2 && Math.abs(x - TRACK_X) < 2.0) return false;
  if (x > STATION.x0 - 0.2 && x < STATION.x1 && z > STATION.z0 - 0.2 && z < STATION.z1 + 0.2) return false;
  return Math.abs(x) < BASE_HALF - 0.2 && Math.abs(z) < BASE_HALF - 0.2;
}

/** Trilho do portal do tunel ate o para-choque; lastro so fora da ponte. */
function addTrack(group) {
  const z0 = TUNNEL_Z + 0.02;
  const sleeperGeo = new THREE.BoxGeometry(0.62, 0.05, 0.11);
  for (let z = z0 + 0.12; z < TRACK_END; z += 0.27) group.add(mesh(sleeperGeo, mat(COLORS.sleeper), TRACK_X, 0.025, z));
  for (const dx of [-0.17, 0.17]) group.add(slab(TRACK_X + dx - 0.025, TRACK_X + dx + 0.025, 0.05, 0.1, z0, TRACK_END, mat(COLORS.rail)));
  for (const [a, b] of [[z0, -BRIDGE_HALF], [BRIDGE_HALF, TRACK_END + 0.12]]) {
    group.add(slab(TRACK_X - 0.4, TRACK_X + 0.4, -0.02, 0.012, a, b, mat(COLORS.ballast), { cast: false }));
  }
  // Para-choque: dois postes e uma travessa coral no fim da linha.
  for (const dx of [-0.17, 0.17]) group.add(box(0.07, 0.26, 0.07, mat(COLORS.wood), TRACK_X + dx, 0.13, TRACK_END - 0.02));
  group.add(box(0.5, 0.1, 0.08, mat(COLORS.bridge), TRACK_X, 0.26, TRACK_END - 0.06));
}

/** Ponte em arco (perfil extrudado) com tabuleiro e guarda-corpo. */
function addBridge(group) {
  const s = new THREE.Shape();
  const bottom = RIVER.surface - 0.1;
  const archY = -0.24;
  const span = RIVER.halfWidth;
  // Circulo que passa por (+-span, bottom) e (0, archY): centro (0, c), raio r.
  const c = (archY * archY - bottom * bottom - span * span) / (2 * (archY - bottom));
  const r = archY - c;
  const a0 = Math.atan2(bottom - c, span);
  s.moveTo(-BRIDGE_HALF, 0);
  s.lineTo(BRIDGE_HALF, 0);
  s.lineTo(BRIDGE_HALF, bottom);
  s.lineTo(span, bottom);
  s.absarc(0, c, r, a0, Math.PI - a0, false);
  s.lineTo(-BRIDGE_HALF, bottom);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false, curveSegments: 20 });
  geo.translate(0, 0, -0.45);
  geo.rotateY(Math.PI / 2);
  group.add(mesh(geo, mat(COLORS.bridge), TRACK_X, 0, 0));
  const postGeo = new THREE.BoxGeometry(0.06, 0.3, 0.06);
  for (const dx of [-0.47, 0.47]) {
    for (let z = -BRIDGE_HALF + 0.05; z <= BRIDGE_HALF; z += 0.38) group.add(mesh(postGeo, mat(COLORS.railing), TRACK_X + dx, 0.15, z));
    group.add(slab(TRACK_X + dx - 0.04, TRACK_X + dx + 0.04, 0.28, 0.33, -BRIDGE_HALF, BRIDGE_HALF, mat(COLORS.bridge)));
  }
}

/** Prisma do telhado (triangulo extrudado ao longo de z). */
function roofGeometry(w, h, d) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  return geo;
}

/** Chale com base de pedra, porta, janelas acesas, telhado e chamine. */
function addChalet(group, glowMaterials) {
  const { x, z, w, h, d } = CHALET;
  const chalet = new THREE.Group();
  chalet.position.set(x, 0, z);
  // Sombra de contato: assenta o chale na grama mesmo onde o sol nao projeta sombra.
  chalet.add(contactShadow(COLORS.contactShadow, 0.05, 0.008, 0.05, w + 0.9, d + 0.8, 0.38));
  chalet.add(box(w + 0.08, 0.14, d + 0.08, mat(COLORS.stone), 0, 0.07, 0));
  chalet.add(box(w, h, d, mat(COLORS.wall), 0, 0.14 + h / 2, 0));
  const roofY = CHALET.plinth + h;
  chalet.add(mesh(roofGeometry(w + CHALET.roofOverW, CHALET.roofH, d + CHALET.roofOverD), mat(COLORS.roof), 0, roofY, 0));
  chalet.add(box(w + 0.4, 0.06, d + 0.34, mat(COLORS.wood), 0, roofY - 0.02, 0));
  // Chamine: atravessa a agua do telhado do lado +x.
  chalet.add(box(0.26, 0.9, 0.26, mat(COLORS.chimney), 0.42, roofY + 0.45, -0.2));
  chalet.add(box(0.34, 0.08, 0.34, mat(COLORS.stone), 0.42, roofY + 0.94, -0.2));
  const glow = mat(COLORS.windowGlow, { flat: true, emissive: COLORS.windowGlow, emissiveIntensity: 0.85 });
  glowMaterials.push(glow);
  chalet.add(box(0.32, 0.56, 0.04, mat(COLORS.wood), -0.35, 0.14 + 0.28, d / 2 + 0.02));
  for (const wx of [0.28, 0.62]) {
    chalet.add(box(0.3, 0.3, 0.05, mat(COLORS.wood), wx, 0.62, d / 2 + 0.01));
    chalet.add(box(0.22, 0.22, 0.06, glow, wx, 0.62, d / 2 + 0.02, { cast: false }));
  }
  for (const wz of [-0.3, 0.3]) {
    chalet.add(box(0.05, 0.3, 0.3, mat(COLORS.wood), w / 2 + 0.01, 0.62, wz));
    chalet.add(box(0.06, 0.22, 0.22, glow, w / 2 + 0.02, 0.62, wz, { cast: false }));
  }
  // Floreira sob as janelas da frente.
  chalet.add(box(0.7, 0.08, 0.1, mat(COLORS.wood), 0.45, 0.43, d / 2 + 0.07));
  for (let i = 0; i < 5; i++) chalet.add(mesh(new THREE.IcosahedronGeometry(0.05, 0), mat(COLORS.blossom[i % 4]), 0.17 + i * 0.14, 0.5, d / 2 + 0.07));
  group.add(chalet);
  return new THREE.Vector3(x + 0.42, roofY + 1.0, z - 0.2);
}

/** Cerca baixa na frente do chale (lado do rio), com abertura na porta. */
function addFence(group) {
  const z = CHALET.z + CHALET.d / 2 + 0.42;
  const post = new THREE.BoxGeometry(0.06, 0.24, 0.06);
  for (let x = CHALET.x - 1.0; x <= CHALET.x + 1.05; x += 0.26) {
    if (Math.abs(x - (CHALET.x - 0.35)) < 0.2) continue;
    group.add(mesh(post, mat(COLORS.railing), x, 0.12, z));
  }
  group.add(slab(CHALET.x - 1.0, CHALET.x - 0.58, 0.15, 0.19, z - 0.02, z + 0.02, mat(COLORS.railing)));
  group.add(slab(CHALET.x - 0.12, CHALET.x + 1.05, 0.15, 0.19, z - 0.02, z + 0.02, mat(COLORS.railing)));
}

/** Cerejeira: tronco com dois galhos e copa de bolhas rosadas facetadas. */
function cherryTree(rng, scale) {
  const tree = new THREE.Group();
  tree.add(mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.8, 7), mat(COLORS.trunk), 0, 0.4, 0));
  for (const side of [-1, 1]) {
    const branch = mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.45, 5), mat(COLORS.trunk), side * 0.14, 0.82, 0);
    branch.rotation.z = -side * 0.7;
    tree.add(branch);
  }
  const blob = new THREE.IcosahedronGeometry(1, 1);
  const spots = [[0, 1.15, 0, 0.48], [0.36, 1.0, 0.12, 0.34], [-0.34, 1.02, -0.1, 0.36], [0.08, 1.05, 0.36, 0.32], [-0.1, 1.0, -0.36, 0.33], [0.15, 1.45, -0.05, 0.3]];
  for (const [bx, by, bz, br] of spots) {
    const m = mesh(blob, mat(pick(rng, COLORS.blossom)), bx, by, bz);
    m.scale.setScalar(br * (0.9 + rng() * 0.2));
    m.rotation.set(rng() * 3, rng() * 3, 0);
    tree.add(m);
  }
  tree.scale.setScalar(scale);
  tree.rotation.y = rng() * Math.PI * 2;
  return tree;
}

/** Arvore redonda verde (contraste com as cerejeiras). */
function roundTree(rng, scale) {
  const tree = new THREE.Group();
  tree.add(mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.5, 6), mat(COLORS.trunk), 0, 0.25, 0));
  const blob = new THREE.IcosahedronGeometry(1, 1);
  const leaf = pick(rng, COLORS.leaf);
  for (const [bx, by, bz, br] of [[0, 0.75, 0, 0.36], [0.05, 1.05, 0.02, 0.27], [0.02, 1.27, 0, 0.16]]) {
    const m = mesh(blob, mat(leaf), bx, by, bz);
    m.scale.setScalar(br);
    tree.add(m);
  }
  tree.scale.setScalar(scale);
  return tree;
}

/** Plataforma da estacao com cobertura, banco e poste de luz. */
function addStation(group, glowMaterials) {
  const { x0, x1, z0, z1 } = STATION;
  group.add(slab(x0, x1, 0, STATION.height, z0, z1, mat(COLORS.stone)));
  group.add(slab(x1 - 0.05, x1, 0.16, 0.18, z0, z1, mat(COLORS.railing)));
  const xm = (x0 + x1) / 2 - 0.08;
  for (const z of [z0 + 0.3, z1 - 0.3]) group.add(box(0.06, 0.75, 0.06, mat(COLORS.wood), xm - 0.1, 0.16 + 0.375, z));
  const roof = mesh(new THREE.BoxGeometry(0.62, 0.06, 1.5), mat(COLORS.roof), xm, 0.95, (z0 + z1) / 2);
  roof.rotation.z = 0.18;
  group.add(roof);
  group.add(box(0.12, 0.08, 0.5, mat(COLORS.wood), xm - 0.05, 0.3, (z0 + z1) / 2));
  addLantern(group, glowMaterials, x0 + 0.1, z1 - 0.05, 0.16);
}

/** Lanterna de pedra com luz quente no topo. */
function addLantern(group, glowMaterials, x, z, y0 = 0) {
  const light = mat(COLORS.windowGlow, { emissive: COLORS.windowGlow, emissiveIntensity: 1.0 });
  if (!glowMaterials.includes(light)) glowMaterials.push(light);
  group.add(box(0.16, 0.08, 0.16, mat(COLORS.stone), x, y0 + 0.04, z));
  group.add(box(0.07, 0.28, 0.07, mat(COLORS.stone), x, y0 + 0.22, z));
  group.add(box(0.15, 0.13, 0.15, light, x, y0 + 0.42, z, { cast: false }));
  group.add(mesh(new THREE.ConeGeometry(0.15, 0.12, 4), mat(COLORS.roof), x, y0 + 0.55, z).rotateY(Math.PI / 4));
}

/** Enfeites espalhados: flores, pedras da margem e tapetes de petalas sob as cerejeiras. */
function addScatter(group, rng) {
  const flower = new THREE.IcosahedronGeometry(0.035, 0);
  for (let placed = 0, tries = 0; placed < 140 && tries < 2000; tries++) {
    const x = (rng() * 2 - 1) * BASE_HALF;
    const z = (rng() * 2 - 1) * BASE_HALF;
    if (!isFree(x, z)) continue;
    group.add(mesh(flower, mat(pick(rng, COLORS.flowers)), x, 0.03, z, { cast: false }));
    placed++;
  }
  const rock = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 16; i++) {
    const x = -BASE_HALF + 0.3 + rng() * (2 * BASE_HALF - 0.6);
    if (Math.abs(x - TRACK_X) < 0.75) continue;
    const z = (i % 2 ? 1 : -1) * (RIVER.halfWidth + 0.05 + rng() * 0.15);
    const m = mesh(rock, mat(COLORS.stone), x, 0.02, z);
    m.scale.set(0.12 + rng() * 0.08, 0.08 + rng() * 0.05, 0.1 + rng() * 0.08);
    m.rotation.y = rng() * 3;
    group.add(m);
  }
  const patch = new THREE.CircleGeometry(1, 14);
  patch.rotateX(-Math.PI / 2);
  for (const [x, z, s] of CHERRY_SPOTS) {
    const m = mesh(patch, mat(COLORS.petal), x + 0.1, 0.006, z + 0.1, { cast: false });
    m.scale.set(0.75 * s, 1, 0.6 * s);
    group.add(m);
  }
}

export function createProps(rng) {
  const group = new THREE.Group();
  const glowMaterials = [];
  addTrack(group);
  addBridge(group);
  const chimneyTop = addChalet(group, glowMaterials);
  addFence(group);
  addStation(group, glowMaterials);
  addLantern(group, glowMaterials, TRACK_X + 0.8, -RIVER.halfWidth - 0.45);
  addLantern(group, glowMaterials, TRACK_X - 0.8, RIVER.halfWidth + 0.45);
  for (const [x, z, s] of CHERRY_SPOTS) {
    const tree = cherryTree(rng, s);
    tree.position.set(x, 0, z);
    group.add(tree);
  }
  for (const [x, z, s] of ROUND_TREES) {
    const tree = roundTree(rng, s);
    tree.position.set(x, 0, z);
    group.add(tree);
  }
  addScatter(group, rng);
  return { group, chimneyTop, glowMaterials };
}

/** Pulso suave das luzes quentes (ciclos inteiros: igual no inicio e no fim do laco). */
export function updateProps(props, t) {
  props.glowMaterials.forEach((m, i) => {
    // Respiracao lenta e visivel de dia (antes 0,12 de amplitude se perdia na luz do sol).
    m.emissiveIntensity = 0.95 + 0.3 * Math.sin(cycles(t, 3 + i) + i * 1.7);
  });
}
