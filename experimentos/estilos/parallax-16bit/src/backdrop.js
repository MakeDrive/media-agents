/**
 * Fundo do "Parallax 16-bit": ceu em faixas com pontilhado, astro de cada
 * bioma (sol, sol baixo do deserto, lua), estrelas, aurora na neve, nuvens e a
 * camada distante (serra azul, mesas do deserto, picos nevados, skyline neon).
 *
 * Fluxo de dados: scene.js chama `drawSky(frame, t)` e depois
 * `drawFar(frame, t)`. O ceu escolhe o bioma por `skyBiomeAt` (esmaecer
 * pontilhado no tempo); nuvens e camada distante usam `biomeAt` com a
 * velocidade da camada e deslocamento inteiro `layerOffset`, com conteudo
 * periodico no PERIOD da camada (laco sem emenda, sem sub-pixel).
 */

import { H, HORIZON_Y, PERIOD, SEED, SPEED, W, cycles, layerOffset } from './config.js';
import { PALETTES, biomeAt, skyBiomeAt } from './biomes.js';
import { bayer, hash, makeRidge, mod } from './pixel.js';

/** Astros fixos na tela: centro e raio por bioma. */
const BODIES = {
  forest: { x: 136, y: 52, r: 11 },
  desert: { x: 90, y: 150, r: 27 },
  snow: { x: 38, y: 40, r: 7 },
  neon: { x: 128, y: 50, r: 15 },
};
const STAR_LIMIT_Y = 150;
const CLOUD_CELL = 64;
const SKYLINE_CELL = 12;

const farRidge = makeRidge(PERIOD.far, SEED + 11);
const farRidgeSharp = makeRidge(PERIOD.far, SEED + 12, [[2, 1], [5, 0.45], [9, 0.18]]);

/** Divide o periodo em celulas de tamanho ~approx (numero inteiro de celulas: laco exato). */
function cells(period, approx) {
  const count = Math.max(1, Math.round(period / approx));
  return { count, size: period / count };
}

/** Cor do degrade em faixas: pontilhado so no fim de cada faixa (cara de 16 bits). */
function bandColor(colors, y, x) {
  const f = (Math.min(y, HORIZON_Y - 1) / HORIZON_Y) * (colors.length - 1);
  const i = Math.floor(f);
  const frac = (f - i - 0.55) / 0.45;
  return frac > bayer(x, y) && i + 1 < colors.length ? colors[i + 1] : colors[i];
}

/** Pixel do astro do bioma (ou null). Lua neon tem crateras; sol do deserto tem halo largo. */
function bodyPixel(biome, pal, x, y) {
  const b = BODIES[biome];
  const d = Math.hypot(x - b.x, y - b.y);
  if (d <= b.r) {
    if (biome === 'neon' && (Math.hypot(x - b.x + 5, y - b.y + 3) < 3 || Math.hypot(x - b.x - 4, y - b.y - 5) < 2.5)) return pal.sky[4];
    return pal.sun;
  }
  const halo = biome === 'desert' ? 9 : 4;
  if (d <= b.r + halo && bayer(x, y) < 0.5 * (1 - (d - b.r) / halo)) return pal.sun;
  return null;
}

function starPixel(x, y, t) {
  if (y > STAR_LIMIT_Y || hash(x, y, SEED) < 0.988) return false;
  const k = 1 + Math.floor(hash(y, x, SEED + 5) * 3); // 1..3 ciclos inteiros
  return Math.sin(cycles(t, k) + hash(x, y, 77) * 6.28) > -0.3;
}

/** Aurora da neve: cortina ondulante em duas cores, pontilhada. */
function auroraPixel(pal, x, y, t) {
  const yc = 62 + 12 * Math.sin((2 * Math.PI * x) / W + cycles(t, 1)) + 5 * Math.sin((2 * Math.PI * x) / 45 + cycles(t, 3));
  let k = 1 - Math.abs(y - yc) / 20;
  if (k <= 0) return null;
  k *= 0.55 + 0.45 * Math.sin(x * 0.55 + cycles(t, 2));
  if (k < bayer(x, y) * 0.9) return null;
  return k > 0.55 ? pal.aurora[0] : pal.aurora[1];
}

/** Nuvem: 3 elipses por celula; achatada no deserto, pesada na neve. */
function cloudPixel(biome, pal, u, y) {
  const { count, size } = cells(PERIOD.clouds, CLOUD_CELL);
  const c0 = Math.floor(u / size);
  for (let dc = -1; dc <= 1; dc++) {
    const c = mod(c0 + dc, count);
    if (hash(c, 1, SEED) < 0.25) continue;
    const cx = (c0 + dc) * size + size * (0.2 + 0.5 * hash(c, 2, SEED));
    const cy = 24 + Math.floor(hash(c, 3, SEED) * 70);
    const flat = biome === 'desert' ? 0.45 : biome === 'snow' ? 1.25 : 1;
    for (let e = 0; e < 3; e++) {
      const ex = cx + (e - 1) * 9;
      const rx = 9 + 6 * hash(c, 10 + e, SEED);
      const ry = (4 + 4 * hash(c, 20 + e, SEED)) * flat;
      const ey = cy + (e === 1 ? -ry * 0.5 : 0);
      const q = ((u - ex) / rx) ** 2 + ((y - ey) / ry) ** 2;
      if (q <= 1) return y > ey + ry * 0.35 ? pal.cloud[1] : pal.cloud[0];
    }
  }
  return null;
}

/** Ceu completo (degrade, astro, estrelas, aurora, nuvens) ate a linha do horizonte e abaixo. */
export function drawSky(frame, t) {
  const offClouds = layerOffset('clouds', t);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const biome = skyBiomeAt(x, y, t);
      const pal = PALETTES[biome];
      let color = bandColor(pal.sky, y, x);
      if ((biome === 'neon' || biome === 'snow') && starPixel(x, y, t)) color = pal.sun;
      if (biome === 'snow') color = auroraPixel(pal, x, y, t) ?? color;
      color = bodyPixel(biome, pal, x, y) ?? color;
      const cloudBiome = biomeAt(x, y, t, SPEED.clouds);
      if (cloudBiome === biome) color = cloudPixel(biome, pal, mod(x + offClouds, PERIOD.clouds), y) ?? color;
      frame.data[y * W + x] = color;
    }
  }
}

/** Altura (px acima do horizonte) e cor da camada distante para o bioma na coluna u. */
function farPixel(biome, pal, u, y) {
  const top = (h) => HORIZON_Y - Math.round(h);
  if (biome === 'forest') {
    const ty = top(40 + 20 * farRidge(u));
    if (y < ty) return null;
    return y - ty < 2 || bayer(u, y) > (y - ty) / 30 ? pal.far[0] : pal.far[1];
  }
  if (biome === 'desert') {
    const ty = top(18 + Math.floor((farRidge(u) + 1) * 2.2) * 13); // mesas em degraus
    if (y < ty) return null;
    return (y - ty) % 7 === 3 || y - ty < 2 ? pal.far[1] : pal.far[0];
  }
  if (biome === 'snow') {
    const ty = top(30 + 42 * (1 - Math.abs(farRidgeSharp(u))));
    if (y < ty) return null;
    const cap = y - ty < 10 + 4 * farRidge(u * 3);
    return cap || (bayer(u, y) < 0.3 && y - ty < 16) ? pal.far[0] : pal.far[1];
  }
  const { size } = cells(PERIOD.far, SKYLINE_CELL);
  const c = Math.floor(u / size);
  const ty = top(26 + hash(c, 4, SEED) * 52);
  if (y < ty) return null;
  const lit = (u % 3 === 1) && ((y - ty) % 4 === 2) && hash(Math.floor(u), y, SEED + 9) > 0.7;
  return lit ? PALETTES.neon.mid[3] : pal.far[(c & 1)];
}

/** Camada distante (velocidade lenta, troca de bioma pela frente pontilhada). */
export function drawFar(frame, t) {
  const off = layerOffset('far', t);
  for (let x = 0; x < W; x++) {
    const u = mod(x + off, PERIOD.far);
    for (let y = 60; y < H; y++) {
      const biome = biomeAt(x, y, t, SPEED.far);
      const color = farPixel(biome, PALETTES[biome], u, y);
      if (color !== null) frame.data[y * W + x] = color;
    }
  }
}
