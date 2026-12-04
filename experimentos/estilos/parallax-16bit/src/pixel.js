/**
 * Primitivas de pixel do "Parallax 16-bit": framebuffer de inteiros (1 cor
 * por pixel, sem mistura de canais), matriz de Bayer para pontilhado, hash
 * deterministico e relevo periodico.
 *
 * Fluxo de dados: scene.js cria o `Frame` e o entrega a cada camada; as
 * camadas escrevem cores ja empacotadas (`rgb('#rrggbb')`) com `set`/`rect`;
 * scene.js copia `frame.data` para o ImageData do canvas. Nao ha
 * interpolacao em lugar nenhum: todo pixel e uma cor exata da paleta.
 */

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Limiar de Bayer 4x4 em [0,1) para o pixel (x, y). */
export function bayer(x, y) {
  return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}

/** Empacota '#rrggbb' no formato do ImageData (little-endian: 0xAABBGGRR). */
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff)) >>> 0;
}

/** Hash inteiro deterministico -> [0,1). */
export function hash(a, b = 0, seed = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Modulo sempre positivo. */
export function mod(a, n) {
  return ((a % n) + n) % n;
}

/**
 * Relevo periodico: soma de senos com frequencias INTEIRAS no periodo, entao
 * h(u) = h(u + period) exatamente (o laco fecha). Fases vem da semente.
 */
export function makeRidge(period, seed, harmonics = [[2, 1], [5, 0.5], [11, 0.22], [23, 0.1]]) {
  const phases = harmonics.map((_, i) => hash(seed, i, 91) * Math.PI * 2);
  const norm = harmonics.reduce((a, [, amp]) => a + amp, 0);
  return (u) => {
    let v = 0;
    harmonics.forEach(([k, amp], i) => { v += amp * Math.sin((2 * Math.PI * k * u) / period + phases[i]); });
    return v / norm; // [-1, 1]
  };
}

/** Framebuffer W x H de cores empacotadas. */
export class Frame {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Uint32Array(w * h);
  }

  set(x, y, color) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = color;
  }

  rect(x, y, w, h, color) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.data[j * this.w + i] = color;
    }
  }
}
