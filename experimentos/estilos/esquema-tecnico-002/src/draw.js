/**
 * Primitivas de desenho 2D (canvas) do "esquema-tecnico-002": fundo e grade de
 * planta, zona contornada com cantoneiras, rack como personagem "servidor" (biblioteca
 * compartilhada ../../s1-icones/icones.js), ponto de trafego de tinta com rastro fraco,
 * envelope estilizado, chip de atualizacao, barreira com trinca e cacos, orbe de falha,
 * medidor de barras e colchetes de guarda.
 *
 * Fluxo de dados: scene.js chama estas funcoes a cada quadro com o contexto 2D
 * ja transformado pela camera e com valores vindos do estado de clips.js. As
 * funcoes nao guardam estado entre quadros. `mix`/`blend` sao reexportados da
 * biblioteca de icones (fonte unica da mistura de cores, DRY).
 *
 * Acabamento "papel tecnico" (paleta S1, D-20261210-2122-f): tudo chapado. Sem
 * brilho, halo, shadowBlur, bloom ou gradiente; cores so dos tokens de S1 (ou
 * misturas entre eles, sem literal novo).
 *
 * Icones humanizados (D-20261210-2250-h): o estado do rack e lido pela EXPRESSAO e pela
 * cor do personagem, em mistura continua (ver s1-icones/README.md): saudavel = olhos
 * abertos e sorriso; sobrecarga = suor, boca tensa e balanco 0,8 Hz; falha = olhos em X,
 * curativo e espiral de tontura girando (sem piscar); desligado = dormindo com "z";
 * manutencao/retirado = capacete. Pulsos restantes (anel do orbe) sobem e descem por seno.
 */

import { COLORS, U } from './config.js';
import { clamp, easeOut, hash01 } from './anim.js';
// DRY (D-20261210-2250-h): personagens e mistura de cores vem da biblioteca compartilhada do S1.
import { icone } from '../../s1-icones/icones.js';

export { blend, mix } from '../../s1-icones/icones.js';

const SHAKE_HZ = 2.0;
/** Pontos do rastro atras de cada pacote (o primeiro e a cabeca). */
const TRAIL = 4;
/** Opacidade maxima do rastro de tinta (fraco: so indica direcao, nada luminoso). */
const TRAIL_ALPHA = 0.22;
/** Espaco entre pontos do rastro, em unidades de desenho. */
const TRAIL_GAP = 7;

/** Disco cheio chapado. */
function dot(g, x, y, r, color, alpha) {
  if (alpha <= 0.005) return;
  g.save();
  g.globalAlpha *= clamp(alpha);
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/**
 * Grade de planta (fina a cada 40 u, forte a cada 200 u) desenhada so na area
 * visivel [x0, y0, x1, y1] do mundo: com zoom ou foco perto da borda, a grade
 * continua (nada de borda sem grade, e a camera nao precisa ser travada).
 */
export function grid(g, [x0, y0, x1, y1], lineWidth, alpha) {
  // No papel o token grid ja e fraco: linha fina a 60%, a forte cheia.
  for (const [step, a] of [[40 * U, 0.6], [200 * U, 1]]) {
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

/**
 * Zona (regiao): contorno arredondado, fundo no tom proprio da regiao (`fill`, de
 * S1.regioes: variacao sutil dentro do video, D-20261210-2215-g) e cantoneiras.
 */
export function zone(g, rect, alpha, guard, fill) {
  const [x, y, w, h] = rect;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = fill;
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
  g.save();
  g.globalAlpha *= clamp(alpha);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y - d); g.lineTo(x + d * 0.8, y); g.lineTo(x, y + d); g.lineTo(x - d * 0.8, y);
  g.closePath();
  g.fill();
  g.restore();
}

/**
 * Um rack (gateway) no estado `s` = { fail, load, off, cap, shake, ring, amber, patched }.
 * `rect` em pixels; `t` em segundos; `phase` desencontra piscar e balancos; `chipColor` da marca do chip.
 * D-20261210-2250-h: o rack E o personagem "servidor" da biblioteca s1-icones (rosto que muda com
 * o estado: sorriso, suor, olhos em X com curativo, dormindo, capacete na manutencao); sem LED,
 * sem X por cima e sem ponto embaixo do X. Por fora do personagem ficam so as marcas de enredo:
 * losango ambar em cima a direita (defeito latente), chip embaixo a direita (atualizado) e o anel
 * de "pronto".
 */
export function rack(g, rect, s, t, phase, chipColor, scale = 1) {
  const dx = (s.shake || 0) * 3 * U * Math.sin(2 * Math.PI * SHAKE_HZ * t + phase * 7);
  const [x0, y0, w0, h0] = rect;
  const w = w0 * scale;
  const h = h0 * scale;
  const x = x0 + (w0 - w) / 2 + dx;
  const y = y0 + (h0 - h) / 2;
  const radius = Math.min(w, h) * 0.22; // mesmo raio do corpo do servidor (s1-icones)
  icone(g, 'servidor', [x, y, w, h], s, t, { fase: phase });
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
 * Pacote andando no caminho `path` (polyline) na fracao u: ponto de tinta e
 * rastro curto e fraco que segue a curva (sem brilho). `mail` (0..1) troca o ponto pelo envelope em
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
      g.globalAlpha = dotAlpha * TRAIL_ALPHA * (1 - k / TRAIL);
      g.beginPath();
      g.arc(x, y, 4.5 * U * size * (1 - 0.13 * k), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    dot(g, hx, hy, 5 * U * size, color, dotAlpha);
  }
  envelope(g, hx, hy, size, color, alpha * clamp(mail));
}

/** Orbe de falha: disco vermelhao com X cor de papel e anel pulsando 0,8 Hz por seno. */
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
 * Barreira (anteparo) atravessando a ligacao: faixa de vidro com aresta de tinta.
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
    // Faixa de vidro (token guard, translucida e chapada) + aresta de tinta.
    for (const [color, width, alpha] of [[COLORS.guard, 18 * U, 0.2], [COLORS.zone, 5 * U, 1]]) {
      g.globalAlpha = appear * (1 - s) * alpha;
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath(); g.moveTo(...p0); g.lineTo(...p1); g.stroke();
    }
  }
  // Postes nas pontas (ficam depois da quebra).
  g.globalAlpha = appear;
  g.fillStyle = COLORS.zone;
  for (const e of [-0.5, 0.5]) {
    g.beginPath();
    g.arc(mid[0] + perp[0] * e * len, mid[1] + perp[1] * e * len, 7 * U, 0, Math.PI * 2);
    g.fill();
  }
  if (crack > 0.01 && s < 1) {
    g.globalAlpha = crack * (1 - s);
    g.strokeStyle = COLORS.fail;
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
