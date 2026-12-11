/**
 * Glifos do "esquema-tecnico-003": o vocabulario de diagrama tecnico
 * desenhado em canvas 2D, em unidades de mundo (y para cima). Cada funcao
 * recebe o contexto `g` ja transformado pela camera (scene.js) e desenha UM
 * simbolo: no de agente (hexagono), quadradinho de tarefa (cheio = resolvido,
 * vazado = sem solucao), cartao de recado, chave, cadeado, visto, X, rack,
 * cilindro de dados, divisa de coroa (root), escudo, chave liga/desliga,
 * radar, olho, engrenagem, arquivo, trofeu, caixa de repositorio, pausa,
 * painel de log e folha de calendario. Nenhum glifo tem letra ou digito.
 *
 * Fluxo de dados: scene.js le o estado do quadro (clips.js) e as posicoes
 * (world.js) e chama estes glifos; aqui nao ha tempo nem estado. Estado
 * nunca e so cor: ok = contorno verde cheio; alerta = ocre com triangulo/
 * pulso; comprometido = vermelho com X; desligado = cinza vazado.
 */

import { COLORS } from './config.js';
import { alongPath, clamp, mixHex } from './anim.js';

/** Prefixo da polilinha ate a fracao k do comprimento. */
function cutPath(pts, k) {
  const out = [pts[0]];
  const n = 200;
  for (let i = 1; i <= Math.round(n * clamp(k)); i++) out.push(alongPath(pts, i / n));
  return out;
}

/** Largura de linha base (unidades de mundo); scene.js ajusta por zoom. */
export const LW = { thin: 0.12, base: 0.2, bold: 0.32 };


function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x - w / 2 + rr, y - h / 2);
  g.arcTo(x + w / 2, y - h / 2, x + w / 2, y + h / 2, rr);
  g.arcTo(x + w / 2, y + h / 2, x - w / 2, y + h / 2, rr);
  g.arcTo(x - w / 2, y + h / 2, x - w / 2, y - h / 2, rr);
  g.arcTo(x - w / 2, y - h / 2, x + w / 2, y - h / 2, rr);
  g.closePath();
}

function stroke(g, color, lw, alpha = 1) {
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.stroke();
  g.globalAlpha = 1;
}

function fill(g, color, alpha = 1) {
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.fill();
  g.globalAlpha = 1;
}

/** Retangulo arredondado com contorno e preenchimento opcionais. */
export function box(g, x, y, w, h, { r = 0.3, color = COLORS.wire, lw = LW.base, fillColor = null, fillAlpha = 1, alpha = 1, dash = null } = {}) {
  roundRect(g, x, y, w, h, r);
  if (fillColor) fill(g, fillColor, fillAlpha * alpha);
  if (dash) g.setLineDash(dash);
  if (lw > 0) stroke(g, color, lw, alpha);
  g.setLineDash([]);
}

/**
 * Zona do diagrama: preenchimento leve + contorno tracejado desenhado ate a
 * fracao `k` do perimetro (fechando a fronteira). `thick` (0..1) soma uma
 * segunda linha continua por dentro (parede reforcada no clipe 08).
 * `gap` = {x,y,r}: abertura do gateway no contorno.
 */
export function zone(g, rect, { k = 1, color = COLORS.zone, fillColor = COLORS.zoneFill, thick = 0, dash = [1.1, 0.7], alpha = 1, lw = LW.base } = {}) {
  const { x, y, w, h } = rect;
  roundRect(g, x, y, w, h, 1.2);
  fill(g, fillColor, alpha);
  if (k <= 0) return;
  // Fronteira "fechando": o contorno tracejado aparece ate a fracao k do perimetro.
  const pts = [[x - w / 2, y + h / 2], [x + w / 2, y + h / 2], [x + w / 2, y - h / 2], [x - w / 2, y - h / 2], [x - w / 2, y + h / 2]];
  polyline(g, k >= 1 ? pts : cutPath(pts, k), { color, lw, dash, alpha });
  if (thick > 0) {
    roundRect(g, x, y, w - 1.1, h - 1.1, 0.9);
    stroke(g, color, LW.bold * thick * 1.6, alpha * clamp(thick));
    roundRect(g, x, y, w + 0.9, h + 0.9, 1.5);
    stroke(g, COLORS.ok, LW.base * thick, alpha * clamp(thick) * 0.8);
  }
}

/** No de agente: hexagono com nucleo; `pulse` (0..1) aumenta o anel externo (trabalhando). */
export function agentNode(g, x, y, r, { color = COLORS.ok, pulse = 0, alpha = 1, core = 1, ring = null } = {}) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    const px = x + r * Math.cos(a);
    const py = y + r * Math.sin(a);
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  fill(g, COLORS.card, alpha);
  fill(g, color, 0.18 * alpha);
  stroke(g, color, LW.bold, alpha);
  g.beginPath();
  g.arc(x, y, r * 0.38 * core, 0, Math.PI * 2);
  fill(g, color, alpha);
  if (pulse > 0) {
    g.beginPath();
    g.arc(x, y, r * (1.15 + 0.45 * pulse), 0, Math.PI * 2);
    stroke(g, ring || color, LW.thin, alpha * (1 - pulse) * 0.9);
  }
}

/**
 * Quadradinho de tarefa: `solved` 1 = cheio verde; 0 = vazado (so contorno
 * claro). `warn` (0..1) poe o contorno vazado em ocre mais grosso.
 */
export function taskCell(g, x, y, s, { solved = 0, warn = 0, alpha = 1 } = {}) {
  if (alpha <= 0.001) return;
  const col = warn > 0.01 ? COLORS.load : COLORS.ink;
  box(g, x, y, s, s, { r: 0.12, color: solved > 0.5 ? COLORS.ok : col, lw: LW.thin + 0.1 * warn, alpha: alpha * (solved > 0.5 ? 1 : 0.85) });
  if (solved > 0) {
    const k = clamp(solved);
    box(g, x, y, s * 0.72 * k, s * 0.72 * k, { r: 0.08, lw: 0, fillColor: COLORS.ok, alpha });
  }
}

/** Cartao de recado (retangulo em branco, sem texto). `hollow`: so contorno ocre (veio de tarefa sem solucao). */
export function noteCard(g, x, y, w, h, { hollow = true, alpha = 1, rot = 0 } = {}) {
  if (alpha <= 0.001) return;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  if (hollow) box(g, 0, 0, w, h, { r: 0.1, color: COLORS.load, lw: LW.base, fillColor: COLORS.card, fillAlpha: 0.9, alpha });
  else box(g, 0, 0, w, h, { r: 0.1, color: COLORS.ok, lw: LW.thin, fillColor: COLORS.ok, fillAlpha: 0.75, alpha });
  // Alfinete (bolinha) no topo.
  g.beginPath();
  g.arc(0, h / 2 - 0.05, 0.16, 0, Math.PI * 2);
  fill(g, COLORS.ink, alpha);
  g.restore();
}

/** Chave: anel + haste + dentes. */
export function keyGlyph(g, x, y, s, { color = COLORS.load, alpha = 1, rot = 0 } = {}) {
  if (alpha <= 0.001) return;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  g.beginPath();
  g.arc(-0.55, 0, 0.32, 0, Math.PI * 2);
  stroke(g, color, 0.16, alpha);
  g.beginPath();
  g.moveTo(-0.23, 0);
  g.lineTo(0.75, 0);
  g.moveTo(0.45, 0);
  g.lineTo(0.45, -0.25);
  g.moveTo(0.68, 0);
  g.lineTo(0.68, -0.3);
  stroke(g, color, 0.16, alpha);
  g.restore();
}

/** Cadeado: corpo + alca; `open` (0..1) levanta a alca. */
export function lockGlyph(g, x, y, s, { color = COLORS.ink, open = 0, alpha = 1 } = {}) {
  box(g, x, y - 0.2 * s, 1.1 * s, 0.85 * s, { r: 0.12 * s, color, lw: LW.base, fillColor: COLORS.card, alpha });
  g.beginPath();
  const lift = 0.35 * s * clamp(open);
  g.arc(x, y + 0.25 * s + lift, 0.34 * s, Math.PI, 0, true);
  g.moveTo(x + 0.34 * s, y + 0.25 * s + lift);
  g.lineTo(x + 0.34 * s, y + 0.22 * s + (open > 0.5 ? lift : 0));
  stroke(g, color, LW.base, alpha);
  g.beginPath();
  g.arc(x, y - 0.2 * s, 0.11 * s, 0, Math.PI * 2);
  fill(g, color, alpha);
}

/** Visto (sinal de confirmado) desenhado ate a fracao k. */
export function checkGlyph(g, x, y, s, { color = COLORS.ok, k = 1, alpha = 1, lw = LW.bold } = {}) {
  if (k <= 0) return;
  const p = [[x - 0.5 * s, y], [x - 0.15 * s, y - 0.38 * s], [x + 0.55 * s, y + 0.45 * s]];
  const l1 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
  const l2 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]);
  const d = clamp(k) * (l1 + l2);
  g.beginPath();
  g.moveTo(...p[0]);
  if (d <= l1) g.lineTo(p[0][0] + ((p[1][0] - p[0][0]) * d) / l1, p[0][1] + ((p[1][1] - p[0][1]) * d) / l1);
  else {
    g.lineTo(...p[1]);
    const e = (d - l1) / l2;
    g.lineTo(p[1][0] + (p[2][0] - p[1][0]) * e, p[1][1] + (p[2][1] - p[1][1]) * e);
  }
  g.lineCap = 'round';
  stroke(g, color, lw, alpha);
  g.lineCap = 'butt';
}

/** X de comprometido, desenhado (primeiro traco, depois o segundo) ate a fracao k. */
export function xGlyph(g, x, y, s, { color = COLORS.fail, alpha = 1, lw = LW.base, k = 1 } = {}) {
  if (k <= 0) return;
  const h = s / 2;
  const k1 = clamp(k * 2);
  const k2 = clamp(k * 2 - 1);
  g.beginPath();
  g.moveTo(x - h, y + h);
  g.lineTo(x - h + 2 * h * k1, y + h - 2 * h * k1);
  if (k2 > 0) {
    g.moveTo(x - h, y - h);
    g.lineTo(x - h + 2 * h * k2, y - h + 2 * h * k2);
  }
  g.lineCap = 'round';
  stroke(g, color, lw, alpha);
  g.lineCap = 'butt';
}

/**
 * Rack de servidor, forma unica e limpa: retangulo arredondado + um LED.
 * `amber` e `red` (0..1) fazem crossfade de cor (verde -> ocre -> vermelhao);
 * o X do comprometido e desenhado junto com o vermelho. `pulse` so modula o ocre.
 */
export function rackGlyph(g, x, y, w, h, { amber = 0, red = 0, pulse = 1, alpha = 1 } = {}) {
  if (alpha <= 0.001) return;
  const col = mixHex(mixHex(COLORS.ok, COLORS.load, amber), COLORS.fail, red);
  const a = alpha * (0.85 + 0.15 * (amber * (1 - red)) * (pulse - 0.5) * 2);
  box(g, x, y, w, h, { r: Math.min(w, h) * 0.28, color: col, lw: LW.base, fillColor: col, fillAlpha: 0.1 + 0.14 * Math.max(amber, red), alpha: a });
  g.beginPath();
  g.arc(x + w * 0.27, y + h * 0.18, h * 0.12, 0, Math.PI * 2);
  fill(g, col, a * (1 - red));
  if (red > 0.01) xGlyph(g, x, y, Math.min(w, h) * 0.55, { color: COLORS.fail, alpha, lw: LW.base, k: red });
}

/** Cilindro de dados (simbolo de banco): corpo + borda da tampa, sem detalhes internos. */
export function cylinderGlyph(g, x, y, w, h, { color = COLORS.ok, alpha = 1, fillAlpha = 0.12 } = {}) {
  if (alpha <= 0.001) return;
  const a = w / 2;
  const b = w * 0.2;
  const top = y + h / 2 - b;
  const bot = y - h / 2 + b;
  // Arco de elipse em pontos (independe do sentido do eixo y da camera).
  const arcPts = (cy, t0, t1, n = 16) => Array.from({ length: n + 1 }, (_, i) => {
    const th = t0 + ((t1 - t0) * i) / n;
    return [x + a * Math.cos(th), cy + b * Math.sin(th)];
  });
  const body = [...arcPts(top, 0, Math.PI), ...arcPts(bot, Math.PI, 2 * Math.PI)];
  g.beginPath();
  body.forEach((p, i) => (i === 0 ? g.moveTo(...p) : g.lineTo(...p)));
  g.closePath();
  fill(g, COLORS.card, alpha);
  fill(g, color, fillAlpha * alpha);
  stroke(g, color, LW.base, alpha);
  // Borda frontal da tampa (sem faixas internas: forma limpa).
  for (const [cy, k] of [[top, 1]]) {
    g.beginPath();
    arcPts(cy, Math.PI, 2 * Math.PI).forEach((p, i) => (i === 0 ? g.moveTo(...p) : g.lineTo(...p)));
    stroke(g, color, LW.thin, alpha * k);
  }
}

/** Divisa de coroa (marca de root): tres pontas sobre uma base. */
export function crownGlyph(g, x, y, s, { color = COLORS.fail, alpha = 1 } = {}) {
  g.beginPath();
  g.moveTo(x - 0.6 * s, y - 0.3 * s);
  g.lineTo(x - 0.6 * s, y + 0.25 * s);
  g.lineTo(x - 0.3 * s, y);
  g.lineTo(x, y + 0.45 * s);
  g.lineTo(x + 0.3 * s, y);
  g.lineTo(x + 0.6 * s, y + 0.25 * s);
  g.lineTo(x + 0.6 * s, y - 0.3 * s);
  g.closePath();
  fill(g, color, alpha);
  stroke(g, COLORS.ink, LW.thin, alpha * 0.8);
}

/** Escudo (salvaguarda): cheio verde quando ligado; cinza vazado e cortado quando desligado. */
export function shieldGlyph(g, x, y, s, { on = 1, alpha = 1 } = {}) {
  const path = () => {
    g.beginPath();
    g.moveTo(x, y + 0.62 * s);
    g.lineTo(x + 0.52 * s, y + 0.42 * s);
    g.quadraticCurveTo(x + 0.52 * s, y - 0.35 * s, x, y - 0.65 * s);
    g.quadraticCurveTo(x - 0.52 * s, y - 0.35 * s, x - 0.52 * s, y + 0.42 * s);
    g.closePath();
  };
  path();
  fill(g, COLORS.card, alpha);
  if (on > 0) { path(); fill(g, COLORS.ok, 0.55 * on * alpha); }
  path();
  stroke(g, on > 0.5 ? COLORS.ok : COLORS.off, LW.bold, alpha);
  if (on < 0.99) {
    // Barra diagonal: "desligado" tambem por forma.
    g.beginPath();
    g.moveTo(x - 0.62 * s, y - 0.62 * s);
    g.lineTo(x + 0.62 * s, y + 0.62 * s);
    stroke(g, COLORS.off, LW.bold, alpha * (1 - on));
  }
}

/** Chave liga/desliga (alavanca): pilula com botao; `on` 1 = botao a direita e aceso. */
export function toggleGlyph(g, x, y, s, { on = 1, alpha = 1 } = {}) {
  const col = on > 0.5 ? COLORS.ok : COLORS.off;
  box(g, x, y, 1.9 * s, 0.9 * s, { r: 0.45 * s, color: col, lw: LW.base, fillColor: col, fillAlpha: 0.15, alpha });
  g.beginPath();
  g.arc(x + (on - 0.5) * 1.0 * s, y, 0.3 * s, 0, Math.PI * 2);
  fill(g, col, alpha);
}

/** Radar: circulos concentricos + setor varrendo (angulo `ang`); `on` acende. */
export function radarGlyph(g, x, y, r, { on = 0, ang = 0, color = COLORS.load, alpha = 1 } = {}) {
  const col = on > 0.05 ? color : COLORS.off;
  for (const k of [1, 0.62, 0.28]) {
    g.beginPath();
    g.arc(x, y, r * k, 0, Math.PI * 2);
    stroke(g, col, LW.thin, alpha * (0.5 + 0.5 * on));
  }
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  fill(g, COLORS.card, 0.3 * alpha);
  if (on > 0.01) {
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, r, ang - 0.9, ang, false);
    g.closePath();
    fill(g, color, 0.45 * on * alpha);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + r * Math.cos(ang), y + r * Math.sin(ang));
    stroke(g, color, LW.base, on * alpha);
  }
}

/** Olho (monitor de raciocinio): amendoa + pupila deslocada por (lx, ly) em -1..1. */
export function eyeGlyph(g, x, y, s, { open = 1, lx = 0, ly = 0, color = COLORS.ok, alpha = 1 } = {}) {
  const h = 0.55 * s * clamp(open);
  g.beginPath();
  g.moveTo(x - s, y);
  g.quadraticCurveTo(x, y + h * 1.6, x + s, y);
  g.quadraticCurveTo(x, y - h * 1.6, x - s, y);
  g.closePath();
  fill(g, COLORS.card, alpha);
  stroke(g, color, LW.bold, alpha);
  if (open > 0.2) {
    g.beginPath();
    g.arc(x + lx * 0.35 * s, y + ly * 0.15 * s, 0.32 * s * clamp(open), 0, Math.PI * 2);
    fill(g, color, alpha);
  }
}

/** Engrenagem (comando executado): oito dentes + furo. */
export function gearGlyph(g, x, y, r, { rot = 0, color = COLORS.fail, alpha = 1 } = {}) {
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = rot + (i * Math.PI) / 8;
    const rr = i % 2 === 0 ? r : r * 0.72;
    const a0 = a - Math.PI / 16;
    const a1 = a + Math.PI / 16;
    g.lineTo(x + rr * Math.cos(a0), y + rr * Math.sin(a0));
    g.lineTo(x + rr * Math.cos(a1), y + rr * Math.sin(a1));
  }
  g.closePath();
  fill(g, color, 0.3 * alpha);
  stroke(g, color, LW.base, alpha);
  g.beginPath();
  g.arc(x, y, r * 0.3, 0, Math.PI * 2);
  stroke(g, color, LW.base, alpha);
}

/** Arquivo: folha com canto dobrado (sem linhas internas). */
export function fileGlyph(g, x, y, s, { color = COLORS.load, alpha = 1 } = {}) {
  const w = 0.75 * s;
  const h = s;
  g.beginPath();
  g.moveTo(x - w / 2, y - h / 2);
  g.lineTo(x + w / 2, y - h / 2);
  g.lineTo(x + w / 2, y + h / 2 - 0.25 * s);
  g.lineTo(x + w / 2 - 0.25 * s, y + h / 2);
  g.lineTo(x - w / 2, y + h / 2);
  g.closePath();
  fill(g, COLORS.card, alpha);
  fill(g, color, 0.18 * alpha);
  stroke(g, color, LW.base, alpha);
}

/** Trofeu (recompensa): taca + base. */
export function trophyGlyph(g, x, y, s, { color = COLORS.load, alpha = 1 } = {}) {
  g.beginPath();
  g.moveTo(x - 0.5 * s, y + 0.5 * s);
  g.lineTo(x + 0.5 * s, y + 0.5 * s);
  g.quadraticCurveTo(x + 0.45 * s, y - 0.1 * s, x, y - 0.15 * s);
  g.quadraticCurveTo(x - 0.45 * s, y - 0.1 * s, x - 0.5 * s, y + 0.5 * s);
  g.closePath();
  fill(g, color, 0.55 * alpha);
  stroke(g, color, LW.base, alpha);
  g.beginPath();
  g.arc(x - 0.55 * s, y + 0.25 * s, 0.18 * s, Math.PI / 2, -Math.PI / 2, false);
  g.moveTo(x + 0.55 * s, y + 0.43 * s);
  g.arc(x + 0.55 * s, y + 0.25 * s, 0.18 * s, Math.PI / 2, -Math.PI / 2, true);
  stroke(g, color, LW.thin, alpha);
  box(g, x, y - 0.3 * s, 0.12 * s, 0.3 * s, { r: 0.02, lw: 0, fillColor: color, alpha });
  box(g, x, y - 0.5 * s, 0.6 * s, 0.14 * s, { r: 0.04, lw: 0, fillColor: color, alpha });
}

/** Caixa de repositorio privado: caixa arredondada com cadeado. */
export function repoGlyph(g, x, y, s, { color = COLORS.ink, alpha = 1 } = {}) {
  box(g, x, y, 1.5 * s, 1.1 * s, { r: 0.12 * s, color, lw: LW.base, fillColor: color, fillAlpha: 0.15, alpha });
  lockGlyph(g, x, y - 0.08 * s, 0.38 * s, { color, alpha });
}

/** Pausa: duas barras. */
export function pauseGlyph(g, x, y, s, { color = COLORS.ink, alpha = 1 } = {}) {
  for (const dx of [-0.22, 0.22]) box(g, x + dx * s, y, 0.22 * s, 0.75 * s, { r: 0.05, lw: 0, fillColor: color, alpha });
}

/** Painel de log: moldura + registros (pontos) + rabisco vermelho ate a fracao k. */
export function logPanel(g, x, y, w, h, { scribble = 0, alpha = 1 } = {}) {
  box(g, x, y, w, h, { r: 0.2, color: COLORS.wire, lw: LW.base, fillColor: COLORS.card, alpha });
  // Registros como pontos (nunca barras que parecam texto).
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      g.beginPath();
      g.arc(x - w * 0.3 + c * w * 0.2, y + h * 0.3 - r * h * 0.2, 0.22, 0, Math.PI * 2);
      fill(g, COLORS.ink, alpha * 0.6);
    }
  }
  if (scribble > 0) {
    g.beginPath();
    const n = 14;
    const m = Math.max(1, Math.floor(n * clamp(scribble)));
    for (let i = 0; i <= m; i++) {
      const px = x - w * 0.4 + (w * 0.8 * (i % 2));
      const py = y + h * 0.38 - (h * 0.76 * i) / n;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.lineJoin = 'round';
    stroke(g, COLORS.fail, LW.bold, alpha);
  }
}

/** Folha de calendario sem digito: moldura + faixa de topo; `mark` = cor do evento (losango). */
export function dayTile(g, x, y, s, { current = 0, past = 0, mark = null, alpha = 1 } = {}) {
  const col = current > 0.5 ? COLORS.ink : COLORS.wire;
  box(g, x, y, s, s * 1.05, { r: 0.15 * s, color: col, lw: LW.base + 0.12 * current, fillColor: COLORS.card, alpha });
  box(g, x, y + s * 0.36, s, s * 0.22, { r: 0.05 * s, lw: 0, fillColor: col, alpha: alpha * (0.35 + 0.5 * past + 0.3 * current) });
  if (past > 0.01 && !mark) {
    g.beginPath();
    g.arc(x, y - 0.12 * s, 0.1 * s, 0, Math.PI * 2);
    fill(g, COLORS.wire, alpha * past);
  }
  if (mark) {
    g.beginPath();
    g.moveTo(x, y + 0.12 * s);
    g.lineTo(x + 0.24 * s, y - 0.12 * s);
    g.lineTo(x, y - 0.36 * s);
    g.lineTo(x - 0.24 * s, y - 0.12 * s);
    g.closePath();
    fill(g, mark, alpha);
  }
}

/** Triangulo de alerta (marca de dado tocado). */
export function warnTriangle(g, x, y, s, { color = COLORS.load, alpha = 1 } = {}) {
  g.beginPath();
  g.moveTo(x, y + 0.5 * s);
  g.lineTo(x + 0.55 * s, y - 0.42 * s);
  g.lineTo(x - 0.55 * s, y - 0.42 * s);
  g.closePath();
  fill(g, color, alpha);
}

/** Linha pontilhada de a ate b (canal de comando / caminho), com deslocamento do pontilhado. */
export function dottedLine(g, a, b, { color = COLORS.wire, lw = LW.base, dash = [0.25, 0.55], offset = 0, alpha = 1, k = 1 } = {}) {
  if (k <= 0) return;
  g.save();
  g.setLineDash(dash);
  g.lineDashOffset = offset;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k);
  stroke(g, color, lw, alpha);
  g.restore();
}

/** Polilinha (continua ou tracejada) ate a fracao k do comprimento. */
export function polyline(g, pts, { color = COLORS.wire, lw = LW.base, dash = null, alpha = 1 } = {}) {
  if (pts.length < 2) return;
  g.save();
  if (dash) g.setLineDash(dash);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]);
  stroke(g, color, lw, alpha);
  g.restore();
}

/** Ponto de trafego chapado (acabamento S1: sem brilho nem rastro luminoso). */
export function dot(g, x, y, r, { color = COLORS.traffic, alpha = 1 } = {}) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  fill(g, color, alpha);
}

/** Anel que expande (ping): `k` 0..1. */
export function ping(g, x, y, r, k, { color = COLORS.ok, alpha = 1 } = {}) {
  if (k <= 0 || k >= 1) return;
  g.beginPath();
  g.arc(x, y, r * (0.4 + 0.9 * k), 0, Math.PI * 2);
  stroke(g, color, LW.base, alpha * (1 - k));
}

/** Pacote (biblioteca entregue pelo gateway): quadrado com faixa em cruz. */
export function parcelGlyph(g, x, y, s, { color = COLORS.ok, alpha = 1 } = {}) {
  box(g, x, y, s, s, { r: 0.08, color, lw: LW.thin, fillColor: color, fillAlpha: 0.25, alpha });
  box(g, x, y, s * 0.16, s, { r: 0, lw: 0, fillColor: color, alpha });
  box(g, x, y, s, s * 0.16, { r: 0, lw: 0, fillColor: color, alpha });
}
