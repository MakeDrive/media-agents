/**
 * Camadas do meio e da frente do "Parallax 16-bit": colinas com pinheiros,
 * dunas com cactos, colinas nevadas, predios neon com janelas (camada media);
 * chao, trilho com dormentes e postes com fios (camada do trilho); arbustos,
 * pedras, montes de neve, cerca e postes altos que cruzam na frente do trem
 * (primeiro plano).
 *
 * Fluxo de dados: scene.js chama `drawMid`, depois `drawTrack` (antes do trem)
 * e `drawFront` (depois do trem). Cada camada usa deslocamento inteiro
 * `layerOffset`, coordenada de mundo u = (x + deslocamento) mod PERIOD e
 * `biomeAt` com a propria velocidade: nas camadas rapidas o bioma fica preso
 * ao chao (geografia), e o conteudo e periodico no PERIOD (laco sem emenda).
 */

import { FRONT_Y, H, MID_BASE_Y, PERIOD, RAIL_Y, SEED, SPEED, W, cycles, layerOffset } from './config.js';
import { PALETTES, biomeAt } from './biomes.js';
import { bayer, hash, makeRidge, mod, rgb } from './pixel.js';

const RAIL = rgb('#d0d0dc');
const RAIL_SHADE = rgb('#6a6a7a');
const SLEEPER = rgb('#5a3a26');
const POLE = rgb('#3a2a22');
const WIRE = rgb('#2a2a30');
const LAMP_GLOW = rgb('#3cf0ff');
const POLE_TOP_Y = RAIL_Y - 46;

const midRidge = makeRidge(PERIOD.mid, SEED + 21);
const frontRidge = makeRidge(PERIOD.front, SEED + 31, [[7, 1], [19, 0.5], [41, 0.3]]);

/** Celulas com numero inteiro no periodo (laco exato). */
function cellOf(u, period, approx) {
  const count = Math.max(1, Math.round(period / approx));
  const size = period / count;
  const c = Math.floor(u / size);
  return { c: mod(c, count), start: c * size, size };
}

/** Pinheiro em camadas: meia largura cresce para baixo com "dentes" a cada 5 px. */
function pineHalfWidth(dy) {
  return Math.floor(dy * 0.42) - ((dy % 5) < 2 ? 1 : 0);
}

function midForestSnow(biome, pal, u, y) {
  const snow = biome === 'snow';
  const hillY = MID_BASE_Y - 12 - Math.round(7 * midRidge(u));
  const { c, start, size } = cellOf(u, PERIOD.mid, 11);
  const cx = Math.round(start + size * (0.3 + 0.4 * hash(c, 1, SEED)));
  const treeTop = hillY - 16 - Math.floor(hash(c, 2, SEED) * 16);
  const dy = y - treeTop;
  if (dy >= 0 && y < hillY + 2 && Math.abs(u - cx) <= pineHalfWidth(dy)) {
    if (snow) return (dy % 5) < 2 ? pal.mid[1] : pal.mid[0];
    return u < cx ? pal.mid[2] : pal.mid[0];
  }
  if (y >= hillY) return snow ? (y - hillY < 3 ? pal.mid[1] : pal.mid[2]) : pal.mid[1];
  return null;
}

function midDesert(pal, u, y) {
  const duneY = MID_BASE_Y - 10 - Math.round(9 * midRidge(u));
  const { c, start, size } = cellOf(u, PERIOD.mid, 45);
  if (hash(c, 3, SEED) > 0.35) {
    const cx = Math.round(start + size * 0.5);
    const top = duneY - 14 - Math.floor(hash(c, 4, SEED) * 9);
    const arm = top + 5 + Math.floor(hash(c, 5, SEED) * 3);
    const trunk = Math.abs(u - cx) <= 1 && y >= top && y < duneY;
    const armL = (u === cx - 3 && y >= arm - 4 && y <= arm) || (u >= cx - 3 && u < cx && y === arm);
    const armR = (u === cx + 3 && y >= arm - 2 && y <= arm + 2) || (u > cx && u <= cx + 3 && y === arm + 2);
    if (trunk || armL || armR) return pal.mid[2];
  }
  if (y < duneY) return null;
  return midRidge(u + 1) > midRidge(u) ? pal.mid[0] : pal.mid[1]; // encosta iluminada x sombra
}

function midNeon(pal, u, y, t) {
  const { c, start, size } = cellOf(u, PERIOD.mid, 20);
  const gap = 1 + Math.floor(hash(c, 6, SEED) * 3);
  const local = u - start;
  const top = MID_BASE_Y - 26 - Math.floor(hash(c, 7, SEED) * 62);
  if (y >= MID_BASE_Y) return pal.mid[0];
  if (local < gap || y < top) {
    const antenna = Math.abs(local - size / 2) < 0.5 && y >= top - 6 && y < top;
    if (antenna) return y === top - 6 && Math.sin(cycles(t, 12) + c) > 0 ? pal.mid[3] : pal.mid[4];
    return null;
  }
  if (hash(c, 8, SEED) > 0.6 && Math.floor(local) === gap) return hash(c, 9, SEED) > 0.5 ? pal.mid[3] : pal.mid[2]; // faixa neon
  const wx = Math.floor(local - gap) % 4;
  const wy = (y - top) % 5;
  if (y > top + 2 && wx >= 1 && wx <= 2 && wy >= 2 && wy <= 3) {
    const k = hash(Math.floor(u / 4), Math.floor(y / 5), SEED + c);
    if (k > 0.45) return k > 0.9 ? pal.mid[2] : pal.mid[1];
  }
  return (c & 1) ? pal.mid[0] : pal.mid[4];
}

/** Camada media (30 px/s). */
export function drawMid(frame, t) {
  const off = layerOffset('mid', t);
  for (let x = 0; x < W; x++) {
    const u = mod(x + off, PERIOD.mid);
    for (let y = 120; y < RAIL_Y; y++) {
      const biome = biomeAt(x, y, t, SPEED.mid);
      const pal = PALETTES[biome];
      let color;
      if (biome === 'desert') color = midDesert(pal, u, y);
      else if (biome === 'neon') color = midNeon(pal, u, y, t);
      else color = midForestSnow(biome, pal, u, y);
      if (color !== null) frame.data[y * W + x] = color;
    }
  }
}

/** Poste de telegrafo (ou poste de luz neon) com fio em catenaria ate o proximo. */
function polePixel(biome, u, y) {
  const { c, start, size } = cellOf(u, PERIOD.track, 90);
  const px = Math.round(start + 6);
  if (u === px && y >= POLE_TOP_Y && y < RAIL_Y) return POLE;
  if (biome === 'neon') {
    if (y === POLE_TOP_Y && u > px && u <= px + 4) return POLE;
    if (y === POLE_TOP_Y + 1 && u >= px + 3 && u <= px + 5) return LAMP_GLOW;
    return null;
  }
  if (y === POLE_TOP_Y + 3 && Math.abs(u - px) <= 3) return POLE;
  const k = (u - px) / size;
  const sag = Math.round(5 * 4 * k * (1 - k));
  if (k > 0 && y === POLE_TOP_Y + 4 + sag && c >= 0) return WIRE;
  return null;
}

/** Chao, trilho, dormentes e postes (60 px/s). */
export function drawTrack(frame, t) {
  const off = layerOffset('track', t);
  for (let x = 0; x < W; x++) {
    const u = mod(x + off, PERIOD.track);
    for (let y = POLE_TOP_Y; y < FRONT_Y + 8; y++) {
      const biome = biomeAt(x, y, t, SPEED.track);
      const pal = PALETTES[biome];
      let color = null;
      if (y >= RAIL_Y + 3) {
        const stripe = Math.floor((u + (y - RAIL_Y) * 2) / 10) % 3 === 0;
        color = stripe ? pal.ground[1] : pal.ground[0];
        if (biome === 'neon' && y > RAIL_Y + 10 && hash(u, y, SEED) > 0.985) color = pal.ground[2]; // reflexos neon
      } else if (y >= RAIL_Y - 1) {
        if (y === RAIL_Y - 1) color = RAIL;
        else if (y === RAIL_Y) color = RAIL_SHADE;
        else color = u % 6 < 3 ? SLEEPER : pal.ground[2];
      } else {
        color = polePixel(biome, u, y);
      }
      if (color !== null) frame.data[y * W + x] = color;
    }
  }
}

/** Objeto alto ocasional do primeiro plano (pinheiro, poste neon, cacto) que cruza na frente do trem. */
function tallPixel(biome, pal, u, y) {
  const { c, start, size } = cellOf(u, PERIOD.front, 300);
  if (hash(c, 11, SEED) < 0.35) return null;
  const cx = Math.round(start + size * 0.5);
  const dx = Math.abs(u - cx);
  if (biome === 'forest' || biome === 'snow') {
    const top = 150 + Math.floor(hash(c, 12, SEED) * 30);
    const dy = y - top;
    if (dy < 0 || dx > Math.floor(pineHalfWidth(dy) * 0.45) + 1) return null;
    return biome === 'snow' && (dy % 9) === 0 ? pal.ground[1] : pal.front[1];
  }
  if (biome === 'neon') {
    if (dx <= 1 && y >= 180) return pal.front[1];
    if (y >= 176 && y < 180 && u >= cx - 1 && u <= cx + 7) return y === 179 && u > cx + 2 ? LAMP_GLOW : pal.front[1];
    return null;
  }
  const top = 214;
  const trunk = dx <= 2 && y >= top;
  const arm = (y >= top + 10 && y <= top + 12 && u > cx && u <= cx + 7) || (u >= cx + 5 && u <= cx + 7 && y >= top + 3 && y <= top + 12);
  return trunk || arm ? pal.front[1] : null;
}

/** Primeiro plano (120 px/s): borda irregular por bioma + objetos altos ocasionais. */
export function drawFront(frame, t) {
  const off = layerOffset('front', t);
  for (let x = 0; x < W; x++) {
    const u = mod(x + off, PERIOD.front);
    for (let y = 140; y < H; y++) {
      const biome = biomeAt(x, y, t, SPEED.front);
      const pal = PALETTES[biome];
      const bump = biome === 'desert' ? 3 * frontRidge(u) : biome === 'neon' ? 0 : 6 * frontRidge(u) + 2 * ((u * 7) % 3 === 0 ? 1 : 0);
      const edge = FRONT_Y + 6 - Math.round(bump);
      let color = tallPixel(biome, pal, u, y);
      if (color === null && biome === 'neon' && y >= FRONT_Y - 4 && y < edge) {
        color = u % 10 === 0 || y === FRONT_Y - 3 ? pal.front[0] : null; // cerca
      }
      if (color === null && y >= edge) color = (y - edge) < 2 && bayer(u, y) < 0.5 ? pal.front[0] : pal.front[1];
      if (color !== null) frame.data[y * W + x] = color;
    }
  }
}
