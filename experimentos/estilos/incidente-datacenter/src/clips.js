/**
 * Linhas do tempo dos 8 clipes do video 002 (uma por batida do roteiro
 * roteiros/002-*.md). Cada clipe e uma funcao pura (t, ctx) -> estado do
 * quadro; nada aqui toca em three.js.
 *
 * Fluxo de dados: scene.js monta `ctx` uma vez (posicao de tela de cada
 * gateway, coordenada de "onda" w de 0 na ilha 0 a 1 na ilha 2, pontas das
 * pontes, ordem sorteada de falhas) e, a cada quadro, chama
 * `clipState(CLIP, t, ctx)`; o estado volta para campus.js (gateways e guardas),
 * traffic.js (pontes, pacotes, orbe) e props.js (barreiras, envelopes,
 * medidor, bancada).
 *
 * Batidas (duracao em config.js > CLIPS):
 * 01 hook: tudo verde e fluindo, depois apaga em onda.
 * 02 context: pacotes entrando pelas portas; gateways passam a falhar ate 30 de 36 (83%), medidor de gomos acompanha.
 * 03a latent: um so gateway com losango ambar escondido; a camera chega perto; nada acontece.
 * 03b maintenance: 5 de 36 (~14%) recebem tampa de manutencao.
 * 03c failover: no pico, o trafego da ilha 2 e despejado na ilha 1 (compartilhada), que entra em sobrecarga.
 * 04 domino: a falha atravessa as barreiras de vidro entre regioes, que trincam e se partem.
 * 05 phishing: tudo restaurado; envelopes falsos com anzol chegam as portas.
 * 06 lesson: bloco de teste sob carga de pico ganha escudo; guardas nas ilhas; tudo volta ao verde.
 */

import { BLOCK_COUNT, BLOCKS_PER_ISLAND } from './config.js';
import { clamp, easeInOut, easeOutBounce, hash01, lerp, smooth, span } from './anim.js';

/** Gateways que recebem tampa na manutencao (5 de 36 = 13,9%); 2 deles na ilha compartilhada. */
export const MAINTENANCE_BLOCKS = [1, 14, 21, 27, 30];
/**
 * Gateway com o defeito latente: ilha 2, fileira da frente, coluna da direita (face +x a
 * vista). Na ilha 0 a ponte passava rente ao losango e o encobria no zoom.
 */
export const LATENT_BLOCK = 35;
const LATENT_ZOOM = 3.2;
/** Quantos gateways falham no contexto: 30 de 36 = 83% (roteiro: "more than 80%"). */
const CONTEXT_FAILS = 30;
/** Alvos dos envelopes: gateways da fileira da frente das tres ilhas. */
const ENVELOPE_TARGETS = [9, 11, 20, 22, 33, 35, 23];

function baseState() {
  return {
    blocks: Array.from({ length: BLOCK_COUNT }, () => ({ fail: 0, load: 0, off: 0, cap: 0, shake: 0, ring: -1, amber: 0 })),
    inbound: [1, 1, 1],
    lanes: [[1, 1], [1, 1]],
    laneHot: [[0, 0], [0, 0]],
    dim: 0,
    camera: { zoom: 1, sx: 0, sy: 0 },
    barriers: [],
    envelopes: [],
    meter: null,
    bench: null,
    orb: null,
    guards: [0, 0, 0],
  };
}

const islandOf = (i) => Math.floor(i / BLOCKS_PER_ISLAND);

function hook(t, ctx) {
  const st = baseState();
  const start = 3.4;
  const sweep = 2.6;
  ctx.blocks.forEach((b, i) => {
    const T = start + sweep * b.w + 0.25 * hash01(i, 3);
    st.blocks[i].off = smooth(T, T + 0.45, t);
  });
  for (let k = 0; k < 3; k++) st.inbound[k] = 1 - smooth(start + sweep * (k / 2) - 0.3, start + sweep * (k / 2) + 0.4, t);
  for (let b = 0; b < 2; b++) {
    const f = 1 - smooth(start + sweep * ((b + 0.5) / 2) - 0.3, start + sweep * ((b + 0.5) / 2) + 0.4, t);
    st.lanes[b] = [f, f];
  }
  st.dim = 0.6 * smooth(start + 0.2, start + sweep + 0.6, t);
  st.camera.zoom = 1 + 0.03 * (t / 8);
  return st;
}

function context(t, ctx) {
  const st = baseState();
  let sum = 0;
  ctx.failOrder.forEach((i, j) => {
    if (j >= CONTEXT_FAILS) return;
    const T = 3.0 + 7.0 * (j / (CONTEXT_FAILS - 1)) ** 0.8;
    st.blocks[i].fail = smooth(T, T + 0.35, t);
    sum += st.blocks[i].fail;
  });
  const frac = sum / BLOCK_COUNT;
  st.meter = { visible: true, frac };
  st.inbound = [1.6, 1.6, 1.6];
  st.lanes = [[1 - 0.85 * frac, 1 - 0.85 * frac], [1 - 0.85 * frac, 1 - 0.85 * frac]];
  st.dim = 0.35 * frac;
  st.camera.zoom = lerp(1.1, 1.0, easeInOut(span(0, 3.2, t)));
  return st;
}

function latent(t, ctx) {
  const st = baseState();
  // Ambar lento (periodo de 4 s): "esta ali desde sempre", sem alarme.
  st.blocks[LATENT_BLOCK].amber = 0.55 + 0.45 * Math.sin(2 * Math.PI * 0.25 * t);
  // A camera chega perto do losango ambar (centro da tela no fim), sem pressa.
  const k = easeInOut(span(0.6, 6.6, t));
  const [bx, by] = ctx.blocks[LATENT_BLOCK].amberScreen;
  st.camera = { zoom: lerp(1, LATENT_ZOOM, k), sx: lerp(0, bx, k), sy: lerp(0, by + 0.35, k) };
  return st;
}

/** Progresso da tampa (0..1, com quique) e apagamento do gateway por baixo dela. */
function capAt(t, T) {
  return { cap: easeOutBounce(span(T, T + 0.9, t)), off: smooth(T + 0.45, T + 0.9, t) };
}

function maintenance(t) {
  const st = baseState();
  MAINTENANCE_BLOCKS.forEach((i, j) => Object.assign(st.blocks[i], capAt(t, 1.0 + 0.9 * j)));
  st.camera.zoom = 1 + 0.03 * (t / 8);
  return st;
}

function failover(t) {
  const st = baseState();
  for (const i of MAINTENANCE_BLOCKS) Object.assign(st.blocks[i], { cap: 1, off: 1 });
  const divert = smooth(1.5, 4.0, t);
  // A ilha 2 deixa de receber o proprio trafego, que sai pela ponte para a ilha 1 (compartilhada).
  st.inbound = [1.2, 1.2 + 0.8 * smooth(2, 4, t), lerp(1.2, 0, smooth(1.5, 3.0, t))];
  st.lanes = [[1, 1], [1 - 0.8 * smooth(1.5, 3, t), 1 + 3 * divert]];
  st.laneHot = [[0, 0], [0, smooth(2.5, 5, t)]];
  let j = 0;
  const failing = [16, 18, 13];
  for (let i = BLOCKS_PER_ISLAND; i < 2 * BLOCKS_PER_ISLAND; i++) {
    if (MAINTENANCE_BLOCKS.includes(i)) continue;
    const s = st.blocks[i];
    s.load = smooth(3.0 + 0.25 * j, 4.4 + 0.25 * j, t);
    s.shake = s.load * smooth(4.5, 6.5, t);
    const f = failing.indexOf(i);
    if (f >= 0) s.fail = smooth(7.4 + 0.6 * f, 7.8 + 0.6 * f, t);
    j++;
  }
  st.camera.zoom = 1 + 0.03 * (t / 10);
  return st;
}

/** Orbe de falha numa ponte: entra, avanca ate a barreira, empurra, atravessa e some. */
function orbOnBridge(t, t0, bridge) {
  if (t < t0 || t > t0 + 3.1) return null;
  const hold = 0.42;
  let u;
  if (t < t0 + 1.3) u = hold * easeInOut(span(t0, t0 + 1.3, t));
  else if (t < t0 + 2.1) u = hold + 0.015 * Math.sin(2 * Math.PI * 1.0 * (t - t0));
  else u = lerp(hold, 1, easeInOut(span(t0 + 2.1, t0 + 3.0, t)));
  const scale = smooth(t0, t0 + 0.3, t) * (1 - smooth(t0 + 2.8, t0 + 3.1, t));
  return { visible: true, bridge, u, scale };
}

function domino(t, ctx) {
  const st = baseState();
  const starts = [0.6, 5.2, 9.4];
  ctx.blocks.forEach((b, i) => {
    const T = starts[islandOf(i)] + 1.8 * b.wEntry + 0.15 * hash01(i, 5);
    st.blocks[i].fail = smooth(T, T + 0.35, t);
  });
  st.lanes = [[1 - 0.9 * smooth(1.5, 3.0, t), 1 - 0.9 * smooth(1.5, 3.0, t)], [1 - 0.9 * smooth(6.0, 7.5, t), 1 - 0.9 * smooth(6.0, 7.5, t)]];
  st.orb = orbOnBridge(t, 2.3, 0) || orbOnBridge(t, 6.7, 1);
  st.barriers = [
    { visible: true, crack: smooth(3.7, 4.3, t), shatter: span(4.35, 6.2, t) },
    { visible: true, crack: smooth(8.1, 8.7, t), shatter: span(8.75, 10.6, t) },
  ];
  st.dim = 0.25 * smooth(0.5, 11, t);
  return st;
}

function phishing(t) {
  const st = baseState();
  st.dim = 0.08;
  st.envelopes = ENVELOPE_TARGETS.map((target, i) => ({ target, p: span(0.5 + 0.65 * i, 2.1 + 0.65 * i, t) }));
  return st;
}

function lesson(t, ctx) {
  const st = baseState();
  const shield = span(3.6, 4.6, t);
  st.bench = {
    visible: true,
    load: smooth(0.3, 1.5, t) * (1 - smooth(4.6, 5.2, t)),
    shield,
    fail: 0,
    ring: t >= 4.6 ? span(4.6, 5.4, t) : -1,
    density: 1 + 3 * smooth(0.3, 2.0, t),
    hot: smooth(0.5, 2.0, t) * (1 - 0.6 * smooth(5.0, 6.5, t)),
    speed: 0.5 * smooth(0.3, 2.0, t),
  };
  const firstT = [99, 99, 99];
  ctx.blocks.forEach((b, i) => {
    const T = 5.4 + 2.8 * b.dBench + 0.15 * hash01(i, 9);
    st.blocks[i].fail = 1 - smooth(T, T + 0.35, t);
    st.blocks[i].ring = t >= T ? span(T, T + 0.8, t) : -1;
    firstT[islandOf(i)] = Math.min(firstT[islandOf(i)], T);
  });
  st.guards = firstT.map((T) => smooth(T - 0.4, T + 0.5, t));
  const back = smooth(5.6, 8.6, t);
  st.lanes = [[lerp(0.15, 1, back), lerp(0.15, 1, back)], [lerp(0.15, 1, back), lerp(0.15, 1, back)]];
  st.inbound = [lerp(0.4, 1, back), lerp(0.4, 1, back), lerp(0.4, 1, back)];
  st.dim = 0.35 * (1 - smooth(5.4, 8.6, t));
  return st;
}

const BUILDERS = {
  '01-hook': hook,
  '02-context': context,
  '03a-latent-bug': latent,
  '03b-maintenance': maintenance,
  '03c-failover': failover,
  '04-domino': domino,
  '05-phishing': phishing,
  '06-lesson': lesson,
};

/** Estado do quadro t do clipe `clip` (clipe desconhecido cai no hook, defensivo). */
export function clipState(clip, t, ctx) {
  const st = (BUILDERS[clip] || hook)(clamp(t, 0, 60), ctx);
  return st;
}
