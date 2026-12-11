/**
 * Funcoes de tempo puras do "esquema-tecnico-002": rampas suaves, easings e
 * sorteio deterministico por indice. Nao desenham nada.
 *
 * Fluxo de dados: clips.js monta o estado de cada quadro com `smooth`/`span`
 * e easings a partir de t; scene.js e draw.js usam `blink`, `easeOutBack` e
 * `hash01` para pulsar e variar sem relogio real (render deterministico).
 */

/** Limita x a [a, b]. */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Interpolacao linear. */
export const lerp = (a, b, k) => a + (b - a) * k;

/** Rampa suave (smoothstep) de 0 em t<=a a 1 em t>=b. */
export function smooth(a, b, t) {
  if (b <= a) return t >= b ? 1 : 0;
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
}

/** Fracao linear de t entre a e b (0..1, sem suavizar). */
export const span = (a, b, t) => (b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));

/** Saida com leve passada do alvo (encaixe de brinquedo). */
export function easeOutBack(x) {
  const c = 1.6;
  const y = clamp(x) - 1;
  return 1 + (c + 1) * y * y * y + c * y * y;
}

/** Queda com quique amortecido (tampa caindo), 0..1. */
export function easeOutBounce(x) {
  const k = clamp(x);
  const n = 7.5625;
  const d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) { const u = k - 1.5 / d; return n * u * u + 0.75; }
  if (k < 2.5 / d) { const u = k - 2.25 / d; return n * u * u + 0.9375; }
  const u = k - 2.625 / d;
  return n * u * u + 0.984375;
}

/** Saida suave (cubica): rapido no comeco, pousa devagar. */
export const easeOut = (x) => 1 - (1 - clamp(x)) ** 3;

/** Entrada e saida suaves (cubica). */
export const easeInOut = (x) => { const k = clamp(x); return k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2; };

/**
 * Pisca suave (cosseno) entre `low` e 1 na frequencia `hz`. Acessibilidade:
 * todo pisca do estilo usa hz <= 1 (bem abaixo de 3 flashes/s) e sem borda dura.
 */
export function blink(t, hz, low = 0.25, phase = 0) {
  const s = 0.5 + 0.5 * Math.cos(2 * Math.PI * (hz * t + phase));
  return low + (1 - low) * s;
}

/** Numero pseudoaleatorio fixo em [0,1) para um indice inteiro (mesmo i, mesmo valor). */
export function hash01(i, salt = 0) {
  let h = (Math.imul((i + 1) * 374761393 + salt * 668265263, 1274126177) ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
