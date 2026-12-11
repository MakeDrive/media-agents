/**
 * Linhas do tempo dos 8 clipes do video 002 (uma por batida da narracao,
 * roteiros/narracao/002.json). Cada clipe e uma funcao pura (t, ctx) -> estado
 * do quadro, escrita sobre a duracao NOMINAL da batida (config.js > CLIPS) e
 * sincronizada com o inicio de cada frase (comentarios "F<n> <s>").
 *
 * Fluxo de dados: scene.js monta `ctx` uma vez (centro de tela de cada rack,
 * onda w de 0 na regiao 0 a 1 na regiao 2, distancia a entrada da falha e a
 * bancada, ordens fixas de falha, ancora da camera) e, a cada quadro, chama
 * `clipState(CLIP, t, ctx, DURATION, NOMINAL)`. Se a duracao pedida difere da
 * nominal, `warpTime` estica/encolhe so as janelas calmas (`idle`) do clipe;
 * fora delas o tempo corre 1:1 (nenhum movimento fica mais lento). O estado
 * volta para scene.js, que desenha racks, trafego, barreiras, medidor, bancada,
 * chip de atualizacao, vigias e guardas.
 *
 * Camera: `camKeys` interpola quadros-chave [t, alvo, zoom] com easeInOut (foco
 * linear, zoom em escala log), sem troca brusca de alvo nem trava de borda.
 * Toda mudanca de estado e rampa suave (>= 0,3 s), para cor e forma fundirem.
 *
 * Batidas:
 * 01 hook: tudo saudavel e fluindo, apaga em onda; no escuro acende o losango ambar (o bug de julho).
 * 02 context: entradas recebendo trafego; 22 de 27 (81%) falham em sequencia; medidor de barras.
 * 03a latent: chip de atualizacao passa pelas regioes e deixa um losango ambar num rack; sob carga ele
 *     trava (hipotese); a bancada com maquina menor passa no teste; meses sem nada.
 * 03b maintenance: 4 de 27 (~15%) sao retirados (capacete de obra, dormindo); sobra folga.
 * 03c failover: trafego da regiao 2 vai para a compartilhada (normal); no pico ela sobrecarrega e falha.
 * 04 domino: um rack cai, a carga vai aos vizinhos, que caem numa onda continua; a barreira segura, trinca e se
 *     parte; a falha passa as outras regioes.
 * 05 recovery: quem religa e derrubado pela fila; chip de reparo aplicado por lotes (regiao inteira,
 *     meia regiao); tudo fica saudavel; trafego de correio volta.
 * 06 lesson: bug latente; teste que passa; capacidade, vigias e guardas; teste de failover sob pico.
 */

import { BLOCK_COUNT, BLOCKS_PER_ISLAND, GRID_COLS } from './config.js';
import { clamp, easeInOut, hash01, lerp, smooth, span } from './anim.js';

/** Racks retirados na manutencao (4 de 27 = 14,8%, "about 14%"); 2 deles na regiao compartilhada (9..17). */
export const MAINTENANCE_BLOCKS = [1, 11, 15, 22];
/** Rack com o defeito latente: regiao 2, fileira de baixo, coluna da direita. */
export const LATENT_BLOCK = 26;
const LATENT_ZOOM = 2.6;
/** Zoom na bancada (no 9:16 ela mora na coluna estreita da direita). */
const BENCH_ZOOM = 2.0;
/** Quantos racks falham no contexto: 22 de 27 = 81,5% ("more than 80%"). */
const CONTEXT_FAILS = 22;
/** Rampa padrao de falha: longa o bastante para o X se desenhar e a cor fundir. */
const FAIL_RAMP = 0.5;
/** Cor do chip: atualizacao de julho (neutra) x reparo (ciano). */
const CHIP_JULY = 'july';
const CHIP_REPAIR = 'repair';

function baseState() {
  return {
    blocks: Array.from({ length: BLOCK_COUNT }, () => ({ fail: 0, load: 0, off: 0, cap: 0, shake: 0, ring: -1, amber: 0, patched: 0 })),
    inbound: [1, 1, 1],
    lanes: [[1, 1], [1, 1]],
    laneHot: [[0, 0], [0, 0]],
    dim: 0,
    camera: null,
    barriers: [],
    meter: null,
    bench: null,
    orb: null,
    chip: null,
    chipKind: CHIP_JULY,
    beacons: 0,
    guards: [0, 0, 0],
    mail: 0,
  };
}

const islandOf = (i) => Math.floor(i / BLOCKS_PER_ISLAND);
const blocksOf = (k) => Array.from({ length: BLOCKS_PER_ISLAND }, (_, j) => k * BLOCKS_PER_ISLAND + j);
const both = (v) => [v, v];

/** Losango ambar "vivo": pulso lento (periodo 4 s) sobre um nivel base. */
const amberPulse = (t, level) => level * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.25 * t));

/**
 * Camera 2D por quadros-chave `[t, alvo, zoom]` (alvo null = plano geral, no
 * anchor). Entre duas chaves: easeInOut no foco e no zoom (log); antes da
 * primeira e depois da ultima, segura. Uma chave so muda de alvo com
 * movimento continuo, entao nao ha salto ao trocar de assunto.
 */
function camKeys(ctx, t, keys) {
  const at = (key) => ({ zoom: key[2], fx: (key[1] || ctx.anchor)[0], fy: (key[1] || ctx.anchor)[1] });
  if (t <= keys[0][0]) return at(keys[0]);
  for (let i = 1; i < keys.length; i++) {
    if (t > keys[i][0]) continue;
    const a = at(keys[i - 1]);
    const b = at(keys[i]);
    const k = easeInOut(span(keys[i - 1][0], keys[i][0], t));
    return { zoom: Math.exp(lerp(Math.log(a.zoom), Math.log(b.zoom), k)), fx: lerp(a.fx, b.fx, k), fy: lerp(a.fy, b.fy, k) };
  }
  return at(keys[keys.length - 1]);
}

// 01-hook (10,031 s). F1 0,0 "couldn't open their mailbox" | F2 6,15 "a bug ... since July".
function hook(t, ctx) {
  const st = baseState();
  const start = 1.6;
  const sweep = 2.8;
  ctx.blocks.forEach((b, i) => {
    const T = start + sweep * b.w + 0.25 * hash01(i, 3);
    st.blocks[i].off = smooth(T, T + 0.45, t);
  });
  for (let k = 0; k < 3; k++) st.inbound[k] = 1 - smooth(start + sweep * (k / 2) - 0.3, start + sweep * (k / 2) + 0.4, t);
  for (let b = 0; b < 2; b++) st.lanes[b] = both(1 - smooth(start + sweep * ((b + 0.5) / 2) - 0.3, start + sweep * ((b + 0.5) / 2) + 0.4, t));
  st.dim = 0.6 * smooth(start + 0.2, start + sweep + 0.5, t);
  // F2: no escuro, o losango ambar acende (o bug que estava ali desde julho) e a camera se aproxima.
  st.blocks[LATENT_BLOCK].amber = amberPulse(t, smooth(6.1, 6.9, t));
  st.camera = camKeys(ctx, t, [[6.3, null, 1], [9.4, ctx.blocks[LATENT_BLOCK].amberScreen, 1.9]]);
  return st;
}

// 02-context (14,362 s). F1 0,0 "servers that every mailbox connection passes through" | F2 9,60 "more than 80%".
function context(t, ctx) {
  const st = baseState();
  let sum = 0;
  ctx.failOrder.forEach((i, j) => {
    if (j >= CONTEXT_FAILS) return;
    const T = 9.6 + 3.2 * (j / (CONTEXT_FAILS - 1)) ** 0.85;
    st.blocks[i].fail = smooth(T, T + FAIL_RAMP, t);
    sum += st.blocks[i].fail;
  });
  const frac = sum / BLOCK_COUNT;
  st.meter = { visible: true, frac, appear: smooth(8.6, 9.4, t) };
  st.inbound = [1.6, 1.6, 1.6];
  st.lanes = [both(1 - 0.85 * frac), both(1 - 0.85 * frac)];
  st.dim = 0.35 * frac;
  // F1: comeca perto da entrada da regiao compartilhada e abre para o diagrama inteiro.
  st.camera = camKeys(ctx, t, [[0.4, ctx.zoneEntry[1], 1.8], [5.5, null, 1]]);
  return st;
}

/** Bancada de teste: aparece, recebe carga e (opcionalmente) passa com anel. */
function benchState(t, { show, hide = 99, density = 1, hot = 0, load = 0, shield = 0, ring = -1, blockScale = 1 }) {
  return {
    visible: t >= show - 0.01 && t <= hide + 0.6,
    appear: smooth(show, show + 0.5, t) * (1 - smooth(hide, hide + 0.6, t)),
    load, shield, ring, density, hot, blockScale,
  };
}

/** Chip que desliza para a regiao `island`, de `t0` a `t0 + dur`. */
function chipAt(t, island, t0, dur) {
  return t >= t0 && t <= t0 + dur ? { island, p: span(t0, t0 + dur, t) } : null;
}

// 03a-latent-bug (23,525 s). F1 0 "three things" | F2 2,18 "July ... fix" | F3 8,37 "hid a defect" |
// F4 9,97 "heavy load ... jams" | F5 17,14 "lab used smaller machines" | F6 21,0 "nothing broke".
function latent(t, ctx) {
  const st = baseState();
  // F2: o chip de julho passa regiao a regiao; cada rack ganha a marca do chip.
  ctx.blocks.forEach((b, i) => {
    const T = 3.3 + 1.6 * b.island + 0.5 * hash01(i, 4);
    st.blocks[i].ring = t >= T && t < T + 0.8 ? span(T, T + 0.8, t) : -1;
    st.blocks[i].patched = smooth(T, T + 0.4, t);
  });
  st.chip = chipAt(t, 0, 2.3, 1.6) || chipAt(t, 1, 3.9, 1.6) || chipAt(t, 2, 5.5, 1.6);
  const Tl = 3.3 + 1.6 * 2 + 0.5 * hash01(LATENT_BLOCK, 4);
  const heavy = smooth(10.4, 11.4, t) * (1 - smooth(16.0, 16.8, t));
  st.blocks[LATENT_BLOCK].amber = amberPulse(t, 0.6 * smooth(Tl + 0.3, Tl + 0.9, t) + 0.4 * heavy);
  // F3/F4: perto do losango; sob carga pesada o rack trava (ambar + tremor), como hipotese.
  st.inbound[2] = 1 + heavy;
  Object.assign(st.blocks[LATENT_BLOCK], { load: heavy, shake: heavy });
  // Do losango a bancada num movimento so (sem voltar ao plano geral no meio).
  const amberAt = ctx.blocks[LATENT_BLOCK].amberScreen;
  st.camera = camKeys(ctx, t, [[7.9, null, 1], [10.4, amberAt, LATENT_ZOOM], [16.3, amberAt, LATENT_ZOOM],
    [17.9, ctx.benchCenter, BENCH_ZOOM], [20.4, ctx.benchCenter, BENCH_ZOOM], [21.6, null, 1]]);
  // F5: a bancada do laboratorio usa uma maquina menor e passa no teste.
  st.bench = benchState(t, { show: 17.3, hide: 20.7, ring: t >= 19.0 && t < 19.8 ? span(19.0, 19.8, t) : -1, blockScale: 0.55 });
  return st;
}

/** Retirada de manutencao: o capacete desce e o rack adormece (peso `cap`). */
const capAt = (t, T) => ({ cap: smooth(T, T + 0.6, t), off: smooth(T + 0.3, T + 0.6, t) });

// 03b-maintenance (10,269 s). F1 0 "about 14% out" | F2 6,66 "harmless" | F3 8,62 "headroom".
function maintenance(t, ctx) {
  const st = baseState();
  MAINTENANCE_BLOCKS.forEach((i, j) => Object.assign(st.blocks[i], capAt(t, 0.9 + 1.0 * j)));
  // Respiracao lenta de zoom (camera viva, sem enjoo).
  st.camera = camKeys(ctx, t, [[0, null, 1], [10.3, null, 1.04]]);
  return st;
}

// 03c-failover (16,823 s). F1 0 "routine failover onto the same gateway" | F2 6,96 "normal" |
// F3 8,75 "traffic peaked" | F4 12,02 "survivable" | F5 14,43 "all three at once is an outage".
function failover(t, ctx) {
  const st = baseState();
  for (const i of MAINTENANCE_BLOCKS) Object.assign(st.blocks[i], { cap: 1, off: 1 });
  const divert = smooth(1.5, 5.0, t);
  const peak = smooth(8.8, 11.0, t);
  st.inbound = [1.2 + 0.8 * peak, 1.2 + 0.4 * divert + 0.8 * peak, lerp(1.2, 0, smooth(1.5, 3.5, t))];
  st.lanes = [both(1 + peak), [1 - 0.8 * smooth(1.5, 3, t), 1 + 1.5 * divert + 1.5 * peak]];
  st.laneHot = [[0, 0], [0, peak]];
  // 5 dos 7 racks em operacao na regiao compartilhada caem no fim (os de manutencao ja estao fora).
  const failing = [13, 16, 10, 14, 17];
  let j = 0;
  for (const i of blocksOf(1)) {
    if (MAINTENANCE_BLOCKS.includes(i)) continue;
    const s = st.blocks[i];
    s.load = smooth(9.4 + 0.2 * j, 10.8 + 0.2 * j, t);
    s.shake = s.load * smooth(11.5, 13.0, t);
    const f = failing.indexOf(i);
    if (f >= 0) s.fail = smooth(14.4 + 0.3 * f, 14.4 + 0.3 * f + FAIL_RAMP, t);
    j++;
  }
  // Camera desce devagar para a regiao compartilhada no pico.
  st.camera = camKeys(ctx, t, [[8.6, null, 1], [12.0, ctx.zoneCenter[1], 1.3]]);
  return st;
}

/**
 * Orbe de falha numa ligacao: entra em t0, chega na barreira (u=0,42) em
 * t0+travel, empurra ate t0+travel+hold, atravessa em `cross` s e some.
 */
function orbOnLink(t, t0, link, travel, hold, cross) {
  const t1 = t0 + travel;
  const t2 = t1 + hold;
  const t3 = t2 + cross;
  if (t < t0 || t > t3 + 0.3) return null;
  const at = 0.42;
  let u;
  if (t < t1) u = at * easeInOut(span(t0, t1, t));
  else if (t < t2) u = at + 0.012 * Math.sin(2 * Math.PI * 1.0 * (t - t1));
  else u = lerp(at, 1, easeInOut(span(t2, t3, t)));
  return { link, u, scale: smooth(t0, t0 + 0.3, t) * (1 - smooth(t3, t3 + 0.3, t)) };
}

// 04-domino (15,309 s). F1 0 "traffic moves to healthy ones" | F2 3,42 "saves you" |
// F3 5,19 "fell one by one" | F4 9,95 "walls should have stopped it" | F5 12,68 "they didn't".
function domino(t, ctx) {
  const st = baseState();
  // Regiao 0: do mais longe da ligacao para o mais perto; o primeiro cai sozinho (F1), os outros numa
  // onda continua (F3): rampas de 0,7 s que se sobrepoem, com a sobrecarga chegando antes de cada falha.
  ctx.island0Order.forEach((i, j) => {
    const T = j === 0 ? 0.6 : 5.2 + 3.3 * ((j - 1) / (BLOCKS_PER_ISLAND - 2));
    const pre = j === 0 ? 0 : smooth(T - 1.1, T - 0.1, t);
    Object.assign(st.blocks[i], { fail: smooth(T, T + 0.7, t), load: pre, shake: 0.6 * pre });
  });
  st.inbound[0] = 1 + 0.8 * smooth(0.8, 2.0, t);
  const starts = [0, 13.1, 14.9];
  for (const k of [1, 2]) {
    for (const i of blocksOf(k)) {
      const T = starts[k] + (k === 1 ? 1.2 : 0.9) * ctx.blocks[i].wEntry + 0.12 * hash01(i, 5);
      st.blocks[i].fail = smooth(T, T + FAIL_RAMP, t);
    }
  }
  st.lanes = [both(1 - 0.9 * smooth(6.0, 9.0, t)), both(1 - 0.9 * smooth(13.4, 14.6, t))];
  st.orb = orbOnLink(t, 8.9, 0, 1.1, 2.6, 0.7) || orbOnLink(t, 13.6, 1, 0.55, 0.35, 0.6);
  st.barriers = [
    { visible: true, appear: 1, crack: smooth(11.2, 12.4, t), shatter: smooth(12.6, 14.2, t) },
    { visible: true, appear: 1, crack: smooth(14.1, 14.5, t), shatter: smooth(14.5, 15.9, t) },
  ];
  st.dim = 0.25 * smooth(5, 15, t);
  // Camera acompanha: regiao 0 (F1-F3), barreira 1 (F4), abre no fim (F5).
  st.camera = camKeys(ctx, t, [[0.2, null, 1], [2.0, ctx.zoneCenter[0], 1.25], [8.6, ctx.zoneCenter[0], 1.25],
    [9.8, ctx.linkMid[0], 2.0], [12.8, ctx.linkMid[0], 2.0], [14.0, null, 1]]);
  return st;
}

/** Rack que religa e e derrubado de novo pela fila: saudavel em a, sobrecarga, falha em b. */
function relight(t, a, b) {
  const load = smooth(a + 0.2, b - 0.25, t);
  return { fail: 1 - smooth(a - 0.3, a, t) + smooth(b - 0.2, b + 0.1, t), load, shake: load, ring: t >= a - 0.3 && t < a + 0.5 ? span(a - 0.3, a + 0.5, t) : -1 };
}

/** Lotes do reparo: [regiao, colunas, inicio do chip]; o lote religa ~0,9 s depois do chip. */
const REPAIR_BATCHES = [[0, [0, 1, 2], 7.6], [1, [0, 1, 2], 9.6], [2, [0, 1], 11.4], [2, [2], 13.0]];

// 05-recovery (18,485 s). F1 0 "flattened by the waiting traffic" | F2 3,89 "rollback didn't help" |
// F3 7,54 "update ... back in batches" | F4 15,35 "mail access ... recover".
function recovery(t, ctx) {
  const st = baseState();
  for (const s of st.blocks) s.fail = 1;
  st.inbound = [1.6, 1.6, 1.6];
  // F1/F2: tres tentativas de religar; a fila de pacotes parados entra de uma vez e derruba de novo.
  for (const [i, a, b] of [[7, 0.6, 1.6], [16, 2.0, 3.0], [25, 4.6, 5.8]]) {
    Object.assign(st.blocks[i], relight(t, a, b));
    st.inbound[islandOf(i)] += 0.8 * smooth(a - 0.2, a + 0.2, t) * (1 - smooth(b, b + 0.4, t));
  }
  // F3: reparo por lotes; quem volta fica saudavel (e com a marca do chip de reparo).
  st.chipKind = CHIP_REPAIR;
  let back = 0;
  for (const [k, cols, w0] of REPAIR_BATCHES) {
    st.chip = st.chip || chipAt(t, k, w0, 1.6);
    for (const i of blocksOf(k)) {
      if (!cols.includes(i % GRID_COLS)) continue;
      const T = w0 + 0.9 + 0.3 * hash01(i, 8);
      const ok = smooth(T, T + 0.4, t);
      const s = st.blocks[i];
      Object.assign(s, { fail: Math.min(s.fail, 1 - ok), load: s.load * (1 - ok), shake: s.shake * (1 - ok), patched: ok });
      if (t >= T && t < T + 0.8) s.ring = span(T, T + 0.8, t);
      back += ok;
    }
  }
  const frac = back / BLOCK_COUNT;
  st.lanes = [both(0.2 + 0.8 * frac), both(0.2 + 0.8 * frac)];
  st.inbound = st.inbound.map((v) => lerp(v, 1.2, frac));
  st.dim = 0.35 * (1 - frac);
  // F4: o trafego de correio volta (pacotes viram envelopes estilizados, sem texto).
  st.mail = smooth(14.4, 15.4, t);
  // F1: perto da primeira tentativa de religar (regiao 0); depois plano geral para os lotes.
  st.camera = camKeys(ctx, t, [[1.8, ctx.zoneCenter[0], 1.4], [3.4, null, 1]]);
  return st;
}

// 06-lesson (22,349 s). F1 0 "latent bugs" | F2 2,58 "pass every test" | F3 6,34 "capacity,
// monitoring ... guardrails" | F4 15,39 "test your failover under peak load" | F5 20,19 "quiet Sunday".
function lesson(t, ctx) {
  const st = baseState();
  st.blocks[LATENT_BLOCK].amber = amberPulse(t, 0.9 * (1 - smooth(17.8, 18.6, t)));
  const peak = smooth(15.5, 16.4, t) * (1 - smooth(19.6, 20.4, t));
  st.bench = benchState(t, {
    show: 2.6,
    density: 1 + 3 * peak,
    hot: peak,
    load: peak * (1 - smooth(17.9, 18.4, t)),
    shield: span(17.0, 18.0, t),
    ring: t >= 4.0 && t < 4.8 ? span(4.0, 4.8, t) : (t >= 18.0 && t < 18.8 ? span(18.0, 18.8, t) : -1),
    // F3 "capacidade": a maquina de laboratorio cresce ate o tamanho real.
    blockScale: lerp(0.55, 1, easeInOut(span(6.6, 7.8, t))),
  });
  st.beacons = smooth(8.6, 9.4, t);
  st.guards = [0, 1, 2].map((k) => smooth(10.8 + 0.4 * k, 11.6 + 0.4 * k, t));
  const walls = smooth(12.2, 13.0, t);
  st.barriers = [{ visible: walls > 0.001, appear: walls }, { visible: walls > 0.001, appear: walls }];
  // F4: failover sob pico tambem no diagrama; com guardas, nenhum rack cai.
  st.lanes = [both(1 + peak), [1, 1 + 2 * peak]];
  st.laneHot = [[0, 0], [0, peak]];
  st.inbound = [1 + 0.6 * peak, 1 + 0.6 * peak, 1 + 0.6 * peak];
  // F1 perto do losango; F4 perto da bancada; resto em plano geral.
  st.camera = camKeys(ctx, t, [[1.6, ctx.blocks[LATENT_BLOCK].amberScreen, 2.2], [3.0, null, 1],
    [15.2, null, 1], [16.2, ctx.benchCenter, BENCH_ZOOM], [19.2, ctx.benchCenter, BENCH_ZOOM], [20.4, null, 1]]);
  return st;
}

/** Linha do tempo de cada clipe + janelas calmas (nominal, s) que absorvem outra duracao. */
const CLIP_DEFS = {
  '01-hook': { build: hook, idle: [[0, 1.6], [8.6, 10.031]] },
  '02-context': { build: context, idle: [[5.5, 9.2], [13.4, 14.362]] },
  '03a-latent-bug': { build: latent, idle: [[0, 1.9], [21.0, 23.525]] },
  '03b-maintenance': { build: maintenance, idle: [[0, 0.8], [6.0, 10.269]] },
  '03c-failover': { build: failover, idle: [[6.6, 8.7]] },
  '04-domino': { build: domino, idle: [[3.2, 5.1]] },
  '05-recovery': { build: recovery, idle: [[16.3, 18.485]] },
  '06-lesson': { build: lesson, idle: [[20.0, 22.349]] },
};

/**
 * Converte o tempo real t (clipe com `duration` s) no tempo nominal da linha
 * do tempo: a diferenca de duracao e repartida entre as janelas calmas,
 * proporcional ao tamanho delas (cada janela encolhe no maximo ate 30%).
 * Fora das janelas o tempo corre 1:1, entao nenhum movimento fica mais lento.
 * Se as janelas nao absorvem toda a diferenca, o resto vira uniforme.
 */
export function warpTime(t, nominal, duration, idle) {
  const extra = duration - nominal;
  const idleTotal = idle.reduce((a, [x, y]) => a + (y - x), 0);
  if (Math.abs(extra) < 1e-6) return t;
  const k = idleTotal > 0 ? Math.max(-0.7, extra / idleTotal) : 0;
  const warpedTotal = nominal + k * idleTotal;
  const tt = t * (warpedTotal / duration); // resto uniforme (so quando a janela nao basta)
  let real = 0;
  let nom = 0;
  for (const [x, y] of idle) {
    if (tt <= real + (x - nom)) return nom + (tt - real);
    real += x - nom;
    nom = x;
    const len = (y - x) * (1 + k);
    if (tt <= real + len) return nom + (tt - real) / (1 + k);
    real += len;
    nom = y;
  }
  return Math.min(nominal, nom + (tt - real));
}

/** Estado do quadro t do clipe `clip` (clipe desconhecido cai no hook, defensivo). */
export function clipState(clip, t, ctx, duration, nominal) {
  const def = CLIP_DEFS[clip] || CLIP_DEFS['01-hook'];
  const tn = warpTime(clamp(t, 0, duration), nominal, duration, def.idle);
  const st = def.build(tn, ctx);
  st.camera = st.camera || camKeys(ctx, tn, [[0, null, 1]]);
  st.time = tn;
  return st;
}
