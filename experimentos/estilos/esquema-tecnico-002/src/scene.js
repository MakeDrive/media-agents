/**
 * Cena do "esquema-tecnico-002": desenha em canvas 2D, a cada quadro, o
 * diagrama de rede do clipe pedido na URL. `renderAt(t)` e deterministico.
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs). Aqui se
 * monta a geometria (layout.js) e o `ctx` dos clipes; por quadro:
 * estado = clipState(CLIP, t, ctx, DURATION, NOMINAL) (clips.js) -> camera 2D
 * (zoom em torno do foco, ancorado no centro da area util acima da legenda)
 * -> grade -> fiacao e zonas -> ligacoes, vigias e barreiras -> trafego ->
 * racks -> orbe, bancada, chip de atualizacao, medidor (draw.js).
 * `?guides=1` pinta a faixa de legenda (18% de baixo) so para conferencia.
 */

import { BLOCKS_PER_ISLAND, CLIP, COLORS, DURATION, H, NOMINAL, SEED, U, W, makeRng } from './config.js';
import { buildLayout } from './layout.js';
import { clipState } from './clips.js';
import { clamp, easeInOut, easeOutBack, hash01 } from './anim.js';
import * as D from './draw.js';

const INBOUND_SLOTS = 2;
const INBOUND_PERIOD = 2.4;
const LANE_SLOTS = 18;
const LANE_PERIOD = 2.2;
const BENCH_SLOTS = 16;
const CHIP_COLORS = { july: COLORS.chip, repair: COLORS.ok };

/** Contexto fixo dos clipes: centros de tela, coordenadas de onda (0..1), ordens fixas. */
function buildContext(L) {
  const rng = makeRng(SEED);
  const zc = L.zones.map((z) => [z.rect[0] + z.rect[2] / 2, z.rect[1] + z.rect[3] / 2]);
  const axis = [zc[2][0] - zc[0][0], zc[2][1] - zc[0][1]];
  const len2 = axis[0] ** 2 + axis[1] ** 2;
  const entryOf = (k) => (k === 0 ? L.links[0].lanes[0].at(0) : L.links[k - 1].lanes[0].at(1));
  const bench = [L.bench.rack.cx, L.bench.rack.cy];
  const raw = L.racks.map((r) => {
    const e = entryOf(r.island);
    return {
      island: r.island,
      screen: [r.cx, r.cy],
      amberScreen: [r.rect[0] + 0.2 * r.rect[2], r.rect[1] + 0.78 * r.rect[3]],
      w: clamp(((r.cx - zc[0][0]) * axis[0] + (r.cy - zc[0][1]) * axis[1]) / len2),
      dEntry: Math.hypot(r.cx - e[0], r.cy - e[1]),
      dBench: Math.hypot(r.cx - bench[0], r.cy - bench[1]),
    };
  });
  const range = (arr) => [Math.min(...arr), Math.max(...arr)];
  const blocks = raw.map((r) => {
    const [lo, hi] = range(raw.filter((q) => q.island === r.island).map((q) => q.dEntry));
    const near = (r.dEntry - lo) / Math.max(1e-6, hi - lo);
    return { ...r, wEntry: r.island === 0 ? 1 - near : near };
  });
  const failOrder = blocks.map((_, i) => i);
  for (let i = failOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [failOrder[i], failOrder[j]] = [failOrder[j], failOrder[i]];
  }
  const island0Order = blocks.map((b, i) => ({ i, k: b.wEntry })).filter((x) => x.i < BLOCKS_PER_ISLAND).sort((a, b) => b.k - a.k).map((x) => x.i);
  return {
    anchor: L.anchor,
    blocks,
    failOrder,
    island0Order,
    zoneCenter: zc,
    zoneEntry: L.zones.map((z) => [z.rect[0] + 0.3 * z.rect[2], z.rect[1] + 0.35 * z.rect[3]]),
    linkMid: L.links.map((l) => l.mid),
    benchCenter: [L.bench.rect[0] + L.bench.rect[2] / 2, L.bench.rect[1] + L.bench.rect[3] / 2],
  };
}

export function createExperiment(canvas) {
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const L = buildLayout();
  const ctx = buildContext(L);
  const grid = D.blueprintCanvas(W, H);
  const guides = new URLSearchParams(location.search).has('guides');

  /** Fiacao estatica de uma zona: porta, espinha, alimentadores e descidas. */
  function zoneWires(z, alpha) {
    const sx = z.spineX;
    D.wire(g, [z.portOut, z.portIn], alpha, 3);
    D.wire(g, [[sx, Math.min(z.portIn[1], z.feeds[0])], [sx, z.feeds[z.feeds.length - 1]]], alpha, 3);
    if (z.portIn[0] !== sx) D.wire(g, [z.portIn, [sx, z.portIn[1]]], alpha, 3);
    for (const fy of z.feeds) D.wire(g, [[sx, fy], [z.lastCx, fy]], alpha);
    for (const r of z.racks) D.wire(g, [[r.cx, r.feedY], [r.cx, r.rect[1]]], alpha);
  }

  /** Pacotes de entrada de cada rack; rack fechado segura o pacote antes da descida, cinza. */
  function inbound(st, t) {
    L.racks.forEach((r, i) => {
      const dens = st.inbound[r.island] ?? 1;
      const s = st.blocks[i];
      const closed = clamp(Math.max(s.fail || 0, s.off || 0, s.cap || 0));
      const stop = 1 - 0.22 * closed;
      for (let j = 0; j < INBOUND_SLOTS; j++) {
        const show = clamp((dens - j - hash01(i, 31 + j) * 0.5) * 3);
        if (show <= 0.01) continue;
        const u0 = t / INBOUND_PERIOD + hash01(i, 11 + j) + j * 0.5;
        let u = u0 - Math.floor(u0);
        const waiting = u > stop;
        u = Math.min(u, stop);
        const [x, y] = r.path.at(u);
        const fade = clamp(u * 10) * (waiting ? 1 : clamp((1 - u) * 12));
        const color = closed > 0.5 ? COLORS.off : COLORS.ok;
        D.packet(g, x + (waiting ? (j - 0.5) * 10 * U : 0), y, 1, color, show * fade, st.mail);
      }
    });
  }

  /** Pacotes nas duas faixas de cada ligacao (densidade 0..4; quente = ambar e maior). */
  function lanes(st, t) {
    L.links.forEach((link, b) => {
      link.lanes.forEach((lane, d) => {
        D.wire(g, lane.points, 0.5, 2);
        const dens = st.lanes[b][d];
        const hot = (st.laneHot[b] || [0, 0])[d];
        for (let k = 0; k < LANE_SLOTS; k++) {
          const show = clamp((dens / 4 - hash01(k, b * 2 + d + 7)) * 6);
          if (show <= 0.01) continue;
          const u0 = (t * (1 + 0.6 * hot)) / LANE_PERIOD + k / LANE_SLOTS;
          const u = u0 - Math.floor(u0);
          const [x, y] = lane.at(u);
          D.packet(g, x, y, 1 + 0.4 * hot, D.mix(COLORS.ok, COLORS.load, hot), show * clamp(Math.min(u, 1 - u) * 12), st.mail);
        }
      });
    });
  }

  /** Vigias de redirecionamento: losango ciano sobre cada ligacao, anel lento (0,5 Hz). */
  function beacons(v, t) {
    if (v <= 0.001) return;
    for (const link of L.links) {
      const [x, y] = link.lanes[0].at(0.22);
      const px = x - link.axis[1] * 34 * U;
      const py = y + link.axis[0] * 34 * U;
      const d = 12 * U * easeOutBack(v);
      g.save();
      g.globalAlpha = clamp(v);
      g.fillStyle = COLORS.guard;
      g.shadowColor = COLORS.guard;
      g.shadowBlur = 12 * U;
      g.beginPath();
      g.moveTo(px, py - d); g.lineTo(px + d, py); g.lineTo(px, py + d); g.lineTo(px - d, py);
      g.closePath();
      g.fill();
      const ph = (0.5 * t) % 1;
      g.globalAlpha = clamp(v) * 0.7 * (1 - ph);
      g.strokeStyle = COLORS.guard;
      g.lineWidth = 2 * U;
      g.beginPath();
      g.arc(px, py, d * (1.5 + 2 * ph), 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  /** Bancada de teste: zona tracejada, rack, entrada propria e colchetes de escudo. */
  function bench(b, st, t) {
    if (!b || !b.visible) return;
    const a = clamp(b.appear ?? 1);
    if (a <= 0.001) return;
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = COLORS.zone;
    g.lineWidth = 2 * U;
    g.setLineDash([10 * U, 7 * U]);
    g.strokeRect(...L.bench.rect);
    g.setLineDash([]);
    D.wire(g, L.bench.path.points, 0.8, 3);
    for (let k = 0; k < BENCH_SLOTS; k++) {
      const show = clamp((b.density / 4 - hash01(k, 51)) * 6);
      if (show <= 0.01) continue;
      const u0 = (t * (1 + 0.5 * b.hot)) / 1.8 + k / BENCH_SLOTS;
      const u = u0 - Math.floor(u0);
      const [x, y] = L.bench.path.at(u);
      D.packet(g, x, y, 1 + 0.4 * b.hot, D.mix(COLORS.ok, COLORS.load, b.hot), show * clamp(Math.min(u, 1 - u) * 12));
    }
    D.rack(g, L.bench.rack.rect, { load: b.load, shake: b.load * (1 - b.shield), ring: b.ring }, t, 0.3, COLORS.chip, b.blockScale ?? 1);
    const s = clamp(b.shield);
    if (s > 0.001) {
      const e = easeOutBack(s);
      const [x, y, w, h] = L.bench.rack.rect;
      const pad = (10 + 50 * (1 - e)) * U;
      D.cornerBrackets(g, [x - pad, y - pad, w + 2 * pad, h + 2 * pad], 18 * U, COLORS.guard, 6 * U, s);
    }
    g.restore();
  }

  /** Chip de atualizacao: entra pela porta da zona, para no centro, pulsa e some. */
  function chip(c, kind) {
    if (!c) return;
    const z = L.zones[c.island];
    const center = [z.rect[0] + z.rect[2] / 2, z.rect[1] - 0.0 * z.rect[3]];
    const slide = easeInOut(clamp(c.p / 0.45));
    const x = z.portOut[0] + (center[0] - z.portOut[0]) * slide;
    const y = z.portOut[1] + (center[1] - z.portOut[1]) * slide;
    const out = clamp((c.p - 0.75) / 0.25);
    D.chipGlyph(g, x, y, 64 * U, 40 * U, CHIP_COLORS[kind] || COLORS.chip, (1 - out) * clamp(c.p * 8));
  }

  function renderAt(t) {
    const st = clipState(CLIP, t, ctx, DURATION, NOMINAL);
    const dim = clamp(st.dim);
    // Foco limitado para a vista nunca sair do quadro desenhado (sem borda sem grade).
    const cam = { ...st.camera };
    cam.fx = clamp(cam.fx, L.anchor[0] / cam.zoom, W - (W - L.anchor[0]) / cam.zoom);
    cam.fy = clamp(cam.fy, L.anchor[1] / cam.zoom, H - (H - L.anchor[1]) / cam.zoom);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = COLORS.bg;
    g.fillRect(0, 0, W, H);
    g.setTransform(cam.zoom, 0, 0, cam.zoom, L.anchor[0] - cam.fx * cam.zoom, L.anchor[1] - cam.fy * cam.zoom);
    g.globalAlpha = 1 - 0.5 * dim;
    g.drawImage(grid, 0, 0);
    g.globalAlpha = 1;
    const wireAlpha = 0.9 * (1 - 0.55 * dim);
    L.zones.forEach((z, k) => {
      zoneWires(z, wireAlpha);
      D.zone(g, z.rect, 1 - 0.45 * dim, st.guards[k] || 0);
    });
    lanes(st, t);
    beacons(st.beacons, t);
    inbound(st, t);
    const chipColor = CHIP_COLORS[st.chipKind] || COLORS.chip;
    L.racks.forEach((r, i) => D.rack(g, r.rect, st.blocks[i], t, r.island * 0.33, chipColor));
    L.links.forEach((link, b) => {
      const bs = st.barriers[b];
      if (bs && bs.visible) D.barrier(g, link.mid, link.axis, link.barrierLen, bs, 40 + 13 * b);
    });
    if (st.orb) {
      const [x, y] = L.links[st.orb.link].lanes[0].at(st.orb.u);
      D.orb(g, x, y, Math.max(0.001, st.orb.scale), t);
    }
    bench(st.bench, st, t);
    chip(st.chip, st.chipKind);
    if (st.meter && st.meter.visible) D.meter(g, L.meter.rect, L.meter.vertical, st.meter.frac, clamp(st.meter.appear ?? 1));
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (guides) {
      g.fillStyle = 'rgba(255,0,255,0.25)';
      g.fillRect(0, L.safeBottom, W, H - L.safeBottom);
    }
  }

  return { renderAt };
}
