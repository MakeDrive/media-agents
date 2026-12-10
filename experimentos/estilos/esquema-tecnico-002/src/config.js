/**
 * Configuracao central do estilo "esquema-tecnico-002": diagrama de rede em 2D
 * (linguagem de planta tecnica / painel de operacoes) usado como B-roll do
 * video 002 (queda global de nov/2026). Fundo azul-marinho com grade de planta,
 * tres regioes como zonas retangulares contornadas, gateways como racks simples
 * (retangulo arredondado com um LED no centro), trafego como pontos luminosos
 * com rastro curto em caminhos de cantos arredondados. Sem texto,
 * digitos, logotipo ou marca; sem audio.
 *
 * Fluxo de dados: o render.mjs passa a linha de comando pela URL
 * (?clip=01-hook&aspect=9x16&duration=10.031&scale=1). Daqui saem o clipe e a
 * duracao (nominal = narracao da batida; `duration` estica so as fases calmas,
 * ver clips.js), a resolucao por proporcao, a faixa de legenda e a paleta.
 * layout.js calcula a geometria a partir destes valores; scene.js desenha.
 * Nenhum valor depende de relogio real: o tempo e sempre o argumento t.
 *
 * Reuso (DRY): `numParam`/`makeRng` vem do loop.js do harness isometrico
 * (experimentos/estilos/iso-ilha-flutuante/src/loop.js), servido pelo
 * serve.mjs a partir de experimentos/estilos/.
 */

import { makeRng, numParam } from '../../iso-ilha-flutuante/src/loop.js';

export { makeRng };

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();

/**
 * Clipes do video 002 e duracao NOMINAL de cada um = duracao da narracao da
 * batida (segundos, voz sintetica; texto em roteiros/narracao/002.json).
 * A linha do tempo de cada clipe foi escrita sobre essa duracao e sincronizada
 * com o inicio das frases.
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
export const NOMINAL = CLIPS[CLIP];
/** Duracao real (limites defensivos: 40% a 250% da nominal). */
export const DURATION = numParam('duration', NOMINAL, NOMINAL * 0.4, NOMINAL * 2.5);
export const FPS = numParam('fps', 30, 10, 60);
export const SEED = numParam('seed', 7, 0, 99999);

/** Proporcao: '9x16' (Shorts) ou '16x9' (video longo). */
export const ASPECT = params.get('aspect') === '16x9' ? '16x9' : '9x16';
/** Fator de resolucao (1 = nativo; 0.5 para rascunho). */
export const SCALE = numParam('scale', 1, 0.25, 1);
const BASE = ASPECT === '16x9' ? [1920, 1080] : [1080, 1920];
export const W = Math.round(BASE[0] * SCALE);
export const H = Math.round(BASE[1] * SCALE);
/** Unidade de desenho: 1 = 1 px na menor dimensao de 1080 (espessuras, raios). */
export const U = Math.min(W, H) / 1080;

/**
 * Faixa de legenda: os 18% de baixo do quadro ficam sem acao-chave (narracao
 * sintetica com legenda em ingles queimada depois). layout.js mantem zonas,
 * medidor e bancada acima de (1 - CAPTION_SAFE_FRACTION) * H.
 */
export const CAPTION_SAFE_FRACTION = 0.18;

/** Grade de gateways por regiao: 3 colunas x 3 fileiras = 9; 27 no total (menos elementos, leitura mais limpa). */
export const ISLAND_COUNT = 3;
export const GRID_COLS = 3;
export const GRID_ROWS = 3;
export const BLOCKS_PER_ISLAND = GRID_COLS * GRID_ROWS;
export const BLOCK_COUNT = ISLAND_COUNT * BLOCKS_PER_ISLAND;

/**
 * Paleta de painel de operacoes. Cada estado tem forma propria alem da cor
 * (daltonismo): ciano = saudavel (LED cheio fixo), ambar = sobrecarga (anel
 * pulsando <= 1 Hz), vermelho = falha (X sobre o rack), cinza = desligado (LED vazado).
 */
export const COLORS = {
  bg: '#0b1020',
  bgGlow: '#121a33',
  grid: '#3a5a9a',
  zone: '#5b7bb8',
  zoneFill: 'rgba(40,70,130,0.10)',
  rack: '#141d36',
  rackLine: '#6f86b8',
  wire: '#38507f',
  ok: '#33e1ff',
  load: '#ffb23d',
  fail: '#ff4b5c',
  off: '#6b7385',
  chip: '#c9d4ee',
  guard: '#7ff0ff',
  hatch: '#8a93a8',
};
