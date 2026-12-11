/**
 * Montagem da "Ilha Flutuante" (estilo E2 iso-ilha-flutuante): renderer com
 * sombras suaves, camera ortografica isometrica com respiracao minima, luz de
 * fim de tarde e a ilha com chale, moinho, agua, vegetacao, ilhotas, nuvens e
 * poeira magica. `renderAt(t)` desenha o quadro do instante t (segundos) de
 * forma deterministica.
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs quadro a
 * quadro). O `layout` daqui (posicoes do chale, moinho, lago, caminhos) e a
 * fonte unica para flora.js e waterfall.js evitarem sobreposicao. Cada quadro:
 * camera (orbita/zoom periodicos) -> grupo flutuante (bobbing) -> update(t) de
 * cada modulo -> render. Tudo usa ciclos inteiros na duracao (laco exato).
 * Modo de episodio (EPISODE > 0, config.js): `director.time(t)` troca o tempo
 * local pelo tempo de historia (0..72 s) antes dos updates e `director.apply`
 * aplica a linha do tempo de episodes.js depois deles (director.js).
 */

import * as THREE from 'three';
import {
  CAMERA_AZIMUTH_DEG, CAMERA_ELEVATION_DEG, CAMERA_TARGET_Y, COLORS, EPISODE, RENDER_H, RENDER_W, SEED, VIEW_HALF_WIDTH,
  WATERFALL_ANGLE, cycles, makeRng,
} from './config.js';
import { createBackgroundTexture, createClouds, createDust } from './backdrop.js';
import { createIsland, createIslets, islandRadiusAt } from './island.js';
import { createCottage } from './cottage.js';
import { createWindmill } from './windmill.js';
import { createFlora } from './flora.js';
import { createWater } from './waterfall.js';
import { createDirector } from './director.js';

const CAMERA_DISTANCE = 50;
const ORBIT_DEG = 3.5; // orbita minima (ida e volta, 1 ciclo no laco)
const TILT_DEG = 1.2;
const ZOOM_BREATH = 0.015;
const BOB_HEIGHT = 0.32;

/** Posicoes reservadas da ilha (espaco da ilha, topo da grama em y=0). */
function buildLayout() {
  const cottage = new THREE.Vector3(-1.3, 0, -1.15);
  const windmill = new THREE.Vector3(2.0, 0, -1.55);
  const faceCam = Math.PI / 4;
  const door = cottage.clone().add(new THREE.Vector3(Math.sin(faceCam), 0, Math.cos(faceCam)).multiplyScalar(1.0));
  const pond = { x: 0.55, z: 1.45, rx: 0.95, rz: 0.75, angleStart: 0.3 };
  const lip = new THREE.Vector3(Math.cos(WATERFALL_ANGLE), 0, Math.sin(WATERFALL_ANGLE)).multiplyScalar(islandRadiusAt(WATERFALL_ANGLE));
  const millFront = windmill.clone().add(new THREE.Vector3(Math.sin(faceCam + 0.15), 0, Math.cos(faceCam + 0.15)).multiplyScalar(0.7));
  return {
    cottage, windmill, door, pond, faceCam,
    zones: [
      { x: cottage.x, z: cottage.z, r: 1.35 },
      { x: windmill.x, z: windmill.z, r: 0.85 },
      { x: millFront.x, z: millFront.z, r: 1.1 },
      { x: pond.x, z: pond.z, r: 1.05 },
      { x: door.x, z: door.z, r: 0.45 },
    ],
    paths: [
      { a: new THREE.Vector3(pond.x, 0, pond.z), b: lip, w: 0.5 },
      { a: door, b: new THREE.Vector3(pond.x, 0, pond.z), w: 0.3 },
    ],
    stonePath: { a: door, b: new THREE.Vector3(pond.x - 0.7, 0, pond.z - 0.55) },
  };
}

/**
 * Luzes de hora dourada: ambiente (hemisferica) contido para o sol mandar, sol
 * laranja baixo e lateral (sombra longa e contorno quente nas arestas) e
 * preenchimento lilas no lado da sombra.
 */
function createLights() {
  const g = new THREE.Group();
  g.add(new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 1.0));
  const sun = new THREE.DirectionalLight(COLORS.sun, 3.2);
  sun.position.set(9, 5, 3); // elevacao baixa (~27 graus): sombra longa
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 40;
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  const fill = new THREE.DirectionalLight(0xc8b8ff, 0.55);
  fill.position.set(-6, 3, 7);
  g.add(sun, sun.target, fill);
  g.userData = { hemi: g.children[0], sun, fill }; // o modo de episodio ajusta a luz na tempestade
  return g;
}

export function createExperiment(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(RENDER_W, RENDER_H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCF com raio: penumbra macia de diorama

  const rng = makeRng(SEED);
  const scene = new THREE.Scene();
  scene.background = createBackgroundTexture();
  const halfH = (VIEW_HALF_WIDTH * RENDER_H) / RENDER_W;
  const camera = new THREE.OrthographicCamera(-VIEW_HALF_WIDTH, VIEW_HALF_WIDTH, halfH, -halfH, 0.1, 140);
  const target = new THREE.Vector3(0, CAMERA_TARGET_Y, 0);

  const layout = buildLayout();
  const floating = new THREE.Group();
  const cottage = createCottage(layout.cottage, layout.faceCam);
  const windmill = createWindmill(layout.windmill, layout.faceCam + 0.15);
  const flora = createFlora(rng, layout);
  const water = createWater(rng, layout);
  floating.add(createIsland(rng), cottage.group, cottage.smoke, windmill, flora, water);
  const islets = createIslets(rng);
  const clouds = createClouds(rng);
  const dust = createDust(rng);
  const lights = createLights();
  scene.add(lights, floating, islets, clouds, dust);
  const animated = [cottage.smoke, windmill, flora, water, islets, clouds, dust];
  // Modo de episodio (?ep=N): o diretor acrescenta Nucleo, Cuidador e clima; sem ele, nada muda.
  const director = EPISODE > 0
    ? createDirector(EPISODE, { scene, camera, floating, lights: lights.userData, windmill, water, clouds, dust, lamp: cottage.lamp, layout })
    : null;

  function renderAt(frameTime) {
    const t = director ? director.time(frameTime) : frameTime;
    const az = THREE.MathUtils.degToRad(CAMERA_AZIMUTH_DEG + ORBIT_DEG * Math.sin(cycles(t, 1)));
    const el = THREE.MathUtils.degToRad(CAMERA_ELEVATION_DEG + TILT_DEG * Math.sin(cycles(t, 2) + 0.7));
    camera.position.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(CAMERA_DISTANCE).add(target);
    camera.lookAt(target);
    camera.zoom = 1 + ZOOM_BREATH * Math.sin(cycles(t, 1) + 1.1);
    camera.updateProjectionMatrix();
    floating.position.y = BOB_HEIGHT * Math.sin(cycles(t, 2));
    floating.rotation.set(0.012 * Math.cos(cycles(t, 1)), 0, 0.014 * Math.sin(cycles(t, 1)));
    for (const a of animated) a.update(t);
    if (director) director.apply(t);
    renderer.render(scene, camera);
  }

  return { renderAt };
}
