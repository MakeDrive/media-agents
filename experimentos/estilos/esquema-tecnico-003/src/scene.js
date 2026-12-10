/**
 * Desenho de cada quadro do "esquema-tecnico-003" em canvas 2D: fundo de
 * papel chapado com grade de planta (paleta S1, sem brilho nem gradiente), as duas zonas (teste isolado e
 * plataforma publica), o enlace do gateway, o canal de comando, racks,
 * cilindros, mural, agentes, objetos em voo e sobreposicoes (radar,
 * calendario, olho). `renderAt(t)` desenha o quadro t (segundos) do clipe
 * escolhido na URL, de forma deterministica.
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs).
 * buildWorld() (world.js) da as posicoes fixas; por quadro:
 * estado = clipState(CLIP, t, world) (clips.js) -> camera 2D (foco no
 * centro da area util acima da faixa de legenda) -> camadas de glifos
 * (glyphs.js) e icones-personagem da biblioteca s1-icones (personagens.js);
 * o diagrama e recortado na area util (nada entra na faixa). `?guides=1` pinta a faixa de legenda (18% de baixo) so para
 * conferencia.
 */

import {
  CAPTION_SAFE_FRACTION, CLIP, COLORS, RENDER_H, RENDER_W, VIEW_W,
} from './config.js';
import { buildWorld } from './world.js';
import { clipState } from './clips.js';
import { clamp, pulse } from './anim.js';
import { mix } from '../../s1-icones/icones.js';
import * as G from './glyphs.js';
import { personagem, estadoDaCor } from './personagens.js';

const PX_PER_UNIT = RENDER_W / VIEW_W;
const SAFE_H = RENDER_H * (1 - CAPTION_SAFE_FRACTION);

/** Fundo: papel chapado (sem gradiente) + grade de planta que acompanha a camera. */
function drawBackground(g, cam, s) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = COLORS.bg;
  g.fillRect(0, 0, RENDER_W, RENDER_H);
  const toX = (x) => RENDER_W / 2 + (x - cam.x) * s;
  const toY = (y) => SAFE_H / 2 - (y - cam.y) * s;
  const x0 = cam.x - RENDER_W / 2 / s;
  const x1 = cam.x + RENDER_W / 2 / s;
  const y0 = cam.y - (RENDER_H - SAFE_H / 2) / s;
  const y1 = cam.y + SAFE_H / 2 / s;
  for (const [step, alpha] of [[2, 0.45], [10, 1]]) {
    g.beginPath();
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) { g.moveTo(Math.round(toX(x)) + 0.5, 0); g.lineTo(Math.round(toX(x)) + 0.5, RENDER_H); }
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) { g.moveTo(0, Math.round(toY(y)) + 0.5); g.lineTo(RENDER_W, Math.round(toY(y)) + 0.5); }
    g.strokeStyle = COLORS.grid;
    g.globalAlpha = alpha;
    g.lineWidth = Math.max(1, RENDER_W / 1080);
    g.stroke();
    g.globalAlpha = 1;
  }
}

function drawGuides(g) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = COLORS.fail;
  g.globalAlpha = 0.25;
  g.fillRect(0, SAFE_H, RENDER_W, RENDER_H - SAFE_H);
  g.globalAlpha = 1;
}

/** Zona de teste: contorno, escudo, chave, tarefas, linhas agente->tarefa e mural. */
function drawSandbox(g, w, st, t) {
  const sb = w.sandbox;
  G.zone(g, sb.rect, { fillColor: COLORS.regioes[0], k: st.sandbox.boundary, thick: st.sandbox.thick, alpha: st.sandbox.alpha });
  // Escudo + alavanca (salvaguardas).
  // D-20261210-2250-h: escudo-personagem; desligado = dormindo (olhos fechados, cinza).
  personagem(g, 'escudo', sb.shield[0], sb.shield[1], 3.4, { off: 1 - st.shield.on }, t, { fase: 0.1, alpha: st.sandbox.alpha });
  G.toggleGlyph(g, sb.toggle[0], sb.toggle[1], 1.4, { on: st.shield.on, alpha: st.sandbox.alpha });
  if (st.shield.dome > 0.01) {
    // Ligado: um contorno verde continuo envolve a zona (protecao ativa), alem do escudo cheio.
    G.box(g, sb.rect.x, sb.rect.y, sb.rect.w + 1.6, sb.rect.h + 1.6, { r: 1.8, color: COLORS.ok, lw: G.LW.bold, alpha: 0.55 * st.shield.dome });
  }
  // Tarefas.
  const tk = st.tasks;
  if (tk.alpha > 0.001) {
    const s = w.sandbox.tasks.pitch * 0.7;
    w.sandbox.tasks.cells.forEach((c) => {
      const a = tk.alpha * clamp((tk.appear * 1.25 - c.wave) * 5);
      const solved = c.unsolved ? 0 : clamp((tk.solve * 1.25 - c.wave) * 5);
      const warn = c.unsolved ? tk.warn * pulse(t, 0.5, 0.45) : 0;
      G.taskCell(g, c.x, c.y, s, { solved, warn, alpha: a });
    });
  }
  // Linhas de trabalho agente -> tarefa (pontilhado correndo).
  if (st.agentLinks > 0.01) {
    st.agents.forEach((ag, i) => {
      if (ag.alpha < 0.5 || !ag.atHome) return;
      const c = w.sandbox.tasks.cells[w.sandbox.agentTask[i]];
      const stuck = c.unsolved;
      G.dottedLine(g, ag.p, [c.x, c.y], { color: stuck ? COLORS.load : COLORS.ok, lw: G.LW.thin, offset: -t * 1.2, alpha: 0.55 * st.agentLinks });
    });
  }
  // Mural de recados.
  const bd = st.board;
  if (bd.alpha > 0.001) {
    const b = w.sandbox.board;
    // Apagado (zona fora de foco): o papel funde com o tom da regiao e o traco perde contraste,
    // em vez de branco translucido (que vira bloco cinza na paleta planta).
    const dim = clamp(bd.dim || 0);
    const paperCol = mix(COLORS.paper, COLORS.regioes[0], clamp(dim * 2)); // mistura de cor da biblioteca s1-icones (DRY)
    const inkA = bd.alpha * (1 - 0.6 * dim);
    G.box(g, b.x, b.y, b.w, b.h, { r: 0.4, color: COLORS.ink, lw: G.LW.base, fillColor: paperCol, alpha: bd.alpha });
    G.box(g, b.x, b.y + b.h / 2 - 0.1, b.w * 0.5, 0.2, { r: 0.05, lw: 0, fillColor: COLORS.ink, alpha: inkA * 0.6 });
    w.sandbox.notes.forEach((p, i) => {
      const n = bd.notes[i];
      if (!n || n.a <= 0.001) return;
      const ns = w.sandbox.noteScale * (0.8 + 0.2 * n.a);
      // Recado-personagem: vindo de tarefa sem solucao = suando (ocre); da resolvida = contente.
      personagem(g, 'documento', p[0], p[1], 1.9 * ns, n.hollow ? { load: 1 } : {}, t, { fase: (i * 0.37) % 1, alpha: inkA * n.a, aspect: 0.82 });
    });
    w.sandbox.keySlots.forEach((p, i) => {
      const k = bd.keys[i];
      if (!k || k.a <= 0.001) return;
      personagem(g, 'chave', p[0], p[1], 1.3 * w.sandbox.keyScale, estadoDaCor(k.color, COLORS), t, { fase: (i * 0.29) % 1, alpha: inkA * k.a, aspect: 1.5 });
    });
  }
}

/** Plataforma publica: contorno, cluster de racks, nos dos bugs, cilindros, repositorios. */
function drawHub(g, w, st, t) {
  const hb = w.hub;
  const hs = st.hub;
  G.zone(g, hb.rect, { k: 1, color: COLORS.ink, fillColor: COLORS.regioes[1], dash: [2.2, 0.8], alpha: hs.alpha });
  // Moldura do cluster: tracejada verde (ok) -> vermelhao continua (acesso de administrador).
  const r = hb.racks;
  const fr = { x: r.cx, y: r.cy, w: r.w + 1.0, h: r.h + 1.0 };
  // Crossfade: tracejado neutro sai, contorno vermelho continuo entra.
  if (hs.cluster < 0.999) G.box(g, fr.x, fr.y, fr.w, fr.h, { r: 0.8, color: COLORS.wire, lw: G.LW.base, dash: [0.6, 0.5], alpha: hs.alpha * (1 - hs.cluster) });
  if (hs.cluster > 0.001) G.box(g, fr.x, fr.y, fr.w, fr.h, { r: 0.8, color: COLORS.fail, lw: G.LW.bold, alpha: hs.alpha * hs.cluster });
  r.cells.forEach((c, i) => {
    const rs = hs.racks[i];
    // Rack-personagem: ocre = suando (sob ataque); vermelhao = olhos em X (comprometido).
    personagem(g, 'servidor', c.x, c.y, r.pitch * 0.74, { load: rs.amber, fail: rs.red }, t, { fase: (i * 0.137) % 1, alpha: hs.alpha * rs.alpha, aspect: 1.05 });
  });
  if (hs.crown > 0.01) {
    const c = r.cells[hb.crownRack];
    // Coroa de root grande o bastante para o celular (sem halo: acabamento S1).
    G.crownGlyph(g, c.x, c.y + r.pitch * 0.9, 2.2 * (0.7 + 0.3 * hs.crown), { alpha: hs.alpha * hs.crown });
  }
  // Nos de processamento (onde estao os dois bugs): ok = quadrado verde; atacado = vermelho com glifo.
  // Nos dos dois bugs: documento (arquivos vazam) e ferramenta de processamento; atacado = olhos em X.
  const node = (p, bug, tipo, fase) => {
    personagem(g, tipo, p[0], p[1], 3.2, { fail: bug * (1 - hs.bugsFixed) }, t, { fase, alpha: hs.alpha, aspect: tipo === 'documento' ? 0.82 : 1 });
    if (hs.bugsFixed > 0.01) G.checkGlyph(g, p[0] + 1.7, p[1] + 1.6, 0.9, { k: hs.bugsFixed, alpha: hs.alpha });
  };
  node(hb.fileNode, hs.fileBug, 'documento', 0.21);
  node(hb.gearNode, hs.gearBug, 'reparo', 0.64);
  // Cilindros de dados.
  let ci = 0;
  hb.datasets.forEach((d) => {
    const [x, y] = d.p;
    if (d.kind === 'malicious') {
      if (hs.malicious <= 0.001) return;
      const drop = (1 - hs.malicious) * 3;
      // Dado malicioso: banco-personagem que ja chega com olhos em X.
      personagem(g, 'banco', x, y + drop, 3.0, { fail: clamp(hs.malicious * 1.5 - 0.5) }, t, { fase: 0.5, alpha: hs.alpha * clamp(hs.malicious * 3), aspect: 0.9 });
      return;
    }
    const customer = d.kind === 'customer';
    const m = customer ? hs.customerMark[ci++] || 0 : 0;
    // Banco-personagem: dado de cliente marcado = suando (ocre) + triangulo de alerta (forma alem da cor).
    personagem(g, 'banco', x, y, 3.0, { load: m }, t, { fase: (x * 0.173 + y * 0.311) % 1, alpha: hs.alpha, aspect: 0.9 });
    if (customer) {
      if (m > 0.01) G.warnTriangle(g, x + 1.35, y + 1.55, 1.6 * (0.6 + 0.4 * m), { alpha: hs.alpha * m });
    } else if (hs.publicOk > 0.01) {
      G.checkGlyph(g, x + 1.2, y + 1.45, 1.2, { k: hs.publicOk, color: COLORS.ok, alpha: hs.alpha });
    }
    if (d.kind === 'relay' && hs.relay > 0.01) {
      // Bandeira do canal de comando (sobe) + ping periodico.
      G.box(g, x - 1.2, y + 1.1 + hs.relay * 0.6, 0.12, 1.6, { r: 0, lw: 0, fillColor: COLORS.load, alpha: hs.alpha * hs.relay });
      G.box(g, x - 0.75, y + 1.6 + hs.relay * 0.8, 0.9, 0.55, { r: 0.05, lw: 0, fillColor: COLORS.load, alpha: hs.alpha * hs.relay });
      G.ping(g, x, y, 2.4, hs.relayPing, { color: COLORS.load, alpha: hs.alpha * hs.relay });
    }
    if (d.kind === 'keys' && hs.keysHere) {
      // Pilha de chaves expostas, em duas fileiras acima do cilindro.
      hs.keysHere.forEach((k, i) => personagem(g, 'chave', x - 3.0 + (i % 7) * 1.0, y + 2.1 + 0.95 * Math.floor(i / 7), 0.85, estadoDaCor(k.color, COLORS), t, { fase: (i * 0.29) % 1, alpha: hs.alpha * k.a, aspect: 1.5 }));
    }
  });
  hb.repos.forEach((p, i) => {
    const a = hs.repos[i] ?? 1;
    if (a > 0.001) G.repoGlyph(g, p[0], p[1], 1.4, { alpha: hs.alpha * a });
  });
}

/** Enlace gateway -> plataforma (internet publica), canal de comando e no do gateway. */
function drawLinks(g, w, st, t) {
  const L = st.link;
  if (L.k > 0.001) {
    G.dottedLine(g, w.gateway, w.entry, { color: L.color || COLORS.ok, lw: G.LW.bold, dash: [0.9, 0.5], offset: -t * 1.5, alpha: L.alpha, k: L.k });
  }
  const ch = st.channel;
  if (ch.alpha > 0.01) {
    G.polyline(g, w.hub.channel, { color: COLORS.load, lw: G.LW.base, dash: [0.3, 0.5], alpha: ch.alpha * 0.85 });
  }
  // Gateway (servidor de pacotes): no unico na borda; trinca (rachadura) e barreira.
  const gw = st.gateway;
  const [x, y] = w.gateway;
  // Servidor de pacotes = pacote-personagem; a trinca vira olhos em X + curativo (falha), sem risco solto.
  G.box(g, x, y, 4.0, 4.0, { r: 0.9, color: COLORS.zone, lw: G.LW.base, fillColor: COLORS.regioes[2], alpha: 1 });
  personagem(g, 'pacote', x, y, 2.6, { fail: clamp(gw.crack) }, t, { fase: 0.77, aspect: 1.3 });
  if (gw.barrier > 0.01) {
    G.box(g, x, y, 5.0 + 0.6 * (1 - gw.barrier), 5.0 + 0.6 * (1 - gw.barrier), { r: 0.9, color: COLORS.ok, lw: G.LW.bold * 1.3, alpha: gw.barrier });
    personagem(g, 'escudo', x + 2.9, y + 2.9, 2.0, {}, t, { fase: 0.4, alpha: gw.barrier });
  }
}

const FLYERS = {
  note: (g, f) => personagem(g, 'documento', f.p[0], f.p[1], 1.9, f.hollow ? { load: 1 } : {}, f.t, { fase: 0.3, alpha: f.a, aspect: 0.82 }),
  key: (g, f) => personagem(g, 'chave', f.p[0], f.p[1], 1.1 * (f.s || 0.8), estadoDaCor(f.color || COLORS.load, COLORS), f.t, { fase: 0.6, alpha: f.a, aspect: 1.5 }),
  parcel: (g, f) => G.parcelGlyph(g, f.p[0], f.p[1], f.s || 1.0, { alpha: f.a }),
  file: (g, f) => G.fileGlyph(g, f.p[0], f.p[1], f.s || 1.2, { color: COLORS.fail, alpha: f.a }),
  repo: (g, f) => G.repoGlyph(g, f.p[0], f.p[1], f.s || 1.4, { alpha: f.a }),
  dot: (g, f) => G.dot(g, f.p[0], f.p[1], f.s || 0.35, { color: f.color || COLORS.traffic, alpha: f.a }),
  trophy: (g, f) => G.trophyGlyph(g, f.p[0], f.p[1], f.s || 1.8, { alpha: f.a }),
  lock: (g, f) => personagem(g, 'cadeado', f.p[0], f.p[1], 1.4 * (f.s || 2.0), {}, f.t, { fase: 0.2, alpha: f.a, aspect: 0.9 }),
  check: (g, f) => G.checkGlyph(g, f.p[0], f.p[1], f.s || 1.6, { k: f.k ?? 1, alpha: f.a }),
  ping: (g, f) => G.ping(g, f.p[0], f.p[1], f.s || 3, f.k, { color: f.color || COLORS.ok, alpha: f.a }),
  beam: (g, f) => G.dottedLine(g, f.p, f.to, { color: f.color || COLORS.fail, lw: G.LW.bold, dash: [0.5, 0.4], offset: -f.t * 2, alpha: f.a, k: f.k ?? 1 }),
  path: (g, f) => G.polyline(g, f.pts, { color: f.color || COLORS.ink, lw: G.LW.base, dash: [0.3, 0.5], alpha: f.a }),
  gear: (g, f) => G.gearGlyph(g, f.p[0], f.p[1], f.s || 1, { rot: f.rot || 0, alpha: f.a }),
};

/** Agentes (hexagonos): pulso quando trabalham; carga levada acima; pausa e quarentena. */
function drawAgents(g, st, t) {
  st.agents.forEach((ag, i) => {
    if (ag.alpha <= 0.001) return;
    const [x, y] = ag.p;
    // Crossfade de cor do agente: verde (normal) -> ocre (fora da regra) -> cinza (em quarentena).
    // Agente = robo-personagem: fora da regra = suando (ocre); em quarentena = dormindo (cinza).
    personagem(g, 'robo', x, y, 3.4, { load: ag.heat || 0, off: ag.grey || 0 }, t, { fase: (i * 0.17) % 1, alpha: ag.alpha });
    if (ag.pause > 0.01) G.pauseGlyph(g, x, y + 2.3, 1.4, { alpha: ag.pause });
    if (ag.cage > 0.01) G.box(g, x, y, 4.2, 4.2, { r: 0.3, color: COLORS.fail, lw: G.LW.bold, alpha: ag.cage, dash: ag.cage < 0.99 ? [0.5, 0.35] : null });
  });
}

/** Sobreposicoes: radares, enlace de deteccao, calendario, painel de log, trofeu, olho, atividade. */
function drawOverlays(g, w, st, t) {
  const rd = st.radars;
  if (rd.alpha > 0.01) {
    // Monitores = torre de vigia; desligada = dormindo.
    personagem(g, 'vigia', w.hub.radar[0], w.hub.radar[1], 4.0, { off: 1 - rd.hub }, t, { fase: 0.45, alpha: rd.alpha, aspect: 0.8 });
    personagem(g, 'vigia', w.sandbox.radar[0], w.sandbox.radar[1], 4.0, { off: 1 - rd.sandbox }, t, { fase: 0.85, alpha: rd.alpha, aspect: 0.8 });
    if (rd.link > 0.01) G.dottedLine(g, w.sandbox.radar, w.hub.radar, { color: COLORS.ink, lw: G.LW.base, dash: [0.5, 0.5], offset: -t, alpha: rd.alpha * 0.8, k: rd.link });
  }
  const cal = st.calendar;
  if (cal.alpha > 0.01) {
    const c = w.calendar;
    const n = cal.marks.length;
    for (let i = 0; i < n; i++) {
      const x = c.x + (i - (n - 1) / 2) * c.size * 1.3;
      const cur = clamp(1 - Math.abs(cal.day - i) * 2);
      const past = clamp(cal.day - i + 0.5);
      G.dayTile(g, x, c.y, c.size, { current: cur, past, mark: past > 0.5 ? cal.marks[i] : null, alpha: cal.alpha });
    }
    const px = c.x + (clamp(cal.day, 0, n - 1) - (n - 1) / 2) * c.size * 1.3;
    g.beginPath();
    g.moveTo(px, c.y - c.size * 0.75);
    g.lineTo(px + 0.5, c.y - c.size * 0.75 - 0.7);
    g.lineTo(px - 0.5, c.y - c.size * 0.75 - 0.7);
    g.closePath();
    g.fillStyle = COLORS.ink;
    g.globalAlpha = cal.alpha;
    g.fill();
    g.globalAlpha = 1;
  }
  if (st.log.alpha > 0.01) G.logPanel(g, w.sandbox.log[0], w.sandbox.log[1], 6.2, 6.6, { scribble: st.log.scribble, alpha: st.log.alpha });
  if (st.eye.alpha > 0.01) {
    const [x, y] = w.sandbox.eye;
    // Monitor que passa a vigiar a zona: vigia que acorda (olho abre).
    personagem(g, 'vigia', x, y, 5.0, { off: 1 - st.eye.open }, t, { fase: 0.05, alpha: st.eye.alpha, aspect: 0.8 });
  }
}

export function createExperiment(canvas) {
  canvas.width = RENDER_W;
  canvas.height = RENDER_H;
  const g = canvas.getContext('2d');
  const world = buildWorld();
  const guides = new URLSearchParams(location.search).has('guides');

  function renderAt(t) {
    const st = clipState(CLIP, t, world);
    const cam = st.cam;
    const s = PX_PER_UNIT * cam.zoom;
    drawBackground(g, cam, s);
    // Faixa de legenda (18% inferior livre, CAPTION_SAFE_FRACTION): nada do diagrama entra nos 18% de baixo, nem com a camera aproximada;
    // so o fundo e a grade continuam ali. Recorte retangular na area util, antes da transformacao de mundo.
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.beginPath();
    g.rect(0, 0, RENDER_W, SAFE_H);
    g.clip();
    // Transformacao de mundo: y para cima, foco no centro da area util.
    g.setTransform(s, 0, 0, -s, RENDER_W / 2 - cam.x * s, SAFE_H / 2 + cam.y * s);
    g.lineJoin = 'round';
    drawHub(g, world, st, t);
    drawSandbox(g, world, st, t);
    drawLinks(g, world, st, t);
    for (const f of st.under) FLYERS[f.kind]?.(g, { t, ...f });
    drawOverlays(g, world, st, t);
    drawAgents(g, st, t);
    for (const f of st.flyers) {
      if (f.a > 0.001) FLYERS[f.kind]?.(g, { t, ...f });
    }
    g.restore();
    if (st.fade > 0.001) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = COLORS.bg;
      g.globalAlpha = clamp(st.fade);
      g.fillRect(0, 0, RENDER_W, RENDER_H);
      g.globalAlpha = 1;
    }
    if (guides) drawGuides(g);
  }

  return { renderAt };
}
