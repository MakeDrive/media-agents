/**
 * Configuracao central do estilo "incidente-datacenter": diorama isometrico
 * pastel de um campus de rede com tres ilhas (regioes) de gateways, usado como
 * B-roll do video 002 (roteiros/002-*.md). Sem texto, sem logotipo, sem audio.
 *
 * Fluxo de dados: o render.mjs passa a linha de comando pela URL
 * (?clip=01-hook&aspect=9x16&scale=1&fps=30). Daqui saem: o clipe e sua
 * duracao (CLIPS), a resolucao de render por proporcao (9:16 ou 16:9), o
 * enquadramento por proporcao (LAYOUTS: onde cada ilha, o medidor e a bancada
 * de teste ficam NA TELA), a camera isometrica, a paleta e `screenToWorld`,
 * que converte posicao de tela em posicao de mundo. Nenhum valor depende de
 * relogio real: o tempo e sempre o argumento t (segundos).
 *
 * Reuso (DRY): `numParam`/`makeRng` vem do loop.js do harness isometrico
 * (experimentos/estilos/iso-ilha-flutuante/src/loop.js), servido pelo
 * serve.mjs a partir da pasta experimentos/estilos/.
 */

import { makeRng, numParam } from '../../iso-ilha-flutuante/src/loop.js';

export { makeRng };

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();

/**
 * Clipes do video 002, um por batida do roteiro, com a duracao NOMINAL =
 * duracao da narracao da batida (segundos, voz sintetica; ver
 * roteiros/narracao/002.json). A linha do tempo de cada clipe (clips.js) foi
 * escrita sobre essa duracao e sincronizada com o inicio das frases; outra
 * duracao (?duration= / --duration) estica ou encolhe so as fases calmas.
 */
export const CLIPS = {
  '01-hook': 10.031,
  '02-context': 14.362,
  '03a-latent-bug': 23.525,
  '03b-maintenance': 10.269,
  '03c-failover': 16.823,
  '04-domino': 15.309,
  '05-recovery': 18.485,
  '06-lesson': 22.349,
};

/** Clipe pedido na URL; desconhecido cai no primeiro (defensivo). */
export const CLIP = Object.hasOwn(CLIPS, params.get('clip') ?? '') ? params.get('clip') : '01-hook';
/** Duracao real do clipe (limites defensivos: 40% a 250% da nominal). */
export const DURATION = numParam('duration', CLIPS[CLIP], CLIPS[CLIP] * 0.4, CLIPS[CLIP] * 2.5);
export const FPS = numParam('fps', 30, 10, 60);
export const SEED = numParam('seed', 7, 0, 99999);

/** Proporcao: '9x16' (Shorts) ou '16x9' (video longo). */
export const ASPECT = params.get('aspect') === '16x9' ? '16x9' : '9x16';
/** Fator de resolucao (1 = nativo; 0.75 para rascunho rapido). */
export const SCALE = numParam('scale', 1, 0.25, 1);
const BASE = ASPECT === '16x9' ? [1920, 1080] : [1080, 1920];
export const RENDER_W = Math.round(BASE[0] * SCALE);
export const RENDER_H = Math.round(BASE[1] * SCALE);
/** Pixels por "pixel de referencia" (1080 na menor dimensao): tamanhos de sprite. */
export const PX = Math.min(RENDER_W, RENDER_H) / 1080;

/** Camera ortografica isometrica (azimute 45 graus: vemos o topo e as faces +x e +z). */
export const CAMERA_ELEVATION_DEG = 34;
export const CAMERA_AZIMUTH_DEG = 45;
export const CAMERA_DISTANCE = 60;

/** Grade de gateways por ilha: 4 colunas (x) x 3 fileiras (z) = 12; 36 no campus. */
export const ISLAND_COUNT = 3;
export const GRID_COLS = 4;
export const GRID_ROWS = 3;
export const BLOCKS_PER_ISLAND = GRID_COLS * GRID_ROWS;
export const BLOCK_COUNT = ISLAND_COUNT * BLOCKS_PER_ISLAND;
export const BLOCK_PITCH = 1.05;
export const BLOCK_SIZE = 0.74;
export const BLOCK_HEIGHT = 1.0;
export const SLAB_W = 4.7;
export const SLAB_D = 3.6;

/**
 * Enquadramento por proporcao, em coordenadas de TELA (sx para a direita, sy
 * para cima, unidades de mundo a partir do centro). 9:16: ilhas em zigue-zague
 * de cima para baixo; 16:9: lado a lado. A ilha 1 (do meio) e a compartilhada.
 * Faixa de legenda: os ~18% de baixo do quadro ficam sem acao-chave (a
 * narracao sintetica entra depois com legenda queimada em ingles); por isso
 * a ilha 2 do 9:16 termina acima de sy = -halfH + 0,18 * 2 * halfH.
 */
export const CAPTION_SAFE_FRACTION = 0.18;
export const LAYOUTS = {
  '9x16': {
    halfWidth: 4.75,
    islands: [[-0.85, 5.75], [0.85, 1.35], [-0.85, -3.05]],
    islandScale: 0.76,
    meter: { sx: 3.35, sy: -2.4, vertical: true },
    bench: { sx: -2.9, sy: 2.6 },
    shadowHalf: 12,
  },
  '16x9': {
    halfWidth: 10.2,
    islands: [[-6.9, 1.45], [0, 0.75], [6.9, 1.45]],
    islandScale: 1.12,
    meter: { sx: 0, sy: 4.75, vertical: false },
    bench: { sx: -3.6, sy: 3.6 },
    shadowHalf: 16,
  },
};
export const LAYOUT = LAYOUTS[ASPECT];

/** Paleta pastel de brinquedo + cores de estado (sempre com forma/brilho extra, ver campus.js). */
export const COLORS = {
  skyTop: '#d9def7',
  skyMid: '#eef0fa',
  skyBottom: '#f8e6dc',
  slabTop: [0xf3ecdf, 0xe9e6f6, 0xe3f0ec],
  slabSide: [0xd9c6b0, 0xc8c0e2, 0xbcd9d0],
  rock: 0xb9a9c9,
  rockDeep: 0x9d8fb6,
  body: 0xeef2f9,
  bodyDead: 0x8e93a8,
  door: 0x5d6580,
  ledOk: 0x2fd77a,
  ledFail: 0xff3b4e,
  ledLoad: 0xffb02e,
  ledOff: 0x7d8296,
  packet: 0x7fd8ff,
  packetHot: 0xffc05a,
  bridge: 0xa8e4ff,
  glass: 0xcff3ff,
  cap: 0xb8b2d6,
  capStripe: 0xf7d36b,
  envelope: 0xfff7ea,
  seal: 0xe2566a,
  hook: 0x6f7891,
  shield: 0x8fe3ff,
  bench: 0xd9cff3,
  orb: 0xc0243a,
  sun: 0xfff1de,
  hemiSky: 0xf4f2ff,
  hemiGround: 0xb7aacd,
};

const toRad = (d) => (d * Math.PI) / 180;
const AZ = toRad(CAMERA_AZIMUTH_DEG);
const EL = toRad(CAMERA_ELEVATION_DEG);
/** Base ortonormal da camera: direita, cima e "para a camera" (mundo). */
export const CAM_RIGHT = [Math.sin(AZ), 0, -Math.cos(AZ)];
export const CAM_UP = [-Math.sin(EL) * Math.cos(AZ), Math.cos(EL), -Math.sin(EL) * Math.sin(AZ)];
export const CAM_TO = [Math.cos(EL) * Math.cos(AZ), Math.sin(EL), Math.cos(EL) * Math.sin(AZ)];

/**
 * Converte coordenadas de TELA (sx, sy, profundidade d em direcao a camera)
 * para o mundo, escrevendo em `out` (THREE.Vector3). Posiciona ilhas e
 * objetos pelo enquadramento, e nao por tentativa no espaco 3D.
 */
export function screenToWorld(sx, sy, d, out) {
  return out.set(
    CAM_RIGHT[0] * sx + CAM_UP[0] * sy + CAM_TO[0] * d,
    CAM_RIGHT[1] * sx + CAM_UP[1] * sy + CAM_TO[1] * d,
    CAM_RIGHT[2] * sx + CAM_UP[2] * sy + CAM_TO[2] * d,
  );
}

/** Coordenada de tela (sx, sy) de um ponto do mundo `p` (inverso de screenToWorld). */
export function worldToScreen(p) {
  return [
    CAM_RIGHT[0] * p.x + CAM_RIGHT[1] * p.y + CAM_RIGHT[2] * p.z,
    CAM_UP[0] * p.x + CAM_UP[1] * p.y + CAM_UP[2] * p.z,
  ];
}
