/**
 * Cidade estatica do "Voxel City": bloco de terra da maquete, chao por tipo de
 * lote, rio e lago com brilho na agua, ponte, predios com terraco, arvores,
 * postes e as janelas que acendem a noite.
 *
 * Fluxo de dados: scene.js chama `createCity(layout, rng)` uma vez (geometria
 * em VoxelBatch -> InstancedMesh) e, a cada quadro, `updateCity(city, t, light)`
 * com o estado de luz de sky.js (`night` 0..1): recolore janelas (cada uma
 * acende num limiar sorteado), cabecas dos postes, halo no chao, luz de
 * antena (pisca com ciclos inteiros) e a agua (ondulacao periodica no laco).
 */

import * as THREE from 'three';
import { BASE_DEPTH, FLOOR_HEIGHT, GRID_X, GRID_Z, cycles } from './config.js';
import { tileCenter, tileType, loopPath } from './layout.js';
import { VoxelBatch, createDynamicBoxes, placeBox } from './voxels.js';

const GROUND_COLORS = { road: 0x4b4e57, bridge: 0x8a7f74, path: 0xdcc79a, park: 0x6fb44a, plaza: 0xc4bcae, lot: 0xa8a8a4 };
const WATER_DAY = new THREE.Color(0x3fa2d8);
const WATER_NIGHT = new THREE.Color(0x2c4f8c);
const WINDOW_DAY = new THREE.Color(0x9bb7cf);
const WINDOW_DARK = new THREE.Color(0x1a2233);
const WINDOW_LIT = new THREE.Color(0xffd47a);
const LAMP_OFF = new THREE.Color(0x777770);
const LAMP_ON = new THREE.Color(0xfff2b0);
const GLOW_ON = new THREE.Color(0x9a7a38);
const BUILDING_INSET = 0.08;
const LAMP_COUNT = 16;
const ANTENNA_BLINK_CYCLES = 24;

const tmp = new THREE.Color();

/** Bloco de terra em camadas com pedras salientes nas faces visiveis (efeito maquete). */
function addBase(batch, rng) {
  batch.add(0, -0.55, 0, GRID_X, 0.35, GRID_Z, 0x7a5636);
  batch.add(0, -BASE_DEPTH, 0, GRID_X, BASE_DEPTH - 0.55, GRID_Z, 0x5d5762);
  for (let i = 0; i < 70; i++) {
    const onX = rng() < 0.4;
    const along = rng();
    const y = -BASE_DEPTH + rng() * (BASE_DEPTH - 0.7);
    const s = 0.15 + rng() * 0.25;
    const c = rng() < 0.5 ? 0x4c4752 : 0x6e6873;
    if (onX) batch.add(GRID_X / 2, y, -GRID_Z / 2 + along * GRID_Z, s, s, s * 1.6, c);
    else batch.add(-GRID_X / 2 + along * GRID_X, y, GRID_Z / 2, s * 1.6, s, s, c);
  }
}

/** Arvore voxel: tronco e copa em um ou dois cubos. */
function addTree(batch, x, z, rng) {
  const greens = [0x3f8f3a, 0x4fa83f, 0x2f7a3a, 0x6cbf4c];
  const h = 0.18 + rng() * 0.15;
  batch.add(x, 0, z, 0.08, h, 0.08, 0x6b4a2b);
  const s = 0.3 + rng() * 0.18;
  batch.add(x, h, z, s, s, s, greens[Math.floor(rng() * greens.length)]);
  if (rng() < 0.5) batch.add(x, h + s, z, s * 0.6, s * 0.6, s * 0.6, greens[Math.floor(rng() * greens.length)]);
}

/** Chao de cada lote (agua vai para a malha dinamica), faixas da rua, ponte e arvores. */
function addGround(batch, water, rng) {
  for (let iz = 0; iz < GRID_Z; iz++) {
    for (let ix = 0; ix < GRID_X; ix++) {
      const type = tileType(ix, iz);
      const { x, z } = tileCenter(ix, iz);
      if (type === 'water' || type === 'pond') {
        water.push({ x, z, ix, iz });
        batch.add(x, -0.55, z, 1, 0.3, 1, 0x2a4a5e); // leito
        continue;
      }
      if (type === 'bridge') {
        batch.add(x, 0.02, z, 1, 0.12, 1, GROUND_COLORS.bridge);
        batch.add(x - 0.46, 0.14, z, 0.06, 0.12, 1, 0xe0d6c8);
        batch.add(x + 0.46, 0.14, z, 0.06, 0.12, 1, 0xe0d6c8);
        batch.add(x, -0.55, z, 0.2, 0.57, 0.2, 0x8a7f74); // pilar
        continue;
      }
      const shade = type === 'park' ? (rng() - 0.5) * 0.08 : 0;
      batch.add(x, -0.2, z, 1, 0.2, 1, tmp.setHex(GROUND_COLORS[type]).offsetHSL(0, 0, shade).getHex());
      if (type === 'road') addRoadMarks(batch, ix, iz, x, z);
      if (type === 'park') for (let k = 0, n = 1 + Math.floor(rng() * 2); k < n; k++) addTree(batch, x + (rng() - 0.5) * 0.6, z + (rng() - 0.5) * 0.6, rng);
      if (type === 'plaza' && (ix + iz) % 2 === 0) addTree(batch, x, z, rng);
    }
  }
}

/** Faixa central tracejada no sentido da rua (nada nos cruzamentos). */
function addRoadMarks(batch, ix, iz, x, z) {
  const vertical = tileType(ix, iz - 1) !== 'lot' && tileType(ix, iz + 1) !== 'lot' && ['road', 'bridge'].includes(tileType(ix, iz - 1)) && ['road', 'bridge'].includes(tileType(ix, iz + 1));
  const horizontal = tileType(ix - 1, iz) === 'road' && tileType(ix + 1, iz) === 'road';
  if (vertical && !horizontal) batch.add(x, 0, z, 0.05, 0.015, 0.4, 0xf2efe4);
  if (horizontal && !vertical) batch.add(x, 0, z, 0.4, 0.015, 0.05, 0xf2efe4);
}

/** Predios: corpo, beiral do terraco, maquinas no teto e antena; devolve as janelas. */
function addBuildings(batch, buildings, rng) {
  const windows = [];
  const antennas = [];
  for (const b of buildings) {
    const c0 = tileCenter(b.ix, b.iz);
    const cx = c0.x + (b.w - 1) / 2;
    const cz = c0.z + (b.d - 1) / 2;
    const sx = b.w - 2 * BUILDING_INSET;
    const sz = b.d - 2 * BUILDING_INSET;
    const h = b.floors * FLOOR_HEIGHT;
    batch.add(cx, 0, cz, sx, h, sz, b.color);
    batch.add(cx, h, cz, sx + 0.06, 0.07, sz + 0.06, tmp.setHex(b.color).offsetHSL(0, 0, -0.18).getHex());
    if (rng() < 0.7) batch.add(cx + (rng() - 0.5) * sx * 0.5, h + 0.07, cz + (rng() - 0.5) * sz * 0.5, 0.22, 0.14, 0.18, 0xd8d8d8);
    if (b.antenna) {
      batch.add(cx, h + 0.07, cz, 0.04, 0.6, 0.04, 0x9a9a9a);
      antennas.push({ x: cx, y: h + 0.67, z: cz });
    }
    for (let f = 0; f < b.floors; f++) {
      const y = f * FLOOR_HEIGHT + FLOOR_HEIGHT * 0.32;
      for (let k = 0; k < b.w * 2; k++) windows.push({ x: cx - sx / 2 + (k + 0.5) * (sx / (b.w * 2)), y, z: cz + sz / 2 + 0.01, sx: 0.16, sz: 0.02, on: rng() });
      for (let k = 0; k < b.d * 2; k++) windows.push({ x: cx + sx / 2 + 0.01, y, z: cz - sz / 2 + (k + 0.5) * (sz / (b.d * 2)), sx: 0.02, sz: 0.16, on: rng() });
    }
  }
  return { windows, antennas };
}

/** Monta toda a parte estatica e as malhas dinamicas (agua, janelas, postes, antenas). */
export function createCity(layout, rng) {
  const batch = new VoxelBatch();
  const water = [];
  addBase(batch, rng);
  addGround(batch, water, rng);
  const { windows, antennas } = addBuildings(batch, layout.buildings, rng);
  const lampRing = loopPath([[2, 2], [9, 2], [9, 21], [2, 21]], -0.47);
  const lamps = Array.from({ length: LAMP_COUNT }, (_, i) => lampRing.pointAt((i + 0.5) * (lampRing.length / LAMP_COUNT)));
  lamps.forEach((p) => batch.add(p.x, 0, p.z, 0.05, 0.42, 0.05, 0x3c3c44));

  const lit = new THREE.MeshLambertMaterial();
  const unlit = new THREE.MeshBasicMaterial();
  const glowMat = new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const group = new THREE.Group();
  const waterMesh = createDynamicBoxes(water.length, lit);
  waterMesh.receiveShadow = true;
  const windowMesh = createDynamicBoxes(windows.length, unlit);
  const lampHeads = createDynamicBoxes(lamps.length, unlit);
  const lampGlow = createDynamicBoxes(lamps.length, glowMat);
  const antennaLights = createDynamicBoxes(antennas.length, unlit);
  group.add(batch.build(lit), waterMesh, windowMesh, lampHeads, lampGlow, antennaLights);
  windows.forEach((w, i) => { w.threshold = 0.12 + (w.on % 0.37) * 2.1; w.dead = w.on > 0.86; });
  return { group, water, waterMesh, windows, windowMesh, lamps, lampHeads, lampGlow, antennas, antennaLights };
}

/** Recolore o que muda com o tempo/luz: agua, janelas, postes e antenas. */
export function updateCity(city, t, light) {
  const { night, ambient } = light;
  city.water.forEach((w, i) => {
    const ripple = 0.5 + 0.5 * Math.sin(cycles(t, 6) + w.ix * 1.3 + w.iz * 2.1);
    const c = tmp.copy(WATER_DAY).lerp(WATER_NIGHT, night).offsetHSL(0, 0, (ripple - 0.5) * 0.08);
    placeBox(city.waterMesh, i, w.x, -0.27, w.z, 1, 0.15, 1, 0, c);
  });
  city.windows.forEach((w, i) => {
    const on = !w.dead && night > w.threshold;
    const c = on ? tmp.copy(WINDOW_LIT) : tmp.copy(WINDOW_DAY).multiplyScalar(ambient).lerp(WINDOW_DARK, night);
    placeBox(city.windowMesh, i, w.x, w.y, w.z, w.sx, 0.2, w.sz, 0, c);
  });
  const lampOn = THREE.MathUtils.smoothstep(night, 0.25, 0.45);
  city.lamps.forEach((p, i) => {
    placeBox(city.lampHeads, i, p.x, 0.42, p.z, 0.12, 0.05, 0.12, 0, tmp.copy(LAMP_OFF).multiplyScalar(ambient).lerp(LAMP_ON, lampOn));
    placeBox(city.lampGlow, i, p.x, 0.012, p.z, 1.0, 0.005, 1.0, 0, tmp.copy(GLOW_ON).multiplyScalar(lampOn));
  });
  const blink = Math.sin(cycles(t, ANTENNA_BLINK_CYCLES)) > 0.3 ? 1 : 0.15;
  city.antennas.forEach((a, i) => placeBox(city.antennaLights, i, a.x, a.y, a.z, 0.07, 0.07, 0.07, 0, tmp.setRGB(1, 0.15, 0.1).multiplyScalar(0.35 + 0.65 * blink * Math.max(night, 0.3))));
}
