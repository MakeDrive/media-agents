/**
 * Agua da Ilha Flutuante: lago com ondinhas, riacho que corre do lago ate a
 * borda e cachoeira azul luminosa despencando da beira, com halo de brilho,
 * gotas caindo e nevoa que se abre embaixo, onde a agua some no vazio.
 *
 * Fluxo de dados: scene.js chama `createWater(rng, layout)` (no espaco da
 * ilha, dentro do grupo que flutua) e, a cada quadro, `water.update(t)`.
 * Os shaders recebem `uScroll = ramp(t, n)` (fracao [0,1) com n ciclos
 * inteiros): o deslocamento das listras pula exatamente 1 no fim do laco, o
 * que e invisivel dentro de fract(). Gotas e nevoa usam `ramp` por particula
 * com fase propria, nascendo e morrendo com opacidade zero.
 * Modo de episodio: `setFlow(f)` multiplica a opacidade da queda, do halo, das
 * gotas e da nevoa (padrao 1 = video de laco inalterado).
 */

import * as THREE from 'three';
import { COLORS, RENDER_H, WATERFALL_ANGLE, cycles, ramp } from './config.js';
import { islandRadiusAt } from './island.js';
import { createPointCloud } from './particles.js';

const FALL_LEN = 9.5; // queda ate sumir na nevoa (unidades)
const FALL_SEGMENTS = 64;
const FALL_CYCLES = 26; // listras da queda: ciclos inteiros no laco
const STREAM_CYCLES = 10;
const POND_CYCLES = 6;
const DROPS = 110;
const DROP_CYCLES = 9;
const MIST = 64;
/** Nevoa em tufos pequenos e azulados (grande e branca, virava mancha que se fundia as nuvens). */
const MIST_SIZE_MIN = 25;
const MIST_SIZE_RANGE = 35;
const MIST_ALPHA = 0.18;
const MIST_COLOR = 0xcdeeff;
const MIST_CYCLES = 4;
const PX = RENDER_H / 960; // tamanhos de ponto pensados para 960 px de altura

const WATER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Agua corrente: listras alongadas que descem por uv.y (comprimento em unidades de mundo). */
const FLOW_FRAGMENT = /* glsl */ `
  uniform float uScroll;
  uniform float uFadeStart;
  uniform float uFadeEnd;
  uniform float uDensity;
  uniform float uFlow;
  uniform vec3 uDeep;
  uniform vec3 uBright;
  varying vec2 vUv;
  float hash(float n) { return fract(sin(n * 91.345) * 43758.5453); }
  /** Listras de uma camada de colunas: densidade, comprimento e brilho variam por coluna. */
  float streaks(float x, float y, float cols, float seed) {
    float col = floor(x * cols);
    float h = hash(col + seed);
    float h2 = hash(col * 1.7 + seed + 13.0);
    float s = fract(y * uDensity * (0.55 + 0.9 * h) - uScroll + h);
    float len = 0.3 + 0.35 * h2;
    return smoothstep(0.0, 0.07, s) * smoothstep(len, 0.1, s) * (0.45 + 0.55 * h2);
  }
  void main() {
    // Colunas de largura irregular (x torto) e duas camadas desencontradas (16 e 11 colunas):
    // uma grade so dava listras regulares demais.
    float x = vUv.x + 0.035 * sin(vUv.x * 21.0 + 1.3) + 0.02 * sin(vUv.x * 47.0);
    float streak = max(streaks(x, vUv.y, 16.0, 0.0), 0.8 * streaks(x + 0.031, vUv.y * 0.83, 11.0, 7.0));
    float across = sin(vUv.x * 3.14159);
    vec3 c = mix(uDeep, uBright, 0.35 * across + 0.6 * streak);
    float lip = 1.0 - smoothstep(0.0, 0.45, vUv.y);
    c = mix(c, uBright, lip * 0.6);
    float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float fade = 1.0 - smoothstep(uFadeStart, uFadeEnd, vUv.y);
    gl_FragColor = vec4(c, 0.9 * edge * fade * uFlow);
    #include <colorspace_fragment>
  }
`;

/** Halo luminoso aditivo atras da queda. */
const GLOW_FRAGMENT = /* glsl */ `
  uniform float uLen;
  uniform float uFlow;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    float d = abs(vUv.x - 0.5) * 2.0;
    float fall = smoothstep(0.0, 0.6, vUv.y) * (1.0 - smoothstep(uLen * 0.45, uLen, vUv.y));
    float a = exp(-d * d * 3.5) * 0.32 * fall * uFlow;
    gl_FragColor = vec4(uColor * a, a);
    #include <colorspace_fragment>
  }
`;

/** Lago: aneis de ondinha concentricos e brilho na borda. */
const POND_FRAGMENT = /* glsl */ `
  uniform float uScroll;
  uniform vec3 uDeep;
  uniform vec3 uBright;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float ring = smoothstep(0.75, 1.0, sin((r * 4.0 - uScroll) * 6.28318) * 0.5 + 0.5) * (1.0 - r) * 0.8;
    vec3 c = mix(uBright, uDeep, smoothstep(0.0, 0.95, r) * 0.5 + 0.35);
    c = mix(c, uBright, ring + smoothstep(0.82, 1.0, r) * 0.55);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Faixa (ribbon) ao longo de pontos `centers`, largura `widthAt(k)`, direcao lateral `sideAt(k)`. */
function ribbon(centers, sideAt, widthAt) {
  const pos = [];
  const uv = [];
  const idx = [];
  let along = 0;
  for (let i = 0; i < centers.length; i++) {
    if (i > 0) along += centers[i].distanceTo(centers[i - 1]);
    const k = i / (centers.length - 1);
    const side = sideAt(k).multiplyScalar(widthAt(k) / 2);
    const a = centers[i].clone().sub(side);
    const b = centers[i].clone().add(side);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    uv.push(0, along, 1, along);
    if (i > 0) {
      const j = i * 2;
      idx.push(j - 2, j - 1, j, j - 1, j + 1, j);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return { geo, length: along };
}

/** Material de agua corrente; some entre fadeStart e fadeEnd (unidades ao longo da faixa). */
function flowMaterial(density, fadeStart, fadeEnd) {
  return new THREE.ShaderMaterial({
    vertexShader: WATER_VERTEX,
    fragmentShader: FLOW_FRAGMENT,
    uniforms: {
      uScroll: { value: 0 }, uFadeStart: { value: fadeStart }, uFadeEnd: { value: fadeEnd }, uDensity: { value: density }, uFlow: { value: 1 },
      uDeep: { value: new THREE.Color(COLORS.water) }, uBright: { value: new THREE.Color(COLORS.waterBright) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** Cria lago, riacho, queda, halo, gotas e nevoa; devolve grupo com `update(t)`. */
export function createWater(rng, layout) {
  const group = new THREE.Group();
  const out = new THREE.Vector3(Math.cos(WATERFALL_ANGLE), 0, Math.sin(WATERFALL_ANGLE));
  const across = new THREE.Vector3(-out.z, 0, out.x);
  const lipR = islandRadiusAt(WATERFALL_ANGLE) + 0.2;
  const lip = out.clone().multiplyScalar(lipR).setY(0.035);

  // Lago (elipse plana um pouco acima da grama).
  const pondMat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERTEX, fragmentShader: POND_FRAGMENT,
    uniforms: { uScroll: { value: 0 }, uDeep: { value: new THREE.Color(COLORS.water) }, uBright: { value: new THREE.Color(COLORS.waterBright) } },
  });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 48), pondMat);
  pond.rotation.x = -Math.PI / 2;
  pond.scale.set(layout.pond.rx, layout.pond.rz, 1);
  pond.position.set(layout.pond.x, 0.03, layout.pond.z);
  pond.receiveShadow = true;
  group.add(pond);

  // Riacho: do lago ate a beira, em curva suave.
  const start = new THREE.Vector3(layout.pond.x, 0.035, layout.pond.z);
  const mid = start.clone().lerp(lip, 0.5).add(across.clone().multiplyScalar(0.3));
  const streamCurve = new THREE.CatmullRomCurve3([start, mid, lip]);
  const streamPts = streamCurve.getPoints(30);
  const stream = ribbon(streamPts, (k) => {
    const tg = streamCurve.getTangent(k);
    return new THREE.Vector3(-tg.z, 0, tg.x).normalize();
  }, (k) => 0.55 + 0.2 * k);
  const streamMat = flowMaterial(1.1, stream.length + 10, stream.length + 11); // riacho sem esmaecer
  group.add(new THREE.Mesh(stream.geo, streamMat));

  // Queda: sai para fora em arco curto e despenca reto.
  const fallPoint = (d) => {
    const outward = 0.65 * (1 - Math.exp(-d * 1.6));
    return lip.clone().add(out.clone().multiplyScalar(outward)).setY(lip.y - d);
  };
  const fallPts = Array.from({ length: FALL_SEGMENTS + 1 }, (_, i) => fallPoint(FALL_LEN * Math.pow(i / FALL_SEGMENTS, 1.3)));
  const fallWidth = (k) => 0.9 + 0.25 * k; // base estreita: a queda nao abre em leque
  const fall = ribbon(fallPts, () => across.clone(), fallWidth);
  const fallMat = flowMaterial(0.42, fall.length * 0.5, fall.length);
  const glow = ribbon(fallPts, () => across.clone(), (k) => 2.8 - 1.4 * k); // halo afina na ponta
  const glowMat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERTEX, fragmentShader: GLOW_FRAGMENT,
    uniforms: { uLen: { value: glow.length }, uFlow: { value: 1 }, uColor: { value: new THREE.Color(0x7fd8ff) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const glowMesh = new THREE.Mesh(glow.geo, glowMat);
  glowMesh.position.addScaledVector(out, -0.05);
  group.add(glowMesh, new THREE.Mesh(fall.geo, fallMat));

  // Gotas (aditivas, pequenas) e nevoa (normais, tufos pequenos azulados).
  const drops = createPointCloud(DROPS, { additive: true, softness: 0.5 });
  const dropSeeds = Array.from({ length: DROPS }, () => ({ phase: rng(), u: rng(), out: rng(), size: 2.5 + rng() * 3.5 }));
  const mist = createPointCloud(MIST, { softness: 1 });
  const mistSeeds = Array.from({ length: MIST }, () => ({ phase: rng(), u: rng() - 0.5, out: rng(), size: MIST_SIZE_MIN + rng() * MIST_SIZE_RANGE }));
  group.add(drops.points, mist.points);
  const tmp = new THREE.Vector3();
  const dropColor = new THREE.Color(0xe8fdff);
  const mistColor = new THREE.Color(MIST_COLOR);

  // Modo de episodio: `setFlow(f)` (0..1) corta a queda em soluços; o riacho e o lago seguem.
  group.setFlow = (f) => {
    const flow = Math.min(1, Math.max(0, f));
    fallMat.uniforms.uFlow.value = flow;
    glowMat.uniforms.uFlow.value = flow;
    drops.points.material.uniforms.uOpacity.value = flow;
    mist.points.material.uniforms.uOpacity.value = 0.3 + 0.7 * flow;
  };

  group.update = (t) => {
    fallMat.uniforms.uScroll.value = ramp(t, FALL_CYCLES);
    streamMat.uniforms.uScroll.value = ramp(t, STREAM_CYCLES);
    pondMat.uniforms.uScroll.value = ramp(t, POND_CYCLES);
    dropSeeds.forEach((s, i) => {
      const p = ramp(t, DROP_CYCLES, s.phase);
      const d = p * p * FALL_LEN * 0.75;
      tmp.copy(fallPoint(d)).addScaledVector(across, (s.u - 0.5) * fallWidth(d / FALL_LEN) * 1.1).addScaledVector(out, 0.08 + s.out * p * 0.7);
      drops.pos.set([tmp.x, tmp.y, tmp.z], i * 3);
      drops.size[i] = s.size * PX;
      drops.alpha[i] = 0.9 * THREE.MathUtils.smoothstep(p, 0, 0.08) * (1 - THREE.MathUtils.smoothstep(p, 0.7, 1));
      drops.color.set([dropColor.r, dropColor.g, dropColor.b], i * 3);
    });
    drops.commit();
    mistSeeds.forEach((s, i) => {
      const p = ramp(t, MIST_CYCLES, s.phase);
      const d = FALL_LEN * (0.5 + 0.35 * p);
      tmp.copy(fallPoint(d)).addScaledVector(across, s.u * (1.2 + 2.6 * p)).addScaledVector(out, 0.2 + s.out * 1.2 * p);
      tmp.y -= 0.6 * p;
      mist.pos.set([tmp.x, tmp.y, tmp.z], i * 3);
      mist.size[i] = s.size * (0.6 + 0.8 * p) * PX;
      mist.alpha[i] = MIST_ALPHA * Math.sin(Math.PI * p) * (0.8 + 0.2 * Math.sin(cycles(t, 2) + s.phase * 6));
      mist.color.set([mistColor.r, mistColor.g, mistColor.b], i * 3);
    });
    mist.commit();
  };
  return group;
}
