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

/**
 * Resolucao interna (baixa) em que a cena e realmente renderizada: 9:16 exato.
 * v2: 270x480 (ampliada 4x) para que cada ponto do ponteado vire um bloco de 4x4 px
 * no video e sobreviva ao H.264 (na v1, 360x640/3x, o ponteado sumia na compressao).
 */
export const INTERNAL_W = 270;
export const INTERNAL_H = 480;
/** Resolucao final do video: 4x a interna, ampliada por nearest-neighbor. */
export const OUT_W = 1080;
export const OUT_H = 1920;

/** Quantidade de mundos e raio do anel em que eles flutuam. */
export const WORLD_COUNT = 6;
/**
 * v2: anel ~30% menor (era 10.5) para que, na travessia, a proxima ilha ja entre no
 * terco central do quadro e o ceu nunca fique vazio.
 */
export const RING_RADIUS = 7.6;
/** Raio do topo de cada ilha (props.island); nuvens e camera respeitam esta folga. */
export const ISLAND_RADIUS = 3.4;
/** Altura do ponto mais alto de qualquer ilha (farol ampliado); nuvens ficam acima + 1. */
export const ISLAND_PEAK_Y = 4.8;

/** Neblina linear (perto/longe) e reforco alem do "joelho" (fracao da distancia ate a ilha mais longe). */
export const FOG_NEAR = 15;
export const FOG_FAR = 46;
export const FOG_KNEE_FRACTION = 0.7;
export const FOG_FAR_BOOST = 1.5;

/**
 * Niveis por canal na posterizacao (paleta limitada) e forca do dithering.
 * v3: forca 0.6 (era 1.0). Com 1.0 todo pixel alternava entre dois niveis (trama em
 * toda area lisa, cara para o H.264); com 0.6 a area perto de um nivel fica chapada e
 * a trama aparece so nos degrades (transicao entre faixas), o visual classico.
 */
export const PALETTE_LEVELS = 7;
export const DITHER_STRENGTH = 0.6;
/** Lado da matriz de Bayer do ponteado (2 ou 4); ver aesthetic.js. */
export const DITHER_MATRIX_SIZE = 2;
/** Grade do vertex snapping, como fracao da resolucao interna (menor = mais tremido). */
export const SNAP_GRID_FRACTION = 0.5;
