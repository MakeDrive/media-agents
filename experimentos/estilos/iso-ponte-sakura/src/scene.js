/**
 * Montagem da "Ponte Sakura": renderer com sombras suaves, camera ortografica
 * isometrica estatica (35 graus de elevacao, 45 de azimute), luzes quentes,
 * fundo pastel com nuvens, terreno em corte, pecas fixas e animacoes.
 * `renderAt(t)` desenha o quadro do instante t (segundos) de forma deterministica.
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs quadro a
 * quadro). Cada quadro: agua (fase), luzes quentes (pulso), trem/fumaca/
 * petalas/vaga-lumes/barco (motion.js) e nuvens (sky.js) sao atualizados a
 * partir de t e a cena e desenhada direto no canvas. A camera nunca se move.
 */

import * as THREE from 'three';
import { CAMERA, RENDER_H, RENDER_W, SEED, makeRng } from './config.js';
import { createTerrain, updateWater } from './terrain.js';
import { createProps, updateProps } from './props.js';
import { createMotion, updateMotion } from './motion.js';
import { createBackdrop, createClouds, updateClouds } from './sky.js';

/** Camera ortografica olhando o alvo pelo canto (+x,+z) e os eixos de tela correspondentes. */
function createCamera() {
  const el = THREE.MathUtils.degToRad(CAMERA.elevationDeg);
  const az = THREE.MathUtils.degToRad(CAMERA.azimuthDeg);
  const back = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  const target = new THREE.Vector3(...CAMERA.target);
  const halfW = CAMERA.viewWidth / 2;
  const halfH = (halfW * RENDER_H) / RENDER_W;
  const camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 120);
  camera.position.copy(target).addScaledVector(back, CAMERA.distance);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  return { camera, basis: { target, right, up, back } };
}

/** Luz de ceu/chao pastel e sol quente baixo pela esquerda, com sombra suave. */
function addLights(scene) {
  scene.add(new THREE.HemisphereLight('#fff3ea', '#d8c3e2', 1.9));
  const sun = new THREE.DirectionalLight('#fff0dc', 2.1);
  sun.position.set(-5, 12, 6.5);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = sun.shadow.camera;
  s.left = -9; s.right = 9; s.top = 9; s.bottom = -9; s.near = 1; s.far = 40;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
}

export function createExperiment(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(RENDER_W, RENDER_H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true; // recorte do trem no tunel e na borda da frente

  const rng = makeRng(SEED);
  const scene = new THREE.Scene();
  scene.background = createBackdrop(rng);
  const { camera, basis } = createCamera();
  addLights(scene);
  const terrain = createTerrain(rng);
  const props = createProps(rng);
  const motion = createMotion(rng, props.chimneyTop);
  const clouds = createClouds(rng, basis);
  scene.add(terrain.group, props.group, motion.group, clouds.group);

  function renderAt(t) {
    updateWater(terrain.water, t);
    updateProps(props, t);
    updateMotion(motion, t);
    updateClouds(clouds, t);
    renderer.render(scene, camera);
  }

  return { renderAt };
}
