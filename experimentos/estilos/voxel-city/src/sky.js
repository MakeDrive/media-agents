/**
 * Ciclo dia -> noite -> dia do "Voxel City": posicao do sol/lua, luzes da cena
 * e fundo degrade com estrelas.
 *
 * Fluxo de dados: `lightingAt(t)` e funcao pura do tempo (fase = t/DURATION,
 * meio-dia em t=0, meia-noite na metade do laco) e devolve { night, ambient,
 * dusk, ... }; scene.js aplica o resultado nas luzes com `applyLighting` e no
 * fundo com `updateBackdrop`, e repassa `night` para city.js e traffic.js
 * (janelas, postes, farois). Uma unica DirectionalLight faz o papel do sol de
 * dia e da lua de noite: a troca acontece com intensidade ~0, sem salto.
 */

import * as THREE from 'three';
import { SEED, cycles } from './config.js';

const SKY_DAY = [new THREE.Color(0x5fb6f0), new THREE.Color(0xcfeaff)];
const SKY_DUSK = [new THREE.Color(0x5a4a9a), new THREE.Color(0xf7a07a)];
const SKY_NIGHT = [new THREE.Color(0x0a1230), new THREE.Color(0x2a3a78)];
const SUN_COLOR = new THREE.Color(0xfff3dc);
const DUSK_COLOR = new THREE.Color(0xff9a5a);
const MOON_COLOR = new THREE.Color(0x9ab4ff);
const STAR_TWINKLE_CYCLES = 3;

const smooth = THREE.MathUtils.smoothstep;

/** Estado de luz no instante t. */
export function lightingAt(t) {
  const a = cycles(t, 1);
  const elevation = Math.cos(a); // 1 meio-dia, -1 meia-noite
  const sunDir = new THREE.Vector3(Math.sin(a) * 0.8, elevation, 0.6).normalize();
  const moonDir = new THREE.Vector3(-Math.sin(a) * 0.8, -elevation, 0.6).normalize();
  const day = smooth(elevation, -0.12, 0.35);
  const night = 1 - smooth(elevation, -0.35, 0.12);
  const dusk = Math.max(0, 1 - Math.abs(elevation) / 0.35) ** 1.5;
  const sunUp = elevation > 0;
  return {
    night,
    dusk,
    day,
    ambient: 0.35 + 0.65 * day,
    lightDir: sunUp ? sunDir : moonDir,
    lightIntensity: sunUp ? 2.4 * smooth(elevation, -0.15, 0.3) : 0.9 * smooth(-elevation, 0.0, 0.3),
    lightColor: sunUp ? SUN_COLOR.clone().lerp(DUSK_COLOR, dusk) : MOON_COLOR.clone(),
    phase: a,
  };
}

/** Aplica o estado de luz nas luzes da cena. */
export function applyLighting(lights, light) {
  const { sun, hemi } = lights;
  sun.position.copy(light.lightDir).multiplyScalar(40);
  sun.intensity = light.lightIntensity;
  sun.color.copy(light.lightColor);
  // Noite legivel: a luz ambiente cai pela metade e fica azulada, nunca some.
  hemi.intensity = 1.3 + 0.5 * light.day;
  hemi.color.setHex(0xcfe6ff).lerp(new THREE.Color(0x5a6cb8), light.night).lerp(new THREE.Color(0xffb890), light.dusk * 0.6);
  hemi.groundColor.setHex(0x8a7a62).lerp(new THREE.Color(0x24243a), light.night);
}

/** Cria sol (sombra) e luz hemisferica. */
export function createLights() {
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.left = -17; cam.right = 17; cam.top = 17; cam.bottom = -17; cam.near = 1; cam.far = 90;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x8a7a62, 1.2);
  return { sun, hemi };
}

const backdropFragment = /* glsl */ `
  uniform vec3 uTop, uBottom;
  uniform float uNight, uLoop, uSeed;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p + uSeed, vec2(41.3, 289.1))) * 15731.743); }
  void main() {
    vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
    vec2 p = vUv * vec2(60.0, 106.0);
    vec2 cell = floor(p);
    float r = hash(cell);
    if (r > 0.965) {
      float d = length(p - cell - 0.5);
      float tw = 0.6 + 0.4 * sin(uLoop * ${STAR_TWINKLE_CYCLES.toFixed(1)} + r * 40.0);
      col += vec3(1.0, 0.95, 0.85) * (1.0 - smoothstep(0.08, 0.2, d)) * tw * uNight;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Fundo de tela cheia (degrade + estrelas a noite), desenhado antes da cidade. */
export function createBackdrop() {
  const material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: backdropFragment,
    depthTest: false,
    depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() }, uNight: { value: 0 }, uLoop: { value: 0 }, uSeed: { value: (SEED % 89) * 0.37 } },
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/** Recalcula as cores do fundo para o estado de luz. */
export function updateBackdrop(backdrop, light) {
  const u = backdrop.material.uniforms;
  for (let i = 0; i < 2; i++) {
    const c = SKY_NIGHT[i].clone().lerp(SKY_DAY[i], light.day).lerp(SKY_DUSK[i], light.dusk * 0.85);
    (i === 0 ? u.uTop : u.uBottom).value.copy(c);
  }
  u.uNight.value = light.night;
  u.uLoop.value = light.phase;
}
