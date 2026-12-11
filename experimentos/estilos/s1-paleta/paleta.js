/**
 * Paletas do segmento S1 Tech ("The Root Cause"): família de variações, uma por vídeo.
 *
 * Fonte da verdade das cores de TODOS os b-rolls do S1 (esquema-tecnico-*, cartao-fonte) e da cor da
 * legenda queimada (`legenda`). Fluxo: este módulo -> config/draw de cada estilo (navegador) e
 * scripts/paleta_s1.py (Python: cartão de fonte e montagem) -> quadros e legenda.
 *
 * Por que:
 * - D-20261210-2122-f: nada de "cara de IA" (ciano neon com brilho sobre azul-marinho): cores chapadas,
 *   dessaturadas, traço de tinta, SEM brilho, bloom, gradiente ou rastro luminoso.
 * - D-20261210-2215-g: o usuário pediu para variar a paleta. Cada vídeo usa UMA variação (escolhida no
 *   JSON de narração, campo `paleta`), em rodízio; dentro do vídeo as regiões também alternam o tom de
 *   fundo (`regioes`). Todas as variações têm as MESMAS chaves, então qualquer estilo troca de paleta sem
 *   mudar código.
 *
 * Seleção no navegador: `?paleta=<nome>` na URL da cena; sem parâmetro, `papel`.
 * Estado sempre com forma além da cor (daltonismo): ok = ponto cheio; carga = anel; falha = X;
 * desligado = ponto vazado; manutenção = hachura.
 * Contraste: os tokens de estado (ok, load, fail, off) têm >= 3:1 (WCAG 1.4.11, gráfico não textual)
 * contra `rack` e contra cada tom de `regioes` da mesma paleta; ajuste só na luminosidade, mesmo matiz.
 */

export const PALETAS = {
  // Infográfico impresso: papel quente e tinta (a da rodada 1).
  papel: {
    bg: '#ECE7DD', grid: '#DCD5C7', zone: '#3A3A38', zoneFill: 'rgba(58,58,56,0.04)',
    regioes: ['#E6E0D3', '#E9E3D8', '#E3DED2'],
    rack: '#F7F4EE', rackLine: '#2B2B29', wire: '#9C958A', traffic: '#2B2B29',
    ok: '#2F6B5E', load: '#A77419', fail: '#C2412B', off: '#857D6E', hatch: '#8E877B',
    chip: '#2B2B29', guard: '#2F6B5E',
    paper: '#FFFFFF', paperShadow: 'rgba(43,43,41,0.22)', highlight: 'rgba(242,201,76,0.55)',
    frameBar: '#D8D2C6', frameText: '#3A3A38', legenda: '#2B2B29',
  },
  // Quadro de giz: grafite quente (não azul-marinho) com traço de giz e sinais terrosos.
  grafite: {
    bg: '#262522', grid: '#34322E', zone: '#D9D4C7', zoneFill: 'rgba(217,212,199,0.04)',
    regioes: ['#2C2B27', '#2A2925', '#2E2C28'],
    rack: '#33312C', rackLine: '#E4DFD2', wire: '#6E695F', traffic: '#E4DFD2',
    ok: '#8DB596', load: '#D9A441', fail: '#D2644A', off: '#7E796F', hatch: '#8A8477',
    chip: '#E4DFD2', guard: '#8DB596',
    paper: '#F6F3EC', paperShadow: 'rgba(0,0,0,0.45)', highlight: 'rgba(240,196,70,0.55)',
    frameBar: '#4A4741', frameText: '#E4DFD2', legenda: '#F2EEE4',
  },
  // Planta de engenharia: azul-cobalto chapado e traço branco de papel.
  planta: {
    bg: '#23466E', grid: '#2D5480', zone: '#EEF1EC', zoneFill: 'rgba(238,241,236,0.05)',
    regioes: ['#264B75', '#21436A', '#28507B'],
    rack: '#2E5684', rackLine: '#F1F2EC', wire: '#7F9BBB', traffic: '#F1F2EC',
    ok: '#A8D5B0', load: '#F0BE5A', fail: '#F0886C', off: '#92A6BE', hatch: '#9FB2C8',
    chip: '#F1F2EC', guard: '#A8D5B0',
    paper: '#FBFAF6', paperShadow: 'rgba(10,25,45,0.45)', highlight: 'rgba(245,205,80,0.55)',
    frameBar: '#D9DDE2', frameText: '#23466E', legenda: '#FBFAF6',
  },
  // Papel kraft: pardo com tinta marrom-escura e sinais de carimbo.
  kraft: {
    bg: '#D9C6A5', grid: '#CBB792', zone: '#3B2F25', zoneFill: 'rgba(59,47,37,0.05)',
    regioes: ['#D3BF9C', '#DDCBAB', '#D6C29F'],
    rack: '#EBDDC3', rackLine: '#3B2F25', wire: '#8F7A5E', traffic: '#3B2F25',
    ok: '#3E6B48', load: '#905F18', fail: '#A63D2F', off: '#776853', hatch: '#86735A',
    chip: '#3B2F25', guard: '#3E6B48',
    paper: '#FBF7EE', paperShadow: 'rgba(59,47,37,0.25)', highlight: 'rgba(240,190,60,0.55)',
    frameBar: '#C9B48F', frameText: '#3B2F25', legenda: '#2E241C',
  },
};

export const PALETA_PADRAO = 'papel';

/** Nome da paleta pedida pela URL (`?paleta=`), com recuo seguro para a padrão. */
export function nomeDaPaleta() {
  const pedido = globalThis.location ? new URLSearchParams(globalThis.location.search).get('paleta') : null;
  return pedido && Object.prototype.hasOwnProperty.call(PALETAS, pedido) ? pedido : PALETA_PADRAO;
}

/** Paleta ativa (compatível com quem já importa `S1`). */
export const S1 = PALETAS[nomeDaPaleta()];

/** Regras de acabamento que valem junto de qualquer paleta. */
export const S1_ACABAMENTO = {
  glow: false,          // proibido shadowBlur/bloom/halo
  gradientes: false,    // fundo e formas chapados
  espessuraTraco: 3,    // px em 1080 de largura; escalar proporcionalmente
  raio: 10,             // cantos arredondados dos racks
};
