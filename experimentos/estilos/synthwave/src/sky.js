/**
 * Ceu do "Synthwave Drive": degrade magenta -> ciano com estrelas que piscam
 * e o sol listrado grande no horizonte, tudo num unico shader de tela cheia.
 *
 * Fluxo de dados: scene.js cria o fundo com `createSky()` e, a cada quadro,
 * chama `updateSky(sky, t, horizonV)` com a altura do horizonte em tela (0..1,
 * de baixo para cima), calculada projetando um ponto no infinito. O fundo e
 * desenhado primeiro (renderOrder -1, profundidade maxima); montanhas e chao
 * o cobrem depois. As listras do sol e o piscar das estrelas usam numero
 * inteiro de ciclos no laco, entao o quadro final encontra o inicial.
 */

import * as THREE from 'three';
import { DURATION, RENDER_W, RENDER_H, SEED, ramp } from './config.js';

/** Altura do centro do sol acima do horizonte e raio, em fracao da altura da tela. */
const SUN_LIFT = 0.12;
const SUN_RADIUS = 0.165;
/** Ciclos das listras descendo pelo sol no laco. */
const SUN_STRIPE_CYCLES = 12;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1.0, 1.0); // fundo: profundidade maxima
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uHorizon;
  uniform float uAspect;
  uniform float uLoop;     // 2*pi*t/DURATION
  uniform float uStripe;   // rampa [0,1) das listras do sol
  uniform float uSeed;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p + uSeed, vec2(127.1, 311.7))) * 43758.5453); }

  vec3 skyGradient(float h) {
    vec3 c0 = vec3(1.00, 0.31, 0.66);  // magenta quente no horizonte
    vec3 c1 = vec3(0.74, 0.16, 0.70);
    vec3 c2 = vec3(0.30, 0.12, 0.55);
    vec3 c3 = vec3(0.05, 0.30, 0.50);  // ciano escuro
    vec3 c4 = vec3(0.02, 0.09, 0.19);
    vec3 c = mix(c0, c1, smoothstep(0.0, 0.07, h));
    c = mix(c, c2, smoothstep(0.07, 0.22, h));
    c = mix(c, c3, smoothstep(0.22, 0.42, h));
    return mix(c, c4, smoothstep(0.42, 0.60, h));
  }

  float stars(vec2 uv, float h) {
    vec2 p = vec2(uv.x * uAspect, uv.y) * 95.0;
    vec2 cell = floor(p);
    float r = hash(cell);
    if (r < 0.972) return 0.0;
    vec2 center = cell + 0.5 + (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.6;
    float d = length(p - center);
    float k = floor(hash(cell + 1.7) * 3.0) + 1.0;                 // 1..3 ciclos inteiros
    float tw = 0.55 + 0.45 * sin(uLoop * k + hash(cell + 9.2) * 6.283);
    float size = r > 0.994 ? 0.22 : 0.13;
    return (1.0 - smoothstep(size * 0.5, size, d)) * tw * smoothstep(0.10, 0.30, h);
  }

  void main() {
    float h = vUv.y - uHorizon;
    vec3 col = skyGradient(max(h, 0.0));
    col += vec3(1.0, 0.35, 0.7) * exp(-max(h, 0.0) * 28.0) * 0.35; // brilho do horizonte

    // Sol listrado
    vec2 d = vec2((vUv.x - 0.5) * uAspect, vUv.y - (uHorizon + ${SUN_LIFT.toFixed(3)}));
    float r = length(d) / ${SUN_RADIUS.toFixed(3)};
    float k = clamp((${SUN_RADIUS.toFixed(3)} - d.y) / ${(2 * SUN_RADIUS).toFixed(3)}, 0.0, 1.0); // 0 topo, 1 base
    vec3 sunCol = mix(vec3(1.0, 0.93, 0.42), vec3(1.0, 0.50, 0.22), smoothstep(0.0, 0.55, k));
    sunCol = mix(sunCol, vec3(1.0, 0.18, 0.56), smoothstep(0.5, 1.0, k));
    float gapWidth = mix(0.06, 0.52, clamp((k - 0.40) / 0.60, 0.0, 1.0));
    float stripe = k > 0.40 ? step(gapWidth, fract(k * 7.0 - uStripe)) : 1.0;
    float disc = 1.0 - smoothstep(0.985, 1.0, r);
    float glow = exp(-max(r - 1.0, 0.0) * 3.2) * 0.42;
    col += vec3(1.0, 0.30, 0.55) * glow * (1.0 - disc);
    col = mix(col, sunCol, disc * stripe);

    col += vec3(stars(vUv, h)) * (1.0 - disc) * (1.0 - glow * 1.6);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Cria a malha de fundo (ceu + sol + estrelas). */
export function createSky() {
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uHorizon: { value: 0.42 },
      uAspect: { value: RENDER_W / RENDER_H },
      uLoop: { value: 0 },
      uStripe: { value: 0 },
      uSeed: { value: (SEED % 97) * 0.731 },
    },
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/** Atualiza horizonte, piscar das estrelas e listras do sol para o tempo t. */
export function updateSky(sky, t, horizonV) {
  const u = sky.material.uniforms;
  u.uHorizon.value = horizonV;
  u.uLoop.value = (2 * Math.PI * t) / DURATION;
  u.uStripe.value = ramp(t, SUN_STRIPE_CYCLES);
}
