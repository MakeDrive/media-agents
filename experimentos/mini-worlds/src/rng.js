/**
 * Gerador pseudoaleatorio deterministico (mulberry32) e utilitarios de tempo.
 *
 * Fluxo de dados: scene.js cria um gerador por semente (config.SEED) e o passa
 * aos construtores de mundos e de texturas; a mesma semente gera sempre a mesma
 * cena. `cycles` converte o tempo t em fase com numero INTEIRO de ciclos no
 * loop, garantindo que toda animacao periodica volte ao ponto inicial.
 */

import { DURATION } from './config.js';

/** Cria um gerador mulberry32 com helpers range/int/pick. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => Math.floor(next.range(lo, hi + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

/** Fase (rad) com `n` ciclos inteiros no loop; I-MW-01: loop sem emenda. */
export function cycles(t, n) {
  return (2 * Math.PI * n * t) / DURATION;
}

/** Fracao [0,1) com `n` ciclos inteiros no loop (para movimentos em rampa). */
export function ramp(t, n, phase = 0) {
  const x = (n * t) / DURATION + phase;
  return x - Math.floor(x);
}

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
