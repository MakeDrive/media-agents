/**
 * Geometria do diagrama "esquema-tecnico-002" em pixels do quadro: zonas
 * (regioes), racks (gateways) com o caminho de entrada de cada um, ligacoes
 * entre zonas (duas faixas, uma por sentido) com a posicao da barreira, a
 * bancada de teste (laboratorio) e o medidor de barras.
 *
 * Fluxo de dados: le W, H, U, ASPECT e a grade de config.js; `buildLayout()` e
 * chamado uma vez por scene.js e o resultado e somente leitura. 9:16: zonas
 * empilhadas a esquerda, coluna estreita a direita para medidor e bancada,
 * entrada pela borda esquerda. 16:9: zonas grandes lado a lado, centradas na
 * area util, faixa de cima para medidor e bancada, entrada pelo topo. Tudo
 * acima da faixa de legenda (CAPTION_SAFE_FRACTION).
 *
 * Caminhos com cantos arredondados (`rounded`): o trafego faz curva em vez de
 * virar em angulo reto, e a fiacao desenhada e o mesmo caminho.
 */

import { ASPECT, CAPTION_SAFE_FRACTION, GRID_COLS, GRID_ROWS, H, ISLAND_COUNT, U, W } from './config.js';

/** Raio das curvas da fiacao e dos caminhos de trafego. */
const CORNER_RADIUS = 18 * U;
/** Amostras por curva (suficiente para o ponto andar sem quina visivel). */
const CORNER_SAMPLES = 8;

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

/**
 * Arredonda os cantos de uma lista de pontos com curvas de raio ate `r`
 * (Bezier quadratica amostrada). Segmento curto limita o raio a metade dele.
 */
export function rounded(points, r = CORNER_RADIUS) {
  if (points.length < 3) return points.slice();
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [p0, p1, p2] = [points[i - 1], points[i], points[i + 1]];
    const d0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const d1 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const rr = Math.min(r, d0 / 2, d1 / 2);
    if (rr < 1e-3) { out.push(p1); continue; }
    const a = [p1[0] + ((p0[0] - p1[0]) * rr) / d0, p1[1] + ((p0[1] - p1[1]) * rr) / d0];
    const b = [p1[0] + ((p2[0] - p1[0]) * rr) / d1, p1[1] + ((p2[1] - p1[1]) * rr) / d1];
    for (let k = 0; k <= CORNER_SAMPLES; k++) {
      const s = k / CORNER_SAMPLES;
      const m = 1 - s;
      out.push([m * m * a[0] + 2 * m * s * p1[0] + s * s * b[0], m * m * a[1] + 2 * m * s * p1[1] + s * s * b[1]]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Zonas por proporcao (retangulos [x, y, w, h] em pixels). */
function zoneRects() {
  if (ASPECT === '16x9') {
    // Zonas grandes e centradas: ocupam a area util inteira, sem faixa vazia em cima.
    const w = 0.27 * W;
    const gap = 0.065 * W;
    const x0 = (W - 3 * w - 2 * gap) / 2;
    return Array.from({ length: ISLAND_COUNT }, (_, k) => [x0 + k * (w + gap), 0.215 * H, w, 0.575 * H]);
  }
  const h = 0.215 * H;
  const gap = 0.055 * H;
  return Array.from({ length: ISLAND_COUNT }, (_, k) => [0.05 * W, 0.035 * H + k * (h + gap), 0.74 * W, h]);
}

/** Racks de uma zona: retangulo, centro (`led`, nome legado) e caminho de entrada (porta -> espinha -> alimentador -> topo do rack). */
function racksOf(zone, k) {
  const [x, y, w, h] = zone;
  const spineX = x + 0.06 * w;
  const areaX = x + 0.12 * w;
  const areaW = 0.84 * w;
  const areaY = y + 0.08 * h;
  const areaH = 0.88 * h;
  const cellW = areaW / GRID_COLS;
  const cellH = areaH / GRID_ROWS;
  const rh = 0.56 * cellH;
  const rw = Math.min(0.62 * cellW, 1.6 * rh);
  // Porta: pela esquerda no 9:16, por cima no 16:9 (de fora do quadro da zona).
  const portIn = ASPECT === '16x9' ? [spineX, y] : [x, y + 0.5 * h];
  const portOut = ASPECT === '16x9' ? [spineX, y - 0.06 * H] : [x - 0.06 * W, y + 0.5 * h];
  const racks = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const cx = areaX + (c + 0.5) * cellW;
      const top = areaY + r * cellH + 0.3 * cellH;
      const feedY = areaY + r * cellH + 0.12 * cellH;
      const rect = [cx - rw / 2, top, rw, rh];
      const corners = ASPECT === '16x9'
        ? [portOut, [spineX, feedY], [cx, feedY], [cx, top]]
        : [portOut, portIn, [spineX, portIn[1]], [spineX, feedY], [cx, feedY], [cx, top]];
      const path = polyline(rounded(corners));
      racks.push({ island: k, row: r, col: c, rect, cx, cy: top + rh / 2, path, led: [cx, top + rh / 2] });
    }
  }
  return { racks, spineX, portIn, portOut };
}

/** Ligacao entre a zona a e a b: duas faixas paralelas e a barreira no meio do vao. */
function linkBetween(za, zb) {
  const lane = 12 * U;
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

/**
 * Bancada (laboratorio) e medidor, fora das zonas e acima da faixa de legenda.
 * Os dois nunca aparecem no mesmo clipe, por isso podem dividir a faixa de cima do 16:9.
 */
function sideItems() {
  if (ASPECT === '16x9') {
    return {
      bench: { rect: [0.445 * W, 0.015 * H, 0.11 * W, 0.16 * H] },
      meter: { rect: [0.3 * W, 0.04 * H, 0.4 * W, 0.065 * H], vertical: false },
    };
  }
  return {
    bench: { rect: [0.82 * W, 0.06 * H, 0.15 * W, 0.12 * H] },
    meter: { rect: [0.855 * W, 0.3 * H, 0.08 * W, 0.44 * H], vertical: true },
  };
}

/** Rack e caminho de entrada da bancada (entra pela esquerda no 16:9, por cima no 9:16). */
function benchParts(bench) {
  const [bx, by, bw, bh] = bench.rect;
  const brw = 0.5 * bw;
  const brh = 0.46 * bh;
  const top = by + 0.4 * bh;
  const cx = bx + bw / 2;
  const rack = { rect: [cx - brw / 2, top, brw, brh], cx, cy: top + brh / 2 };
  const feedY = by + 0.2 * bh;
  const corners = ASPECT === '16x9'
    ? [[0.405 * W, feedY], [cx, feedY], [cx, top]]
    : [[0.895 * W, 0], [0.895 * W, feedY], [cx, feedY], [cx, top]];
  return { ...bench, rack, path: polyline(rounded(corners, 14 * U)) };
}

export function buildLayout() {
  const zones = zoneRects().map((rect, k) => ({ rect, ...racksOf(rect, k) }));
  const racks = zones.flatMap((z) => z.racks);
  const links = [linkBetween(zones[0].rect, zones[1].rect), linkBetween(zones[1].rect, zones[2].rect)];
  const { bench, meter } = sideItems();
  const safeBottom = (1 - CAPTION_SAFE_FRACTION) * H;
  // Anchor da camera: centro da area util (acima da faixa de legenda).
  return { zones, racks, links, bench: benchParts(bench), meter, safeBottom, anchor: [W / 2, safeBottom / 2] };
}
