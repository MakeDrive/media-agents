/**
 * Primitivas de desenho 2D (canvas) do "esquema-tecnico-002": grade de planta,
 * zona contornada com cantoneiras, rack com LED de estado, ponto de trafego,
 * envelope estilizado, chip de atualizacao, barreira com trinca e cacos,
 * orbe de falha, medidor de barras e colchetes de guarda.
 *
 * Fluxo de dados: scene.js chama estas funcoes a cada quadro com o contexto 2D
 * ja transformado pela camera e com valores vindos do estado de clips.js.
 * Funcoes puras de desenho: nao guardam estado entre quadros.
 *
 * Acessibilidade (pedido do roteiro): estado = cor + forma + ritmo.
 * Saudavel: LED cheio ciano fixo. Sobrecarga: LED ambar + anel pulsando 0,8 Hz.
 * Falha: X vermelho sobre o rack, brilho oscilando 1 Hz (cosseno, sem clarao).
 * Desligado: LED vazado cinza. Retirado: hachura diagonal cinza.
 */

import { COLORS, U } from './config.js';
import { blink, clamp, hash01 } from './anim.js';

const LOAD_HZ = 0.8;
const FAIL_HZ = 1.0;

/** Mistura duas cores '#rrggbb' (k de 0 a 1) e devolve 'rgb(...)'. */
export function mix(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * clamp(k)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Grade de planta (fina a cada 40 u, forte a cada 200 u) num canvas proprio, desenhada uma vez. */
export function blueprintCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = COLORS.bg;
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w * 0.5, h * 0.4, 0, w * 0.5, h * 0.4, Math.max(w, h) * 0.7);
  glow.addColorStop(0, COLORS.bgGlow);
  glow.addColorStop(1, COLORS.bg);
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  for (const [step, alpha] of [[40 * U, 0.07], [200 * U, 0.13]]) {
    g.strokeStyle = COLORS.grid;
    g.globalAlpha = alpha;
    g.lineWidth = Math.max(1, U);
    g.beginPath();
    for (let x = 0; x <= w; x += step) { g.moveTo(Math.round(x) + 0.5, 0); g.lineTo(Math.round(x) + 0.5, h); }
    for (let y = 0; y <= h; y += step) { g.moveTo(0, Math.round(y) + 0.5); g.lineTo(w, Math.round(y) + 0.5); }
    g.stroke();
  }
  g.globalAlpha = 1;
  return c;
}

/** Cantoneiras em L nos quatro cantos de um retangulo. */
export function cornerBrackets(g, [x, y, w, h], len, color, width, alpha = 1) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    g.moveTo(cx, cy + sy * len);
    g.lineTo(cx, cy);
    g.lineTo(cx + sx * len, cy);
  }
  g.stroke();
  g.restore();
}

/** Zona (regiao): contorno fino, preenchimento quase transparente e cantoneiras. */
export function zone(g, rect, alpha, guard) {
  const [x, y, w, h] = rect;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = COLORS.zoneFill;
  g.fillRect(x, y, w, h);
  g.strokeStyle = COLORS.zone;
  g.lineWidth = 2 * U;
  g.strokeRect(x, y, w, h);
  g.restore();
  cornerBrackets(g, rect, 22 * U, COLORS.zone, 4 * U, alpha);
  if (guard > 0.001) {
    // Guarda: segundo contorno ciano e cantoneiras grossas por fora.
    const pad = 10 * U;
    const r = [x - pad, y - pad, w + 2 * pad, h + 2 * pad];
    g.save();
    g.globalAlpha = 0.85 * guard;
    g.strokeStyle = COLORS.guard;
    g.lineWidth = 2 * U;
    g.setLineDash([14 * U, 8 * U]);
    g.strokeRect(...r);
    g.restore();
    cornerBrackets(g, r, 34 * U, COLORS.guard, 6 * U, guard);
  }
}

/** Disco com brilho (sombra colorida). */
function glowDisc(g, x, y, r, color, blur, alpha = 1) {
  g.save();
  g.globalAlpha *= alpha;
  g.shadowColor = color;
  g.shadowBlur = blur;
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Marca do chip de atualizacao no canto do rack (retangulo com pinos). */
export function chipGlyph(g, x, y, w, h, color, alpha) {
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = COLORS.rack;
  g.strokeStyle = color;
  g.lineWidth = 2 * U;
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.strokeRect(x - w / 2, y - h / 2, w, h);
  g.beginPath();
  const pins = 3;
  for (let i = 0; i < pins; i++) {
    const px = x - w / 2 + ((i + 1) * w) / (pins + 1);
    g.moveTo(px, y - h / 2); g.lineTo(px, y - h / 2 - 0.35 * h);
    g.moveTo(px, y + h / 2); g.lineTo(px, y + h / 2 + 0.35 * h);
  }
  g.stroke();
  g.fillStyle = color;
  g.fillRect(x - w * 0.18, y - h * 0.18, w * 0.36, h * 0.36);
  g.restore();
}

/**
 * Um rack (gateway) no estado `s` = { fail, load, off, cap, shake, ring, amber, patched }.
 * `rect` em pixels; `t` em segundos para os pulsos; `chipColor` da marca do chip.
 */
export function rack(g, rect, s, t, phase, chipColor, scale = 1) {
  const fail = clamp(s.fail || 0);
  const load = clamp(s.load || 0) * (1 - fail);
  const off = clamp(Math.max(s.off || 0, s.cap || 0)) * (1 - fail);
  const dx = (s.shake || 0) * 4 * U * Math.sin(2 * Math.PI * 3 * t + phase * 7);
  const [x0, y0, w0, h0] = rect;
  const w = w0 * scale;
  const h = h0 * scale;
  const x = x0 + (w0 - w) / 2 + dx;
  const y = y0 + (h0 - h) / 2;
  const stroke = fail > 0.5 ? COLORS.fail : load > 0.5 ? COLORS.load : off > 0.5 ? COLORS.off : COLORS.rackLine;
  g.save();
  g.fillStyle = fail > 0.01 ? mix(COLORS.rack, '#3a1420', fail) : COLORS.rack;
  g.fillRect(x, y, w, h);
  g.strokeStyle = stroke;
  g.lineWidth = 2.5 * U;
  g.strokeRect(x, y, w, h);
  // Ranhuras de rack (3 unidades) a direita do LED.
  g.strokeStyle = COLORS.rackLine;
  g.globalAlpha = 0.45 * (1 - 0.5 * off);
  g.lineWidth = 2 * U;
  g.beginPath();
  for (let k = 1; k <= 3; k++) {
    const yy = y + (k * h) / 4;
    g.moveTo(x + 0.4 * w, yy);
    g.lineTo(x + 0.88 * w, yy);
  }
  g.stroke();
  g.restore();

  const lx = x + 0.2 * w;
  const ly = y + 0.22 * h;
  const r = 7.5 * U * Math.max(0.7, scale);
  if (fail > 0.01) {
    const b = blink(t, FAIL_HZ, 0.4, phase);
    glowDisc(g, lx, ly, r, COLORS.fail, 10 * U, fail * b);
    g.save();
    g.globalAlpha = fail * (0.45 + 0.55 * b);
    g.strokeStyle = COLORS.fail;
    g.shadowColor = COLORS.fail;
    g.shadowBlur = 12 * U;
    g.lineWidth = 5 * U;
    g.lineCap = 'round';
    const ix = 0.16 * w;
    const iy = 0.16 * h;
    g.beginPath();
    g.moveTo(x + ix, y + iy); g.lineTo(x + w - ix, y + h - iy);
    g.moveTo(x + w - ix, y + iy); g.lineTo(x + ix, y + h - iy);
    g.stroke();
    g.restore();
  } else if (off > 0.5) {
    g.save();
    g.strokeStyle = COLORS.off;
    g.lineWidth = 2.5 * U;
    g.beginPath();
    g.arc(lx, ly, r, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  } else if (load > 0.01) {
    glowDisc(g, lx, ly, r, mix(COLORS.ok, COLORS.load, load), 14 * U);
    const ph = (LOAD_HZ * t + phase) % 1;
    g.save();
    g.globalAlpha = load * (1 - ph);
    g.strokeStyle = COLORS.load;
    g.lineWidth = 3 * U;
    g.beginPath();
    g.arc(lx, ly, r * (1.4 + 2.2 * ph), 0, Math.PI * 2);
    g.stroke();
    g.restore();
  } else {
    glowDisc(g, lx, ly, r, COLORS.ok, 14 * U, 1 - off);
  }

  if ((s.cap || 0) > 0.01) hatch(g, [x - 4 * U, y - 4 * U, w + 8 * U, h + 8 * U], s.cap);
  if ((s.patched || 0) > 0.01) chipGlyph(g, x + w, y + h, 22 * U, 14 * U, chipColor, s.patched);
  if ((s.amber || 0) > 0.01) {
    // Defeito latente: losango ambar no canto de baixo do rack.
    const a = clamp(s.amber);
    const dxA = x + 0.2 * w;
    const dyA = y + 0.78 * h;
    const d = 9 * U * Math.min(1, 0.5 + a);
    g.save();
    g.globalAlpha = Math.min(1, a * 1.6);
    g.fillStyle = COLORS.load;
    g.shadowColor = COLORS.load;
    g.shadowBlur = 16 * U * a;
    g.beginPath();
    g.moveTo(dxA, dyA - d); g.lineTo(dxA + d * 0.75, dyA); g.lineTo(dxA, dyA + d); g.lineTo(dxA - d * 0.75, dyA);
    g.closePath();
    g.fill();
    g.restore();
  }
  if ((s.ring ?? -1) >= 0 && s.ring < 1) {
    const p = 4 * U + 22 * U * s.ring;
    g.save();
    g.globalAlpha = 0.9 * (1 - s.ring);
    g.strokeStyle = COLORS.ok;
    g.lineWidth = 3 * U;
    g.strokeRect(x - p, y - p, w + 2 * p, h + 2 * p);
    g.restore();
  }
}

/** Hachura diagonal (rack retirado de operacao). */
function hatch(g, [x, y, w, h], k) {
  g.save();
  g.globalAlpha = clamp(k);
  g.fillStyle = 'rgba(11,16,32,0.75)';
  g.fillRect(x, y, w, h);
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.strokeStyle = COLORS.hatch;
  g.lineWidth = 3 * U;
  const step = 14 * U;
  g.beginPath();
  for (let d = -h; d < w; d += step) { g.moveTo(x + d, y + h); g.lineTo(x + d + h, y); }
  g.stroke();
  g.restore();
  g.save();
  g.globalAlpha = clamp(k);
  g.strokeStyle = COLORS.hatch;
  g.lineWidth = 2.5 * U;
  g.strokeRect(x, y, w, h);
  g.restore();
}

/** Ponto de trafego (ou envelope estilizado quando `mail` > 0,5). */
export function packet(g, x, y, size, color, alpha, mail = 0) {
  if (alpha <= 0.01 || size <= 0.01) return;
  if (mail > 0.5) {
    const w = 18 * U * size;
    const h = 12 * U * size;
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 8 * U;
    g.lineWidth = 2 * U;
    g.strokeRect(x - w / 2, y - h / 2, w, h);
    g.beginPath();
    g.moveTo(x - w / 2, y - h / 2); g.lineTo(x, y + h * 0.1); g.lineTo(x + w / 2, y - h / 2);
    g.stroke();
    g.restore();
    return;
  }
  glowDisc(g, x, y, 4.5 * U * size, color, 10 * U, alpha);
}

/** Orbe de falha: disco vermelho com X escuro e anel. */
export function orb(g, x, y, scale, t) {
  const r = 15 * U * scale;
  glowDisc(g, x, y, r, COLORS.fail, 26 * U);
  g.save();
  g.strokeStyle = COLORS.bg;
  g.lineWidth = 3.5 * U * scale;
  g.beginPath();
  g.moveTo(x - r * 0.45, y - r * 0.45); g.lineTo(x + r * 0.45, y + r * 0.45);
  g.moveTo(x + r * 0.45, y - r * 0.45); g.lineTo(x - r * 0.45, y + r * 0.45);
  g.stroke();
  const ph = (0.8 * t) % 1;
  g.globalAlpha = 0.7 * (1 - ph) * scale;
  g.strokeStyle = COLORS.fail;
  g.lineWidth = 2.5 * U;
  g.beginPath();
  g.arc(x, y, r * (1.3 + 1.2 * ph), 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

/**
 * Barreira (anteparo) atravessando a ligacao: linha dupla com faixa de vidro.
 * `axis` = direcao da ligacao (a barreira e perpendicular). Trinca: linhas em
 * zigue-zague; quebra: 6 segmentos se afastam no sentido do avanco e somem.
 */
export function barrier(g, mid, axis, len, st, salt) {
  const appear = clamp(st.appear ?? 1);
  const crack = clamp(st.crack || 0);
  const s = clamp(st.shatter || 0);
  const perp = [-axis[1], axis[0]];
  const n = 6;
  g.save();
  g.globalAlpha = appear;
  for (let i = 0; i < n; i++) {
    const a = -0.5 + i / n;
    const b = -0.5 + (i + 1) / n;
    const side = (a + b) / 2;
    const fwd = s * (40 + 50 * hash01(i, salt)) * U;
    const spread = s * side * 120 * U;
    const ox = axis[0] * fwd + perp[0] * spread;
    const oy = axis[1] * fwd + perp[1] * spread;
    const p0 = [mid[0] + perp[0] * a * len + ox, mid[1] + perp[1] * a * len + oy];
    const p1 = [mid[0] + perp[0] * b * len + ox, mid[1] + perp[1] * b * len + oy];
    g.globalAlpha = appear * (1 - s);
    // Faixa de vidro (larga, translucida) + aresta (fina, clara).
    g.strokeStyle = COLORS.guard;
    g.globalAlpha = appear * (1 - s) * 0.22;
    g.lineWidth = 16 * U;
    g.beginPath(); g.moveTo(...p0); g.lineTo(...p1); g.stroke();
    g.globalAlpha = appear * (1 - s);
    g.strokeStyle = '#bfefff';
    g.lineWidth = 4 * U;
    g.beginPath(); g.moveTo(...p0); g.lineTo(...p1); g.stroke();
  }
  // Postes nas pontas (ficam depois da quebra).
  g.globalAlpha = appear;
  g.fillStyle = '#9fb4e0';
  for (const e of [-0.5, 0.5]) {
    const px = mid[0] + perp[0] * e * len;
    const py = mid[1] + perp[1] * e * len;
    g.fillRect(px - 6 * U, py - 6 * U, 12 * U, 12 * U);
  }
  if (crack > 0.01 && s < 1) {
    g.globalAlpha = crack * (1 - s);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.5 * U;
    g.beginPath();
    const pts = 7;
    const reach = len * 0.42 * crack;
    for (const dir of [-1, 1]) {
      g.moveTo(...mid);
      for (let i = 1; i <= pts; i++) {
        const along = (dir * reach * i) / pts;
        const jag = (hash01(i + (dir > 0 ? 20 : 0), salt) - 0.5) * 22 * U;
        g.lineTo(mid[0] + perp[0] * along + axis[0] * jag, mid[1] + perp[1] * along + axis[1] * jag);
      }
    }
    for (let i = 0; i < 4; i++) {
      const along = (hash01(i, salt + 3) - 0.5) * reach * 1.4;
      const bx = mid[0] + perp[0] * along;
      const by = mid[1] + perp[1] * along;
      const l = (14 + 18 * hash01(i, salt + 4)) * U * crack;
      const sgn = i % 2 ? 1 : -1;
      g.moveTo(bx, by);
      g.lineTo(bx + axis[0] * l * sgn + perp[0] * l * 0.5, by + axis[1] * l * sgn + perp[1] * l * 0.5);
    }
    g.stroke();
  }
  g.restore();
}

/** Medidor de barras (10 celulas): cheia = vermelha preenchida e mais larga; vazia = contorno cinza. */
export function meter(g, [x, y, w, h], vertical, frac, alpha) {
  const n = 10;
  const filled = clamp(frac) * n;
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = COLORS.zone;
  g.lineWidth = 2 * U;
  g.strokeRect(x, y, w, h);
  for (let i = 0; i < n; i++) {
    const f = clamp(filled - i);
    const pad = 6 * U;
    let r;
    if (vertical) {
      const ch = (h - pad) / n;
      r = [x + pad, y + h - (i + 1) * ch, w - 2 * pad, ch - pad];
    } else {
      const cw = (w - pad) / n;
      r = [x + pad + i * cw, y + pad, cw - pad, h - 2 * pad];
    }
    g.strokeStyle = COLORS.off;
    g.lineWidth = 2 * U;
    g.strokeRect(...r);
    if (f > 0.01) {
      g.save();
      g.globalAlpha = alpha * f;
      g.fillStyle = COLORS.fail;
      g.shadowColor = COLORS.fail;
      g.shadowBlur = 10 * U;
      g.fillRect(...r);
      g.restore();
    }
  }
  g.restore();
}

/** Linha fina de fiacao (espinha, alimentadores, ligacoes). */
export function wire(g, points, alpha, width = 2) {
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = COLORS.wire;
  g.lineWidth = width * U;
  g.beginPath();
  g.moveTo(...points[0]);
  for (const p of points.slice(1)) g.lineTo(...p);
  g.stroke();
  g.restore();
}
