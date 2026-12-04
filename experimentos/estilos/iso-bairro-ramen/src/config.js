/**
 * Configuracao central do "Bairro do Lamen" (miniatura isometrica) e
 * utilitarios de tempo em laco.
 *
 * Fluxo de dados: importado por todos os modulos de src/. No navegador, os
 * valores padrao podem ser sobrescritos por parametros de URL
 * (?duration=24&seed=7&fps=30&w=1080), que e como o render.mjs repassa a
 * linha de comando para a pagina (`w` menor so para previa rapida). Nenhum valor depende de relogio real: o tempo e
 * sempre um argumento t (segundos), para a renderizacao ser deterministica.
 *
 * Laco perfeito: toda animacao (trem, pessoas, petalas, nuvens, agua,
 * lanternas) usa `cycles(t, n)`/`ramp(t, n)` com n INTEIRO, portanto o
 * quadro em t = DURATION e identico ao quadro em t = 0.
 *
 * Layout do diorama (unidades de mundo): base quadrada de BASE_SIZE de lado,
 * centrada na origem, topo da grama em y = 0. Eixo +x vai para a direita da
 * tela e +z para a esquerda; o canto mais proximo da camera e (+6, +6).
 */

import { loopClock, makeRng, numParam } from './loop.js';

export { makeRng };

/** Duracao do laco em segundos (20 a 28; o video nunca passa de 30 s). */
export const DURATION = numParam('duration', 24, 20, 28);
export const FPS = numParam('fps', 30, 10, 60);
/** Semente: muda cores das pessoas, forma das copas e queda das petalas. */
export const SEED = numParam('seed', 7, 0, 99999);

/**
 * Resolucao em que a cena e desenhada: a do video final (1080x1920). Desenhar
 * em 540x960 e ampliar 2x deixava tudo mole; medidas em pixel do pos
 * (raio do tilt-shift) escalam por PX_SCALE.
 */
export const RENDER_W = numParam('w', 1080, 270, 1080);
export const RENDER_H = Math.round((RENDER_W * 16) / 9);
/** Pixels por pixel da resolucao de referencia (540 de largura). */
export const PX_SCALE = RENDER_W / 540;

/**
 * Largura visivel da camera ortografica (unidades) e alvo do enquadramento.
 * A diagonal da base mede BASE_SIZE * sqrt(2) ~= 16.97 na tela: 17.6 deixa a
 * base quase de borda a borda sem cortar nada (abaixo de ~17.2 as quinas
 * laterais saem do quadro).
 */
export const VIEW_WIDTH = 17.6;
export const VIEW_TARGET_Y = -3.2;
/** Altura visivel (unidades), derivada da largura e do 9:16. */
export const VIEW_HEIGHT = (VIEW_WIDTH * RENDER_H) / RENDER_W;

/** Base flutuante: lado, espessura das camadas (grama, terra, terra escura, rocha). */
export const BASE_SIZE = 12;
export const HALF = BASE_SIZE / 2;
export const LAYERS = [
  { name: 'grama', thick: 0.25, color: 0x9ccf86 },
  { name: 'terra', thick: 1.05, color: 0xd2a679 },
  { name: 'terraEscura', thick: 0.9, color: 0xb08363 },
  { name: 'rocha', thick: 1.2, color: 0xa49fb4 },
];

/** Canal (atravessa a base ao longo de z) e via elevada do trem (ao longo de x). */
export const CANAL = { x0: -1.7, x1: -0.3 };
export const RAIL = { z: -4.3, deckY: 1.1, portalX: 4.6 };

/** Paleta pastel (aquarela de filme de animacao). */
export const COLORS = {
  skyTop: 0xa9cdf0,
  skyBottom: 0xfbe0d4,
  road: 0xefe4d2,
  roadEdge: 0xd9ccb8,
  water: 0x8fd3d8,
  waterLight: 0xd8f3ee,
  stone: 0xc9c4cc,
  wood: 0x8a5a44,
  woodLight: 0xc0895f,
  vermilion: 0xe0614f,
  blossom: 0xf7b9cc,
  blossomLight: 0xfdd9e3,
  blossomDeep: 0xec9db6,
  trunk: 0x7a5546,
  lantern: 0xf2553f,
  lanternGlow: 0xffa65c,
  windowWarm: 0xffe2a3,
  hedge: 0x7fbf7a,
};

/** Relogio do laco: `cycles(t, n)` em rad e `ramp(t, n, fase)` em [0,1), sempre com n ciclos inteiros. */
export const { cycles, ramp } = loopClock(DURATION);
