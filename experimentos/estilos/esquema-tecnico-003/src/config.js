/**
 * Configuracao central do estilo "esquema-tecnico-003": diagrama tecnico 2D
 * (papel quente com grade de planta, formas chapadas, cores importadas da
 * paleta S1 em ../s1-paleta/paleta.js, sem brilho, sem ilhas nem
 * brinquedos) que ilustra o video 003 (roteiros/003-*.md): a zona isolada de
 * teste com agentes, o unico gateway de pacotes, o mural de recados e a
 * plataforma publica atacada. Sem texto, sem digitos, sem logotipo, sem audio.
 *
 * Fluxo de dados: o render.mjs passa a linha de comando pela URL
 * (?clip=01-hook&aspect=9x16&scale=1). Daqui saem: o clipe e sua duracao
 * (src/tempos.js, gerado a partir da narracao), os tempos de cada frase, a
 * resolucao, o enquadramento por proporcao (LAYOUTS em unidades de mundo:
 * retangulos das duas zonas, gateway, entrada da plataforma, calendario) e a
 * paleta. world.js transforma o LAYOUT em posicoes de cada elemento; scene.js
 * converte unidades de mundo em pixels pela camera 2D. Nenhum valor depende
 * de relogio real: o tempo e sempre o argumento t (segundos).
 *
 * Reuso (DRY): `numParam` vem do loop.js do harness
 * (experimentos/estilos/iso-ilha-flutuante/src/loop.js), servido pelo serve.mjs.
 */

import { numParam } from '../../iso-ilha-flutuante/src/loop.js';
import { TEMPOS } from './tempos.js';
import { S1, S1_ACABAMENTO } from '../../s1-paleta/paleta.js';

export { S1_ACABAMENTO };

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();

/** Ids dos clipes (um por batida de roteiros/narracao/003.json), na ordem da narrativa. */
export const CLIP_IDS = TEMPOS.map((b) => b.id);
/** Clipe pedido na URL; desconhecido cai no primeiro (defensivo). */
export const CLIP = CLIP_IDS.includes(params.get('clip') ?? '') ? params.get('clip') : CLIP_IDS[0];
const BEAT = TEMPOS.find((b) => b.id === CLIP);
/** Duracao do clipe = duracao exata da narracao da batida (s). */
export const DURATION = BEAT.duracao;
/** Inicio/fim de cada frase da batida (s): a acao segue a fala. */
export const SENTENCES = BEAT.frases;

/** Proporcao: '9x16' (Shorts) ou '16x9' (video longo). */
export const ASPECT = params.get('aspect') === '16x9' ? '16x9' : '9x16';
/** Fator de resolucao (1 = nativo; 0.5 para rascunho rapido). */
export const SCALE = numParam('scale', 1, 0.25, 1);
const BASE = ASPECT === '16x9' ? [1920, 1080] : [1080, 1920];
export const RENDER_W = Math.round(BASE[0] * SCALE);
export const RENDER_H = Math.round(BASE[1] * SCALE);

/**
 * Faixa de legenda: os 18% de baixo do quadro ficam sem acao-chave (narracao
 * sintetica com legenda queimada em ingles entra depois). A camera (scene.js)
 * centra o foco na area util acima da faixa e os LAYOUTS terminam acima dela.
 */
export const CAPTION_SAFE_FRACTION = 0.18;

/**
 * Contagens do roteiro (fact-checked) representadas por forma, nunca por digito. As proporcoes do roteiro
 * se mantem nas duas telas; no 9:16 (celular) ha MENOS elementos e maiores (round 2, defeito c):
 * - tarefas: 20 de 90 vazadas no 16:9 / 7 de 30 no 9:16 (~22%: os 198 de 898 sem solucao);
 * - racks: 41 de 48 comprometidos no 16:9 / 17 de 20 no 9:16 (~85%: "41 production workers");
 * - recados: 18 vagas (17 vazadas, ~93%) no 16:9 / 6 vagas (5 vazadas) no 9:16;
 * - chaves: 14 no 16:9 / 7 no 9:16 (forma de "varias", sem contagem exata no roteiro).
 */
const COUNTS = {
  '9x16': { taskCols: 6, taskRows: 5, unsolved: 7, rackCols: 5, rackRows: 4, racksTaken: 17, keys: 7, notes: 6 },
  '16x9': { taskCols: 10, taskRows: 9, unsolved: 20, rackCols: 8, rackRows: 6, racksTaken: 41, keys: 14, notes: 18 },
};
const COUNT = COUNTS[ASPECT] || COUNTS['16x9'];
export const AGENT_COUNT = 6;
export const TASK_COLS = COUNT.taskCols;
export const TASK_ROWS = COUNT.taskRows;
export const TASK_UNSOLVED = COUNT.unsolved;
export const RACK_COLS = COUNT.rackCols;
export const RACK_ROWS = COUNT.rackRows;
export const RACKS_TAKEN = COUNT.racksTaken;
export const KEY_COUNT = COUNT.keys;
export const REPO_COUNT = 4;
export const CUSTOMER_COUNT = 5;
export const NOTE_SLOTS = COUNT.notes;
export const CALENDAR_DAYS = 6;

/**
 * Enquadramento em unidades de mundo (y para cima, origem no centro da tela
 * com zoom 1). `viewW` = largura visivel com zoom 1. Zonas: {x, y, w, h}
 * (centro e tamanho). `gateway`: lado da zona de teste onde fica o unico
 * gateway ('bottom' ou 'right') e a posicao ao longo desse lado (-0.5..0.5).
 */
export const LAYOUTS = {
  '9x16': {
    viewW: 54,
    sandbox: { x: 0, y: 22.5, w: 47, h: 32 },
    hub: { x: 0, y: -14.5, w: 47, h: 26 },
    gateway: { side: 'bottom', at: 0.3 },
    calendar: { x: 0, y: 43, size: 4.6 },
  },
  '16x9': {
    viewW: 96,
    // Zonas grandes para preencher o 16:9 (sem faixas vazias), acima da faixa de legenda.
    sandbox: { x: -24.2, y: 3.6, w: 44, h: 37.5 },
    hub: { x: 24.4, y: 3.6, w: 43.5, h: 37.5 },
    // Round 2 (a): gateway mais alto na borda, longe da faixa de legenda mesmo com zoom.
    gateway: { side: 'right', at: -0.08 },
    calendar: { x: 0, y: 24.75, size: 2.7 },
  },
};
export const LAYOUT = LAYOUTS[ASPECT];
export const VIEW_W = LAYOUT.viewW;
export const VIEW_H = (VIEW_W * RENDER_H) / RENDER_W;

/**
 * Paleta: SO tokens da paleta unica do S1 (experimentos/estilos/s1-paleta/paleta.js, D-20261210-2122-f),
 * "papel tecnico": papel quente, traco de tinta, sinais dessaturados e chapados, sem brilho nem
 * gradiente. Aqui so se dao nomes de uso; nenhum literal de cor neste estilo.
 */
export const COLORS = {
  bg: S1.bg,             // papel do fundo
  grid: S1.grid,         // grade de planta
  zone: S1.zone,         // contorno das zonas (tinta)
  zoneFill: S1.zoneFill,
  // D-20261210-2215-g: tons de fundo alternados por regiao (zona de teste, plataforma).
  regioes: S1.regioes,
  card: S1.rack,         // miolo claro das formas (papel mais claro)
  ink: S1.rackLine,      // traco de tinta (mural, cadeado, calendario, caminho, repositorios)
  wire: S1.wire,         // ligacoes e linhas neutras
  traffic: S1.traffic,   // pontos de trafego
  ok: S1.ok,             // saudavel / resolvido / ligado
  load: S1.load,         // alerta / fora da regra / sem solucao
  fail: S1.fail,         // comprometido (sempre com X)
  off: S1.off,           // desligado / pausado
  paper: S1.paper,       // fundo do mural
};
