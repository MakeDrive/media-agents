/**
 * Configuracao central do experimento "Mini Worlds".
 *
 * Fluxo de dados: este modulo e importado por todos os outros (cena, mundos,
 * camera, estetica). No navegador, os valores padrao podem ser sobrescritos por
 * parametros de URL (?duration=24&seed=3&fps=30), que e como o render.mjs
 * repassa a duracao/seed escolhidas na linha de comando para a pagina.
 * Nenhum valor aqui depende de relogio real: o tempo da animacao e sempre um
 * argumento (t, em segundos) para que a renderizacao seja deterministica.
 */

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();

/** Le um numero dos parametros de URL, com fallback e limites defensivos. */
function numParam(name, fallback, min, max) {
  const raw = Number(params.get(name));
  const value = params.has(name) && Number.isFinite(raw) ? raw : fallback;
  return Math.min(max, Math.max(min, value));
}

/** Duracao total do loop, em segundos (o video nunca passa de 30 s). */
export const DURATION = numParam('duration', 28, 6, 30);
/** Quadros por segundo do video final. */
export const FPS = numParam('fps', 30, 10, 60);
/** Semente do gerador pseudoaleatorio (muda o posicionamento de arvores, cristais etc.). */
export const SEED = numParam('seed', 7, 0, 99999);

/** Resolucao interna (baixa) em que a cena e realmente renderizada: 9:16 exato. */
export const INTERNAL_W = 360;
export const INTERNAL_H = 640;
/** Resolucao final do video: 3x a interna, ampliada por nearest-neighbor. */
export const OUT_W = 1080;
export const OUT_H = 1920;

/** Quantidade de mundos e raio do anel em que eles flutuam. */
export const WORLD_COUNT = 6;
export const RING_RADIUS = 10.5;

/** Niveis por canal na posterizacao (paleta limitada) e forca do dithering. */
export const PALETTE_LEVELS = 9;
export const DITHER_STRENGTH = 0.85;
/** Grade do vertex snapping, como fracao da resolucao interna (menor = mais tremido). */
export const SNAP_GRID_FRACTION = 0.5;
