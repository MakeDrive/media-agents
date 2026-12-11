/**
 * Configuracao central do "Synthwave Drive" e utilitarios de tempo em laco.
 *
 * Fluxo de dados: importado por todos os modulos de src/. No navegador, os
 * valores padrao podem ser sobrescritos por parametros de URL
 * (?duration=24&seed=7&fps=30), que e como o render.mjs repassa a linha de
 * comando para a pagina. Nenhum valor depende de relogio real: o tempo e
 * sempre um argumento t (segundos) para a renderizacao ser deterministica.
 *
 * Utilitarios de URL, sorteio e laco vem de loop.js (copia do harness).
 *
 * Laco perfeito: a velocidade da camera e derivada da duracao para que a
 * distancia percorrida no laco seja um numero INTEIRO de periodos do cenario
 * (SCENERY_TILE); toda oscilacao usa `cycles`/`ramp` com ciclos inteiros.
 */

import { loopClock, makeRng, numParam } from './loop.js';

export { makeRng };

/** Duracao do laco em segundos (20 a 28; o video nunca passa de 30 s). */
export const DURATION = numParam('duration', 24, 20, 28);
export const FPS = numParam('fps', 30, 10, 60);
/** Semente: muda alturas das montanhas, giro das palmeiras e estrelas. */
export const SEED = numParam('seed', 7, 0, 99999);

/** Resolucao em que a cena e desenhada (o render amplia para 1080x1920). */
export const RENDER_W = 540;
export const RENDER_H = 960;

/** Periodo do cenario (distancia entre palmeiras) e passo da grade, em unidades de mundo. */
export const SCENERY_TILE = 20;
export const GRID_STEP = 4;
/** Velocidade desejada; a real e ajustada para caber um numero inteiro de periodos no laco. */
const TARGET_SPEED = 22;
export const SCENERY_PERIODS = Math.max(1, Math.round((TARGET_SPEED * DURATION) / SCENERY_TILE));
export const SPEED = (SCENERY_PERIODS * SCENERY_TILE) / DURATION;

/** Profundidade visivel do cenario (ate onde ha palmeiras e grade). */
export const FAR_Z = 320;
/** Altura da camera (baixa, rente a estrada) e inclinacao para cima em graus. */
export const CAMERA_HEIGHT = 2.3;
export const CAMERA_PITCH_DEG = 3;
export const CAMERA_FOV = 70;

/** Paleta neon. */
export const COLORS = {
  gridMagenta: 0xff2bd6,
  neonCyan: 0x2de8f0,
  silhouette: 0x12061f,
};

/** Relogio do laco: `cycles(t, n)` em rad e `ramp(t, n)` em [0,1), sempre com n ciclos inteiros. */
export const { cycles, ramp } = loopClock(DURATION);
