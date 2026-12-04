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
import { placeCamera, worldAngle, worldFocus, MAX_ISLAND_DISTANCE } from './camera.js';
import { buildWorlds } from './worlds.js';
import { cloud } from './props.js';

/** Direcao da luz-chave nos eixos da camera: [direita, cima, para tras]. */
const KEY_LIGHT_AXES = [0.55, 0.9, 0.6];
/** Nuvens distantes (anel externo, orbitam 1 volta no loop). */
const OUTER_CLOUDS = 9;
/** Folga vertical das nuvens do anel acima do ponto mais alto das ilhas (item 8: >= 1). */
const CLOUD_CLEARANCE = 2.6;
/** Balanco angular (rad) das nuvens do anel em torno do ponto entre duas ilhas. */
const CLOUD_SWAY = 0.05;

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

/**
 * Nuvens (item 8): uma no anel entre cada par de ilhas, acima do topo das ilhas +
 * CLOUD_CLEARANCE e no meio do vao (a corda ate o centro de cada ilha vizinha passa
 * de ISLAND_RADIUS), balancando pouco; mais as distantes do anel externo, que orbitam
 * com numero inteiro de voltas (I-MW-01). Nenhuma cruza uma ilha. A nuvem do vao
 * tambem preenche o ceu durante a travessia.
 */
function createClouds(M, rng, scene) {
  const ringY = ISLAND_PEAK_Y + CLOUD_CLEARANCE;
  const halfGap = Math.PI / WORLD_COUNT;
  const ring = Array.from({ length: WORLD_COUNT }, (_, k) => ({
    a0: (2 * k + 1) * halfGap, r: RING_RADIUS + rng.range(0, 0.8), y: rng.range(ringY, ringY + 1.6), dir: 0, scale: rng.range(0.75, 1.0),
  }));
  const outer = Array.from({ length: OUTER_CLOUDS }, () => ({
    a0: rng.range(0, Math.PI * 2), r: rng.range(40, 52), y: rng.range(-5, 3), dir: -1, scale: rng.range(1.0, 1.6),
  }));
  // Defensivo: a corda ate a ilha vizinha precisa passar do raio da ilha (I-MW-03).
  if (2 * RING_RADIUS * Math.sin((halfGap - CLOUD_SWAY) / 2) < ISLAND_RADIUS) throw new Error('nuvens do anel sobre as ilhas');
  return [...ring, ...outer].map((spec, i) => {
    const c = cloud(M, spec.scale);
    scene.add(c);
    return { c, ...spec, phase: i * 1.7 };
  });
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
    return { w, base: w.group.position.clone(), i };
  });
  const clouds = createClouds(M, rng, scene);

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
    for (const { w, base, i } of bobs) {
      w.group.position.y = base.y + 0.3 * Math.sin(cycles(tt, 2) + i * 1.3);
      w.group.rotation.x = 0.02 * Math.sin(cycles(tt, 1) + i);
      w.group.userData.animate?.(tt);
      w.update(tt, s, worldFocus(u, i), camera);
    }
    for (const { c, a0, r, y, dir, phase } of clouds) {
      // Anel externo: 1 volta inteira no loop; anel das ilhas: so balanca (I-MW-01).
      const a = a0 + dir * cycles(tt, 1) + (dir === 0 ? CLOUD_SWAY * Math.sin(cycles(tt, 1) + phase) : 0);
      c.position.set(Math.sin(a) * r, y + 0.3 * Math.sin(cycles(tt, 2) + phase), Math.cos(a) * r);
      c.rotation.y = a;
    }
    renderer.render(scene, camera);
    present();
    return clamp(tt, 0, DURATION);
  }

  return { renderAt, duration: DURATION, worldCount: WORLD_COUNT };
}
