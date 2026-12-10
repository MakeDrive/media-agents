/**
 * Geometria do diagrama "esquema-tecnico-002" em pixels do quadro: zonas
 * (regioes), racks (gateways) com o caminho de entrada de cada um, ligacoes
 * entre zonas (duas faixas, uma por sentido) com a posicao da barreira, a
 * bancada de teste (laboratorio) e o medidor de barras.
 *
 * Fluxo de dados: le W, H, U, ASPECT e a grade de config.js; `buildLayout()` e
 * chamado uma vez por scene.js e o resultado e somente leitura. 9:16: zonas
 * empilhadas a esquerda, coluna estreita a direita para medidor e bancada,
 * entrada pela borda esquerda. 16:9: zonas lado a lado, faixa de cima para
 * medidor e bancada, entrada pelo topo. Tudo acima da faixa de legenda
 * (CAPTION_SAFE_FRACTION).
 */

import { ASPECT, CAPTION_SAFE_FRACTION, GRID_COLS, GRID_ROWS, H, ISLAND_COUNT, U, W } from './config.js';

/** Polilinha com comprimento acumulado, para andar nela por fracao u (0..1). */
export function polyline(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const length = cum[cum.length - 1] || 1;
  /** Ponto na fracao u do comprimento total. */
  function at(u) {
    const d = Math.min(1, Math.max(0, u)) * length;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    const k = (d - cum[i - 1]) / seg;
    return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * k, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * k];
  }
  return { points, length, at };
}

/** Zonas por proporcao (retangulos [x, y, w, h] em pixels). */
function zoneRects() {
  if (ASPECT === '16x9') {
    const w = 0.255 * W;
    const gap = 0.09 * W;
    const x0 = (W - 3 * w - 2 * gap) / 2;
    return Array.from({ length: ISLAND_COUNT }, (_, k) => [x0 + k * (w + gap), 0.235 * H, w, 0.5 * H]);
  }
  const h = 0.205 * H;
  const gap = 0.065 * H;
  return Array.from({ length: ISLAND_COUNT }, (_, k) => [0.05 * W, 0.045 * H + k * (h + gap), 0.74 * W, h]);
}

/** Racks de uma zona: retangulo, LED e caminho de entrada (porta -> espinha -> alimentador -> topo do rack). */
function racksOf(zone, k) {
  const [x, y, w, h] = zone;
  const spineX = x + 0.06 * w;
  const areaX = x + 0.12 * w;
  const areaW = 0.84 * w;
  const areaY = y + 0.1 * h;
  const areaH = 0.86 * h;
  const cellW = areaW / GRID_COLS;
  const cellH = areaH / GRID_ROWS;
  const rw = 0.6 * cellW;
  const rh = 0.6 * cellH;
  // Porta: pela esquerda no 9:16, por cima no 16:9 (de fora do quadro da zona).
  const portIn = ASPECT === '16x9' ? [spineX, y] : [x, y + 0.5 * h];
  const portOut = ASPECT === '16x9' ? [spineX, y - 0.07 * H] : [x - 0.06 * W, y + 0.5 * h];
  const racks = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const cx = areaX + (c + 0.5) * cellW;
      const top = areaY + r * cellH + 0.3 * cellH;
      const feedY = areaY + r * cellH + 0.12 * cellH;
      const rect = [cx - rw / 2, top, rw, rh];
      const path = ASPECT === '16x9'
        ? polyline([portOut, [spineX, feedY], [cx, feedY], [cx, top]])
        : polyline([portOut, portIn, [spineX, portIn[1]], [spineX, feedY], [cx, feedY], [cx, top]]);
      racks.push({ island: k, row: r, col: c, rect, cx, cy: top + rh / 2, feedY, path, led: [rect[0] + 0.2 * rw, top + 0.22 * rh] });
    }
  }
  const feeds = Array.from({ length: GRID_ROWS }, (_, r) => areaY + r * cellH + 0.12 * cellH);
  return { racks, spineX, feeds, portIn, portOut, lastCx: areaX + (GRID_COLS - 0.5) * cellW, areaY };
}

/** Ligacao entre a zona a e a b: duas faixas paralelas e a barreira no meio do vao. */
function linkBetween(za, zb) {
  const lane = 11 * U;
  if (ASPECT === '16x9') {
    const y = za[1] + 0.5 * za[3];
    const x0 = za[0] + za[2];
    const x1 = zb[0];
    return {
      lanes: [polyline([[x0, y - lane], [x1, y - lane]]), polyline([[x1, y + lane], [x0, y + lane]])],
      mid: [(x0 + x1) / 2, y], axis: [1, 0], barrierLen: 0.2 * H,
    };
  }
  const x = za[0] + 0.62 * za[2];
  const y0 = za[1] + za[3];
  const y1 = zb[1];
  return {
    lanes: [polyline([[x - lane, y0], [x - lane, y1]]), polyline([[x + lane, y1], [x + lane, y0]])],
    mid: [x, (y0 + y1) / 2], axis: [0, 1], barrierLen: 0.2 * W,
  };
}

/** Bancada (laboratorio) e medidor, fora das zonas e acima da faixa de legenda. */
function sideItems() {
  if (ASPECT === '16x9') {
    return {
      bench: { rect: [0.445 * W, 0.035 * H, 0.11 * W, 0.15 * H], portOut: [0.33 * W, 0.11 * H] },
      meter: { rect: [0.3 * W, 0.08 * H, 0.4 * W, 0.06 * H], vertical: false },
    };
  }
  return {
    bench: { rect: [0.82 * W, 0.06 * H, 0.15 * W, 0.12 * H], portOut: [0.895 * W, 0.0 * H] },
    meter: { rect: [0.855 * W, 0.3 * H, 0.08 * W, 0.44 * H], vertical: true },
  };
}

export function buildLayout() {
  const zones = zoneRects().map((rect, k) => ({ rect, ...racksOf(rect, k) }));
  const racks = zones.flatMap((z) => z.racks);
  const links = [linkBetween(zones[0].rect, zones[1].rect), linkBetween(zones[1].rect, zones[2].rect)];
  const { bench, meter } = sideItems();
  const [bx, by, bw, bh] = bench.rect;
  const brw = 0.5 * bw;
  const brh = 0.46 * bh;
  const benchRack = { rect: [bx + (bw - brw) / 2, by + 0.38 * bh, brw, brh], cx: bx + bw / 2, cy: by + 0.38 * bh + brh / 2 };
  benchRack.led = [benchRack.rect[0] + 0.2 * brw, benchRack.rect[1] + 0.22 * brh];
  const entry = ASPECT === '16x9' ? [bx, by + 0.2 * bh] : [bx + bw / 2, by];
  bench.path = polyline(ASPECT === '16x9'
    ? [bench.portOut, entry, [benchRack.cx, entry[1]], [benchRack.cx, benchRack.rect[1]]]
    : [bench.portOut, entry, [benchRack.cx, benchRack.rect[1]]]);
  bench.rack = benchRack;
  const safeBottom = (1 - CAPTION_SAFE_FRACTION) * H;
  // Anchor da camera: centro da area util (acima da faixa de legenda).
  return { zones, racks, links, bench, meter, safeBottom, anchor: [W / 2, safeBottom / 2] };
}
