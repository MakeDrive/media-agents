/**
 * Configuracao central do "Parallax 16-bit": duracao, resolucao interna em
 * pixels de verdade, ordem dos biomas e velocidade de cada camada.
 *
 * Fluxo de dados: importado por todos os modulos de src/. No navegador, os
 * valores padrao podem ser sobrescritos por parametros de URL
 * (?duration=24&seed=7), que e como o render.mjs repassa a linha de comando.
 * Utilitarios de URL, sorteio e laco vem de loop.js (copia do harness).
 *
 * Laco perfeito e pixel perfeito: cada camada percorre no laco um numero
 * INTEIRO de pixels (`period`), o deslocamento e sempre inteiro
 * (`layerOffset`) e o conteudo de cada camada e periodico nesse mesmo
 * comprimento; os biomas seguem uma linha do tempo circular que volta a
 * floresta no fim do laco.
 */

import { loopClock, makeRng, numParam } from './loop.js';

export { makeRng };

/** Duracao do laco em segundos (20 a 28; padrao 24 = 6 s por bioma). */
export const DURATION = numParam('duration', 24, 20, 28);
export const FPS = numParam('fps', 30, 10, 60);
/** Semente: muda relevo, posicao de arvores/predios, nuvens e particulas. */
export const SEED = numParam('seed', 7, 0, 99999);

/** Resolucao interna (9:16); o render amplia 6x por vizinho mais proximo para 1080x1920. */
export const W = 180;
export const H = 320;

/** Ordem dos biomas no laco (t = 0 e o meio da floresta). */
export const BIOMES = ['forest', 'desert', 'snow', 'neon'];
export const BIOME_SPAN = DURATION / BIOMES.length;

/** Velocidade-alvo de cada camada em px/s (do fundo para a frente). */
const TARGET_SPEED = { clouds: 8, far: 10, mid: 30, track: 60, front: 120 };
/** Pixels percorridos por camada no laco (inteiro: o deslocamento fecha exato). */
export const PERIOD = Object.fromEntries(Object.entries(TARGET_SPEED).map(([k, v]) => [k, Math.round(v * DURATION)]));
/** Velocidade real de cada camada (px/s), coerente com PERIOD. */
export const SPEED = Object.fromEntries(Object.entries(PERIOD).map(([k, v]) => [k, v / DURATION]));

/** Deslocamento inteiro da camada no instante t (pixel perfeito, sem sub-pixel). */
export function layerOffset(layer, t) {
  return Math.floor((PERIOD[layer] * t) / DURATION + 1e-6); // epsilon: evita 2,9999 -> 2
}

/** Velocidade minima da "frente" de troca de bioma para camadas lentas (px/s). */
export const MIN_WIPE_SPEED = 60;
/** Largura (s) da faixa pontilhada de transicao entre biomas e do esmaecer do ceu. */
export const BLEND_SECONDS = 0.35;
export const SKY_BLEND_SECONDS = 1.6;

/** Linhas de referencia da composicao (px, de cima para baixo). */
export const HORIZON_Y = 200;
export const MID_BASE_Y = 236;
export const RAIL_Y = 250;
export const FRONT_Y = 288;

/** Relogio do laco: `cycles(t, n)` em rad e `ramp(t, n)` em [0,1), sempre com n ciclos inteiros. */
export const { cycles, ramp } = loopClock(DURATION);
