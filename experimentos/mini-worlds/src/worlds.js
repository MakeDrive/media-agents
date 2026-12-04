/**
 * Os seis "mini mundos": floresta, deserto, neve, vilarejo a beira-mar,
 * caverna de cristais e ilha vulcanica.
 *
 * Fluxo de dados: scene.js chama `buildWorlds(M, rng)` uma vez. Cada construtor
 * devolve { group, update(t, env) }: `group` e uma ilha na origem (a frente do
 * mundo e +z) e `update(t, env, focus)` recebe o tempo t (s), o estado do ceu
 * `env` (env.night em 0..1) e o foco do mundo (1 quando a camera esta nele, de
 * camera.worldFocus) para animar balanco de arvores, agua, fumaca, luzes etc.
 * Toda animacao usa numero inteiro de ciclos no loop (I-MW-01).
 * Pecas vem de props.js; materiais, de aesthetic.js.
 */

import * as THREE from 'three';
import { cycles, ramp, clamp01 } from './rng.js';
import { TOP_Y, mesh, island, pine, roundTree, house, cactus, crystal, critter, particles, smoke } from './props.js';

const DARK_WINDOW = new THREE.Color(0x242838);
const WARM_WINDOW = new THREE.Color(0xffd060);

/** Coleta recursivamente os animadores (userData.animate/update) de um grupo. */
function collect(root) {
  const list = [];
  root.traverse((o) => {
    if (o.userData.animate) list.push(o.userData.animate);
    if (o.userData.update) list.push(o.userData.update);
  });
  return list;
}

/** Posicao (x,z) aleatoria em coroa, afastada das demais e das zonas proibidas. */
function scatter(rng, n, rMin, rMax, avoid = [], gap = 0.85) {
  const out = [];
  for (let tries = 0; out.length < n && tries < 400; tries++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(rMin, rMax);
    const p = { x: Math.sin(a) * r, z: Math.cos(a) * r };
    const blocked = [...avoid, ...out.map((q) => ({ ...q, r: gap / 2 }))].some((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + gap / 2);
    if (!blocked) out.push(p);
  }
  return out;
}

/** Acende/apaga uma janela conforme a noite, com cintilar leve. */
function lightWindow(mat, env, t, seed) {
  const k = clamp01(env.night * 1.4) * (0.85 + 0.15 * Math.sin(cycles(t, 5 + (seed % 4)) + seed));
  mat.color.copy(DARK_WINDOW).lerp(WARM_WINDOW, k);
}

/** Monta o objeto de mundo a partir do grupo e dos animadores extras. */
function finish(g, extra = () => {}) {
  const anims = collect(g);
  return { group: g, update: (t, env, focus = 1) => { anims.forEach((fn) => fn(t)); extra(t, env, focus); } };
}

/** Brilho proprio minimo (dia) e maximo (noite) das encostas com lava/cristais. */
const SLOPE_GLOW_DAY = 0.25;
const SLOPE_GLOW_NIGHT = 1.0;

/** Dosa o brilho proprio (lava/cristais refletidos) das encostas pela noite (v2, item 2). */
function slopeGlow(mats, env) {
  const k = SLOPE_GLOW_DAY + (SLOPE_GLOW_NIGHT - SLOPE_GLOW_DAY) * clamp01(env.night * 1.25);
  mats.forEach((m) => { m.emissiveIntensity = k; });
}

function flatDisc(mat, r, x, z, y = TOP_Y + 0.02, seg = 8) {
  return mesh(new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2), mat, x, y, z);
}

function waterMaterial(M, color, repeat = 2) {
  const m = M.lambert(color, 'water', { repeat, unique: true });
  m.userData.scroll = (t) => { m.map.offset.set(ramp(t, 1), ramp(t, 1, 0.5) * 0); };
  return m;
}

function buildForest(M, rng) {
  const g = new THREE.Group();
  g.add(island(M, { top: 0x4f9a3c, rock: 0x7a5c44 }));
  const pondSpot = { x: 0.4, z: 1.0, r: 1.0 };
  const water = waterMaterial(M, 0x3a8ae0);
  g.add(flatDisc(water, pondSpot.r, pondSpot.x, pondSpot.z));
  const spots = scatter(rng, 9, 0.9, 2.9, [{ ...pondSpot, r: 1.5 }], 1.0);
  spots.forEach((p, i) => {
    const tree = i % 2 ? pine(M, { scale: rng.range(0.9, 1.3), phase: i }) : roundTree(M, { scale: rng.range(0.9, 1.25), phase: i });
    tree.position.set(p.x, TOP_Y, p.z);
    g.add(tree);
  });
  for (const p of scatter(rng, 4, 0.8, 2.8, [{ ...pondSpot, r: 1.3 }, ...spots.map((s) => ({ ...s, r: 0.5 }))], 0.5)) {
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 5), M.lambert(0xf0e8d8), p.x, TOP_Y + 0.1, p.z));
    g.add(mesh(new THREE.ConeGeometry(0.2, 0.18, 6), M.lambert(0xd83a3a), p.x, TOP_Y + 0.28, p.z));
  }
  g.add(Object.assign(critter(M, { body: 0xd87a30, cx: pondSpot.x, cz: pondSpot.z, r: 1.35 }), {}));
  const flies = particles(rng, { count: 14, color: 0xfff08a, size: 0.14, box: [5, 1.6, 5], cyclesPerLoop: 1, spread: 0.3, fog: false });
  flies.position.y = TOP_Y + 0.3;
  g.add(flies);
  return finish(g, (t, env) => {
    water.userData.scroll(t);
    flies.material.opacity = 0.35 + 0.65 * Math.abs(Math.sin(cycles(t, 9))) * (0.5 + 0.5 * (1 - env.night * 0.4));
  });
}

function buildDesert(M, rng) {
  const g = new THREE.Group();
  g.add(island(M, { top: 0xe3bb68, topTex: 'sand', rock: 0xa8743c }));
  const sandMat = M.lambert(0xe9c676, 'sand', { repeat: 2 });
  [[-2.1, 1.2, 1.1], [2.2, -1.4, 0.9], [-0.6, -2.3, 1.0]].forEach(([x, z, s]) => {
    g.add(mesh(new THREE.SphereGeometry(s, 7, 4).scale(1.5, 0.38, 1.1), sandMat, x, TOP_Y, z));
  });
  g.add(mesh(new THREE.ConeGeometry(1.25, 1.6, 4).rotateY(Math.PI / 4), M.lambert(0xdcb064, 'rock', { repeat: 1 }), -1.1, TOP_Y + 0.8, -1.0));
  const pool = waterMaterial(M, 0x3aa0d8, 1);
  g.add(flatDisc(pool, 0.62, 1.0, 0.7));
  const palm = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.5, 5), M.lambert(0x8a5a30, 'wood'), 0, 0.75, 0);
  palm.add(trunk);
  const fronds = new THREE.Group();
  fronds.position.y = 1.5;
  for (let i = 0; i < 5; i++) {
    const leaf = mesh(new THREE.ConeGeometry(0.2, 1.1, 4).rotateZ(Math.PI / 2 + 0.5).translate(0.55, 0, 0), M.lambert(0x2f9a48, 'grass'));
    leaf.rotation.y = (i / 5) * Math.PI * 2;
    fronds.add(leaf);
  }
  palm.add(fronds);
  palm.position.set(1.6, TOP_Y, 0.1);
  palm.userData.animate = (t) => { palm.rotation.z = 0.05 * Math.sin(cycles(t, 3)); fronds.rotation.y = 0.18 * Math.sin(cycles(t, 2)); };
  g.add(palm);
  const cacti = scatter(rng, 5, 0.9, 1.9, [{ x: -1.1, z: -1.0, r: 1.3 }, { x: 1.0, z: 0.7, r: 1.0 }, { x: 1.6, z: 0.1, r: 0.4 }], 0.9);
  cacti.forEach((p) => { const c = cactus(M, rng.range(0.8, 1.2)); c.position.set(p.x, TOP_Y, p.z); c.rotation.y = rng.range(0, 6); g.add(c); });
  g.add(critter(M, { body: 0xc8a060, belly: 0xe8d098, r: 2.4, laps: 1, scale: 1.15 }));
  const weed = mesh(new THREE.IcosahedronGeometry(0.28, 0), M.lambert(0x9a6a3a, 'wood'));
  weed.userData.update = (t) => {
    const a = -cycles(t, 2);
    weed.position.set(Math.sin(a) * 2.95, TOP_Y + 0.3 + 0.12 * Math.abs(Math.sin(cycles(t, 14))), Math.cos(a) * 2.95);
    weed.rotation.set(cycles(t, 6), cycles(t, 4), 0);
  };
  g.add(weed);
  const dust = particles(rng, { count: 16, color: 0xf6e0a0, size: 0.12, box: [6, 1.2, 6], dir: 1, cyclesPerLoop: 2, spread: 0.6 });
  dust.position.y = TOP_Y;
  g.add(dust);
  return finish(g, (t) => pool.userData.scroll(t));
}

function buildSnow(M, rng) {
  const g = new THREE.Group();
  g.add(island(M, { top: 0xf2f6ff, topTex: 'snow', rock: 0x7d8aa6 }));
  const winMat = new THREE.MeshBasicMaterial({ color: DARK_WINDOW, fog: false });
  const cabin = house(M, { wall: 0x9a6a44, snow: true, windowMat: winMat, w: 1.2, h: 0.9 });
  cabin.position.set(-1.0, TOP_Y, -0.9);
  g.add(cabin);
  const sm = smoke({ color: 0xe8eef8, count: 7, rise: 2.0, size: 0.34, cyclesPerLoop: 2 });
  sm.position.set(-1.0 + 0.3, TOP_Y + 1.5, -0.9 - 0.18);
  g.add(sm);
  g.add(flatDisc(M.lambert(0xa8d8f0, 'snow', { repeat: 1 }), 0.8, 1.3, 1.1));
  const trees = scatter(rng, 8, 1.2, 2.9, [{ x: -1.0, z: -0.9, r: 1.0 }, { x: 1.3, z: 1.1, r: 1.0 }], 1.0);
  trees.forEach((p, i) => { const t = pine(M, { snow: true, green: 0x2a6a50, scale: rng.range(0.9, 1.4), phase: i }); t.position.set(p.x, TOP_Y, p.z); g.add(t); });
  const snowMat = M.lambert(0xffffff, 'snow');
  const man = new THREE.Group();
  man.add(mesh(new THREE.SphereGeometry(0.34, 6, 5), snowMat, 0, 0.3, 0), mesh(new THREE.SphereGeometry(0.24, 6, 5), snowMat, 0, 0.75, 0), mesh(new THREE.SphereGeometry(0.17, 6, 5), snowMat, 0, 1.08, 0));
  man.add(mesh(new THREE.ConeGeometry(0.04, 0.2, 4).rotateX(Math.PI / 2), M.lambert(0xff7a20), 0, 1.08, 0.2), mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 6), M.lambert(0x2a2a34), 0, 1.3, 0));
  man.position.set(0.5, TOP_Y, 2.0);
  man.userData.animate = (t) => { man.rotation.z = 0.04 * Math.sin(cycles(t, 2)); };
  g.add(man);
  g.add(critter(M, { body: 0x2a2f48, belly: 0xffffff, r: 2.6, laps: 1, scale: 0.9 }));
  const flakes = particles(rng, { count: 60, color: 0xffffff, size: 0.11, box: [7, 6, 7], dir: -1, cyclesPerLoop: 3, spread: 0.25 });
  flakes.position.y = TOP_Y;
  g.add(flakes);
  return finish(g, (t, env) => lightWindow(winMat, env, t, 1));
}

/** Escala do farol, escala/quantidade/orbita/altura das gaivotas (item 6). */
const LIGHTHOUSE_SCALE = 1.6;
const GULL_SCALE = 1.5;
const GULL_COUNT = 3;
/**
 * v3: gaivotas circulam do lado ESQUERDO da ilha (o sol fica a direita, sky.js) e sao
 * silhuetas escuras, que leem contra o ceu claro do entardecer.
 */
const GULL_CENTER_X = -1.2;
const GULL_ORBIT = 1.8;
const GULL_Y = TOP_Y + 4.8;
const GULL_COLOR = 0x2e2838;
/**
 * Facho do farol (v3): leque de troncos de cone abertos (4 faces, como triangulos
 * chapados) em tons que esmaecem com o comprimento; visto de lado vira cunha, nunca
 * barra. Some quando o vilarejo nao esta em cena (camera.worldFocus).
 */
const BEAM_SEGMENTS = [
  { len: 1.0, color: 0xfff4b0, opacity: 0.55 },
  { len: 1.0, color: 0xffe48a, opacity: 0.36 },
  { len: 1.1, color: 0xffd070, opacity: 0.2 },
];
const BEAM_START_RADIUS = 0.1;
const BEAM_SPREAD = 0.3; // aumento do raio por unidade de comprimento

/** Monta o leque do facho ao longo de +z do pivo; devolve os materiais para dosar a luz. */
function lighthouseBeam(pivot) {
  let z = 0;
  return BEAM_SEGMENTS.map(({ len, color, opacity }) => {
    const r0 = BEAM_START_RADIUS + BEAM_SPREAD * z;
    const r1 = BEAM_START_RADIUS + BEAM_SPREAD * (z + len);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
    mat.userData.maxOpacity = opacity;
    pivot.add(mesh(new THREE.CylinderGeometry(r1, r0, len, 4, 1, true).rotateX(Math.PI / 2), mat, 0, 0, z + len / 2));
    z += len;
    return mat;
  });
}

function buildSeaside(M, rng) {
  const g = new THREE.Group();
  const water = waterMaterial(M, 0x2f78c8, 3);
  g.add(island(M, { topMat: water, rock: 0x7a6a58 }));
  const sand = M.lambert(0xe8cf8c, 'sand', { repeat: 2, side: THREE.DoubleSide });
  g.add(mesh(new THREE.CylinderGeometry(3.3, 3.25, 0.8, 10, 1, false, Math.PI / 2, Math.PI), sand, 0, 0.0, 0));
  const SAND_Y = 0.5;
  const winMat = new THREE.MeshBasicMaterial({ color: DARK_WINDOW, fog: false });
  const roofs = [0xb04a3a, 0x3a7ab0, 0xc08a30];
  // v3: casas para a direita; o farol foi para a esquerda, longe do sol que se poe a direita.
  [[-0.6, -1.9], [0.7, -1.8], [1.85, -1.0]].forEach(([x, z], i) => {
    const h = house(M, { wall: [0xf0e4c8, 0xe0d0a0, 0xd8e8f0][i], roof: roofs[i], windowMat: winMat, w: 0.95, h: 0.75 });
    h.position.set(x, SAND_Y, z);
    h.rotation.y = 0.2 * (i - 1);
    g.add(h);
  });
  const tower = new THREE.Group();
  tower.add(mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.0, 8), M.lambert(0xf4f4f4), 0, 0.5, 0), mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.5, 8), M.lambert(0xd83a3a), 0, 1.25, 0), mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.5, 8), M.lambert(0xf4f4f4), 0, 1.75, 0));
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x7a6a40, fog: false });
  tower.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 6), lampMat, 0, 2.15, 0), mesh(new THREE.ConeGeometry(0.28, 0.3, 6), M.lambert(0xd83a3a), 0, 2.45, 0));
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 2.15;
  const beamMats = lighthouseBeam(beamPivot);
  tower.add(beamPivot);
  // Farol 1.6x na borda da areia voltada para a camera (+z); v3: lado esquerdo.
  tower.scale.setScalar(LIGHTHOUSE_SCALE);
  tower.position.set(-2.05, SAND_Y, -0.3);
  g.add(tower);
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(0.4, 0.07, 0.3), M.lambert(0x8a6a44, 'wood'), -2.3, TOP_Y + 0.12, 0.45 + i * 0.3));
  const boat = new THREE.Group();
  boat.add(mesh(new THREE.BoxGeometry(0.4, 0.2, 0.9), M.lambert(0xb05a30, 'wood'), 0, 0.12, 0), mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), M.lambert(0x6a4a30), 0, 0.6, 0.05), mesh(new THREE.BoxGeometry(0.02, 0.6, 0.4), M.lambert(0xffffff), 0, 0.6, -0.15));
  boat.userData.update = (t) => {
    const a = cycles(t, 1);
    boat.position.set(1.5 * Math.sin(a), TOP_Y + 0.04 * Math.sin(cycles(t, 6)), 1.5 + 0.45 * Math.cos(a));
    boat.rotation.set(0.05 * Math.sin(cycles(t, 5)), Math.atan2(1.5 * Math.cos(a), -0.45 * Math.sin(a)), 0.07 * Math.sin(cycles(t, 4)));
  };
  g.add(boat);
  // Gaivotas 1.5x acima do farol; v3: silhueta escura, fora da faixa do sol.
  const gullMat = M.basic(GULL_COLOR);
  const gulls = Array.from({ length: GULL_COUNT }, (_, k) => {
    const gull = new THREE.Group();
    const wing = (s) => { const w = new THREE.Group(); w.add(mesh(new THREE.BoxGeometry(0.4, 0.03, 0.14), gullMat, s * 0.2, 0, 0)); w.position.x = s * 0.04; return w; };
    const wl = wing(-1); const wr = wing(1);
    gull.add(mesh(new THREE.BoxGeometry(0.12, 0.1, 0.26), gullMat), wl, wr);
    gull.scale.setScalar(GULL_SCALE);
    const dir = k % 2 ? -1 : 1;
    gull.userData.update = (t) => {
      const a = dir * cycles(t, 1 + k) + k * 2.1;
      const r = GULL_ORBIT - 0.3 * k;
      gull.position.set(GULL_CENTER_X + Math.sin(a) * r, GULL_Y + 0.35 * k + 0.25 * Math.sin(cycles(t, 4) + k), Math.cos(a) * r);
      gull.rotation.y = a + (dir < 0 ? -Math.PI / 2 : Math.PI / 2);
      wl.rotation.z = 0.5 * Math.sin(cycles(t, 18)); wr.rotation.z = -wl.rotation.z;
    };
    return gull;
  });
  gulls.forEach((x) => g.add(x));
  return finish(g, (t, env, focus) => {
    water.userData.scroll(t);
    lightWindow(winMat, env, t, 2);
    lampMat.color.setHex(0x7a6a40).lerp(WARM_WINDOW, clamp01(env.night * 1.6));
    const beamOn = clamp01(env.night * 1.6) * focus;
    beamMats.forEach((m) => { m.opacity = m.userData.maxOpacity * beamOn; });
    beamPivot.visible = beamOn > 0.01;
    beamPivot.rotation.y = cycles(t, 2);
  });
}

/** Brilho proprio das encostas (cor) e intensidade da luz dos cristais (candela, three r160). */
const CAVE_SLOPE_GLOW = 0x2a2050;
const CAVE_LIGHT = 7;
const VOLCANO_SLOPE_GLOW = 0x4a1608;
const VOLCANO_LIGHT = 9;
/** Cores da lava: laranja fundo e amarelo quente (sem passar por rosa). */
const LAVA_DEEP = new THREE.Color(0xff7a10);
const LAVA_HOT = new THREE.Color(0xffc838);

function buildCave(M, rng) {
  const g = new THREE.Group();
  const base = island(M, { top: 0x4a3f66, topTex: 'rock', rock: 0x4a3a62, glow: CAVE_SLOPE_GLOW, fog: false });
  g.add(base);
  const gap = (2 * Math.PI * 2) / 10;
  // v3 (item 10): caverna inteira (domo e ilha) sem nevoa; ao fundo a nevoa a lavava num
  // "disco voador" cinza claro. Escura e saturada, ela le como ilha ate de longe.
  const rockMat = M.lambert(0x6a5a8a, 'rock', { repeat: 2, side: THREE.DoubleSide, emissive: CAVE_SLOPE_GLOW, fog: false });
  g.add(mesh(new THREE.SphereGeometry(2.2, 10, 6, Math.PI / 2 + gap / 2, 2 * Math.PI - gap, 0, Math.PI / 2), rockMat, 0, TOP_Y, -0.5));
  const palette = [0x4ee8ff, 0xff5ad8, 0x7bff9a, 0xb48aff];
  const crystals = [];
  const spots = [[-0.7, -0.9], [0.8, -1.1], [0.0, -1.7], [-0.3, -0.2], [-1.9, 1.0], [1.9, 0.9], [-1.4, 2.0], [1.3, 2.2], [2.5, -0.2], [-2.5, -0.1]];
  spots.forEach(([x, z], i) => {
    const c = crystal(M, palette[i % palette.length], { h: rng.range(0.6, 1.1) * (i < 4 ? 0.9 : 1.1), w: rng.range(0.2, 0.32) });
    c.position.set(x, TOP_Y, z);
    c.rotation.set(rng.range(-0.25, 0.25), rng.range(0, 6), rng.range(-0.25, 0.25));
    g.add(c); crystals.push({ c, i });
  });
  // v2 (item 9): cristal flutuante mais baixo, dentro do raio da ilha e so com a caverna em cena.
  const floater = crystal(M, 0x7be8ff, { h: 0.9, w: 0.4 });
  floater.userData.update = (t) => { floater.position.set(0, TOP_Y + 2.5 + 0.2 * Math.sin(cycles(t, 2)), -0.5); floater.rotation.y = cycles(t, 3); };
  g.add(floater);
  const glow = new THREE.PointLight(0x8a7aff, CAVE_LIGHT, 8, 1.2);
  glow.position.set(0, TOP_Y + 1.2, 0.4);
  g.add(glow);
  const sparks = particles(rng, { count: 18, color: 0xc8f4ff, size: 0.1, box: [4.5, 3.2, 4.5], dir: 1, cyclesPerLoop: 2, spread: 0.3, fog: false });
  sparks.position.y = TOP_Y;
  g.add(sparks);
  const glowMats = [base.userData.rockMat, rockMat];
  return finish(g, (t, env, focus) => {
    crystals.forEach(({ c, i }) => { c.userData.mat.emissiveIntensity = 0.65 + 0.35 * Math.sin(cycles(t, 2 + (i % 3)) + i); });
    floater.userData.mat.emissiveIntensity = 0.7 + 0.3 * Math.sin(cycles(t, 4));
    floater.scale.setScalar(Math.max(1e-3, focus));
    floater.visible = focus > 0.01;
    glow.intensity = CAVE_LIGHT * (0.85 + 0.15 * Math.sin(cycles(t, 3)));
    slopeGlow(glowMats, env);
  });
}

function buildVolcano(M, rng) {
  const g = new THREE.Group();
  const base = island(M, { top: 0x3c3238, topTex: 'rock', rock: 0x4a3c3a, glow: VOLCANO_SLOPE_GLOW });
  g.add(base);
  const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff6a20, fog: false });
  const cone = M.lambert(0x5a4a48, 'rock', { repeat: 2, emissive: VOLCANO_SLOPE_GLOW });
  g.add(mesh(new THREE.CylinderGeometry(0.75, 2.5, 3.0, 8), cone, 0, TOP_Y + 1.5, -0.3));
  g.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 8), lavaMat, 0, TOP_Y + 3.0, -0.3));
  [0.3, -0.5, 1.2].forEach((a, i) => {
    const s = mesh(new THREE.BoxGeometry(0.18, 2.4 - i * 0.3, 0.1), lavaMat, Math.sin(a) * 1.35, TOP_Y + 1.7 - i * 0.1, -0.3 + Math.cos(a) * 1.35);
    s.rotation.set(0.5 * Math.cos(a), a, -0.5 * Math.sin(a) * 0);
    s.lookAt(0, TOP_Y + 3.0, -0.3); s.rotateX(Math.PI / 2);
    g.add(s);
  });
  g.add(flatDisc(lavaMat, 0.7, -1.7, 1.6, TOP_Y + 0.03));
  const stones = M.lambert(0x2a2224, 'rock');
  scatter(rng, 4, 1.8, 3.0, [{ x: -1.7, z: 1.6, r: 0.9 }], 1.2).forEach((p) => {
    const dead = new THREE.Group();
    dead.add(mesh(new THREE.CylinderGeometry(0.05, 0.1, 1.1, 5), stones, 0, 0.55, 0));
    dead.add(mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 4), stones, 0.18, 0.9, 0).rotateZ(-0.7));
    dead.position.set(p.x, TOP_Y, p.z);
    g.add(dead);
  });
  const sm = smoke({ color: 0x8a8690, count: 9, rise: 3.6, size: 0.42, cyclesPerLoop: 2 });
  sm.position.set(0, TOP_Y + 3.1, -0.3);
  g.add(sm);
  const embers = particles(rng, { count: 24, color: 0xffa040, size: 0.12, box: [1.4, 3.4, 1.4], dir: 1, cyclesPerLoop: 3, spread: 0.5, fog: false });
  embers.position.set(0, TOP_Y + 3.0, -0.3);
  g.add(embers);
  const glow = new THREE.PointLight(0xff6a20, VOLCANO_LIGHT, 9, 1.0);
  glow.position.set(0, TOP_Y + 3.4, 0.6);
  g.add(glow);
  const glowMats = [base.userData.rockMat, cone];
  return finish(g, (t, env) => {
    // v3: a lava piscava por HSL com luminosidade ate 0.63, o que a desbotava para rosa;
    // agora oscila so entre laranja fundo e amarelo, sempre saturada.
    const flick = 0.5 + 0.3 * Math.sin(cycles(t, 7)) + 0.2 * Math.sin(cycles(t, 11));
    lavaMat.color.copy(LAVA_DEEP).lerp(LAVA_HOT, clamp01(flick));
    glow.intensity = VOLCANO_LIGHT * (0.7 + 0.3 * env.night + 0.1 * Math.sin(cycles(t, 6)));
    slopeGlow(glowMats, env);
  });
}

/** Ordem do video: o ceu avanca de amanhecer a noite junto com esta lista. */
export function buildWorlds(M, rng) {
  return [buildForest, buildDesert, buildSnow, buildSeaside, buildCave, buildVolcano].map((fn) => fn(M, rng));
}
