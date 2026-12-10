/**
 * Montagem da cena do "incidente-datacenter": renderer com sombras suaves,
 * fundo em degrade pastel, luz de diorama, camera ortografica isometrica e os
 * modulos campus (ilhas + gateways), traffic (pontes + pacotes + orbe) e props
 * (barreiras, envelopes, medidor, bancada). `renderAt(t)` desenha o quadro t
 * (segundos) do clipe escolhido na URL, de forma deterministica.
 *
 * Fluxo de dados: index.html chama `createExperiment(canvas)` e depois
 * `renderAt(t)` (ao vivo pelo relogio; na captura, pelo render.mjs). Aqui
 * se monta o `ctx` de clips.js (posicao de tela dos gateways e coordenadas de
 * onda) e, por quadro: estado = clipState(CLIP, t, ctx) -> gateways/guardas
 * -> trafego -> props -> camera (zoom e foco em coordenadas de tela) ->
 * escurecimento global (luz e fundo) -> render.
 * `?guides=1` desenha a faixa de legenda (18% de baixo) so para conferencia.
 */

import * as THREE from 'three';
import {
  ASPECT, CAMERA_DISTANCE, CAPTION_SAFE_FRACTION, CAM_TO, CLIP, COLORS, LAYOUT, RENDER_H, RENDER_W, makeRng, SEED, screenToWorld, worldToScreen,
} from './config.js';
import { createCampus } from './campus.js';
import { createTraffic, BRIDGES } from './traffic.js';
import { createProps } from './props.js';
import { clipState, LATENT_BLOCK } from './clips.js';
import { clamp } from './anim.js';

const BREATH = 0.006; // respiracao minima de zoom (camera viva, sem enjoo)

/** Degrade vertical pastel com um brilho difuso alto (canvas, sem asset externo). */
function createBackground() {
  const w = 270;
  const h = 480;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const lin = g.createLinearGradient(0, 0, 0, h);
  lin.addColorStop(0, COLORS.skyTop);
  lin.addColorStop(0.55, COLORS.skyMid);
  lin.addColorStop(1, COLORS.skyBottom);
  g.fillStyle = lin;
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w * 0.7, h * 0.2, 0, w * 0.7, h * 0.2, w * 0.9);
  glow.addColorStop(0, 'rgba(255,255,255,0.55)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Luz de diorama: hemisferica suave + sol alto vindo da frente-esquerda (topo claro, faces legiveis). */
function createLights() {
  const hemi = new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 1.35);
  const sun = new THREE.DirectionalLight(COLORS.sun, 2.2);
  sun.position.set(5, 16, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const h = LAYOUT.shadowHalf;
  Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 1, far: 60 });
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  const g = new THREE.Group();
  g.add(hemi, sun, sun.target);
  return { group: g, hemi, sun };
}

/** Contexto fixo dos clipes: tela de cada gateway e coordenadas de onda (0..1). */
function buildContext(campus, traffic, props) {
  const rng = makeRng(SEED);
  const c0 = campus.islands[0].group.position;
  const c2 = campus.islands[2].group.position;
  const axis = c2.clone().sub(c0);
  const len2 = axis.lengthSq();
  const ends = traffic.curves.map((c) => [c.getPoint(0), c.getPoint(1)]);
  const benchPos = props.bench.group.position;
  const raw = campus.blocks.map((b) => {
    const k = b.island;
    // Entrada da falha na ilha: ilha 0 comeca longe da ponte; as outras, pela ponta de chegada.
    const entry = k === 0 ? ends[0][0] : ends[k - 1][1];
    return {
      screen: worldToScreen(b.world),
      amberScreen: worldToScreen(b.amber),
      w: clamp(b.world.clone().sub(c0).dot(axis) / len2),
      dEntry: b.world.distanceTo(entry),
      dBench: b.world.distanceTo(benchPos),
      island: k,
    };
  });
  const maxBy = (key, k) => Math.max(...raw.filter((r) => k === undefined || r.island === k).map((r) => r[key]));
  const minBy = (key, k) => Math.min(...raw.filter((r) => k === undefined || r.island === k).map((r) => r[key]));
  const blocks = raw.map((r) => {
    const lo = minBy('dEntry', r.island);
    const hi = maxBy('dEntry', r.island);
    const near = (r.dEntry - lo) / Math.max(1e-6, hi - lo);
    return {
      ...r,
      wEntry: r.island === 0 ? 1 - near : near,
      dBench: (r.dBench - minBy('dBench')) / Math.max(1e-6, maxBy('dBench') - minBy('dBench')),
    };
  });
  // Ordem de falha do contexto: sorteio fixo pela semente (embaralhamento de Fisher-Yates).
  const failOrder = blocks.map((_, i) => i);
  for (let i = failOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [failOrder[i], failOrder[j]] = [failOrder[j], failOrder[i]];
  }
  return { blocks, failOrder, bridges: BRIDGES };
}

/** Faixa de legenda (conferencia visual, so com ?guides=1). */
function captionGuide(camera) {
  const halfW = LAYOUT.halfWidth;
  const halfH = (halfW * RENDER_H) / RENDER_W;
  const h = 2 * halfH * CAPTION_SAFE_FRACTION;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * halfW, h), new THREE.MeshBasicMaterial({ color: 0xff00ff, transparent: true, opacity: 0.25, depthTest: false }));
  m.position.set(0, -halfH + h / 2, -1);
  m.renderOrder = 999;
  camera.add(m);
}

export function createExperiment(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(RENDER_W, RENDER_H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = createBackground();
  const halfW = LAYOUT.halfWidth;
  const halfH = (halfW * RENDER_H) / RENDER_W;
  const camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 200);
  scene.add(camera);
  if (new URLSearchParams(location.search).has('guides')) captionGuide(camera);

  const lights = createLights();
  const campus = createCampus({ amberBlock: CLIP === '03a-latent-bug' ? LATENT_BLOCK : -1 });
  // Bancada de teste so existe no clipe da licao (evita objeto solto nos outros).
  const props = createProps(campus, null);
  const traffic = createTraffic(campus, CLIP === '06-lesson' ? props.bench : null);
  props.attachBarriers(traffic.curves);
  scene.add(lights.group, campus.group, traffic.group, props.group);
  const ctx = buildContext(campus, traffic, props);
  const target = new THREE.Vector3();
  const camTo = new THREE.Vector3(...CAM_TO);

  function renderAt(t) {
    const st = clipState(CLIP, t, ctx);
    campus.blocks.forEach((b, i) => {
      // Fase do pisca por ilha: falhas da mesma ilha piscam juntas (calmo), ilhas defasadas.
      campus.applyBlock(i, st.blocks[i], t, b.island * 0.33);
    });
    st.guards.forEach((g, k) => campus.setGuard(k, g));
    traffic.update(t, st);
    props.update(t, st);
    const cam = st.camera;
    screenToWorld(cam.sx, cam.sy, 0, target);
    camera.position.copy(target).addScaledVector(camTo, CAMERA_DISTANCE);
    camera.lookAt(target);
    camera.zoom = cam.zoom * (1 + BREATH * Math.sin((2 * Math.PI * t) / 8));
    camera.updateProjectionMatrix();
    const dim = clamp(st.dim);
    lights.hemi.intensity = 1.35 * (1 - 0.5 * dim);
    lights.sun.intensity = 2.2 * (1 - 0.6 * dim);
    scene.backgroundIntensity = 1 - 0.5 * dim;
    renderer.render(scene, camera);
  }

  return { renderAt, aspect: ASPECT };
}
