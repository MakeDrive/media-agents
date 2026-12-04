/**
 * Configuracao central do "Voxel City": duracao, resolucao, tamanho do
 * diorama, ritmo do ciclo dia/noite, transito e camera.
 *
 * Fluxo de dados: importado por todos os modulos de src/. No navegador, os
 * valores padrao podem ser sobrescritos por parametros de URL
 * (?duration=24&seed=7&fps=30), que e como o render.mjs repassa a linha de
 * comando para a pagina. Utilitarios de URL, sorteio e laco vem de loop.js
 * (copia do harness). O ciclo dia -> noite -> dia dura exatamente o laco;
 * carros, pessoas e barco completam numero inteiro de voltas no laco.
 */

import { loopClock, makeRng, numParam } from './loop.js';

export { makeRng };

/** Duracao do laco = um ciclo dia -> noite -> dia (20 a 28 s; padrao 24 s). */
export const DURATION = numParam('duration', 24, 20, 28);
export const FPS = numParam('fps', 30, 10, 60);
/** Semente: muda alturas e cores dos predios, arvores, carros e janelas. */
export const SEED = numParam('seed', 7, 0, 99999);

/** Resolucao em que a cena e desenhada (o render amplia para 1080x1920). */
export const RENDER_W = 540;
export const RENDER_H = 960;

/** Diorama: GRID_X x GRID_Z lotes de 1 unidade; rio atravessa no meio. */
export const GRID_X = 12;
export const GRID_Z = 24;
export const FLOOR_HEIGHT = 0.42;
/** Espessura do bloco de terra embaixo da cidade (efeito maquete). */
export const BASE_DEPTH = 1.6;

/** Camera ortografica: azimute e elevacao (graus), respiracao e giro lento. */
export const CAMERA_AZIMUTH_DEG = 22;
export const CAMERA_ELEVATION_DEG = 55;
export const CAMERA_SWAY_DEG = 5;
export const CAMERA_VIEW_WIDTH = 21.5;

/** Voltas inteiras no laco (laco perfeito). */
export const CAR_LAPS = 2;
export const PEOPLE_LAPS = 1;

/** Relogio do laco: `cycles(t, n)` em rad e `ramp(t, n)` em [0,1), sempre com n ciclos inteiros. */
export const { cycles, ramp } = loopClock(DURATION);
