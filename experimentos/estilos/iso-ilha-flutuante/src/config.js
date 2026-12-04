/**
 * Configuracao central da "Ilha Flutuante" (estilo E2 iso-ilha-flutuante):
 * parametros de URL, resolucao, camera isometrica, paleta de fim de tarde e
 * relogio do laco.
 *
 * Fluxo de dados: importado por todos os modulos de src/. No navegador, os
 * valores padrao podem ser sobrescritos por parametros de URL
 * (?duration=24&seed=11&fps=30&ep=0), que e como o render.mjs repassa a linha de
 * comando para a pagina. Nenhum valor depende de relogio real: o tempo e
 * sempre um argumento t (segundos), para a renderizacao ser deterministica.
 *
 * Utilitarios de URL, sorteio e laco vem de loop.js (copia do harness).
 * Laco perfeito: toda animacao usa `cycles`/`ramp` com numero INTEIRO de
 * ciclos na duracao, entao o quadro t=DURATION coincide com t=0.
 */

import { loopClock, makeRng, numParam } from './loop.js';

export { makeRng };

/** Duracao do laco em segundos (limites defensivos: o video nunca passa de 30 s). */
export const DURATION = numParam('duration', 24, 20, 28);
export const FPS = numParam('fps', 30, 10, 60);
/** Semente: muda posicao de arvores, flores, pedras e gotas. */
export const SEED = numParam('seed', 11, 0, 99999);
/**
 * Modo de episodio da serie "Incident Island" (?ep=1|2|3); 0 = video de laco
 * de sempre. Ver episodes.js (linha do tempo) e director.js (ligacao).
 */
export const EPISODE = Math.round(numParam('ep', 0, 0, 3));

/** Resolucao em que a cena e desenhada: nativa 1080x1920 (~0,5 s por quadro no SwiftShader). Igual ao render.mjs. */
export const RENDER_W = 1080;
export const RENDER_H = 1920;

/** Raio medio do topo da ilha (unidades de mundo) e angulo da borda da cachoeira (rad). */
export const ISLAND_RADIUS = 4.6;
// 60 graus (e nao 75): a queda sai mais perto do centro da tela e equilibra o peso a esquerda.
export const WATERFALL_ANGLE = (60 * Math.PI) / 180;

/** Camera ortografica isometrica: meia-largura visivel, elevacao e azimute base. */
export const VIEW_HALF_WIDTH = 6.2;
export const CAMERA_ELEVATION_DEG = 33;
export const CAMERA_AZIMUTH_DEG = 45;
/** Ponto para onde a camera olha (desce para caber a cachoeira abaixo da ilha). */
export const CAMERA_TARGET_Y = -2.6;

/** Paleta de fim de tarde (tons pastel de brinquedo). */
export const COLORS = {
  grass: 0x84cf6a,
  grassDark: 0x5fae55,
  dirt: 0x9a6442,
  rockLight: 0xb08a7a,
  rockMid: 0x8e7890,
  rockDeep: 0x6c6088,
  wall: 0xfdf0d8,
  roof: 0xe8695c,
  roofDark: 0xc9524a,
  wood: 0xc98b55,
  woodDark: 0x8d5a3a,
  stone: 0xc9bfb8,
  windowGlow: 0xffc766,
  sail: 0xfff4e2,
  water: 0x4fb8ff,
  waterBright: 0xd8fbff,
  sun: 0xffbf7a, // hora dourada: sol laranja-mel
  hemiSky: 0xfff0e0,
  hemiGround: 0x9a86c4,
};

/** Relogio do laco: `cycles(t, n)` em rad e `ramp(t, n, fase)` em [0,1), sempre com n ciclos inteiros. */
export const { cycles, ramp } = loopClock(DURATION);

/**
 * Converte coordenadas de TELA da camera base (sx para a direita, sy para cima,
 * d em direcao a camera, todas em unidades de mundo a partir do alvo) para o
 * mundo. Usado para posicionar nuvens e ilhotas pelo enquadramento, e nao
 * por tentativa no espaco 3D.
 */
export function screenToWorld(sx, sy, d, out) {
  const az = (CAMERA_AZIMUTH_DEG * Math.PI) / 180;
  const el = (CAMERA_ELEVATION_DEG * Math.PI) / 180;
  const toCam = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
  const up = [-Math.sin(el) * Math.cos(az), Math.cos(el), -Math.sin(el) * Math.sin(az)];
  const right = [Math.sin(az), 0, -Math.cos(az)];
  return out.set(
    right[0] * sx + up[0] * sy + toCam[0] * d,
    CAMERA_TARGET_Y + right[1] * sx + up[1] * sy + toCam[1] * d,
    right[2] * sx + up[2] * sy + toCam[2] * d,
  );
}
