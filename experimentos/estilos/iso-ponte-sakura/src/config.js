/**
 * Configuracao central da "Ponte Sakura": duracao do laco, camera isometrica,
 * medidas do diorama (base, rio, trilho, tunel) e paleta pastel.
 *
 * Fluxo de dados: importado por todos os modulos de src/. No navegador, os
 * valores padrao podem ser sobrescritos por parametros de URL
 * (?duration=24&seed=11&fps=30), que e como o render.mjs repassa a linha de
 * comando para a pagina. Nenhum valor depende de relogio real: o tempo e
 * sempre um argumento t (segundos) para a renderizacao ser deterministica.
 *
 * Laco perfeito: toda animacao usa `cycles`/`ramp` (de loop.js) com numero
 * INTEIRO de ciclos na duracao, entao o ultimo quadro emenda no primeiro.
 *
 * Coordenadas do mundo: y para cima; a base ocupa x,z em [-BASE_HALF, BASE_HALF]
 * com o topo da grama em y=0. O rio corre ao longo de x (|z| < RIVER.halfWidth);
 * o trilho corre ao longo de z em x = TRACK_X, sai do tunel do morro (fundo),
 * atravessa o rio pela ponte e termina num para-choque antes da face cortada da
 * frente (z = BASE_HALF), ao lado da estacao. O trem vai e volta (nunca sai da base).
 *
 * As medidas das pecas fixas que mais de um modulo precisa conhecer (morro,
 * chale, estacao, ponte) moram aqui: terrain.js/props.js as constroem e
 * motion.js as usa como "chao" onde as petalas pousam (DRY: uma fonte so).
 */

import { loopClock, makeRng, numParam } from './loop.js';

export { makeRng };

/** Duracao do laco em segundos (20 a 28; o video nunca passa de 30 s). */
export const DURATION = numParam('duration', 24, 20, 28);
export const FPS = numParam('fps', 30, 10, 60);
/** Semente: muda a dispersao de flores, pedrinhas, petalas e vaga-lumes. */
export const SEED = numParam('seed', 11, 0, 99999);

/** Resolucao em que a cena e desenhada (ja a final, 9:16). */
export const RENDER_W = 1080;
export const RENDER_H = 1920;

/**
 * Camera ortografica estatica: ~35 graus de elevacao, 45 graus de azimute.
 * `viewWidth` e a largura visivel em unidades de mundo (a diagonal da base
 * mede ~14,1); `target` desloca o enquadramento para o diorama ficar um pouco
 * abaixo do centro, com ceu em cima e nuvens embaixo.
 */
// viewWidth: a diagonal do plinto (com friso) mede ~14,8; 15,0 enquadra a base inteira sem cortar quina.
export const CAMERA = { elevationDeg: 35, azimuthDeg: 45, viewWidth: 15.0, target: [0, -1.55, 0], distance: 40 };

/** Base do diorama em corte: grama, terra, rocha, rocha funda com cristais e plinto de madeira com borda. */
export const BASE_HALF = 5;
export const GRASS_DEPTH = 0.22;
export const SOIL_BOTTOM = -1.7;
export const ROCK_BOTTOM = -3.2;
export const BASE_BOTTOM = -4.6;
export const PLINTH = { depth: 0.34, lip: 0.2, bevel: 0.06 };

/** Rio que atravessa a base ao longo de x. */
export const RIVER = { halfWidth: 1.0, surface: -0.42, bed: -1.25 };

/** Trilho ao longo de z, tunel no morro do fundo e numero de idas e voltas do trem no laco (12 s cada). */
export const TRACK_X = -1.5;
export const TUNNEL_Z = -3.6;
export const TRAIN_PASSES = 2;

/** Morro do tunel: meio cilindro deitado ao longo de z em x = TRACK_X; o centro fica abaixo da grama. */
export const HILL = { radius: 1.75, centerY: -0.55 };
/** Chale (caixa w x h x d sobre base de pedra de 0,14) e telhado em prisma com beiral. */
export const CHALET = { x: 2.35, z: -3.0, w: 1.7, h: 1.0, d: 1.3, plinth: 0.14, roofH: 0.78, roofOverW: 0.36, roofOverD: 0.3 };
/** Plataforma da estacao (a esquerda do trilho, na margem da frente). */
export const STATION = { x0: TRACK_X - 0.98, x1: TRACK_X - 0.5, z0: 2.1, z1: 3.9, height: 0.16 };
/** Meio comprimento da ponte ao longo de z (passa um pouco das margens do rio). */
export const BRIDGE_HALF = RIVER.halfWidth + 0.35;

/** Paleta pastel quente (cores de tela em sRGB). */
export const COLORS = {
  grass: '#a9d68f',
  grassDark: '#93c784',
  soil: '#dba882',
  rock: '#bfa6bb',
  deepRock: '#a690b0',
  sand: '#f1dcb8',
  plinth: '#9a7465',
  plinthTrim: '#f4e2cc',
  pebble: '#e9d6c8',
  crystal: '#cdb8f7',
  blossom: ['#f9c6d6', '#f5afc5', '#fcd9e4', '#f39fb8'],
  trunk: '#8f6455',
  leaf: ['#8fca9c', '#7dbb92', '#a2d6a6'],
  wall: '#fcefdf',
  wood: '#b98a72',
  roof: '#ee9b8b',
  chimney: '#c98f82',
  windowGlow: '#ffd98f',
  bridge: '#ef8e7f',
  railing: '#fff3e6',
  rail: '#9e97b4',
  sleeper: '#a77f6a',
  ballast: '#d7cbcf',
  stone: '#ddd3dc',
  tunnelDark: '#4b3a52',
  flowers: ['#fff6c9', '#ffffff', '#d9c6ff', '#ffd0a8'],
  smoke: '#dbcfdb', // um tom abaixo do ceu pastel: fumaca clara que ainda le contra o fundo
  contactShadow: '#5d4a63',
  petal: '#f8c2d3',
  cloud: '#fff7f5',
  firefly: '#fff2b0',
  train: { loco: '#78bfb6', car: '#f6d98d', car2: '#a9c7ef', roof: '#ee8f80', trim: '#fff4e4', wheel: '#5d5368' },
  boat: '#f7d07f',
};

/** Relogio do laco: `cycles(t, n)` em rad e `ramp(t, n, fase)` em [0,1), sempre com n ciclos inteiros. */
export const { cycles, ramp } = loopClock(DURATION);
