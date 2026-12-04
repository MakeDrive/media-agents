/**
 * Montagem da cena: renderer de baixa resolucao, ceu, luzes, nuvens, os seis
 * mundos no anel e a camera. Expoe `renderAt(t)`, funcao pura do tempo.
 *
 * Fluxo de dados: index.html (ao vivo) ou render.mjs via Playwright (captura)
 * chamam `createExperiment(glCanvas, viewCanvas)` e depois `renderAt(t)` com t
 * em segundos. renderAt calcula u = t/DURATION, atualiza ceu/luzes (sky.js),
 * camera (camera.js), animacoes dos mundos (worlds.js, que recebem tambem o
 * "foco" de cada mundo: 1 quando a camera esta nele), renderiza a INTERNAL_WxH
 * sem antialiasing e passa pelo presenter (aesthetic.js: posterizacao + ponteado).
 * Nada depende do relogio real (renderizacao deterministica).
 *
 * Luz (v2): a luz direcional e uma luz-chave presa a camera (vem de tras, de cima
 * e da direita), entao a face visivel de cada ilha e sempre iluminada; de dia ela
 * e o sol, a noite a luz fria da lua (cor/intensidade vindas de sky.js).
 * Nevoa (v2): alem do Fog linear, o trecho alem de FOG_KNEE_FRACTION da distancia
 * ate a ilha mais longe fica FOG_FAR_BOOST vezes mais denso (separa a ilha ativa
 * do fundo nas transicoes).
 */

import * as THREE from 'three';
import {
  DURATION, SEED, INTERNAL_W, INTERNAL_H, WORLD_COUNT, RING_RADIUS, ISLAND_RADIUS, ISLAND_PEAK_Y,
  FOG_NEAR, FOG_FAR, FOG_KNEE_FRACTION, FOG_FAR_BOOST,
} from './config.js';
import { makeRng, cycles } from './rng.js';
import { createMaterials, createPresenter } from './aesthetic.js';
import { createSky, skyAt } from './sky.js';
import { placeCamera, worldAngle, worldFocus, worldPresence, MAX_ISLAND_DISTANCE } from './camera.js';
import { buildWorlds } from './worlds.js';
import { cloud, mesh } from './props.js';

/** Direcao da luz-chave nos eixos da camera: [direita, cima, para tras]. */
const KEY_LIGHT_AXES = [0.55, 0.9, 0.6];
/**
 * Nuvens (v3): so no anel distante, numa faixa alta do ceu; orbitam ao contrario da
 * camera (CLOUD_LAPS voltas no loop), entao nunca ficam perto da camera (nada de nuvem grande
 * cortada nos cantos) e passam rapido (2 voltas no loop) por tras do sol/lua (< 1 s).
 */
const CLOUD_COUNT = 11;
const CLOUD_LAPS = 2;
const CLOUD_RADIUS = [38, 48];
const CLOUD_Y = [ISLAND_PEAK_Y + 5, ISLAND_PEAK_Y + 11];
/**
 * Ilhas de fundo (v3, item 1): quem nao esta em cena nem na travessia recua para fora
 * do anel (fracao do raio), encolhe e sobe/desce alternado (fracao da altura da ilha),
 * liberando as laterais do quadro. A ilha que entra na travessia tem presenca 1.
 */
const BACKDROP_PUSH = 0.25;
const BACKDROP_SCALE = 0.82;
const BACKDROP_LIFT = 0.15;
const ISLAND_HEIGHT = 5.5;
/** Pedras soltas nos vaos entre ilhas, baixas: enchem o terco de baixo na travessia (item 8). */
const GAP_ROCKS_PER_GAP = 2;
const GAP_ROCK_Y = [-4.6, -3.2];
const GAP_ROCK_JITTER = 0.08;
const GAP_ROCK_RADIAL = [0.8, 2.4];

/**
 * Reforca a nevoa alem do joelho: profundidade efetiva cresce FOG_FAR_BOOST vezes
 * mais rapido depois de FOG_KNEE_FRACTION * MAX_ISLAND_DISTANCE. Vale para todos os
 * materiais com fog (patch no chunk antes de qualquer compilacao de shader).
 */
function installFogKnee() {
  const knee = (FOG_KNEE_FRACTION * MAX_ISLAND_DISTANCE).toFixed(3);
  const boost = FOG_FAR_BOOST.toFixed(3);
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
    'float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );',
    `float fogDepthEff = vFogDepth + max( 0.0, vFogDepth - ${knee} ) * ( ${boost} - 1.0 );
		float fogFactor = smoothstep( fogNear, fogFar, fogDepthEff );`
  );
}

/** Nuvens distantes e altas, espalhadas por igual no anel (I-MW-01: voltas inteiras no loop). */
function createClouds(M, rng, scene) {
  return Array.from({ length: CLOUD_COUNT }, (_, i) => {
    const c = cloud(M, rng.range(1.6, 2.4));
    scene.add(c);
    return {
      c, phase: i * 1.7,
      a0: ((i + rng.range(-0.3, 0.3)) * 2 * Math.PI) / CLOUD_COUNT,
      r: rng.range(...CLOUD_RADIUS), y: rng.range(...CLOUD_Y),
    };
  });
}

/**
 * Pedras soltas nos vaos do anel, abaixo das ilhas e um pouco para fora (lado da
 * camera): aparecem no terco de baixo do quadro durante a travessia. Ficam longe da
 * camera (I-MW-03) e a mais de ISLAND_RADIUS do centro de cada ilha.
 */
function createGapRocks(M, rng, scene) {
  const mat = M.lambert(0x5a4a4a, 'rock');
  const rocks = [];
  // Defensivo (I-MW-03): no pior caso (angulo mais perto da ilha, raio minimo) a pedra
  // fica a mais de ISLAND_RADIUS do centro da ilha vizinha.
  const worstAngle = ((0.5 - GAP_ROCK_JITTER) * 2 * Math.PI) / WORLD_COUNT;
  const rMin = RING_RADIUS + GAP_ROCK_RADIAL[0];
  if (Math.hypot(rMin * Math.sin(worstAngle), rMin * Math.cos(worstAngle) - RING_RADIUS) < ISLAND_RADIUS) throw new Error('pedras sobre as ilhas');
  for (let k = 0; k < WORLD_COUNT; k++) {
    for (let j = 0; j < GAP_ROCKS_PER_GAP; j++) {
      const a = ((k + 0.5 + rng.range(-GAP_ROCK_JITTER, GAP_ROCK_JITTER)) * 2 * Math.PI) / WORLD_COUNT;
      const r = RING_RADIUS + rng.range(...GAP_ROCK_RADIAL);
      const rock = mesh(new THREE.IcosahedronGeometry(rng.range(0.3, 0.55), 0), mat, Math.sin(a) * r, rng.range(...GAP_ROCK_Y), Math.cos(a) * r);
      scene.add(rock);
      rocks.push({ rock, y: rock.position.y, phase: rng.range(0, 6) });
    }
  }
  return rocks;
}

export function createExperiment(glCanvas, viewCanvas) {
  installFogKnee();
  const rng = makeRng(SEED);
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(INTERNAL_W, INTERNAL_H, false);
  const present = createPresenter(glCanvas, viewCanvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, FOG_NEAR, FOG_FAR);
  const camera = new THREE.PerspectiveCamera(58, INTERNAL_W / INTERNAL_H, 0.5, 300);

  const sky = createSky(rng);
  scene.add(sky.group);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x302840, 1);
  const key = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(hemi, key, key.target);

  const M = createMaterials(SEED);
  const worlds = buildWorlds(M, rng);
  const bobs = worlds.map((w, i) => {
    const a = worldAngle(i);
    w.group.position.set(Math.sin(a) * RING_RADIUS, 0, Math.cos(a) * RING_RADIUS);
    w.group.rotation.y = a; // frente do mundo (+z local) aponta para fora do anel, para a camera
    scene.add(w.group);
    return { w, a, i, lift: (i % 2 ? 1 : -1) * BACKDROP_LIFT * ISLAND_HEIGHT };
  });
  const clouds = createClouds(M, rng, scene);
  const rocks = createGapRocks(M, rng, scene);

  const axisX = new THREE.Vector3();
  const axisY = new THREE.Vector3();
  const axisZ = new THREE.Vector3();
  /** Luz-chave presa a camera (v2): a face que a camera ve e sempre iluminada. */
  function aimKeyLight() {
    camera.matrixWorld.extractBasis(axisX, axisY, axisZ);
    const [r, up, back] = KEY_LIGHT_AXES;
    key.target.position.copy(camera.position);
    key.position.copy(camera.position).addScaledVector(axisX, r).addScaledVector(axisY, up).addScaledVector(axisZ, back);
    key.target.updateMatrixWorld();
  }

  const clamp = THREE.MathUtils.clamp;
  function renderAt(t) {
    const tt = ((t % DURATION) + DURATION) % DURATION;
    const u = tt / DURATION;
    const s = skyAt(u);
    scene.fog.color.copy(s.hor);
    hemi.color.copy(s.amb);
    hemi.groundColor.copy(s.amb).multiplyScalar(0.6);
    hemi.intensity = s.ambI;
    key.color.copy(s.sun);
    key.intensity = s.sunI;
    placeCamera(camera, u);
    camera.updateMatrixWorld();
    aimKeyLight();
    sky.update(s, camera);
    for (const { w, a, i, lift } of bobs) {
      const back = 1 - worldPresence(u, i); // 0 em cena/travessia, 1 so fundo
      const r = RING_RADIUS * (1 + BACKDROP_PUSH * back);
      w.group.position.set(Math.sin(a) * r, lift * back + 0.3 * Math.sin(cycles(tt, 2) + i * 1.3), Math.cos(a) * r);
      w.group.scale.setScalar(1 + (BACKDROP_SCALE - 1) * back);
      w.group.rotation.x = 0.02 * Math.sin(cycles(tt, 1) + i);
      w.group.userData.animate?.(tt);
      w.update(tt, s, worldFocus(u, i), camera);
    }
    for (const { c, a0, r, y, phase } of clouds) {
      const a = a0 - cycles(tt, CLOUD_LAPS); // ao contrario da camera, voltas inteiras no loop
      c.position.set(Math.sin(a) * r, y + 0.3 * Math.sin(cycles(tt, 2) + phase), Math.cos(a) * r);
      c.rotation.y = a;
    }
    for (const { rock, y, phase } of rocks) rock.position.y = y + 0.25 * Math.sin(cycles(tt, 2) + phase);
    renderer.render(scene, camera);
    present();
    return clamp(tt, 0, DURATION);
  }

  return { renderAt, duration: DURATION, worldCount: WORLD_COUNT };
}
