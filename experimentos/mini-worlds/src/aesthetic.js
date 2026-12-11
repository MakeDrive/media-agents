/**
 * Estetica 32 bits: texturas procedurais pixeladas, materiais com flat shading e
 * vertex snapping, e pos-processamento (posterizacao + dithering ordenado).
 *
 * Fluxo de dados: scene.js cria o renderer (sem antialiasing, 360x640) e chama
 * `createMaterials(rng)` para obter a fabrica `M` usada por props/mundos.
 * Depois de cada render, `createPresenter` copia o canvas WebGL para o canvas
 * de saida 2D, reduz as cores a uma paleta limitada com dithering Bayer (2x2) e
 * escreve o resultado; a ampliacao para 1080x1920 e feita por nearest-neighbor
 * (CSS image-rendering no navegador, ffmpeg scale=neighbor no video).
 * Todas as texturas sao desenhadas por codigo em canvas 16x16: nenhum asset externo.
 */

import * as THREE from 'three';
import { INTERNAL_W, INTERNAL_H, PALETTE_LEVELS, DITHER_STRENGTH, DITHER_MATRIX_SIZE, SNAP_GRID_FRACTION } from './config.js';
import { makeRng } from './rng.js';

const TEX_SIZE = 16;

/** Funcoes de brilho (0..1) por pixel de cada tipo de textura; r e ruido aleatorio. */
const PATTERNS = {
  plain: (x, y, r) => 0.94 + 0.06 * r,
  grass: (x, y, r) => 0.82 + 0.18 * r - ((x * 7 + y * 13) % 11 === 0 ? 0.22 : 0),
  rock: (x, y, r) => 0.7 + 0.3 * r - (y % 5 === 0 ? 0.2 : 0) - ((x + y) % 7 === 0 ? 0.1 : 0),
  sand: (x, y, r) => 0.88 + 0.12 * r - ((x + y * 3) % 9 === 0 ? 0.1 : 0),
  snow: (x, y, r) => 0.92 + 0.08 * r - ((x * 5 + y) % 13 === 0 ? 0.08 : 0),
  wood: (x, y, r) => 0.78 + 0.22 * r - (x % 4 === 0 ? 0.22 : 0),
  roof: (x, y, r) => 0.84 + 0.12 * r - (y % 4 === 0 ? 0.28 : 0) - (((x + (y >> 2) * 3) % 8) === 0 ? 0.15 : 0),
  water: (x, y, r) => 0.74 + 0.05 * r + (((x + (y >> 1) * 3) % 8) < 2 ? 0.22 : 0),
  lava: (x, y, r) => 0.7 + 0.3 * Math.abs(Math.sin(x * 0.9) * Math.cos(y * 0.7)) + 0.05 * r,
};

/** Cria uma textura 16x16 em escala de cinza (tingida depois pela cor do material). */
function makeTexture(kind, seed, repeat) {
  const rng = makeRng(seed);
  const pattern = PATTERNS[kind] || PATTERNS.plain;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEX_SIZE;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const v = Math.round(255 * Math.min(1, Math.max(0, pattern(x, y, rng()))));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter; // textura pixelada, sem mipmap
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

/** Injeta o vertex snapping (tremido de vertices do PS1) no vertex shader. */
function applySnap(material) {
  const gx = (INTERNAL_W * SNAP_GRID_FRACTION).toFixed(1);
  const gy = (INTERNAL_H * SNAP_GRID_FRACTION).toFixed(1);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       vec2 snapGrid = vec2(${gx}, ${gy});
       gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapGrid + 0.5) / snapGrid * gl_Position.w;`
    );
  };
  return material;
}

/** Fabrica de materiais com cache: mesma combinacao reaproveita o mesmo material. */
export function createMaterials(seed) {
  const cache = new Map();
  const texCache = new Map();
  const texture = (kind, repeat, unique) => {
    const key = `${kind}|${repeat}`;
    if (unique) return makeTexture(kind, seed + kind.length * 31, repeat);
    if (!texCache.has(key)) texCache.set(key, makeTexture(kind, seed + kind.length * 31, repeat));
    return texCache.get(key);
  };
  return {
    /**
     * Material Lambert com flat shading; `unique` evita compartilhar textura animada;
     * `fog: false` para elementos de ceu (nuvens distantes) que nao devem sumir na nevoa.
     */
    lambert(color, kind = 'plain', { repeat = 1, unique = false, emissive = 0x000000, side = THREE.FrontSide, opacity = 1, fog = true } = {}) {
      const key = unique ? null : `L|${color}|${kind}|${repeat}|${emissive}|${side}|${opacity}|${fog}`;
      if (key && cache.has(key)) return cache.get(key);
      const m = applySnap(new THREE.MeshLambertMaterial({
        color, map: texture(kind, repeat, unique), flatShading: true, emissive, side,
        transparent: opacity < 1, opacity, fog,
      }));
      if (key) cache.set(key, m);
      return m;
    },
    /** Material sem iluminacao (janelas, lava, luzes). Sempre unico: a cor e animada. */
    basic(color, { opacity = 1, side = THREE.FrontSide } = {}) {
      return applySnap(new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side, fog: false }));
    },
  };
}

/** Matrizes de Bayer (2x2 e 4x4) normalizadas para -0.5..0.5, para o dithering ordenado. */
const BAYER_MATRICES = {
  2: [0, 2, 3, 1].map((v) => v / 4 - 0.5 + 1 / 8),
  4: [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5 + 1 / 32),
};
/**
 * v2: Bayer 2x2 por padrao. Com a ampliacao 4x, o padrao repete a cada 8 px do video,
 * alinhado a transformada 8x8 do H.264: o ponteado sobrevive a compressao sem estourar
 * os 15 MB (o 4x4 ampliado custava ~2x mais bits no mesmo crf).
 */
const BAYER_SIZE = DITHER_MATRIX_SIZE === 4 ? 4 : 2;
const BAYER = BAYER_MATRICES[BAYER_SIZE];
const BAYER_MASK = BAYER_SIZE - 1;

/**
 * Cria a funcao que copia o canvas WebGL para o canvas de saida aplicando
 * posterizacao com dithering (paleta de PALETTE_LEVELS^3 cores).
 */
export function createPresenter(glCanvas, viewCanvas) {
  viewCanvas.width = INTERNAL_W;
  viewCanvas.height = INTERNAL_H;
  const ctx = viewCanvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  const top = PALETTE_LEVELS - 1;
  return function present() {
    ctx.drawImage(glCanvas, 0, 0, INTERNAL_W, INTERNAL_H);
    const img = ctx.getImageData(0, 0, INTERNAL_W, INTERNAL_H);
    const d = img.data;
    for (let y = 0; y < INTERNAL_H; y++) {
      for (let x = 0; x < INTERNAL_W; x++) {
        const i = (y * INTERNAL_W + x) * 4;
        const bias = BAYER[(y & BAYER_MASK) * BAYER_SIZE + (x & BAYER_MASK)] * DITHER_STRENGTH;
        for (let c = 0; c < 3; c++) {
          const q = Math.round((d[i + c] / 255) * top + bias);
          d[i + c] = (Math.min(top, Math.max(0, q)) / top) * 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  };
}
