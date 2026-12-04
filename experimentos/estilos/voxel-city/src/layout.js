/**
 * Planta do "Voxel City" (so dados, sem three.js): tipo de cada lote do
 * diorama, lista de predios e os circuitos fechados por onde andam carros e
 * pessoas.
 *
 * Fluxo de dados: city.js le `buildLayout(rng)` para erguer chao, predios,
 * parque, rio e ponte; traffic.js usa `loopPath` para mover carros (anel
 * viario) e pessoas (trilha do parque). Lote (ix, iz) tem centro em
 * `tileCenter(ix, iz)`. A planta e fixa por semente: mesma semente, mesma cidade.
 *
 * Mapa (z cresce para perto da camera): anel viario nas colunas x=2/9 e linhas
 * z=2/21; rio nas linhas z=11..12 (pontes onde as colunas da avenida cruzam);
 * parque dentro do anel ao sul do rio; centro alto ao norte; predios em volta.
 */

import { GRID_X, GRID_Z } from './config.js';

const ROAD_COLS = [2, 9];
const ROAD_ROWS = [2, 21];
export const RIVER_ROWS = [11, 12];
const PARK = { x0: 3, x1: 8, z0: 13, z1: 20 };
const POND = { x0: 5, x1: 6, z0: 16, z1: 17 };
const PROMENADE_ROWS = [10, 13];

/** Centro em mundo do lote (ix, iz); o diorama fica centrado na origem. */
export function tileCenter(ix, iz) {
  return { x: ix - GRID_X / 2 + 0.5, z: iz - GRID_Z / 2 + 0.5 };
}

const inRange = (v, a, b) => v >= a && v <= b;

/** Tipo do lote: road, bridge, water, path, park, pond, plaza ou lot. */
export function tileType(ix, iz) {
  const onRoadCol = ROAD_COLS.includes(ix) && inRange(iz, ROAD_ROWS[0], ROAD_ROWS[1]);
  const onRoadRow = ROAD_ROWS.includes(iz) && inRange(ix, ROAD_COLS[0], ROAD_COLS[1]);
  if (RIVER_ROWS.includes(iz)) return onRoadCol ? 'bridge' : 'water';
  if (onRoadCol || onRoadRow) return 'road';
  if (inRange(ix, PARK.x0, PARK.x1) && inRange(iz, PARK.z0, PARK.z1)) {
    if (inRange(ix, POND.x0, POND.x1) && inRange(iz, POND.z0, POND.z1)) return 'pond';
    const border = ix === PARK.x0 || ix === PARK.x1 || iz === PARK.z0 || iz === PARK.z1;
    return border ? 'path' : 'park';
  }
  if (PROMENADE_ROWS.includes(iz)) return 'plaza';
  return 'lot';
}

const FACADES = [0xe8dcc0, 0xd98c6a, 0xc9ccd1, 0x8fb8b0, 0xf0b6a0, 0xb7a6d6, 0xe6c86e, 0x9fb7d9];

/** Agrupa lotes livres em predios 1x1, 2x1 ou 2x2 com alturas por zona (fundo e centro mais altos). */
function placeBuildings(rng) {
  const used = new Set();
  const free = (ix, iz) => ix < GRID_X && iz < GRID_Z && tileType(ix, iz) === 'lot' && !used.has(`${ix},${iz}`);
  const buildings = [];
  for (let iz = 0; iz < GRID_Z; iz++) {
    for (let ix = 0; ix < GRID_X; ix++) {
      if (!free(ix, iz)) continue;
      let w = 1;
      let d = 1;
      const r = rng();
      if (r < 0.3 && free(ix + 1, iz) && free(ix, iz + 1) && free(ix + 1, iz + 1)) { w = 2; d = 2; } else if (r < 0.55 && free(ix + 1, iz)) { w = 2; }
      for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) used.add(`${ix + a},${iz + b}`);
      const downtown = inRange(ix, 3, 8) && inRange(iz, 3, 9);
      const back = Math.round((1 - iz / GRID_Z) * 5);
      const floors = 1 + Math.floor(rng() * 4) + Math.round(back * 0.8) + (downtown ? 3 : 0) + (w * d === 4 ? 1 : 0);
      buildings.push({ ix, iz, w, d, floors, color: FACADES[Math.floor(rng() * FACADES.length)], antenna: floors >= 8 && rng() < 0.7 });
    }
  }
  return buildings;
}

/** Circuito fechado retangular por centros de lotes; `pointAt(s)` da posicao e rumo. */
export function loopPath(cornersTiles, inset = 0) {
  const pts = cornersTiles.map(([ix, iz]) => tileCenter(ix, iz));
  const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const cz = pts.reduce((a, p) => a + p.z, 0) / pts.length;
  const shrunk = pts.map((p) => ({ x: p.x - Math.sign(p.x - cx) * inset, z: p.z - Math.sign(p.z - cz) * inset }));
  const segs = shrunk.map((p, i) => {
    const q = shrunk[(i + 1) % shrunk.length];
    return { p, q, len: Math.hypot(q.x - p.x, q.z - p.z) };
  });
  const length = segs.reduce((a, s) => a + s.len, 0);
  function pointAt(s) {
    let rest = ((s % length) + length) % length;
    for (const seg of segs) {
      if (rest <= seg.len) {
        const k = rest / seg.len;
        return { x: seg.p.x + (seg.q.x - seg.p.x) * k, z: seg.p.z + (seg.q.z - seg.p.z) * k, heading: Math.atan2(seg.q.x - seg.p.x, seg.q.z - seg.p.z) };
      }
      rest -= seg.len;
    }
    return { x: shrunk[0].x, z: shrunk[0].z, heading: 0 };
  }
  return { length, pointAt };
}

/** Planta completa: tipos dos lotes, predios e circuitos de carros e pessoas. */
export function buildLayout(rng) {
  const roadCorners = [[ROAD_COLS[0], ROAD_ROWS[0]], [ROAD_COLS[1], ROAD_ROWS[0]], [ROAD_COLS[1], ROAD_ROWS[1]], [ROAD_COLS[0], ROAD_ROWS[1]]];
  const parkCorners = [[PARK.x0, PARK.z0], [PARK.x1, PARK.z0], [PARK.x1, PARK.z1], [PARK.x0, PARK.z1]];
  return {
    buildings: placeBuildings(rng),
    // Duas faixas: horario por fora, anti-horario por dentro (mao dupla).
    outerLane: loopPath(roadCorners, -0.2),
    innerLane: loopPath(roadCorners, 0.2),
    parkTrail: loopPath(parkCorners, 0),
    riverRows: RIVER_ROWS,
  };
}
