/**
 * Cena do "esquema-tecnico-002": desenha em canvas 2D, a cada quadro, o
 * diagrama de rede do clipe pedido na URL. `renderAt(t)` e deterministico.
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs). Aqui se
 * monta a geometria (layout.js) e o `ctx` dos clipes; por quadro:
 * estado = clipState(CLIP, t, ctx, DURATION, NOMINAL) (clips.js) -> camera 2D
 * (zoom em torno do foco, ancorado no centro da area util acima da legenda;
 * o foco NAO e travado: a grade e desenhada so na area visivel, entao a
 * camera anda com easing do comeco ao fim, sem tranco perto da borda) ->
 * papel e grade -> fiacao e zonas -> ligacoes, vigias e barreiras -> trafego
 * (pontos de tinta com rastro fraco nos caminhos de cantos arredondados) -> racks (personagem
 * "servidor") -> orbe, bancada, chip da vez (personagem "documento"/"reparo" de
 * ../../s1-icones/icones.js) -> medidor (draw.js).
 * `?guides=1` pinta a faixa de legenda (18% de baixo) so para conferencia.
 */

import { BLOCKS_PER_ISLAND, CLIP, COLORS, DURATION, H, NOMINAL, SEED, U, W, makeRng } from './config.js';
import { buildLayout } from './layout.js';
import { clipState } from './clips.js';
import { clamp, easeInOut, easeOutBack, hash01, smooth } from './anim.js';
import * as D from './draw.js';
import { icone } from '../../s1-icones/icones.js';

const INBOUND_SLOTS = 2;
const INBOUND_PERIOD = 2.6;
const LANE_SLOTS = 14;
const LANE_PERIOD = 2.4;
const BENCH_SLOTS = 12;
const CHIP_COLORS = { july: COLORS.chip, repair: COLORS.ok };

/** Contexto fixo dos clipes: centros de tela, coordenadas de onda (0..1), ordens fixas. */
function buildContext(L) {
  const rng = makeRng(SEED);
  const zc = L.zones.map((z) => [z.rect[0] + z.rect[2] / 2, z.rect[1] + z.rect[3] / 2]);
  const axis = [zc[2][0] - zc[0][0], zc[2][1] - zc[0][1]];
  const len2 = axis[0] ** 2 + axis[1] ** 2;
  const entryOf = (k) => (k === 0 ? L.links[0].lanes[0].at(0) : L.links[k - 1].lanes[0].at(1));
  const raw = L.racks.map((r) => {
    const e = entryOf(r.island);
    return {
      island: r.island,
      screen: [r.cx, r.cy],
      // Marca do defeito latente: canto de cima a direita do rack (draw.js > rack).
      amberScreen: [r.rect[0] + r.rect[2], r.rect[1]],
      w: clamp(((r.cx - zc[0][0]) * axis[0] + (r.cy - zc[0][1]) * axis[1]) / len2),
      dEntry: Math.hypot(r.cx - e[0], r.cy - e[1]),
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
  const guides = new URLSearchParams(location.search).has('guides');
  // Fiacao de cada zona = os proprios caminhos de entrada dos racks (um traco so por zona).
  const zoneWireLists = L.zones.map((z) => z.racks.map((r) => r.path.points));

  /** Pacotes de entrada de cada rack; rack fechado segura o pacote antes da descida, cinza. */
  function inbound(st, t) {
    L.racks.forEach((r, i) => {
      const dens = st.inbound[r.island] ?? 1;
      const s = st.blocks[i];
      const closed = clamp(Math.max(s.fail || 0, s.off || 0, s.cap || 0));
      const stop = 1 - 0.2 * closed;
      const color = D.mix(COLORS.traffic, COLORS.off, smooth(0.2, 0.8, closed));
      for (let j = 0; j < INBOUND_SLOTS; j++) {
        const show = clamp((dens - j - hash01(i, 31 + j) * 0.5) * 3);
        if (show <= 0.01) continue;
        const u0 = t / INBOUND_PERIOD + hash01(i, 11 + j) + j * 0.5;
        const u = Math.min(u0 - Math.floor(u0), stop);
        // Some suave na chegada ao rack aberto; parado na fila, fica.
        const fade = smooth(0, 0.08, u) * (u >= stop ? 1 : smooth(0, 0.1, 1 - u));
        D.packetOn(g, r.path, u, 1, color, show * fade, st.mail);
      }
    });
  }

  /** Pacotes nas duas faixas de cada ligacao (densidade 0..4; quente = ambar e maior). */
  function lanes(st, t) {
    L.links.forEach((link, b) => {
      D.wires(g, link.lanes.map((l) => l.points), 0.6, 3);
      link.lanes.forEach((lane, d) => {
        const dens = st.lanes[b][d];
        const hot = (st.laneHot[b] || [0, 0])[d];
        for (let k = 0; k < LANE_SLOTS; k++) {
          const show = clamp((dens / 4 - hash01(k, b * 2 + d + 7)) * 6);
          if (show <= 0.01) continue;
          const u0 = (t * (1 + 0.6 * hot)) / LANE_PERIOD + k / LANE_SLOTS;
          const u = u0 - Math.floor(u0);
          const fade = smooth(0, 0.1, u) * smooth(0, 0.1, 1 - u);
          D.packetOn(g, lane, u, 1 + 0.35 * hot, D.mix(COLORS.traffic, COLORS.load, hot), show * fade, st.mail);
        }
      });
    });
  }

  /** Vigias de redirecionamento: losango ciano ao lado de cada ligacao, anel lento (0,5 Hz, por seno). */
  function beacons(v, t) {
    if (v <= 0.001) return;
    for (const link of L.links) {
      const [x, y] = link.lanes[0].at(0.22);
      const px = x - link.axis[1] * 38 * U;
      const py = y + link.axis[0] * 38 * U;
      const d = 13 * U * easeOutBack(v);
      D.diamond(g, px, py, d, COLORS.guard, clamp(v));
      const ph = (0.5 * t) % 1;
      g.save();
      g.globalAlpha = clamp(v) * 0.7 * Math.sin(Math.PI * ph);
      g.strokeStyle = COLORS.guard;
      g.lineWidth = 3 * U;
      g.beginPath();
      g.arc(px, py, d * (1.5 + 2 * ph), 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  /** Bancada de teste: zona tracejada, rack, entrada propria e colchetes de escudo. */
  function bench(b, t) {
    if (!b || !b.visible) return;
    const a = clamp(b.appear ?? 1);
    if (a <= 0.001) return;
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = COLORS.zone;
    g.lineWidth = 3 * U;
    g.setLineDash([12 * U, 8 * U]);
    g.beginPath();
    g.roundRect(...L.bench.rect, 12 * U);
    g.stroke();
    g.setLineDash([]);
    D.wires(g, [L.bench.path.points], 0.8, 3);
    for (let k = 0; k < BENCH_SLOTS; k++) {
      const show = clamp((b.density / 4 - hash01(k, 51)) * 6);
      if (show <= 0.01) continue;
      const u0 = (t * (1 + 0.5 * b.hot)) / 2.0 + k / BENCH_SLOTS;
      const u = u0 - Math.floor(u0);
      const fade = smooth(0, 0.1, u) * smooth(0, 0.1, 1 - u);
      D.packetOn(g, L.bench.path, u, 1 + 0.35 * b.hot, D.mix(COLORS.traffic, COLORS.load, b.hot), show * fade);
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

  /**
   * Chip da vez como personagem (D-20261210-2250-h): atualizacao de julho = "documento",
   * reparo = "reparo" (chave inglesa). Desliza da porta da zona ate a borda de cima dela
   * (easing), assenta e some.
   */
  function chip(c, kind, t) {
    if (!c) return;
    const z = L.zones[c.island];
    const target = [z.rect[0] + z.rect[2] / 2, z.rect[1]];
    const slide = easeInOut(clamp(c.p / 0.6));
    const x = z.portOut[0] + (target[0] - z.portOut[0]) * slide;
    const y = z.portOut[1] + (target[1] - z.portOut[1]) * slide;
    const alpha = smooth(0, 0.15, c.p) * (1 - smooth(0.75, 1, c.p));
    const lado = 64 * U;
    icone(g, kind === 'repair' ? 'reparo' : 'documento', [x - lado / 2, y - lado / 2, lado, lado], {}, t, { fase: 0.2, alpha });
  }

  function renderAt(t) {
    const st = clipState(CLIP, t, ctx, DURATION, NOMINAL);
    const dim = clamp(st.dim);
    const cam = st.camera;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = COLORS.bg; // papel chapado (S1, sem gradiente)
    g.fillRect(0, 0, W, H);
    g.setTransform(cam.zoom, 0, 0, cam.zoom, L.anchor[0] - cam.fx * cam.zoom, L.anchor[1] - cam.fy * cam.zoom);
    // Area do mundo visivel neste quadro (para a grade cobrir tudo, com qualquer foco).
    const view = [cam.fx - L.anchor[0] / cam.zoom, cam.fy - L.anchor[1] / cam.zoom, cam.fx + (W - L.anchor[0]) / cam.zoom, cam.fy + (H - L.anchor[1]) / cam.zoom];
    D.grid(g, view, Math.max(1, U) / Math.sqrt(cam.zoom), 1 - 0.5 * dim);
    const wireAlpha = 0.9 * (1 - 0.55 * dim);
    L.zones.forEach((z, k) => {
      D.wires(g, zoneWireLists[k], wireAlpha, 3);
      D.zone(g, z.rect, 1 - 0.45 * dim, st.guards[k] || 0, COLORS.regioes[k % COLORS.regioes.length]);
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
    bench(st.bench, t);
    chip(st.chip, st.chipKind, t);
    if (st.meter && st.meter.visible) D.meter(g, L.meter.rect, L.meter.vertical, st.meter.frac, clamp(st.meter.appear ?? 1));
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (guides) {
      g.fillStyle = 'rgba(255,0,255,0.25)';
      g.fillRect(0, L.safeBottom, W, H - L.safeBottom);
    }
  }

  return { renderAt };
}
