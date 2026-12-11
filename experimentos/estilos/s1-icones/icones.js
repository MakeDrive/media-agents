/**
 * Biblioteca de icones-personagem do S1 ("The Root Cause"): objetos tecnicos desenhados como
 * personagens simpaticos, planos e chapados (canvas 2D), para os b-rolls do segmento.
 *
 * Por que (D-20261210-2250-h): o usuario pediu icones "mais humanizados e ludicos". Cada objeto
 * ganha um rosto simples (dois olhos de ponto + boca) e o ESTADO passa a ser lido pela expressao E
 * pela cor (daltonismo): ok = olhos abertos + sorriso; carga = gota de suor + boca tensa ondulada +
 * balanco leve (0,8 Hz); falha = olhos em X + curativo + espiral de tontura (gira, nao pisca);
 * desligado = olhos fechados dormindo + "z" desenhados como curvas (nunca texto); manutencao =
 * capacete de obra. Plano e limpo: NADA de isometrico, 3D ou miniatura de diorama (isso e o S2),
 * nada de texto, marca, brilho, gradiente ou sombra (D-20261210-2122-f).
 *
 * Fluxo de dados: quem desenha (ex.: esquema-tecnico-002/src/draw.js) chama, a cada quadro,
 * `icone(g, tipo, [x, y, w, h], estado, t, { fase })` com o contexto 2D ja transformado pela
 * camera. `estado` = pesos continuos 0..1 { fail, load, off, cap } vindos da linha do tempo do
 * clipe; aqui eles viram pesos de expressao (`pesosDeEstado`) que se misturam suavemente: a cor do
 * contorno funde, o X dos olhos se desenha traco a traco, a boca muda de curva continuamente, e no
 * meio de cada troca o corpo faz um "squash and stretch" leve. Funcao pura do tempo (sem estado
 * entre quadros): o piscar ocasional e sorteado pela `fase` de cada icone.
 *
 * Cores: so tokens da paleta S1 ativa (../s1-paleta/paleta.js, `?paleta=` na URL), sem literal.
 * Tracos grossos (proporcionais ao tamanho, com piso) para ler no celular.
 */

import { S1 } from '../s1-paleta/paleta.js';

/** Tipos de icone disponiveis (ordem da folha de referencia). */
export const TIPOS = ['servidor', 'robo', 'pacote', 'chave', 'escudo', 'reparo', 'documento', 'banco', 'cadeado', 'vigia'];

/** Estados de referencia (pesos cheios), na ordem da folha. */
export const ESTADOS = {
  ok: {},
  carga: { load: 1 },
  falha: { fail: 1 },
  desligado: { off: 1 },
  manutencao: { cap: 1, off: 1 },
};

const BOB_HZ = 0.8; // balanco da carga (<= 1 Hz)
const SWIRL_RPS = 0.4; // espiral de tontura: voltas por segundo (giro, sem piscar)
const ZZ_PERIODO = 2.6; // s: subida de cada "z"
const SUOR_PERIODO = 1.6; // s: gota escorrendo
const PISCA_PERIODO = 5.2; // s: um piscar a cada ~5 s (fase sorteada por icone)
const PISCA_DUR = 0.16; // s

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = (x) => 1 - (1 - clamp(x)) ** 3;
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Media ponderada de cores '#rrggbb': [[hex, peso], ...] -> 'rgb(...)'. Pesos nulos caem na primeira cor. */
export function blend(pares) {
  const total = pares.reduce((s, [, w]) => s + Math.max(0, w), 0);
  if (total <= 1e-6) return blend([[pares[0][0], 1]]);
  const acc = [0, 0, 0];
  for (const [hex, w] of pares) {
    const c = rgbOf(hex);
    for (let i = 0; i < 3; i++) acc[i] += (c[i] * Math.max(0, w)) / total;
  }
  return `rgb(${Math.round(acc[0])},${Math.round(acc[1])},${Math.round(acc[2])})`;
}

/** Mistura duas cores '#rrggbb' (k de 0 a 1). */
export const mix = (a, b, k) => blend([[a, 1 - clamp(k)], [b, clamp(k)]]);

/**
 * Pesos continuos dos estados (somam 1): saudavel, sobrecarga, desligado, falha. Falha domina
 * carga, que domina desligado; `cap` (manutencao) conta como desligado e poe o capacete.
 */
export function pesosDeEstado(s) {
  const fail = clamp(s.fail || 0);
  const load = clamp(s.load || 0) * (1 - fail);
  const off = clamp(Math.max(s.off || 0, s.cap || 0)) * (1 - fail) * (1 - load);
  return { fail, load, off, ok: Math.max(0, 1 - fail - load - off), cap: clamp(s.cap || 0) };
}

/** Cor do contorno e do preenchimento do corpo para os pesos `p` (estado tambem pela cor). */
function coresDoCorpo(p) {
  const linha = blend([[S1.rackLine, p.ok], [S1.load, p.load], [S1.off, p.off], [S1.fail, p.fail]]);
  const tinta = blend([[S1.rack, 1], [S1.load, 0.18 * p.load], [S1.fail, 0.2 * p.fail]]);
  return { linha, corpo: tinta };
}

/** Traco padrao: grosso, com piso de 2,5 px para ler no celular. */
const traco = (s) => Math.max(2.5, 0.075 * s);

// ---------------------------------------------------------------- corpos (um por tipo)
// Cada corpo desenha a silhueta (preenchida e contornada) e devolve onde fica o rosto:
// { cx, cy, s, olhos } (s = tamanho de referencia do rosto; olhos = 1 ou 2).

function forma(g, cores, lw, desenho) {
  g.fillStyle = cores.corpo;
  g.strokeStyle = cores.linha;
  g.lineWidth = lw;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  desenho();
  g.fill();
  g.stroke();
}

const CORPOS = {
  servidor(g, [x, y, w, h], c, lw) {
    forma(g, c, lw, () => g.roundRect(x, y, w, h, Math.min(w, h) * 0.22));
    return { cx: x + w / 2, cy: y + h * 0.5, s: Math.min(w * 0.8, h * 1.15), olhos: 2 };
  },
  robo(g, [x, y, w, h], c, lw) {
    const s = Math.min(w, h);
    const hx = x + w / 2;
    const top = y + 0.22 * h;
    g.strokeStyle = c.linha;
    g.lineWidth = lw;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(hx, top); g.lineTo(hx, y + 0.08 * h); g.stroke();
    forma(g, c, lw, () => g.arc(hx, y + 0.06 * h, 0.07 * s, 0, Math.PI * 2));
    forma(g, c, lw, () => { g.roundRect(x + 0.04 * w, top + 0.22 * h, 0.12 * w, 0.24 * h, 0.04 * s); g.roundRect(x + 0.84 * w, top + 0.22 * h, 0.12 * w, 0.24 * h, 0.04 * s); });
    forma(g, c, lw, () => g.roundRect(x + 0.14 * w, top, 0.72 * w, 0.74 * h, 0.26 * s));
    return { cx: hx, cy: top + 0.37 * h, s: 0.72 * s, olhos: 2 };
  },
  pacote(g, [x, y, w, h], c, lw) {
    const ew = w * 0.9;
    const eh = Math.min(h * 0.68, ew * 0.7);
    const ex = x + (w - ew) / 2;
    const ey = y + (h - eh) / 2;
    forma(g, c, lw, () => g.roundRect(ex, ey, ew, eh, 0.12 * eh));
    g.beginPath(); g.moveTo(ex + 0.06 * ew, ey + 0.08 * eh); g.lineTo(ex + ew / 2, ey + 0.42 * eh); g.lineTo(ex + 0.94 * ew, ey + 0.08 * eh); g.stroke();
    return { cx: ex + ew / 2, cy: ey + 0.68 * eh, s: 0.7 * ew, olhos: 2, semBoca: true };
  },
  chave(g, [x, y, w, h], c, lw) {
    const s = Math.min(w, h);
    const r = 0.3 * s;
    const cx = x + 0.34 * w;
    const cy = y + h / 2;
    forma(g, c, lw, () => {
      g.moveTo(cx + r * 0.8, cy - 0.09 * s);
      g.lineTo(x + 0.94 * w, cy - 0.09 * s);
      g.lineTo(x + 0.94 * w, cy + 0.09 * s);
      g.lineTo(x + 0.86 * w, cy + 0.09 * s);
      g.lineTo(x + 0.86 * w, cy + 0.2 * s);
      g.lineTo(x + 0.76 * w, cy + 0.2 * s);
      g.lineTo(x + 0.76 * w, cy + 0.09 * s);
      g.lineTo(cx + r * 0.8, cy + 0.09 * s);
      g.closePath();
    });
    forma(g, c, lw, () => g.arc(cx, cy, r, 0, Math.PI * 2));
    return { cx, cy, s: 1.7 * r, olhos: 2 };
  },
  escudo(g, [x, y, w, h], c, lw) {
    const s = Math.min(w, h);
    const sx = x + w / 2;
    const top = y + 0.08 * h;
    const half = 0.4 * s;
    forma(g, c, lw, () => {
      g.moveTo(sx, top);
      g.quadraticCurveTo(sx + half * 0.6, top + 0.08 * s, sx + half, top + 0.06 * s);
      g.quadraticCurveTo(sx + half, top + 0.62 * s, sx, y + 0.94 * h);
      g.quadraticCurveTo(sx - half, top + 0.62 * s, sx - half, top + 0.06 * s);
      g.quadraticCurveTo(sx - half * 0.6, top + 0.08 * s, sx, top);
    });
    return { cx: sx, cy: top + 0.36 * s, s: 0.7 * s, olhos: 2 };
  },
  reparo(g, [x, y, w, h], c, lw) {
    // Chave inglesa: cabo inclinado e cabeca redonda aberta (boca da chave) com o rosto.
    const s = Math.min(w, h);
    const hx = x + 0.4 * w;
    const hy = y + 0.4 * h;
    const r = 0.27 * s;
    g.save();
    g.translate(hx, hy);
    g.rotate(Math.PI / 4);
    forma(g, c, lw, () => g.roundRect(-0.09 * s, r * 0.7, 0.18 * s, 0.55 * s, 0.09 * s));
    forma(g, c, lw, () => {
      g.arc(0, 0, r, -Math.PI / 2 + 0.55, -Math.PI / 2 - 0.55 + 2 * Math.PI);
      g.lineTo(-0.1 * s, -r * 0.45);
      g.lineTo(0.1 * s, -r * 0.45);
      g.closePath();
    });
    g.restore();
    return { cx: hx, cy: hy + 0.02 * s, s: 1.55 * r, olhos: 2 };
  },
  documento(g, [x, y, w, h], c, lw) {
    const s = Math.min(w, h);
    const dw = 0.68 * s;
    const dh = 0.86 * s;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    const dobra = 0.26 * dw;
    forma(g, c, lw, () => {
      g.moveTo(dx + 0.1 * dw, dy);
      g.lineTo(dx + dw - dobra, dy);
      g.lineTo(dx + dw, dy + dobra);
      g.lineTo(dx + dw, dy + dh - 0.1 * dw);
      g.quadraticCurveTo(dx + dw, dy + dh, dx + 0.9 * dw, dy + dh);
      g.lineTo(dx + 0.1 * dw, dy + dh);
      g.quadraticCurveTo(dx, dy + dh, dx, dy + dh - 0.1 * dw);
      g.lineTo(dx, dy + 0.1 * dw);
      g.quadraticCurveTo(dx, dy, dx + 0.1 * dw, dy);
    });
    g.beginPath(); g.moveTo(dx + dw - dobra, dy); g.lineTo(dx + dw - dobra, dy + dobra); g.lineTo(dx + dw, dy + dobra); g.stroke();
    return { cx: dx + dw / 2, cy: dy + 0.55 * dh, s: 0.85 * dw, olhos: 2 };
  },
  banco(g, [x, y, w, h], c, lw) {
    const s = Math.min(w, h);
    const bw = 0.74 * s;
    const bx = x + (w - bw) / 2;
    const top = y + 0.16 * h;
    const bot = y + 0.84 * h;
    const ry = 0.13 * s;
    forma(g, c, lw, () => {
      g.moveTo(bx, top);
      g.lineTo(bx, bot);
      g.ellipse(bx + bw / 2, bot, bw / 2, ry, 0, Math.PI, 0, true);
      g.lineTo(bx + bw, top);
    });
    forma(g, c, lw, () => g.ellipse(bx + bw / 2, top, bw / 2, ry, 0, 0, Math.PI * 2));
    return { cx: bx + bw / 2, cy: (top + bot) / 2 + 0.06 * s, s: 0.8 * bw, olhos: 2 };
  },
  cadeado(g, [x, y, w, h], c, lw) {
    const s = Math.min(w, h);
    const bw = 0.72 * s;
    const bh = 0.52 * s;
    const bx = x + (w - bw) / 2;
    const by = y + h - bh - 0.06 * s;
    g.strokeStyle = c.linha;
    g.lineWidth = lw * 1.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(bx + 0.22 * bw, by);
    g.lineTo(bx + 0.22 * bw, by - 0.12 * s);
    g.arc(bx + bw / 2, by - 0.12 * s, 0.28 * bw, Math.PI, 0);
    g.lineTo(bx + 0.78 * bw, by);
    g.stroke();
    forma(g, c, lw, () => g.roundRect(bx, by, bw, bh, 0.2 * bh));
    return { cx: bx + bw / 2, cy: by + bh / 2, s: 0.85 * bw, olhos: 2 };
  },
  vigia(g, [x, y, w, h], c, lw) {
    // Torre de vigia: poste com base e cabine redonda com um olho grande.
    const s = Math.min(w, h);
    const tx = x + w / 2;
    const cabY = y + 0.34 * h;
    const r = 0.27 * s;
    forma(g, c, lw, () => {
      g.moveTo(tx - 0.09 * s, cabY + r * 0.8);
      g.lineTo(tx - 0.2 * s, y + 0.94 * h);
      g.lineTo(tx + 0.2 * s, y + 0.94 * h);
      g.lineTo(tx + 0.09 * s, cabY + r * 0.8);
      g.closePath();
    });
    forma(g, c, lw, () => g.arc(tx, cabY, r, 0, Math.PI * 2));
    forma(g, c, lw, () => {
      g.moveTo(tx - r * 1.15, cabY - r * 0.75);
      g.quadraticCurveTo(tx, cabY - r * 1.75, tx + r * 1.15, cabY - r * 0.75);
      g.closePath();
    });
    return { cx: tx, cy: cabY, s: 1.6 * r, olhos: 1 };
  },
};

// ---------------------------------------------------------------- rosto e acessorios

/** Abertura do olho (0 = fechado) com um piscar curto e ocasional, sorteado pela fase. */
function abertura(t, fase) {
  const u = (((t + fase * PISCA_PERIODO * 7.3) % PISCA_PERIODO) + PISCA_PERIODO) % PISCA_PERIODO;
  if (u > PISCA_DUR) return 1;
  return 0.15 + 0.85 * Math.abs(Math.cos((Math.PI * u) / PISCA_DUR));
}

/** Olhos: ponto aberto (ok/carga), X (falha, desenhado traco a traco) e arco fechado (dormindo). */
function olhos(g, f, p, t, fase, tinta, lw) {
  const dx = f.olhos === 2 ? 0.2 * f.s : 0;
  const ey = f.cy - 0.06 * f.s;
  const r = (f.olhos === 2 ? 0.075 : 0.14) * f.s;
  const aberto = (1 - p.off) * abertura(t, fase);
  const lista = f.olhos === 2 ? [-dx, dx] : [0];
  g.save();
  g.strokeStyle = tinta;
  g.fillStyle = tinta;
  g.lineWidth = lw;
  g.lineCap = 'round';
  for (const ox of lista) {
    const cx = f.cx + ox;
    // Aberto (some quando falha ou dorme).
    const a = (1 - p.fail) * (1 - p.off);
    if (a > 0.01) {
      g.globalAlpha = a;
      g.beginPath();
      g.ellipse(cx, ey, r, Math.max(0.12 * r, r * aberto), 0, 0, Math.PI * 2);
      g.fill();
      if (f.olhos === 1) {
        // Olho unico (vigia): pupila clara no meio.
        g.fillStyle = S1.rack;
        g.beginPath();
        g.ellipse(cx, ey, 0.4 * r, Math.max(0.05 * r, 0.4 * r * aberto), 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = tinta;
      }
    }
    // Fechado (dormindo): arco para baixo.
    if (p.off > 0.01) {
      g.globalAlpha = p.off;
      g.beginPath();
      g.arc(cx, ey - 0.2 * r, r * 1.1, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();
    }
    // X (falha): primeiro \, depois /.
    if (p.fail > 0.01) {
      const k1 = easeOut(clamp(p.fail * 1.8));
      const k2 = easeOut(clamp(p.fail * 1.8 - 0.8));
      const q = r * 1.25;
      g.globalAlpha = 1;
      g.beginPath();
      g.moveTo(cx - q, ey - q); g.lineTo(cx - q + 2 * q * k1, ey - q + 2 * q * k1);
      if (k2 > 0.001) { g.moveTo(cx + q, ey - q); g.lineTo(cx + q - 2 * q * k2, ey - q + 2 * q * k2); }
      g.stroke();
    }
  }
  g.restore();
}

/** Boca: curva continua (sorriso -> tensa ondulada -> triste) e menor quando dorme. */
function boca(g, f, p, t, tinta, lw) {
  if (f.semBoca) return;
  const curva = p.ok * 1 + p.load * -0.15 + p.fail * -0.75; // dormindo: boca reta e curta
  const onda = p.load;
  const larg = 0.2 * f.s * (1 - 0.55 * p.off);
  const my = f.cy + (f.olhos === 1 ? 0.42 : 0.16) * f.s;
  const n = 14;
  g.save();
  g.strokeStyle = tinta;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = -1 + (2 * i) / n;
    const yy = my + curva * (1 - u * u) * 0.09 * f.s - 0.03 * f.s * curva + onda * Math.sin(u * 3 * Math.PI + t * 2 * Math.PI * BOB_HZ) * 0.025 * f.s;
    if (i === 0) g.moveTo(f.cx + u * larg, yy); else g.lineTo(f.cx + u * larg, yy);
  }
  g.stroke();
  g.restore();
}

/** Gota de suor (carga): escorre devagar ao lado do rosto. */
function suor(g, f, p, t, fase, tinta, lw) {
  if (p.load <= 0.01) return;
  const u = (((t / SUOR_PERIODO + fase) % 1) + 1) % 1;
  const d = 0.09 * f.s;
  const x = f.cx + 0.42 * f.s;
  const y = f.cy - 0.24 * f.s + u * 0.2 * f.s;
  g.save();
  g.globalAlpha = p.load * Math.sin(Math.PI * u) ** 0.5;
  g.fillStyle = S1.paper;
  g.strokeStyle = tinta;
  g.lineWidth = lw * 0.7;
  g.beginPath();
  g.moveTo(x, y - d * 1.3);
  g.quadraticCurveTo(x + d, y, x, y + d * 0.6);
  g.quadraticCurveTo(x - d, y, x, y - d * 1.3);
  g.fill();
  g.stroke();
  g.restore();
}

/** Curativo em cruz (falha) na "testa", acima do olho direito (sem cobrir o X). */
function curativo(g, f, p, tinta, lw) {
  if (p.fail <= 0.01) return;
  const x = f.cx + 0.3 * f.s;
  const y = f.cy - 0.37 * f.s;
  const bw = 0.26 * f.s;
  const bh = 0.09 * f.s;
  g.save();
  g.globalAlpha = easeOut(clamp(p.fail * 1.5 - 0.3));
  g.translate(x, y);
  g.fillStyle = S1.paper;
  g.strokeStyle = tinta;
  g.lineWidth = lw * 0.6;
  for (const ang of [Math.PI / 4, -Math.PI / 4]) {
    g.save();
    g.rotate(ang);
    g.beginPath();
    g.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2);
    g.fill();
    g.stroke();
    g.restore();
  }
  g.restore();
}

/** Espiral de tontura (falha): tres bolinhas girando acima da cabeca (gira, nao pisca). */
function tontura(g, f, p, t, fase, lw) {
  if (p.fail <= 0.01) return;
  const cy = f.cy - 0.62 * f.s;
  const rx = 0.3 * f.s;
  const ry = 0.08 * f.s;
  g.save();
  g.globalAlpha = easeOut(clamp(p.fail * 1.4 - 0.4));
  g.fillStyle = S1.fail;
  for (let k = 0; k < 3; k++) {
    const a = 2 * Math.PI * (SWIRL_RPS * t + fase + k / 3);
    g.beginPath();
    g.arc(f.cx + rx * Math.cos(a), cy + ry * Math.sin(a), Math.max(lw * 0.55, 0.045 * f.s), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** "z" desenhados como curvas (nunca texto): sobem e somem devagar quando dorme. */
function zzz(g, f, p, t, fase, lw) {
  if (p.off <= 0.01) return;
  g.save();
  g.strokeStyle = S1.off; // contraste >= 3:1 com corpo e regioes (paleta.js)
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let k = 0; k < 2; k++) {
    const u = (((t / ZZ_PERIODO + fase + k * 0.5) % 1) + 1) % 1;
    const z = (0.13 + 0.07 * u) * f.s;
    const x = f.cx + (0.4 + 0.2 * u) * f.s;
    const y = f.cy - (0.34 + 0.5 * u) * f.s;
    g.globalAlpha = p.off * Math.min(1, 2.2 * Math.sin(Math.PI * u));
    g.beginPath();
    g.moveTo(x - z / 2, y - z / 2); g.lineTo(x + z / 2, y - z / 2); g.lineTo(x - z / 2, y + z / 2); g.lineTo(x + z / 2, y + z / 2);
    g.stroke();
  }
  g.restore();
}

/** Capacete de obra (manutencao): desce do alto e assenta na cabeca. */
function capacete(g, topo, cx, largura, cap, tinta, lw) {
  if (cap <= 0.01) return;
  const k = easeOut(cap);
  const y = topo - (1 - k) * 0.5 * largura;
  const r = 0.36 * largura;
  g.save();
  g.globalAlpha = clamp(cap * 2);
  g.fillStyle = S1.hatch;
  g.strokeStyle = tinta;
  g.lineWidth = lw;
  g.lineJoin = 'round';
  g.beginPath();
  g.arc(cx, y, r, Math.PI, 0);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.roundRect(cx - 0.52 * largura, y - 0.02 * largura, 1.04 * largura, 0.1 * largura, 0.05 * largura);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx, y - r); g.lineTo(cx, y - 0.02 * largura);
  g.stroke();
  g.restore();
}

/**
 * Desenha o icone `tipo` dentro de `caixa` = [x, y, w, h] no estado `estado`
 * ({ fail, load, off, cap }, pesos 0..1) no instante `t`. `opcoes.fase` (0..1) desencontra
 * piscar e balancos entre icones; `opcoes.alpha` multiplica a opacidade.
 * Tipo desconhecido cai em 'servidor' (defensivo).
 */
export function icone(g, tipo, caixa, estado, t, opcoes = {}) {
  const corpo = CORPOS[tipo] || CORPOS.servidor;
  const fase = opcoes.fase || 0;
  const p = pesosDeEstado(estado || {});
  const [x, y, w, h] = caixa;
  const lw = traco(Math.min(w, h));
  // Squash and stretch leve no meio de cada troca de estado (pico em peso 0,5).
  const troca = Math.max(4 * p.fail * (1 - p.fail), 4 * p.load * (1 - p.load), 4 * p.off * (1 - p.off));
  const sx = 1 + 0.08 * troca;
  const sy = 1 - 0.08 * troca;
  const bob = p.load * 0.035 * h * Math.sin(2 * Math.PI * (BOB_HZ * t + fase));
  const cores = coresDoCorpo(p);
  const tinta = S1.rackLine;
  g.save();
  g.globalAlpha *= opcoes.alpha ?? 1;
  g.translate(x + w / 2, y + h + bob);
  g.scale(sx, sy);
  g.translate(-(x + w / 2), -(y + h));
  const f = corpo(g, caixa, cores, lw);
  olhos(g, f, p, t, fase, tinta, lw);
  boca(g, f, p, t, tinta, lw);
  suor(g, f, p, t, fase, tinta, lw);
  curativo(g, f, p, tinta, lw);
  tontura(g, f, p, t, fase, lw);
  zzz(g, f, p, t, fase, lw);
  capacete(g, y, x + w / 2, Math.min(w, 1.2 * h) * 0.6, p.cap, tinta, lw);
  g.restore();
}
