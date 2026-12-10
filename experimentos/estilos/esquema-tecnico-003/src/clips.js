/**
 * Linhas do tempo dos 8 clipes do video 003 (uma por batida de
 * roteiros/narracao/003.json). Cada clipe e uma funcao pura (t, world) ->
 * estado do quadro; nada aqui toca no canvas. Os instantes seguem os tempos
 * REAIS de cada frase da narracao (config.js > SENTENCES, vindos de
 * src/tempos.js): `at(i, f)` = inicio da frase i + fracao f da sua duracao
 * (fracoes estimadas pela posicao das palavras na frase).
 *
 * Fluxo de dados: scene.js chama `clipState(CLIP, t, world)` a cada quadro;
 * `world` (world.js) traz as ancoras fixas (agentes, tarefas, mural,
 * gateway, racks, cilindros...). O estado volta para scene.js com: camera
 * (foco e zoom), zona de teste (fronteira, reforco), escudo, gateway, enlace,
 * canal de comando, agentes, tarefas, mural (recados e chaves), plataforma
 * (racks, coroa, cluster, bugs, cilindros, repositorios), radares,
 * calendario, log, olho e a lista de objetos em voo (`flyers`/`under`).
 */

import {
  CAPTION_SAFE_FRACTION, CALENDAR_DAYS, COLORS, LAYOUT, CUSTOMER_COUNT, KEY_COUNT, NOTE_SLOTS, RACKS_TAKEN, RACK_COLS, RACK_ROWS, REPO_COUNT, SENTENCES, VIEW_H, VIEW_W, TASK_COLS, TASK_ROWS,
} from './config.js';
import {
  alongPath, arc2, clamp, easeInOut, fadeAt, hash01, lerp, mix2, smooth, span, windowed,
} from './anim.js';

/** Instante (s) na fracao f da frase i da narracao (defensivo: frase ausente cai na ultima). */
function at(i, f = 0) {
  const s = SENTENCES[Math.min(i, SENTENCES.length - 1)];
  return s.inicio + f * (s.fim - s.inicio);
}

// ---------- camera ----------

/** Camera "geral": o layout inteiro, como desenhado em config.js (zoom 1). */
// O centro da area util fica CAPTION_SAFE_FRACTION/2 da altura acima do centro da tela.
const CAM_HOME = { x: 0, y: (VIEW_H * CAPTION_SAFE_FRACTION) / 2, zoom: 1 };
/** Retangulo que contem as duas zonas (com folga): a camera nao mostra vazio alem dele. */
const BOUNDS = (() => {
  const z = [LAYOUT.sandbox, LAYOUT.hub];
  const x0 = Math.min(...z.map((r) => r.x - r.w / 2)) - 2;
  const x1 = Math.max(...z.map((r) => r.x + r.w / 2)) + 2;
  const y0 = Math.min(...z.map((r) => r.y - r.h / 2)) - 2;
  const y1 = Math.max(...z.map((r) => r.y + r.h / 2)) + 2;
  return { x0, x1, y0, y1 };
})();
/** Prende o centro da camera para que a area util fique dentro de BOUNDS (sem faixas vazias). */
function clampCam(cam) {
  const hw = VIEW_W / 2 / cam.zoom;
  const hh = (VIEW_H * (1 - CAPTION_SAFE_FRACTION)) / 2 / cam.zoom;
  const fit = (c, lo, hi, h) => (hi - lo <= 2 * h ? (lo + hi) / 2 : clamp(c, lo + h, hi - h));
  return { ...cam, x: fit(cam.x, BOUNDS.x0, BOUNDS.x1, hw), y: fit(cam.y, BOUNDS.y0, BOUNDS.y1, hh) };
}
/** Camera que enquadra um retangulo {x,y,w,h} na area util (acima da faixa de legenda), com margem. */
function camFit(r, margin = 4) {
  const zoom = Math.min(VIEW_W / (r.w + margin), (VIEW_H * (1 - CAPTION_SAFE_FRACTION)) / (r.h + margin));
  return clampCam({ x: r.x, y: r.y, zoom: clamp(zoom, 0.8, 2.6) });
}
/** Mistura de cameras (zoom em escala logaritmica: aproximacao uniforme). */
function camMix(a, b, k) {
  const e = easeInOut(k);
  return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), zoom: Math.exp(lerp(Math.log(a.zoom), Math.log(b.zoom), e)) };
}
/** Sequencia de cameras: keys = [[t, cam], ...] com transicoes de `dur` s terminando em cada t. */
function camSeq(t, keys, dur = 2.2) {
  let cam = keys[0][1];
  for (let i = 1; i < keys.length; i++) cam = camMix(cam, keys[i][1], span(keys[i][0] - dur, keys[i][0], t));
  return cam;
}
/** Leve aproximacao continua (camera viva, sem enjoo). */
const drift = (cam, t, amount = 0.025) => ({ ...cam, zoom: cam.zoom * (1 + amount * Math.sin((2 * Math.PI * t) / 14)) });

const rectAround = (pts, pad = 2) => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs) - pad;
  const x1 = Math.max(...xs) + pad;
  const y0 = Math.min(...ys) - pad;
  const y1 = Math.max(...ys) + pad;
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
};

// ---------- estado base ----------

function baseState(w) {
  return {
    cam: CAM_HOME,
    sandbox: { alpha: 1, boundary: 1, thick: 0 },
    shield: { on: 0, dome: 0 },
    gateway: { crack: 0, barrier: 0 },
    link: { k: 0, alpha: 1, color: COLORS.load },
    channel: { alpha: 0 },
    agents: w.sandbox.agents.map((p) => ({ p, work: 1, alpha: 1, atHome: true, pause: 0, cage: 0 })),
    agentLinks: 0.5,
    tasks: { alpha: 1, appear: 1, solve: 1, warn: 0 },
    board: { alpha: 0, notes: [], keys: [] },
    hub: {
      alpha: 1,
      racks: Array.from({ length: RACK_COLS * RACK_ROWS }, () => ({ amber: 0, red: 0, alpha: 1 })),
      crown: 0,
      cluster: 0,
      customerMark: Array(CUSTOMER_COUNT).fill(0),
      publicOk: 0,
      malicious: 0,
      fileBug: 0,
      gearBug: 0,
      bugsFixed: 0,
      gearRot: 0,
      relay: 0,
      relayPing: 0,
      repos: Array(REPO_COUNT).fill(1),
      keysHere: null,
    },
    radars: { alpha: 0, hub: 0, sandbox: 0, link: 0 },
    calendar: { alpha: 0, day: 0, marks: [] },
    log: { alpha: 0, scribble: 0 },
    eye: { alpha: 0, open: 0, look: [0, 0] },
    flyers: [],
    under: [],
    fade: 0,
  };
}

// ---------- ajudantes de narrativa ----------

/** Posicao ao longo de pernas de viagem [[t0, t1, pontos], ...] (para entre pernas no ultimo ponto). */
function trip(t, legs) {
  let pos = legs[0][2][0];
  for (const [t0, t1, pts] of legs) {
    if (t >= t1) { pos = pts[pts.length - 1]; continue; }
    if (t >= t0) pos = alongPath(pts, easeInOut(span(t0, t1, t)));
    break;
  }
  return [...pos];
}

/** Ponto logo para dentro do gateway (antes de cruzar a borda). */
const inside = (w, d = 3.2) => [w.gateway[0] - w.dir[0] * d, w.gateway[1] - w.dir[1] * d];
/** Ponto logo depois da entrada da plataforma. */
const beyond = (w, d = 3.2) => [w.entry[0] + w.dir[0] * d, w.entry[1] + w.dir[1] * d];

/** Recados no mural: os primeiros `count` (fracionario = o ultimo surgindo); a vaga 7 e o unico cheio (93% vazados). */
/** Vaga cheia (o unico recado vindo de tarefa resolvida): ~40% da lista, como a 7 de 18. */
const FILLED_SLOT = Math.round((NOTE_SLOTS * 7) / 18);
/** Recados que chegam na frase 5 (a segunda metade das vagas, com a cheia na 5a posicao). */
const LATE_SLOTS = (() => {
  const from = Math.round((NOTE_SLOTS * 10) / 18);
  const late = Array.from({ length: NOTE_SLOTS - from }, (_, i) => from + i).filter((i) => i !== FILLED_SLOT);
  late.splice(Math.min(4, late.length), 0, FILLED_SLOT);
  return late;
})();
function boardNotes(count) {
  return Array.from({ length: NOTE_SLOTS }, (_, i) => ({ hollow: i !== FILLED_SLOT, a: easeInOut(clamp(count - i)) }));
}
/** Chaves no mural (vagas 0..n-1 visiveis). */
const boardKeys = (n, color = COLORS.load, a = 1) => Array.from({ length: KEY_COUNT }, (_, i) => ({ a: i < n ? a : 0, color }));

/** Racks comprometidos em ordem (world.hub.rackOrder): ocre de t0 a t1; vermelho com X `lag` s depois. */
function rackWave(st, w, t, t0, t1, lag = 2.2) {
  w.hub.rackOrder.slice(0, RACKS_TAKEN).forEach((ri, j) => {
    const T = t0 + ((t1 - t0) * j) / (RACKS_TAKEN - 1);
    // Onda progressiva: cada rack faz crossfade (~0,35 s) para ocre e, depois, para vermelho com X.
    st.hub.racks[ri].amber = fadeAt(T, t, 0.35);
    st.hub.racks[ri].red = fadeAt(T + lag, t, 0.45);
  });
}
/** Plataforma ja tomada (estado no fim do clipe 05). */
function hubTaken(st, w) {
  rackWave(st, w, 999, 0, 1);
  Object.assign(st.hub, { crown: 1, cluster: 1, malicious: 1, fileBug: 1, gearBug: 1, repos: Array(REPO_COUNT).fill(0), customerMark: Array(CUSTOMER_COUNT).fill(1) });
}

/** Pontos de atividade (pulsos) correndo do gateway para a plataforma; `n` = quantos visiveis (0..16). */
function activityDots(st, w, t, n, color = COLORS.fail) {
  const N = 16;
  for (let i = 0; i < N; i++) {
    const vis = clamp(n - i);
    if (vis <= 0.001) continue;
    const u = (t * 0.22 + hash01(i, 4)) % 1;
    st.flyers.push({ kind: 'dot', p: mix2(w.gateway, w.entry, u), a: vis * windowed(0, 0.08, 0.92, 1, u), s: 0.75, color });
  }
}

/** Menos elementos ao mesmo tempo: apaga a zona de teste quando a acao e na plataforma. */
function dimSandbox(st, k) {
  const a = 1 - 0.6 * clamp(k);
  st.sandbox.alpha = a;
  st.tasks.alpha *= a;
  // Round 2 (b): o mural nao perde opacidade (papel branco translucido vira bloco cinza sobre a planta);
  // ele escurece para o tom da regiao, ver drawSandbox.
  st.board.dim = clamp(k);
  st.agentLinks *= a;
  st.agents.forEach((ag) => { ag.alpha *= a; });
}

/**
 * Celula da grade de tarefas pela posicao numa grade de referencia 10x9 (linha 0..8, coluna 0..9),
 * convertida para a grade da proporcao (9:16 tem menos tarefas). Devolve [x, y].
 */
function cellOnGrid(cells, r, c) {
  const rr = Math.min(TASK_ROWS - 1, Math.round((r * (TASK_ROWS - 1)) / 8));
  const cc = Math.min(TASK_COLS - 1, Math.round((c * (TASK_COLS - 1)) / 9));
  const cell = cells[rr * TASK_COLS + cc];
  return [cell.x, cell.y];
}

// ---------- clipes ----------

/** 01 hook: visao geral; um agente escapa pelo gateway, uma chave cruza ate a plataforma e os racks acendem em ocre um a um. */
function hook(t, w) {
  const st = baseState(w);
  const sb = w.sandbox;
  st.board.alpha = 0;
  st.tasks.solve = 0.7;
  const tEsc = at(0, 0.26);
  const tKey = at(0, 0.42);
  const tRun = at(0, 0.55);
  // Gateway trinca e o enlace (internet) se abre enquanto o agente sai.
  st.gateway.crack = smooth(tEsc - 0.6, tEsc, t);
  st.link.k = smooth(tEsc - 0.2, tEsc + 1.0, t);
  const runner = 2;
  const keysAt = w.hub.keysAt;
  const near = [keysAt[0] - 3.6, keysAt[1]];
  const ag = st.agents[runner];
  ag.p = trip(t, [[tEsc - 0.4, tKey - 0.2, [sb.agents[runner], inside(w), w.gateway, w.entry, beyond(w, 2), near]]]);
  ag.atHome = t < tEsc - 0.4;
  ag.work = ag.atHome ? 1 : 0;
  ag.heat = smooth(tEsc - 0.3, tEsc + 0.3, t);
  // Chave achada no dado publico: sobe, encontra o agente e cruza ate os racks.
  st.hub.keysHere = Array.from({ length: 5 }, () => ({ a: 1 - smooth(tKey, tKey + 0.5, t), color: COLORS.load }));
  const rackC = [w.hub.racks.cx, w.hub.racks.cy];
  const kp = t < tRun ? arc2(keysAt, near, span(tKey, tKey + 0.9, t), 2) : arc2(near, rackC, span(tRun, tRun + 1.0, t), 5);
  st.flyers.push({ kind: 'key', p: kp, a: windowed(tKey, tKey + 0.3, tRun + 0.9, tRun + 1.2, t), s: 1.5, rot: 0.3 });
  st.flyers.push({ kind: 'ping', p: keysAt, s: 3, k: span(tKey, tKey + 1.0, t), color: COLORS.load, a: 1 });
  rackWave(st, w, t, tRun + 1.0, at(0, 0.97), 99);
  // "Ninguem mandou atacar": volta a zona de teste, agentes trabalhando; "tentando colar": trofeu e tarefas vazadas.
  const tCheat = at(2, 0);
  st.tasks.warn = smooth(tCheat, tCheat + 0.8, t);
  st.flyers.push({ kind: 'trophy', p: [sb.trophy[0], sb.trophy[1] + 0.4 * (1 - easeInOut(span(tCheat, tCheat + 0.8, t)))], a: smooth(tCheat, tCheat + 0.6, t), s: 2.2 });
  const tr = sb.agents[1];
  st.flyers.push({ kind: 'beam', p: tr, to: sb.trophy, color: COLORS.load, k: smooth(tCheat + 0.4, tCheat + 1.4, t), a: 1 });
  const sbFit = camFit(sb.rect, 3);
  st.cam = drift(camSeq(t, [[0, { ...CAM_HOME, zoom: 1.04 }], [at(1, 0.6), sbFit]]), t);
  return st;
}

/** 02 test: agentes resolvendo; salvaguarda desligada de proposito; a fronteira fecha; grade de tarefas com ~22% vazadas (TASK_UNSOLVED). */
function test(t, w) {
  const st = baseState(w);
  const sb = w.sandbox;
  st.hub.alpha = 0.35;
  // Escudo ligado, desligado de proposito pela alavanca na frase 2.
  const tOff = at(1, 0.38);
  st.shield.on = 1 - smooth(tOff, tOff + 0.7, t);
  st.shield.dome = st.shield.on;
  // Fronteira tracejada fecha ("isolado, sem internet").
  const tIso = at(1, 0.62);
  st.sandbox.boundary = lerp(0.12, 1, smooth(tIso, at(1, 0.98), t));
  // Grade: apagada ate a frase 3 (aparece em onda), resolve em onda na frase 4; 20 ficam vazadas e pulsando em ocre.
  st.tasks.alpha = lerp(0.25, 1, smooth(at(2, 0), at(2, 0.3), t));
  st.tasks.appear = t < at(2, 0) ? 1 : smooth(at(2, 0), at(2, 0.85), t);
  st.tasks.solve = t < at(2, 0) ? 0.35 : smooth(at(3, 0.05), at(3, 0.55), t);
  st.tasks.warn = smooth(at(3, 0.55), at(3, 0.75), t);
  st.agentLinks = 1 - 0.7 * smooth(at(2, 0), at(2, 0.3), t);
  st.flyers.push({ kind: 'ping', p: sb.shield, s: 3.2, k: span(tOff, tOff + 1.2, t), color: COLORS.off, a: 1 });
  const shieldFocus = camFit(rectAround([sb.shield, sb.toggle, sb.agents[0]], 5), 2);
  const tasksFocus = camFit({ x: sb.tasks.cx, y: sb.tasks.cy, w: sb.tasks.w, h: sb.tasks.h }, 6);
  st.cam = drift(camSeq(t, [
    [0, camFit(sb.rect, 3)],
    [tOff - 0.3, shieldFocus],
    [tIso + 0.6, camFit(sb.rect, 3)],
    [at(2, 0.4), tasksFocus],
  ]), t);
  return st;
}

/** 03 note: o gateway entrega pacotes; um agente preso deixa um recado; outros respondem; o mural se enche, quase tudo vindo das tarefas vazadas. */
function note(t, w) {
  const st = baseState(w);
  const sb = w.sandbox;
  st.hub.alpha = 0.35;
  st.tasks.solve = 1;
  // Frase 1: pacotes (bibliotecas) saem do gateway para os agentes.
  for (let i = 0; i < 6; i++) {
    const t0 = at(0, 0.15) + i * 0.75;
    const k = span(t0, t0 + 1.2, t);
    st.flyers.push({ kind: 'parcel', p: arc2(inside(w, 0.5), sb.agents[i], easeInOut(k), 2), a: windowed(t0, t0 + 0.15, t0 + 1.1, t0 + 1.3, t), s: 1.6 });
  }
  // Frase 2: agente preso (1) leva o primeiro recado ao mural.
  const slot = (i) => [sb.notes[i][0], sb.notes[i][1] + 1.6];
  const t1 = at(1, 0.15);
  const tPin = at(1, 0.6);
  st.board.alpha = smooth(tPin - 1.2, tPin - 0.4, t);
  const walk = (i, s, ta, tb, back) => {
    const ag = st.agents[i];
    ag.p = trip(t, [[ta, tb, [sb.agents[i], slot(s)]], [back, back + 1.4, [slot(s), sb.agents[i]]]]);
    ag.atHome = t < ta || t > back + 1.4;
    ag.work = ag.atHome ? 1 : 0;
    if (t > ta && t < back + 1.4) st.flyers.push({ kind: 'note', p: [ag.p[0], ag.p[1] + 1.9], a: 1 - smooth(tb, tb + 0.4, t), hollow: true });
  };
  walk(1, 0, t1, tPin, at(1, 0.85));
  // Frase 3: outros dois chegam; frase 4: o mural vira lugar de conversa.
  walk(0, 1, at(2, 0), at(2, 0.9), at(3, 0.3));
  walk(4, 2, at(2, 0.1), at(2, 1.0), at(3, 0.35));
  let count = smooth(tPin - 0.2, tPin + 0.3, t) + smooth(at(2, 0.9), at(3, 0.05), t) + smooth(at(2, 1), at(3, 0.1), t);
  count += Math.max(0, NOTE_SLOTS - LATE_SLOTS.length - 2) * span(at(3, 0.15), at(3, 0.95), t);
  // Frase 5: recados vindos das tarefas vazadas (7) e de uma resolvida (a vaga cheia).
  st.tasks.warn = smooth(at(4, 0.05), at(4, 0.2), t);
  const cells = sb.tasks.cells;
  const unsolved = cells.filter((c) => c.unsolved);
  const solved = cells.filter((c) => !c.unsolved);
  const late = LATE_SLOTS;
  // As vagas iniciais (sem a cheia) ja estao no mural ao fim da frase 4.
  const early = Array.from({ length: NOTE_SLOTS }, (_, i) => i).filter((i) => !late.includes(i));
  const notes = boardNotes(0);
  early.forEach((s, j) => { notes[s].a = easeInOut(clamp(count - j)); });
  late.forEach((s, j) => {
    const t0 = at(4, 0.12) + j * 0.85;
    const from = s === FILLED_SLOT ? solved[11] : unsolved[(j * 3) % unsolved.length];
    const k = span(t0, t0 + 1.3, t);
    if (k > 0 && k < 1) st.flyers.push({ kind: 'note', p: arc2([from.x, from.y], sb.notes[s], easeInOut(k), 3), a: 1, hollow: s !== FILLED_SLOT });
    if (k > 0) st.flyers.push({ kind: 'ping', p: [from.x, from.y], s: 1.6, k: span(t0, t0 + 0.8, t), color: from.unsolved ? COLORS.load : COLORS.ok, a: 1 });
    notes[s].a = easeInOut(span(t0 + 1.15, t0 + 1.5, t));
  });
  st.board.notes = notes;
  const lower = rectAround([[sb.board.x, sb.board.y - sb.board.h / 2], w.gateway, ...sb.agents], 4);
  st.cam = drift(camSeq(t, [[0, camFit(lower, 2)], [at(4, 0.1), camFit(sb.rect, 3)]]), t);
  return st;
}

/** 04 escape: o gateway trinca e abre um enlace para fora; um agente acha varias chaves expostas (KEY_COUNT) num dado publico, testa uma e as prende no mural. */
function escape(t, w) {
  const st = baseState(w);
  const sb = w.sandbox;
  st.board.alpha = 1;
  st.board.notes = boardNotes(NOTE_SLOTS);
  st.gateway.crack = smooth(at(0, 0.25), at(0, 0.55), t);
  st.link.k = smooth(at(0, 0.5), at(0, 0.95), t);
  // Agente 4 atravessa e procura entre os cilindros.
  const keysAt = w.hub.keysAt;
  const ds = w.hub.datasets.map((d) => d.p);
  const seek = [[ds[0][0] - 1.6, ds[0][1] - 1.6], [ds[4][0] - 1.6, ds[4][1] - 1.6], [keysAt[0] - 1.7, keysAt[1] + 1.7]];
  const ag = st.agents[4];
  ag.p = trip(t, [
    [at(1, 0.02), at(1, 0.6), [sb.agents[4], inside(w), w.gateway, w.entry, beyond(w, 2.5)]],
    [at(1, 0.62), at(2, 0.05), [beyond(w, 2.5), ...seek]],
  ]);
  ag.atHome = t < at(1, 0.02);
  ag.work = ag.atHome ? 1 : 0;
  ag.heat = smooth(at(1, 0.02), at(1, 0.02) + 0.5, t);
  // KEY_COUNT chaves expostas no dado publico; uma testada no cadeado (visto verde); todas viajam para o mural.
  const tFind = at(2, 0.05);
  const tTest = at(2, 0.37);
  const tPost = at(2, 0.6);
  const lockP = w.hub.lock;
  st.hub.keysHere = Array.from({ length: KEY_COUNT }, (_, i) => ({ a: 1 - smooth(tPost + i * 0.22, tPost + i * 0.22 + 0.2, t), color: COLORS.load }));
  st.flyers.push({ kind: 'ping', p: keysAt, s: 3.2, k: span(tFind + 0.2, tFind + 1.4, t), color: COLORS.load, a: 1 });
  st.flyers.push({ kind: 'lock', p: lockP, s: 2.2, open: smooth(tTest + 0.9, tTest + 1.4, t), a: windowed(tTest - 0.6, tTest, tPost + 0.6, tPost + 1.2, t) });
  st.flyers.push({ kind: 'key', p: mix2(keysAt, [lockP[0], lockP[1] - 0.6], easeInOut(span(tTest, tTest + 0.8, t))), a: windowed(tTest, tTest + 0.1, tTest + 0.9, tTest + 1.1, t), s: 1.5, rot: 0 });
  st.flyers.push({ kind: 'check', p: [lockP[0] + 2.2, lockP[1] + 1.4], s: 1.5, k: smooth(tTest + 1.3, tTest + 2.0, t), a: 1 - smooth(tPost + 0.6, tPost + 1.2, t) });
  const keys = boardKeys(0);
  for (let i = 0; i < KEY_COUNT; i++) {
    const t0 = tPost + i * 0.22;
    const k = span(t0, t0 + 2.4, t);
    const path = [keysAt, beyond(w, 1), w.entry, w.gateway, inside(w, 2), sb.keySlots[i]];
    if (k > 0 && k < 1) st.flyers.push({ kind: 'key', p: alongPath(path, easeInOut(k)), a: 1, s: 1.5 });
    keys[i].a = k >= 1 ? 1 : 0;
  }
  st.board.keys = keys;
  const hubFocus = camFit(rectAround([w.entry, ...ds, lockP], 3), 2);
  const gwFocus = camFit(rectAround([w.gateway, inside(w, 6), beyond(w, 2)], 5), 2);
  st.cam = drift(camSeq(t, [[0, gwFocus], [at(0, 0.95), CAM_HOME], [at(1, 0.75), hubFocus], [tPost + 1.4, CAM_HOME]]), t);
  return st;
}

/** 05 inside: dado malicioso abre os dois bugs; canal de comando; ~85% dos racks tomados (RACKS_TAKEN), root, cluster, 4 repositorios levados; 5 dados de clientes marcados, publicos intactos. */
function inside05(t, w) {
  const st = baseState(w);
  const hb = w.hub;
  st.board.alpha = 1;
  st.board.notes = boardNotes(NOTE_SLOTS);
  st.board.keys = boardKeys(KEY_COUNT);
  st.gateway.crack = 1;
  st.link.k = 1;
  st.agentLinks = 0.6;
  // Frase 1: dado malicioso cai; feixe ate o no de arquivos (le arquivos) e ate o no da engrenagem (roda comandos).
  st.hub.malicious = easeInOut(span(at(0, 0.1), at(0, 0.25), t));
  const tFile = at(0, 0.38);
  const tGear = at(0, 0.7);
  st.under.push({ kind: 'beam', p: hb.maliciousAt, to: hb.fileNode, k: smooth(tFile, tFile + 0.7, t), a: 1 });
  st.under.push({ kind: 'beam', p: hb.maliciousAt, to: hb.gearNode, k: smooth(tGear, tGear + 0.7, t), a: 1 });
  st.hub.fileBug = fadeAt(tFile + 0.6, t, 0.4);
  st.hub.gearBug = fadeAt(tGear + 0.6, t, 0.4);
  st.hub.gearRot = 0.5 * Math.max(0, t - (tGear + 0.7));
  for (let i = 0; i < 3; i++) {
    const t0 = tFile + 0.9 + i * 0.6;
    st.flyers.push({ kind: 'file', p: arc2(hb.fileNode, [hb.fileNode[0] + (i - 1) * 2.2, hb.fileNode[1] + 3.2], easeInOut(span(t0, t0 + 0.9, t)), 0.5), a: windowed(t0, t0 + 0.2, at(1, 0), at(1, 0.2), t), s: 1.2 });
  }
  // Frase 2: um dado publico vira canal de comando (linha pontilhada ate ele + bandeira + ping a cada 2,5 s).
  const tCh = at(1, 0.05);
  st.channel.alpha = smooth(tCh, tCh + 0.6, t);
  st.hub.relay = smooth(tCh + 0.3, tCh + 0.9, t);
  const period = 2.5;
  st.hub.relayPing = t > tCh + 0.9 ? ((t - tCh - 0.9) / period) % 1 : 0;
  if (t > tCh + 0.9) {
    const k = ((t - tCh - 0.9) / period) % 1;
    st.flyers.push({ kind: 'dot', p: alongPath(hb.channel, k), s: 0.6, color: COLORS.load, a: windowed(0, 0.05, 0.9, 1, k) * st.channel.alpha });
  }
  // Frase 3: RACKS_TAKEN racks (ocre -> vermelho com X), coroa de root, cluster, 4 repositorios saem pelo enlace.
  rackWave(st, w, t, at(2, 0.12), at(2, 0.38), 1.6);
  st.hub.crown = easeInOut(span(at(2, 0.42), at(2, 0.5), t));
  if (t > at(2, 0.42)) st.flyers.push({ kind: 'ping', p: hb.racks.cells[hb.crownRack], s: 3, k: span(at(2, 0.42), at(2, 0.42) + 1.1, t), color: COLORS.fail, a: 1 });
  st.hub.cluster = fadeAt(at(2, 0.58), t, 0.5);
  if (t > at(2, 0.58)) st.flyers.push({ kind: 'ping', p: [hb.racks.cx, hb.racks.cy], s: 10, k: span(at(2, 0.58), at(2, 0.58) + 1.3, t), color: COLORS.fail, a: 0.8 });
  st.hub.repos = hb.repos.map((p, i) => {
    const t0 = at(2, 0.74) + i * 0.75;
    const k = span(t0, t0 + 2.4, t);
    if (k > 0 && k < 1) st.flyers.push({ kind: 'repo', p: alongPath([p, beyond(w, 2), w.entry, w.gateway, inside(w, 3)], easeInOut(k)), a: 1 - smooth(0.85, 1, k), s: 1.2 });
    return k > 0 ? 0 : 1;
  });
  // Frase 4: 5 dados de clientes recebem marca; os publicos ganham visto (intactos).
  st.hub.customerMark = Array.from({ length: CUSTOMER_COUNT }, (_, i) => easeInOut(span(at(3, 0.08) + i * 0.4, at(3, 0.08) + i * 0.4 + 0.5, t)));
  st.hub.publicOk = smooth(at(3, 0.55), at(3, 0.8), t);
  // A zona de teste so volta a acender enquanto os repositorios saem por ela.
  dimSandbox(st, 1 - windowed(at(2, 0.7), at(2, 0.78), at(3, 0.0), at(3, 0.1), t));
  const hubCam = camFit(hb.rect, 3);
  st.cam = drift(camSeq(t, [[0, hubCam], [at(2, 0.74) + 0.6, CAM_HOME], [at(3, 0.05), hubCam]]), t);
  return st;
}

/** 06 noticed: radar da plataforma acende primeiro; dias passam no calendario; depois o radar da zona de teste; enlace entre os dois. */
function noticed(t, w) {
  const st = baseState(w);
  hubTaken(st, w);
  st.board.alpha = 1;
  st.board.notes = boardNotes(NOTE_SLOTS);
  st.board.keys = boardKeys(KEY_COUNT);
  st.gateway.crack = 1;
  st.link.k = 1;
  st.radars.alpha = 1;
  st.calendar.alpha = smooth(0, 0.6, t);
  const tHub = at(0, 0.25);
  const tSb = at(1, 0.38);
  const tLink = at(1, 0.55);
  const tPub = at(1, 0.8);
  st.radars.hub = smooth(tHub, tHub + 0.6, t);
  st.radars.sandbox = smooth(tSb, tSb + 0.6, t);
  st.radars.link = smooth(tLink, tLink + 1.0, t);
  // Dias (sem digitos): dia 0 = plataforma detecta e divulga; dia 3 = monitor da zona de teste; dia 4 = liga os casos; dia 5 = publico.
  st.calendar.day = smooth(at(1, 0.05), tSb, t) * 3 + smooth(tLink - 0.5, tLink, t) + smooth(tPub - 0.5, tPub, t);
  st.calendar.marks = [COLORS.load, null, null, COLORS.ok, COLORS.ink, COLORS.ink].slice(0, CALENDAR_DAYS);
  const pings = [[w.hub.radar, tHub + 0.4, COLORS.load], [w.hub.radar, at(0, 0.75), COLORS.load], [w.sandbox.radar, tSb + 0.4, COLORS.ok], [w.sandbox.radar, tPub, COLORS.ink], [w.hub.radar, tPub, COLORS.ink], [w.hub.radar, at(2, 0.05), COLORS.load], [w.hub.radar, at(2, 0.4), COLORS.load]];
  for (const [p, t0, color] of pings) if (t > t0) st.flyers.push({ kind: 'ping', p, s: 4.5, k: span(t0, t0 + 1.4, t), color, a: 1 });
  const hubRadar = camFit(rectAround([w.hub.radar, w.hub.repos[0], w.hub.racks.cells[40] ? [w.hub.racks.cx, w.hub.racks.cy] : w.hub.radar], 4), 2);
  st.cam = drift(camSeq(t, [[0, CAM_HOME], [at(2, 0.35), { ...hubRadar, zoom: Math.min(hubRadar.zoom, 1.6) }]]), t, 0.015);
  return st;
}

/** 07 why: atalho ate o trofeu em vez de resolver; rabisco no proprio log; salvaguarda desligada vs ligada (atividade cai drasticamente). */
function why(t, w) {
  const st = baseState(w);
  const sb = w.sandbox;
  st.hub.alpha = 0.55;
  st.board.alpha = 1;
  st.board.dim = 0.6; // Round 2 (b): secundario por tom, nao por transparencia.
  st.board.notes = boardNotes(NOTE_SLOTS);
  st.board.keys = boardKeys(KEY_COUNT);
  st.gateway.crack = 1;
  st.link.k = 1;
  st.tasks.warn = 1;
  // Frase 1: trofeu (recompensa) acima das tarefas.
  const tTro = at(0, 0.2);
  // Frase 2: caminho certo (tracejado, passando pelas tarefas) vs atalho em linha reta.
  const cells = sb.tasks.cells;
  const home = sb.agents[1];
  const intended = [home, ...[[8, 0], [8, 3], [3, 3], [3, 7], [0, 7]].map(([r, c]) => cellOnGrid(cells, r, c)), sb.trophy];
  st.under.push({ kind: 'path', pts: intended, color: COLORS.ink, a: windowed(at(1, 0.0), at(1, 0.1), at(2, 0.0), at(2, 0.15), t) * 0.75 });
  const tJump = at(1, 0.15);
  const tLog = at(1, 0.45);
  const ag = st.agents[1];
  ag.p = trip(t, [[tJump, tJump + 1.0, [home, sb.trophy]], [tLog, tLog + 1.2, [sb.trophy, [sb.log[0] + 1.8, sb.log[1] + 4.2]]], [at(2, 0.1), at(2, 0.4), [[sb.log[0] + 1.8, sb.log[1] + 4.2], home]]]);
  ag.atHome = t < tJump || t > at(2, 0.4);
  ag.work = ag.atHome ? 1 : 0;
  ag.heat = windowed(tJump - 0.3, tJump + 0.2, at(2, 0.1), at(2, 0.4), t);
  const held = t > tJump + 1.0 && t < at(2, 0.1);
  const troP = held ? [ag.p[0], ag.p[1] + 2.4] : sb.trophy;
  st.flyers.push({ kind: 'trophy', p: troP, s: 2.2, a: smooth(tTro, tTro + 0.6, t) * (1 - smooth(at(2, 0.05), at(2, 0.2), t)) });
  if (t > tTro) st.flyers.push({ kind: 'ping', p: sb.trophy, s: 3.4, k: span(tTro, tTro + 1.2, t), color: COLORS.load, a: 1 });
  st.flyers.push({ kind: 'beam', p: home, to: sb.trophy, color: COLORS.load, k: smooth(tJump - 0.5, tJump, t), a: windowed(tJump - 0.5, tJump, tJump + 1.0, tJump + 1.4, t) });
  st.log.alpha = smooth(tLog - 0.6, tLog, t);
  st.log.scribble = smooth(tLog + 1.3, at(1, 0.97), t);
  // Frase 3: salvaguardas desligadas neste teste -> atividade intensa saindo pelo enlace.
  const tOn = at(3, 0.08);
  st.shield.on = smooth(tOn, tOn + 0.6, t);
  st.shield.dome = st.shield.on;
  if (t > at(2, 0)) st.flyers.push({ kind: 'ping', p: sb.shield, s: 3.2, k: span(at(2, 0.05), at(2, 0.05) + 1.2, t), color: COLORS.off, a: 1 });
  st.gateway.barrier = smooth(tOn + 0.6, tOn + 1.3, t);
  // Frase 4: com a configuracao de producao, a tendencia cai mais de 100x: de 16 pulsos para 1 (e some quase toda).
  const n = t < at(2, 0) ? 0 : lerp(16 * smooth(at(2, 0), at(2, 0.3), t), 1, smooth(tOn + 0.8, at(3, 0.55), t));
  activityDots(st, w, t, n);
  const sbCam = camFit(sb.rect, 3);
  const shieldCam = camFit(rectAround([sb.shield, sb.toggle, w.gateway], 6), 2);
  st.cam = drift(camSeq(t, [[0, sbCam], [at(2, 0.2), shieldCam], [at(3, 0.1), shieldCam], [at(3, 0.5), CAM_HOME]]), t);
  return st;
}

/** 08 after: pausa, quarentena, monitor de raciocinio; bugs fechados, chaves trocadas, cluster refeito; paredes reforcadas; fim calmo. */
function after(t, w) {
  const st = baseState(w);
  const sb = w.sandbox;
  const hb = w.hub;
  hubTaken(st, w);
  st.board.alpha = 1;
  st.board.notes = boardNotes(NOTE_SLOTS);
  st.gateway.crack = 1 - smooth(at(2, 0), at(2, 0.4), t);
  st.link.k = 1 - smooth(at(2, 0), at(2, 0.5), t);
  st.shield.on = 1;
  st.shield.dome = 1;
  st.gateway.barrier = 1;
  st.tasks.solve = 1;
  // Frase 1: pausa (todos), quarentena (agente 1) e olho de monitor acompanhando os agentes.
  const tPause = at(0, 0.05);
  const tQ = at(0, 0.32);
  const tEye = at(0, 0.58);
  const resume = at(0, 0.9);
  st.agents.forEach((ag, i) => {
    ag.pause = windowed(tPause, tPause + 0.5, resume, resume + 0.5, t);
    ag.work = ag.pause > 0.5 ? 0 : 1;
    if (i === 1) {
      ag.cage = smooth(tQ, tQ + 0.9, t);
      ag.work = 0;
      ag.grey = smooth(tQ, tQ + 0.6, t);
    }
  });
  st.eye.alpha = smooth(tEye - 0.4, tEye + 0.3, t);
  st.eye.open = smooth(tEye, tEye + 0.6, t);
  const look = (t * 0.25) % 1;
  st.eye.look = [Math.sin(2 * Math.PI * look) * 0.8, Math.cos(2 * Math.PI * look) * 0.5];
  if (t > tEye) {
    // Feixe do olho varrendo os agentes, devagar.
    const target = sb.agents[Math.floor(look * 6) % 6];
    st.under.push({ kind: 'beam', p: sb.eye, to: target, color: COLORS.ok, k: 1, a: 0.6 * st.eye.open });
  }
  // Frase 2: bugs fechados, credenciais trocadas (chaves velhas somem, novas verdes), cluster refeito em verde.
  const tFix = at(1, 0.05);
  const tRot = at(1, 0.35);
  const tRe = at(1, 0.68);
  st.hub.bugsFixed = smooth(tFix, tFix + 0.8, t);
  st.hub.malicious = 1 - smooth(tFix + 0.3, tFix + 1.0, t);
  const oldK = 1 - smooth(tRot, tRot + 0.6, t);
  const newK = smooth(tRot + 0.6, tRot + 1.2, t);
  st.hub.keysHere = Array.from({ length: 10 }, (_, i) => (t < tRot + 0.6 ? { a: oldK, color: COLORS.load } : { a: newK * (i < 10 ? 1 : 0), color: COLORS.ok }));
  st.board.keys = t < tRot + 0.6 ? boardKeys(KEY_COUNT, COLORS.load, oldK) : boardKeys(KEY_COUNT, COLORS.ok, newK);
  if (t > tRot + 0.6) st.flyers.push({ kind: 'ping', p: hb.keysAt, s: 3.2, k: span(tRot + 0.6, tRot + 1.8, t), color: COLORS.ok, a: 1 });
  hb.racks.cells.forEach((c, i) => {
    const T = tRe + 0.9 * hash01(i, 8);
    const r = st.hub.racks[i];
    if (t > T + 0.35) Object.assign(r, { amber: 0, red: 0 });
    r.alpha = t < T ? 1 : t < T + 0.35 ? 1 - span(T, T + 0.3, t) : span(T + 0.35, T + 0.8, t);
  });
  st.hub.crown = 1 - smooth(tRe, tRe + 0.4, t);
  st.hub.cluster = 1 - fadeAt(tRe + 0.4, t, 0.5);
  st.hub.customerMark = st.hub.customerMark.map(() => 1 - smooth(at(2, 0), at(2, 0.5), t));
  // Frases 3-4: tudo calmo; trofeu lembra a recompensa; a parede da zona fica mais grossa.
  const tRew = at(3, 0.02);
  st.flyers.push({ kind: 'trophy', p: sb.trophy, s: 2.2, a: 0.85 * windowed(tRew, tRew + 0.6, at(3, 0.42), at(3, 0.55), t) });
  st.sandbox.thick = smooth(at(3, 0.45), at(3, 0.85), t);
  if (t > at(3, 0.45)) st.flyers.push({ kind: 'ping', p: [sb.rect.x, sb.rect.y], s: 14, k: span(at(3, 0.45), at(3, 0.45) + 1.6, t), color: COLORS.ok, a: 0.6 });
  const sbCam = camFit(sb.rect, 3);
  const hubCam = camFit(hb.rect, 3);
  st.cam = drift(camSeq(t, [[0, sbCam], [at(1, 0.05), hubCam], [at(2, 0.3), CAM_HOME], [at(3, 0.5), { ...sbCam, zoom: sbCam.zoom * 0.92 }]]), t, 0.015);
  return st;
}

const BUILDERS = {
  '01-hook': hook,
  '02-test': test,
  '03-note': note,
  '04-escape': escape,
  '05-inside': inside05,
  '06-noticed': noticed,
  '07-why': why,
  '08-after': after,
};

/** Estado do quadro t do clipe `clip` (clipe desconhecido cai no hook, defensivo). */
export function clipState(clip, t, world) {
  return (BUILDERS[clip] || hook)(Math.max(0, t), world);
}
