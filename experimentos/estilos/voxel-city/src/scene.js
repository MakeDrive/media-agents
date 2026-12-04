/**
 * Montagem do "Voxel City": renderer com sombras, camera ortografica
 * isometrica com respiracao e giro lento, fundo, luzes do ciclo dia/noite,
 * cidade estatica, transito e pos-processamento tilt-shift.
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs quadro a
 * quadro). Cada quadro: lightingAt(t) (sky.js) -> luzes + fundo + cidade
 * (janelas/postes/agua) + transito -> render target -> tilt-shift -> canvas.
 * Tudo e funcao de t com ciclos inteiros no laco (ultimo quadro ~ primeiro).
 */

import * as THREE from 'three';
import { CAMERA_AZIMUTH_DEG, CAMERA_ELEVATION_DEG, CAMERA_SWAY_DEG, CAMERA_VIEW_WIDTH, RENDER_H, RENDER_W, SEED, cycles, makeRng } from './config.js';
import { buildLayout } from './layout.js';
import { createCity, updateCity } from './city.js';
import { createTraffic, updateTraffic } from './traffic.js';
import { applyLighting, createBackdrop, createLights, lightingAt, updateBackdrop } from './sky.js';
import { createTiltShift, renderTiltShift } from './tiltshift.js';

/** Ponto para onde a camera olha (um pouco acima do chao, centro do diorama). */
const LOOK_AT = new THREE.Vector3(0, 1.2, 0.6);
const CAMERA_DISTANCE = 60;
const BREATH_ZOOM = 0.025;

export function createExperiment(canvas) {
  // Cores tratadas como valores de tela diretos (sem conversao de espaco de cor).
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(1);
  renderer.setSize(RENDER_W, RENDER_H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const rng = makeRng(SEED);
  const layout = buildLayout(rng);
  const city = createCity(layout, rng);
  const traffic = createTraffic(layout, rng);
  const lights = createLights();
  const backdrop = createBackdrop();
  const scene = new THREE.Scene();
  scene.add(backdrop, city.group, traffic.group, lights.sun, lights.sun.target, lights.hemi);

  const halfW = CAMERA_VIEW_WIDTH / 2;
  const halfH = halfW * (RENDER_H / RENDER_W);
  const camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 1, 200);
  const post = createTiltShift();

  function placeCamera(t) {
    const az = THREE.MathUtils.degToRad(CAMERA_AZIMUTH_DEG + CAMERA_SWAY_DEG * Math.sin(cycles(t, 1)));
    const el = THREE.MathUtils.degToRad(CAMERA_ELEVATION_DEG + 1.2 * Math.sin(cycles(t, 2)));
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(CAMERA_DISTANCE).add(LOOK_AT);
    camera.lookAt(LOOK_AT);
    camera.zoom = 1 + BREATH_ZOOM * Math.sin(cycles(t, 2) + 0.7);
    camera.updateProjectionMatrix();
  }

  function renderAt(t) {
    const light = lightingAt(t);
    placeCamera(t);
    applyLighting(lights, light);
    updateBackdrop(backdrop, light);
    updateCity(city, t, light);
    updateTraffic(traffic, t, light);
    renderer.setRenderTarget(post.target);
    renderer.render(scene, camera);
    renderTiltShift(renderer, post, light.night);
  }

  return { renderAt };
}
