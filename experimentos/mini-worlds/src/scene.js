/**
 * Montagem da cena: renderer de baixa resolucao, ceu, luzes, nuvens, os seis
 * mundos no anel e a camera. Expoe `renderAt(t)`, funcao pura do tempo.
 *
 * Fluxo de dados: index.html (ao vivo) ou render.mjs via Playwright (captura)
 * chamam `createExperiment(glCanvas, viewCanvas)` e depois `renderAt(t)` com t
 * em segundos. renderAt calcula u = t/DURATION, atualiza ceu/luzes (sky.js),
 * camera (camera.js), animacoes dos mundos (worlds.js), renderiza a 360x640 sem
 * antialiasing e passa pelo presenter (aesthetic.js: posterizacao + dithering).
 * Nada depende do relogio real (renderizacao deterministica).
 */

import * as THREE from 'three';
import { DURATION, SEED, INTERNAL_W, INTERNAL_H, WORLD_COUNT, RING_RADIUS } from './config.js';
import { makeRng, cycles } from './rng.js';
import { createMaterials, createPresenter } from './aesthetic.js';
import { createSky, skyAt } from './sky.js';
import { placeCamera, worldAngle } from './camera.js';
import { buildWorlds } from './worlds.js';
import { cloud } from './props.js';

export function createExperiment(glCanvas, viewCanvas) {
  const rng = makeRng(SEED);
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(INTERNAL_W, INTERNAL_H, false);
  const present = createPresenter(glCanvas, viewCanvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 16, 62);
  const camera = new THREE.PerspectiveCamera(58, INTERNAL_W / INTERNAL_H, 0.5, 300);

  const sky = createSky(rng);
  scene.add(sky.group);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x302840, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.position.set(-0.5, 0.9, 0.6);
  scene.add(hemi, sun);

  const M = createMaterials(SEED);
  const worlds = buildWorlds(M, rng);
  const bobs = worlds.map((w, i) => {
    const a = worldAngle(i);
    w.group.position.set(Math.sin(a) * RING_RADIUS, 0, Math.cos(a) * RING_RADIUS);
    w.group.rotation.y = a; // frente do mundo (+z local) aponta para fora do anel, para a camera
    scene.add(w.group);
    return { w, base: w.group.position.clone(), i };
  });

  // Nuvens em orbita com numero inteiro de voltas no loop (I-MW-01).
  const clouds = Array.from({ length: 14 }, (_, i) => {
    const c = cloud(M, rng.range(0.9, 1.6));
    const inner = i % 2 === 0;
    scene.add(c);
    return { c, a0: rng.range(0, Math.PI * 2), r: inner ? rng.range(3, 4.5) : rng.range(40, 50), y: rng.range(-4, 6), dir: inner ? 1 : -1 };
  });

  const clamp = THREE.MathUtils.clamp;
  function renderAt(t) {
    const tt = ((t % DURATION) + DURATION) % DURATION;
    const u = tt / DURATION;
    const s = skyAt(u);
    scene.fog.color.copy(s.hor);
    hemi.color.copy(s.amb);
    hemi.groundColor.copy(s.amb).multiplyScalar(0.6);
    hemi.intensity = s.ambI;
    sun.color.copy(s.sun);
    sun.intensity = s.sunI;
    placeCamera(camera, u);
    camera.updateMatrixWorld();
    sky.update(s, camera);
    for (const { w, base, i } of bobs) {
      w.group.position.y = base.y + 0.3 * Math.sin(cycles(tt, 2) + i * 1.3);
      w.group.rotation.x = 0.02 * Math.sin(cycles(tt, 1) + i);
      w.group.userData.animate?.(tt);
      w.update(tt, s);
    }
    for (const { c, a0, r, y, dir } of clouds) {
      const a = a0 + dir * cycles(tt, 1) * 0.5 * 2; // 1 volta inteira
      c.position.set(Math.sin(a) * r, y + 0.4 * Math.sin(cycles(tt, 2) + a0), Math.cos(a) * r);
      c.rotation.y = a;
    }
    renderer.render(scene, camera);
    present();
    return clamp(tt, 0, DURATION);
  }

  return { renderAt, duration: DURATION, worldCount: WORLD_COUNT };
}
