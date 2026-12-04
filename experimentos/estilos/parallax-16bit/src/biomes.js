/**
 * Biomas do "Parallax 16-bit": paleta pequena de cada um (floresta, deserto,
 * neve, cidade neon) e a linha do tempo circular que decide qual bioma cada
 * pixel de cada camada mostra.
 *
 * Fluxo de dados: as camadas (backdrop.js, landscape.js, weather.js, train.js)
 * chamam `biomeAt(x, y, t, speed)` para saber o bioma do pixel e leem as cores
 * em `PALETTES[bioma]`. A troca de bioma e uma "frente" que atravessa a tela
 * da direita para a esquerda na velocidade da camada (no minimo
 * MIN_WIPE_SPEED), com borda pontilhada (Bayer): em camadas rapidas isso e
 * geografia de verdade (o bioma fica preso ao chao que passa). O ceu usa
 * `skyBiomeAt`, um esmaecer pontilhado no tempo. A linha do tempo e modulo
 * DURATION: depois da cidade neon volta a floresta sem emenda.
 */

import { BIOMES, BIOME_SPAN, BLEND_SECONDS, DURATION, MIN_WIPE_SPEED, SKY_BLEND_SECONDS, W } from './config.js';
import { bayer, mod, rgb } from './pixel.js';

const pal = (list) => list.map(rgb);

/** Paletas por bioma (8 a 12 cores cada). Ceu: do topo ao horizonte. */
export const PALETTES = {
  forest: {
    sky: pal(['#2a4b9b', '#3d6cc4', '#5b93dc', '#8cbfee', '#c8e8f6']),
    far: pal(['#7c9fd0', '#6587bd']), mid: pal(['#2f7d3d', '#1f5a2e', '#4a9a48']),
    ground: pal(['#5aa83c', '#3f8a2f', '#7a5a34']), front: pal(['#163d22', '#0f2a17']),
    sun: rgb('#fff6c8'), cloud: pal(['#ffffff', '#d6e6f6']),
  },
  desert: {
    sky: pal(['#3a72c0', '#6aa2dc', '#a8cce8', '#f2dca2', '#f8c27a']),
    far: pal(['#c8703c', '#9c4c2a']), mid: pal(['#e6b25e', '#cf9346', '#4e8a3a']),
    ground: pal(['#e2b462', '#c8963e', '#9a6a30']), front: pal(['#7a4a22', '#5a3416']),
    sun: rgb('#fff2b0'), cloud: pal(['#fff4e0', '#f2d6b0']),
  },
  snow: {
    sky: pal(['#121838', '#20305c', '#36508a', '#6a7cb4', '#a8b6dc']),
    far: pal(['#e6edf8', '#9aa8cc']), mid: pal(['#24465a', '#f2f6fc', '#183444']),
    ground: pal(['#e2eaf6', '#b6c4dc', '#8a9abc']), front: pal(['#5a6a92', '#3e4c72']),
    sun: rgb('#f4f8ff'), cloud: pal(['#c4cce4', '#8a96bc']),
    aurora: pal(['#3cf0a0', '#2ab4c8']),
  },
  neon: {
    sky: pal(['#08051a', '#160a32', '#28104e', '#441868', '#6c2478']),
    far: pal(['#2a1248', '#3a1a5c']), mid: pal(['#1a0c30', '#ffd84a', '#3cf0ff', '#ff4ab4', '#241040']),
    ground: pal(['#2a2238', '#1c1628', '#ff4ab4']), front: pal(['#1e1430', '#0e0a18']),
    sun: rgb('#f6f0ff'), cloud: pal(['#3a2058', '#2a1644']),
  },
};

/** Indice do bioma no instante de linha do tempo te (t = 0 e o meio da floresta). */
function biomeIndex(te) {
  return Math.floor(mod(te + BIOME_SPAN / 2, DURATION) / BIOME_SPAN) % BIOMES.length;
}

/** Bioma do pixel (x, y) de uma camada que anda a `speed` px/s. */
export function biomeAt(x, y, t, speed) {
  const wipe = Math.max(speed, MIN_WIPE_SPEED);
  const te = t + (x - W / 2) / wipe + (bayer(x, y) - 0.5) * BLEND_SECONDS;
  return BIOMES[biomeIndex(te)];
}

/** Bioma do ceu no pixel (x, y): esmaecer pontilhado no tempo, sem frente vertical. */
export function skyBiomeAt(x, y, t) {
  return BIOMES[biomeIndex(t + (bayer(x, y) - 0.5) * SKY_BLEND_SECONDS)];
}
