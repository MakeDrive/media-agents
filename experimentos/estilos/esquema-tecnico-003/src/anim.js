/**
 * Funcoes de tempo puras do "esquema-tecnico-003": rampas suaves, easings,
 * pisca suave limitado a 1 Hz, sorteio deterministico por indice e
 * deslocamento ao longo de uma polilinha. Nao tocam no canvas.
 *
 * Fluxo de dados: clips.js monta o estado de cada quadro com `smooth`/`span`,
 * `alongPath` e easings a partir de t; scene.js e glyphs.js usam `pulse`
 * e `hash01` para pulsar e variar sem relogio real (render deterministico).
 * Copia enxuta de incidente-datacenter/src/anim.js (divida DRY no README).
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

/** Fracao linear de t entre a e b (0..1). */
export const span = (a, b, t) => (b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));

/** Sobe em [a,b] e desce em [c,d] (janela suave). */
export const windowed = (a, b, c, d, t) => smooth(a, b, t) * (1 - smooth(c, d, t));

/** Entrada e saida suaves (cubica). */
export const easeInOut = (x) => { const k = clamp(x); return k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2; };

/** Saida com leve passada do alvo (encaixe). */
export function easeOutBack(x) {
  const c = 1.6;
  const y = clamp(x) - 1;
  return 1 + (c + 1) * y * y * y + c * y * y;
}

/**
 * Pulso suave (cosseno) entre `low` e 1. Acessibilidade: a frequencia e
 * travada em no maximo 1 Hz (sem flash); nada no estilo pisca mais rapido.
 */
export function pulse(t, hz, low = 0.35, phase = 0) {
  const f = Math.min(1, Math.max(0, hz));
  const s = 0.5 + 0.5 * Math.cos(2 * Math.PI * (f * t + phase));
  return low + (1 - low) * s;
}

/** Numero pseudoaleatorio fixo em [0,1) para um indice inteiro. */
export function hash01(i, salt = 0) {
  let h = (Math.imul((i + 1) * 374761393 + salt * 668265263, 1274126177) ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ponto a fracao k (0..1, por comprimento) de uma polilinha [[x,y], ...]. */
export function alongPath(pts, k) {
  if (pts.length === 1) return [...pts[0]];
  const seg = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(d);
    total += d;
  }
  let rest = clamp(k) * total;
  for (let i = 0; i < seg.length; i++) {
    if (rest <= seg[i] || i === seg.length - 1) {
      const u = seg[i] > 0 ? clamp(rest / seg[i]) : 1;
      return [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)];
    }
    rest -= seg[i];
  }
  return [...pts[pts.length - 1]];
}

/** Mistura de dois pontos [x,y]. */
export const mix2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** Ponto em arco (parabola para cima) entre a e b, altura h no meio. */
export function arc2(a, b, k, h) {
  const p = mix2(a, b, k);
  p[1] += h * 4 * k * (1 - k);
  return p;
}

/** Mistura de duas cores '#rrggbb' (crossfade de estado, sem troca seca). */
export function mixHex(a, b, k) {
  const e = clamp(k);
  if (e <= 0) return a;
  if (e >= 1) return b;
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p, s) => (p >> s) & 255;
  const m = (s) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * e);
  return `#${((m(16) << 16) | (m(8) << 8) | m(0)).toString(16).padStart(6, '0')}`;
}

/** Rampa de troca de estado de ~0,3 s com entrada e saida suaves (crossfade padrao do estilo). */
export const fadeAt = (T, t, dur = 0.3) => smooth(T, T + dur, t);
