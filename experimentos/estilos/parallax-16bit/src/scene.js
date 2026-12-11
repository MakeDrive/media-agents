/**
 * Montagem do "Parallax 16-bit": compoe as camadas de tras para a frente num
 * framebuffer 180x320 e copia para o canvas (sem suavizacao).
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs quadro a
 * quadro). Ordem: ceu e nuvens (backdrop.js) -> camada distante -> camada
 * media (landscape.js) -> trilho -> trem (train.js) -> primeiro plano ->
 * particulas (weather.js) -> ImageData -> canvas. Tudo e funcao pura de t.
 */

import { H, W } from './config.js';
import { Frame } from './pixel.js';
import { drawFar, drawSky } from './backdrop.js';
import { drawFront, drawMid, drawTrack } from './landscape.js';
import { drawTrain } from './train.js';
import { drawWeather } from './weather.js';

export function createExperiment(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(W, H);
  const frame = new Frame(W, H);
  const pixels = new Uint32Array(image.data.buffer);

  function renderAt(t) {
    drawSky(frame, t);
    drawFar(frame, t);
    drawMid(frame, t);
    drawTrack(frame, t);
    drawTrain(frame, t);
    drawFront(frame, t);
    drawWeather(frame, t);
    pixels.set(frame.data);
    ctx.putImageData(image, 0, 0);
  }

  return { renderAt };
}
