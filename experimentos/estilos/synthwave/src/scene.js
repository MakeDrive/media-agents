/**
 * Montagem do "Synthwave Drive": cria renderer, camera baixa, ceu com sol,
 * chao em grade, montanhas e beira da estrada; `renderAt(t)` desenha o quadro
 * do instante t (segundos) de forma deterministica.
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs quadro a
 * quadro). Cada quadro: scroll = SPEED*t mod SCENERY_TILE -> chao (shader),
 * beira da estrada (posicoes) e ceu (horizonte projetado) -> render target ->
 * CRT (crt.js) -> canvas. A camera nao anda em z; o mundo desliza ate ela.
 * Balanco lateral e respiracao vertical usam ciclos inteiros (laco exato).
 */

import * as THREE from 'three';
import { CAMERA_FOV, CAMERA_HEIGHT, CAMERA_PITCH_DEG, FAR_Z, RENDER_H, RENDER_W, SCENERY_TILE, SEED, SPEED, cycles, makeRng } from './config.js';
import { createSky, updateSky } from './sky.js';
import { createGround, updateGround } from './ground.js';
import { createMountains, createRoadside, updateRoadside } from './scenery.js';
import { createCrt, renderCrt } from './crt.js';

/** Amplitude do balanco lateral (unidades) e da respiracao vertical. */
const SWAY_X = 0.9;
const BOB_Y = 0.06;
const FOG_COLOR = 0x9e1f73;

export function createExperiment(canvas) {
  // Cores tratadas como valores de tela diretos (sem conversao de espaco de cor).
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(1);
  renderer.setSize(RENDER_W, RENDER_H, false);

  const rng = makeRng(SEED);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(FOG_COLOR, 70, FAR_Z);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, RENDER_W / RENDER_H, 0.1, 1200);
  const sky = createSky();
  const ground = createGround();
  const roadside = createRoadside(rng);
  scene.add(sky, ground, createMountains(rng), roadside.group);
  const crt = createCrt();
  const horizon = new THREE.Vector3();

  function renderAt(t) {
    const scroll = ((SPEED * t) % SCENERY_TILE + SCENERY_TILE) % SCENERY_TILE;
    camera.position.set(SWAY_X * Math.sin(cycles(t, 2)), CAMERA_HEIGHT + BOB_Y * Math.sin(cycles(t, 6)), 0);
    camera.rotation.set(THREE.MathUtils.degToRad(CAMERA_PITCH_DEG), -0.012 * Math.sin(cycles(t, 2)), 0, 'YXZ');
    camera.updateMatrixWorld();
    horizon.set(camera.position.x, camera.position.y, -1e5).project(camera);
    updateSky(sky, t, horizon.y * 0.5 + 0.5);
    updateGround(ground, scroll);
    updateRoadside(roadside, t, scroll);
    renderer.setRenderTarget(crt.target);
    renderer.render(scene, camera);
    renderCrt(renderer, crt);
  }

  return { renderAt };
}
