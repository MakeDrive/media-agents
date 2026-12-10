/**
 * Paleta única do segmento S1 Tech ("The Root Cause"), estilo "papel técnico".
 *
 * Fonte da verdade das cores de TODOS os b-rolls do S1 (esquema-tecnico-002, esquema-tecnico-003,
 * cartao-fonte e os próximos): cada estilo importa daqui em vez de ter literais próprios (DRY; rodada 1
 * de `rodadas/esquema-tecnico.md`). Fluxo: este módulo -> config/draw de cada estilo -> quadros renderizados.
 *
 * Por que (D-20261210-2122-f): o usuário achou a versão anterior "com muita cara de IA" (ciano neon com
 * brilho sobre azul-marinho). A direção agora é de infográfico impresso: papel quente, traço de tinta,
 * cores de sinal dessaturadas e chapadas, SEM brilho, bloom, gradiente, neon ou rastro luminoso.
 *
 * Estado sempre com forma além da cor (daltonismo): ok = ponto cheio; carga = anel; falha = X; desligado =
 * ponto vazado; manutenção = hachura.
 */
export const S1 = {
  // fundo e estrutura
  bg: '#ECE7DD',        // papel quente
  grid: '#DCD5C7',      // grade de planta, bem fraca
  zone: '#3A3A38',      // contorno de região (tinta)
  zoneFill: 'rgba(58,58,56,0.04)',
  rack: '#F7F4EE',      // corpo do rack (papel mais claro)
  rackLine: '#2B2B29',  // traço do rack (tinta)
  wire: '#9C958A',      // ligações (grafite claro)
  traffic: '#2B2B29',   // pontos de tráfego: tinta, sem brilho nem rastro luminoso
  // sinais (dessaturados, chapados)
  ok: '#2F6B5E',        // verde-petróleo
  load: '#C68A1E',      // ocre
  fail: '#C2412B',      // vermelhão
  off: '#A39C90',       // cinza quente
  hatch: '#8E877B',
  chip: '#2B2B29',
  guard: '#2F6B5E',
  // cartão de fonte
  paper: '#FFFFFF',
  paperShadow: 'rgba(43,43,41,0.18)',
  highlight: 'rgba(242,201,76,0.55)', // marca-texto amarelo
  frameBar: '#D8D2C6',
  frameText: '#3A3A38',
};

/** Regras de acabamento que valem junto da paleta (conferidas na rodada de captura). */
export const S1_ACABAMENTO = {
  glow: false,          // proibido shadowBlur/bloom/halo
  gradientes: false,    // fundo e formas chapados
  espessuraTraco: 3,    // px em 1080 de largura; escalar proporcionalmente
  raio: 10,             // cantos arredondados dos racks
};
