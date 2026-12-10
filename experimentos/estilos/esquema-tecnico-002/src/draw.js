/**
 * Primitivas de desenho 2D (canvas) do "esquema-tecnico-002": fundo e grade de
 * planta, zona contornada com cantoneiras, rack simples (retangulo arredondado
 * com um LED no centro), ponto de trafego com brilho e rastro curto, envelope
 * estilizado, chip de atualizacao, barreira com trinca e cacos, orbe de falha,
 * medidor de barras e colchetes de guarda.
 *
 * Fluxo de dados: scene.js chama estas funcoes a cada quadro com o contexto 2D
 * ja transformado pela camera e com valores vindos do estado de clips.js. As
 * funcoes nao guardam estado entre quadros; o unico cache e o dos sprites de
 * brilho (um gradiente radial por cor, gerado uma vez), que troca o shadowBlur
 * por um drawImage barato e igual em todo quadro.
 *
 * Fluidez: toda troca de estado e mistura continua (cor do LED e do contorno
 * pesadas por falha/sobrecarga/desligado), o X de falha se desenha traco a
 * traco conforme a rampa de falha, e os pulsos sobem e descem por seno.
 *
 * Acessibilidade (pedido do roteiro): estado = cor + forma + ritmo.
 * Saudavel: LED cheio ciano fixo. Sobrecarga: LED ambar + anel pulsando 0,8 Hz.
 * Falha: X vermelho sobre o rack, brilho oscilando 1 Hz (cosseno, sem clarao).
 * Desligado: LED vazado cinza. Retirado: hachura diagonal cinza.
 */

import { COLORS, U } from './config.js';
import { blink, clamp, easeOut, hash01 } from './anim.js';

const LOAD_HZ = 0.8;
const FAIL_HZ = 1.0;
const SHAKE_HZ = 2.0;
const FAIL_FILL = '#3a1420';
/** Pontos do rastro atras de cada pacote (o primeiro e a cabeca). */
const TRAIL = 5;
/** Espaco entre pontos do rastro, em unidades de desenho. */
const TRAIL_GAP = 7;

/** '#rrggbb' -> [r, g, b]. */
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Mistura duas cores '#rrggbb' (k de 0 a 1) e devolve 'rgb(...)'. */
export function mix(a, b, k) {
  return blend([[a, 1 - clamp(k)], [b, clamp(k)]]);
}

/** Media ponderada de cores: [[hex, peso], ...] -> 'rgb(...)'. Pesos nulos caem na primeira cor. */
export function blend(pairs) {
  const total = pairs.reduce((s, [, w]) => s + Math.max(0, w), 0);
  if (total <= 1e-6) return blend([[pairs[0][0], 1]]);
  const acc = [0, 0, 0];
  for (const [hex, w] of pairs) {
    const c = rgbOf(hex);
    for (let i = 0; i < 3; i++) acc[i] += (c[i] * Math.max(0, w)) / total;
  }
  return `rgb(${Math.round(acc[0])},${Math.round(acc[1])},${Math.round(acc[2])})`;
}

const sprites = new Map();
/** Sprite de brilho (gradiente radial da cor para transparente), gerado uma vez por cor. */
function glowSprite(color) {
  if (!sprites.has(color)) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, color);
    grad.addColorStop(0.35, color.replace('rgb(', 'rgba(').replace(')', ',0.35)'));
    grad.addColorStop(1, color.replace('rgb(', 'rgba(').replace(')', ',0)'));
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    sprites.set(color, c);
  }
  return sprites.get(color);
}

/** Canal quantizado (passo 16) para o cache de sprites nao crescer com cores misturadas. */
const q16 = (v) => Math.min(255, Math.round(v / 16) * 16);

/** Brilho suave de raio r (cor em '#rrggbb' ou 'rgb(r,g,b)'). */
export function glow(g, x, y, r, color, alpha) {
  if (alpha <= 0.005 || r <= 0) return;
  const c = color.startsWith('#') ? rgbOf(color) : color.slice(4, -1).split(',').map(Number);
  const key = `rgb(${q16(c[0])},${q16(c[1])},${q16(c[2])})`;
  g.save();
  g.globalAlpha *= clamp(alpha);
  g.drawImage(glowSprite(key), x - r, y - r, 2 * r, 2 * r);
  g.restore();
}

/** Disco cheio com brilho em volta. */
function dot(g, x, y, r, color, alpha) {
  if (alpha <= 0.005) return;
  glow(g, x, y, r * 3.2, color, 0.55 * alpha);
  g.save();
  g.globalAlpha *= clamp(alpha);
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Fundo com brilho central, num canvas proprio desenhado uma vez (espaco de tela). */
export function backdropCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(w * 0.5, h * 0.4, 0, w * 0.5, h * 0.4, Math.max(w, h) * 0.7);
  grad.addColorStop(0, COLORS.bgGlow);
  grad.addColorStop(1, COLORS.bg);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  return c;
}

/**
 * Grade de planta (fina a cada 40 u, forte a cada 200 u) desenhada so na area
 * visivel [x0, y0, x1, y1] do mundo: com zoom ou foco perto da borda, a grade
 * continua (nada de borda sem grade, e a camera nao precisa ser travada).
 */
export function grid(g, [x0, y0, x1, y1], lineWidth, alpha) {
  for (const [step, a] of [[40 * U, 0.07], [200 * U, 0.13]]) {
    g.save();
    g.strokeStyle = COLORS.grid;
    g.globalAlpha = a * alpha;
    g.lineWidth = lineWidth;
    g.beginPath();
    for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) { g.moveTo(x, y0); g.lineTo(x, y1); }
    for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) { g.moveTo(x0, y); g.lineTo(x1, y); }
    g.stroke();
    g.restore();
  }
}

/** Cantoneiras em L nos quatro cantos de um retangulo. */
export function cornerBrackets(g, [x, y, w, h], len, color, width, alpha = 1) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    g.moveTo(cx, cy + sy * len);
    g.lineTo(cx, cy);
    g.lineTo(cx + sx * len, cy);
  }
  g.stroke();
  g.restore();
}

/** Zona (regiao): contorno arredondado, preenchimento quase transparente e cantoneiras. */
export function zone(g, rect, alpha, guard) {
  const [x, y, w, h] = rect;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = COLORS.zoneFill;
  g.strokeStyle = COLORS.zone;
  g.lineWidth = 3 * U;
  g.beginPath();
  g.roundRect(x, y, w, h, 14 * U);
  g.fill();
  g.stroke();
  g.restore();
  cornerBrackets(g, [x - 6 * U, y - 6 * U, w + 12 * U, h + 12 * U], 24 * U, COLORS.zone, 5 * U, alpha);
  if (guard > 0.001) {
    // Guarda: segundo contorno ciano tracejado e cantoneiras grossas por fora, chegando de fora para dentro.
    const pad = (14 + 30 * (1 - easeOut(guard))) * U;
    const r = [x - pad, y - pad, w + 2 * pad, h + 2 * pad];
    g.save();
    g.globalAlpha = 0.85 * guard;
    g.strokeStyle = COLORS.guard;
    g.lineWidth = 3 * U;
    g.setLineDash([16 * U, 10 * U]);
    g.beginPath();
    g.roundRect(...r, 20 * U);
    g.stroke();
    g.restore();
    cornerBrackets(g, r, 36 * U, COLORS.guard, 7 * U, guard);
  }
}

/** Marca do chip de atualizacao: quadrado arredondado com miolo cheio (sem pinos). */
export function chipGlyph(g, x, y, size, color, alpha) {
  if (alpha <= 0.005) return;
  const s = size;
  g.save();
  g.globalAlpha *= clamp(alpha);
  g.fillStyle = COLORS.rack;
  g.strokeStyle = color;
  g.lineWidth = Math.max(2 * U, 0.12 * s);
  g.beginPath();
  g.roundRect(x - s / 2, y - s / 2, s, s, 0.25 * s);
  g.fill();
  g.stroke();
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x - 0.2 * s, y - 0.2 * s, 0.4 * s, 0.4 * s, 0.08 * s);
  g.fill();
  g.restore();
}

/** Losango (defeito latente, vigia). */
export function diamond(g, x, y, d, color, alpha) {
  if (alpha <= 0.005) return;
  glow(g, x, y, d * 2.6, color, 0.6 * alpha);
  g.save();
  g.globalAlpha *= clamp(alpha);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y - d); g.lineTo(x + d * 0.8, y); g.lineTo(x, y + d); g.lineTo(x - d * 0.8, y);
  g.closePath();
  g.fill();
  g.restore();
}

/** Pesos continuos dos estados do rack (somam 1): saudavel, sobrecarga, desligado, falha. */
function stateWeights(s) {
  const fail = clamp(s.fail || 0);
  const load = clamp(s.load || 0) * (1 - fail);
  const off = clamp(Math.max(s.off || 0, s.cap || 0)) * (1 - fail) * (1 - load);
  return { fail, load, off, ok: Math.max(0, 1 - fail - load - off) };
}

/** X de falha desenhado traco a traco: primeiro a diagonal \, depois a /. */
function failMark(g, x, y, w, h, fail, bright) {
  const d1 = easeOut(clamp(fail * 1.8));
  const d2 = easeOut(clamp(fail * 1.8 - 0.8));
  const ix = 0.17 * w;
  const iy = 0.17 * h;
  const segs = [[[x + ix, y + iy], [x + w - ix, y + h - iy], d1], [[x + w - ix, y + iy], [x + ix, y + h - iy], d2]];
  for (const [width, a] of [[14 * U, 0.22], [6 * U, 1]]) {
    g.save();
    g.globalAlpha *= a * (0.7 + 0.3 * bright);
    g.strokeStyle = COLORS.fail;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    for (const [p, q, k] of segs) {
      if (k <= 0.001) continue;
      g.moveTo(...p);
      g.lineTo(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k);
    }
    g.stroke();
    g.restore();
  }
}

/** Hachura diagonal dentro do retangulo arredondado (rack retirado de operacao). */
function hatch(g, [x, y, w, h], radius, k) {
  g.save();
  g.globalAlpha = clamp(k);
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.fillStyle = 'rgba(11,16,32,0.7)';
  g.fill();
  g.clip();
  g.strokeStyle = COLORS.hatch;
  g.lineWidth = 3.5 * U;
  const step = 16 * U;
  g.beginPath();
  for (let d = -h; d < w; d += step) { g.moveTo(x + d, y + h); g.lineTo(x + d + h, y); }
  g.stroke();
  g.restore();
}

/**
 * Um rack (gateway) no estado `s` = { fail, load, off, cap, shake, ring, amber, patched }.
 * `rect` em pixels; `t` em segundos para os pulsos; `chipColor` da marca do chip.
 * Forma: retangulo arredondado + um LED no centro; marcas nos cantos da direita
 * (losango ambar em cima = defeito latente; chip embaixo = atualizado).
 */
export function rack(g, rect, s, t, phase, chipColor, scale = 1) {
  const st = stateWeights(s);
  const dx = (s.shake || 0) * 3 * U * Math.sin(2 * Math.PI * SHAKE_HZ * t + phase * 7);
  const [x0, y0, w0, h0] = rect;
  const w = w0 * scale;
  const h = h0 * scale;
  const x = x0 + (w0 - w) / 2 + dx;
  const y = y0 + (h0 - h) / 2;
  const radius = Math.min(w, h) * 0.2;
  const bright = blink(t, FAIL_HZ, 0.55, phase);
  g.save();
  g.fillStyle = mix(COLORS.rack, FAIL_FILL, st.fail);
  g.strokeStyle = blend([[COLORS.rackLine, st.ok], [COLORS.load, st.load], [COLORS.off, st.off], [COLORS.fail, st.fail]]);
  g.lineWidth = 4 * U;
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.fill();
  g.stroke();
  g.restore();

  // LED: cor misturada continuamente; desligado esvazia (aro cinza), falha oscila 1 Hz.
  const lx = x + w / 2;
  const ly = y + h / 2;
  const r = Math.min(w, h) * 0.17;
  const lit = 1 - st.off;
  const ledColor = blend([[COLORS.ok, st.ok], [COLORS.load, st.load], [COLORS.fail, st.fail]]);
  dot(g, lx, ly, r, ledColor, lit * (1 - st.fail * (1 - bright)));
  if (st.off > 0.01) {
    g.save();
    g.globalAlpha = st.off;
    g.strokeStyle = COLORS.off;
    g.lineWidth = 3.5 * U;
    g.beginPath();
    g.arc(lx, ly, r, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  if (st.load > 0.01) {
    // Anel de sobrecarga: cresce e some por seno (sem borda dura ao recomecar).
    const ph = (((LOAD_HZ * t + phase) % 1) + 1) % 1;
    g.save();
    g.globalAlpha = st.load * Math.sin(Math.PI * ph);
    g.strokeStyle = COLORS.load;
    g.lineWidth = 3.5 * U;
    g.beginPath();
    g.arc(lx, ly, r * (1.4 + 1.6 * ph), 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  if (st.fail > 0.01) failMark(g, x, y, w, h, st.fail, bright);
  if ((s.cap || 0) > 0.01) hatch(g, [x - 4 * U, y - 4 * U, w + 8 * U, h + 8 * U], radius, s.cap);
  if ((s.patched || 0) > 0.01) chipGlyph(g, x + w, y + h, 20 * U * (0.6 + 0.4 * s.patched), chipColor, s.patched);
  if ((s.amber || 0) > 0.01) {
    const a = clamp(s.amber);
    diamond(g, x + w, y, 11 * U * (0.6 + 0.4 * Math.min(1, a * 1.4)), COLORS.load, Math.min(1, a * 1.6));
  }
  if ((s.ring ?? -1) >= 0 && s.ring < 1) {
    // Anel de "pronto": contorno arredondado que se abre e some.
    const k = easeOut(s.ring);
    const p = 4 * U + 22 * U * k;
    g.save();
    g.globalAlpha = 0.9 * (1 - k);
    g.strokeStyle = COLORS.ok;
    g.lineWidth = 3.5 * U;
    g.beginPath();
    g.roundRect(x - p, y - p, w + 2 * p, h + 2 * p, radius + p);
    g.stroke();
    g.restore();
  }
}

/** Envelope estilizado (sem texto): contorno e aba. */
function envelope(g, x, y, size, color, alpha) {
  if (alpha <= 0.005) return;
  const w = 20 * U * size;
  const h = 14 * U * size;
  glow(g, x, y, w * 1.2, color, 0.4 * alpha);
  g.save();
  g.globalAlpha *= clamp(alpha);
  g.strokeStyle = color;
  g.lineWidth = 2.5 * U;
  g.lineJoin = 'round';
  g.beginPath();
  g.roundRect(x - w / 2, y - h / 2, w, h, 2.5 * U);
  g.moveTo(x - w / 2, y - h / 2); g.lineTo(x, y + h * 0.1); g.lineTo(x + w / 2, y - h / 2);
  g.stroke();
  g.restore();
}

/**
 * Pacote andando no caminho `path` (polyline) na fracao u: cabeca com brilho e
 * rastro curto que segue a curva. `mail` (0..1) troca o ponto pelo envelope em
 * fusao continua.
 */
export function packetOn(g, path, u, size, color, alpha, mail = 0) {
  if (alpha <= 0.01 || size <= 0.01) return;
  const [hx, hy] = path.at(u);
  const dotAlpha = alpha * (1 - clamp(mail));
  if (dotAlpha > 0.01) {
    const step = (TRAIL_GAP * U * size) / path.length;
    g.save();
    g.fillStyle = color;
    for (let k = TRAIL - 1; k >= 1; k--) {
      const uu = u - k * step;
      if (uu <= 0) continue;
      const [x, y] = path.at(uu);
      g.globalAlpha = dotAlpha * 0.5 * (1 - k / TRAIL) ** 1.5;
      g.beginPath();
      g.arc(x, y, 4.5 * U * size * (1 - 0.13 * k), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    dot(g, hx, hy, 5 * U * size, color, dotAlpha);
  }
  envelope(g, hx, hy, size, color, alpha * clamp(mail));
}

/** Orbe de falha: disco vermelho com X escuro e anel pulsando 0,8 Hz por seno. */
export function orb(g, x, y, scale, t) {
  const r = 16 * U * scale;
  dot(g, x, y, r, COLORS.fail, 1);
  g.save();
  g.strokeStyle = COLORS.bg;
  g.lineWidth = 4 * U * scale;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - r * 0.42, y - r * 0.42); g.lineTo(x + r * 0.42, y + r * 0.42);
  g.moveTo(x + r * 0.42, y - r * 0.42); g.lineTo(x - r * 0.42, y + r * 0.42);
  g.stroke();
  const ph = (0.8 * t) % 1;
  g.globalAlpha = 0.7 * Math.sin(Math.PI * ph) * scale;
  g.strokeStyle = COLORS.fail;
  g.lineWidth = 3 * U;
  g.beginPath();
  g.arc(x, y, r * (1.3 + 1.2 * ph), 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

/** Trinca em zigue-zague que cresce do meio da barreira para as pontas. */
function crackLines(g, mid, axis, perp, len, crack, salt) {
  const pts = 6;
  const reach = len * 0.42 * crack;
  g.beginPath();
  for (const dir of [-1, 1]) {
    g.moveTo(...mid);
    for (let i = 1; i <= pts; i++) {
      const along = (dir * reach * i) / pts;
      const jag = (hash01(i + (dir > 0 ? 20 : 0), salt) - 0.5) * 20 * U;
      g.lineTo(mid[0] + perp[0] * along + axis[0] * jag, mid[1] + perp[1] * along + axis[1] * jag);
    }
  }
  g.stroke();
}

/**
 * Barreira (anteparo) atravessando a ligacao: faixa de vidro com aresta clara.
 * `axis` = direcao da ligacao (a barreira e perpendicular). Trinca: zigue-zague
 * crescendo; quebra: 6 cacos se afastam no sentido do avanco (saida suave) e somem.
 */
export function barrier(g, mid, axis, len, st, salt) {
  const appear = clamp(st.appear ?? 1);
  const crack = clamp(st.crack || 0);
  const s = easeOut(st.shatter || 0);
  const perp = [-axis[1], axis[0]];
  const n = 6;
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = -0.5 + (i + 0.06) / n;
    const b = -0.5 + (i + 0.94) / n;
    const side = (a + b) / 2;
    const fwd = s * (40 + 50 * hash01(i, salt)) * U;
    const spread = s * side * 120 * U;
    const ox = axis[0] * fwd + perp[0] * spread;
    const oy = axis[1] * fwd + perp[1] * spread;
    const p0 = [mid[0] + perp[0] * a * len + ox, mid[1] + perp[1] * a * len + oy];
    const p1 = [mid[0] + perp[0] * b * len + ox, mid[1] + perp[1] * b * len + oy];
    for (const [color, width, alpha] of [[COLORS.guard, 18 * U, 0.2], ['#bfefff', 5 * U, 1]]) {
      g.globalAlpha = appear * (1 - s) * alpha;
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath(); g.moveTo(...p0); g.lineTo(...p1); g.stroke();
    }
  }
  // Postes nas pontas (ficam depois da quebra).
  g.globalAlpha = appear;
  g.fillStyle = '#9fb4e0';
  for (const e of [-0.5, 0.5]) {
    g.beginPath();
    g.arc(mid[0] + perp[0] * e * len, mid[1] + perp[1] * e * len, 7 * U, 0, Math.PI * 2);
    g.fill();
  }
  if (crack > 0.01 && s < 1) {
    g.globalAlpha = crack * (1 - s);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3 * U;
    g.lineJoin = 'round';
    crackLines(g, mid, axis, perp, len, crack, salt);
  }
  g.restore();
}

/** Medidor de barras (10 celulas arredondadas): cheia = vermelha preenchida; vazia = contorno cinza. */
export function meter(g, [x, y, w, h], vertical, frac, alpha) {
  const n = 10;
  const filled = clamp(frac) * n;
  const pad = 7 * U;
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = COLORS.zone;
  g.lineWidth = 3 * U;
  g.beginPath();
  g.roundRect(x, y, w, h, 10 * U);
  g.stroke();
  for (let i = 0; i < n; i++) {
    const f = clamp(filled - i);
    let r;
    if (vertical) {
      const ch = (h - pad) / n;
      r = [x + pad, y + h - (i + 1) * ch, w - 2 * pad, ch - pad];
    } else {
      const cw = (w - pad) / n;
      r = [x + pad + i * cw, y + pad, cw - pad, h - 2 * pad];
    }
    g.globalAlpha = alpha;
    g.strokeStyle = COLORS.off;
    g.lineWidth = 2.5 * U;
    g.beginPath();
    g.roundRect(...r, 4 * U);
    g.stroke();
    if (f > 0.01) {
      g.globalAlpha = alpha * f;
      g.fillStyle = COLORS.fail;
      g.fill();
    }
  }
  g.restore();
}

/** Fiacao: varias polilinhas num traco so (sobreposicoes nao escurecem). */
export function wires(g, lists, alpha, width = 3) {
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = COLORS.wire;
  g.lineWidth = width * U;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (const points of lists) {
    g.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
  }
  g.stroke();
  g.restore();
}
