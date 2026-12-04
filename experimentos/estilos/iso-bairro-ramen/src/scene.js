/**
 * Montagem do "Bairro do Lamen": renderer, camera isometrica ortografica
 * estatica, luz suave de estudio com sombras macias, e os modulos do diorama
 * (base, construcoes, natureza, trem, pessoas, ceu). `renderAt(t)` desenha o
 * quadro do instante t (segundos) de forma deterministica.
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs quadro a
 * quadro). Cada quadro: update(t) de cada modulo (todos periodicos em
 * t/DURATION) -> leve flutuacao da base -> cena no alvo MSAA -> tilt-shift e
 * cor (post.js) -> canvas.
 */

import * as THREE from 'three';
import { RENDER_H, RENDER_W, VIEW_HEIGHT, VIEW_TARGET_Y, VIEW_WIDTH, cycles } from './config.js';
import { createBase } from './base.js';
import { createBuildings } from './buildings.js';
import { createNature } from './nature.js';
import { createTrain } from './train.js';
import { createPeople } from './people.js';
import { createSky } from './sky.js';
import { createPost } from './post.js';

/** Amplitude da flutuacao vertical da base (1 ciclo por laco). */
const FLOAT_AMP = 0.12;
const CAMERA_DISTANCE = 60;

/**
 * Luz de estudio: hemisferica (preenchimento) mais fraca e luz-chave direcional
 * mais forte que na versao anterior (1.55/2.1 deixavam a cena chapada, sem
 * diferenca entre as faces das casas); a sombra macia da chave e os decalques
 * de oclusao (kit.groundDecal) dao o volume.
 */
function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xeaf2ff, 0xf3d9c4, 1.1));
  const key = new THREE.DirectionalLight(0xfff1e0, 2.7);
  key.position.set(7, 14, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(3072, 3072);
  key.shadow.camera.left = -11; key.shadow.camera.right = 11;
  key.shadow.camera.top = 11; key.shadow.camera.bottom = -11;
  key.shadow.camera.near = 1; key.shadow.camera.far = 45;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.55);
  fill.position.set(-8, 6, 3);
  scene.add(fill);
}

export function createExperiment(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(RENDER_W, RENDER_H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-VIEW_WIDTH / 2, VIEW_WIDTH / 2, VIEW_HEIGHT / 2, -VIEW_HEIGHT / 2, 0.1, 200);
  const target = new THREE.Vector3(0, VIEW_TARGET_Y, 0);
  // Isometria classica: camera na diagonal (1, 1, 1), olhando o centro da base.
  camera.position.copy(target).addScaledVector(new THREE.Vector3(1, 1, 1).normalize(), CAMERA_DISTANCE);
  camera.lookAt(target);
  scene.add(camera);
  addLights(scene);

  const world = new THREE.Group();
  const modules = [createBase(), createBuildings(), createNature(), createTrain(renderer), createPeople()];
  for (const m of modules) world.add(m.group);
  scene.add(world);
  const sky = createSky(camera);
  const post = createPost();

  function renderAt(t) {
    for (const m of modules) m.update(t);
    sky.update(t);
    world.position.y = FLOAT_AMP * Math.sin(cycles(t, 1));
    renderer.setRenderTarget(post.target);
    renderer.render(scene, camera);
    post.render(renderer);
  }

  return { renderAt };
}
