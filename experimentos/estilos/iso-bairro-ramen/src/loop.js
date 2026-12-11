/**
 * Utilitarios do harness (identicos nos tres estilos de experimentos/estilos/):
 * leitura defensiva de parametros de URL, gerador pseudoaleatorio
 * deterministico e relogio de laco com numero inteiro de ciclos.
 *
 * Fluxo de dados: config.js le DURATION/SEED/FPS com `numParam` (o render.mjs
 * repassa a linha de comando pela URL) e cria o relogio com `loopClock`;
 * os demais modulos usam `cycles`/`ramp` para que toda animacao periodica
 * volte ao ponto inicial no fim do laco (ultimo quadro ~ primeiro).
 */

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();

/** Le um numero dos parametros de URL, com fallback e limites defensivos. */
export function numParam(name, fallback, min, max) {
  const raw = Number(params.get(name));
  const value = params.has(name) && Number.isFinite(raw) ? raw : fallback;
  return Math.min(max, Math.max(min, value));
}

/** Gerador pseudoaleatorio deterministico (mulberry32): mesma semente, mesma cena. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Relogio do laco: `cycles` (fase em rad) e `ramp` (fracao [0,1)) com n ciclos inteiros. */
export function loopClock(duration) {
  return {
    cycles: (t, n) => (2 * Math.PI * n * t) / duration,
    ramp: (t, n, phase = 0) => {
      const x = (n * t) / duration + phase;
      return x - Math.floor(x);
    },
  };
}
