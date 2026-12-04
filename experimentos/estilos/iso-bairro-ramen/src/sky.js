/**
 * Ceu pastel de estudio: fundo em degrade (azul-claro no alto, pessego em
 * baixo, com uma nevoa luminosa) e nuvens fofas que atravessam o quadro atras
 * e na frente da base.
 *
 * Fluxo de dados: scene.js chama `createSky(camera)`; tudo aqui e filho da
 * camera ortografica (o fundo e as nuvens ficam sempre enquadrados, a
 * qualquer distancia). Cada nuvem tem um formato proprio (bolotas sorteadas
 * por makeRng(SEED)) e pertence a uma camada com velocidade propria
 * (paralaxe: as de tras andam 1 travessia por laco, as da frente 2). A posicao
 * x vem de `ramp(t, travessias, fase)` sobre um percurso que comeca e termina
 * fora do quadro: a nuvem sai por uma borda e reentra pela outra sem
 * aparecer de repente, e em t = DURATION tudo volta ao lugar (laco exato).
 */

import * as THREE from 'three';
import { COLORS, SEED, VIEW_HEIGHT, VIEW_WIDTH, cycles, makeRng, ramp } from './config.js';

/**
 * Camadas de nuvem: profundidade no espaco da camera, travessias por laco
 * (inteiro, laco exato) e sentido. A da frente e maior e mais rapida.
 */
const LAYERS = {
  back: { z: -180, crossings: 1, dir: 1 },
  front: { z: -8, crossings: 2, dir: 1 },
};
/** Nuvens: altura no plano da camera (fracao da meia-altura), escala, camada e fase inicial. */
const CLOUDS = [
  { y: 0.86, s: 1.3, layer: 'back', ph: 0.05 },
  { y: 0.7, s: 1.0, layer: 'back', ph: 0.62 },
  { y: 0.98, s: 0.8, layer: 'back', ph: 0.38 },
  { y: 0.55, s: 0.75, layer: 'back', ph: 0.86 },
  { y: 0.45, s: 0.65, layer: 'back', ph: 0.2 },
  { y: -0.8, s: 1.25, layer: 'front', ph: 0.1 },
  { y: -0.92, s: 1.45, layer: 'front', ph: 0.58 },
  { y: -0.99, s: 1.0, layer: 'front', ph: 0.33 },
];
/** Meia-largura maxima de uma nuvem de escala 1 (bolotas ate |x| 2.3 + raio). */
const CLOUD_HALF_W = 2.9;

const skyShader = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uHaze; varying vec2 vUv;
    void main(){
      vec3 c = mix(uBottom, uTop, smoothstep(0.05, 0.95, vUv.y));
      float haze = exp(-pow(distance(vUv * vec2(1.0, 1.6), vec2(0.28, 1.2)) * 2.2, 2.0));
      c = mix(c, uHaze, haze * 0.55);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

/** Nuvem: cacho de esferas achatadas com numero, posicao e tamanho das bolotas sorteados. */
function makeCloud(scale, rng, material) {
  const g = new THREE.Group();
  const lumps = 5 + Math.floor(rng() * 4);
  for (let i = 0; i < lumps; i++) {
    // A primeira bolota e o miolo; as demais se espalham para os lados e para cima.
    const x = i === 0 ? 0 : (rng() * 2 - 1) * 1.9;
    const r = i === 0 ? 0.9 + rng() * 0.25 : 0.45 + rng() * 0.45 * (1 - Math.abs(x) / 2.6);
    const y = i === 0 ? 0 : -0.3 + rng() * 0.65 * (1 - Math.abs(x) / 2.2);
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), material);
    s.position.set(x, y, 0);
    s.scale.set(1, 0.85, 0.5);
    g.add(s);
  }
  g.scale.setScalar(scale);
  return g;
}

export function createSky(camera) {
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(VIEW_WIDTH * 1.1, VIEW_HEIGHT * 1.1), new THREE.ShaderMaterial({
    ...skyShader,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(COLORS.skyTop) },
      uBottom: { value: new THREE.Color(COLORS.skyBottom) },
      uHaze: { value: new THREE.Color(0xfff6e8) },
    },
  }));
  bg.position.z = -195;
  bg.renderOrder = -10;
  camera.add(bg);
  const rng = makeRng(SEED * 17 + 11);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf6eef8, emissiveIntensity: 0.45, roughness: 1 });
  const clouds = CLOUDS.map((c) => {
    const cloud = makeCloud(c.s, rng, material);
    const layer = LAYERS[c.layer];
    // Percurso de travessia: da borda esquerda (toda fora) a direita (toda fora).
    const margin = CLOUD_HALF_W * c.s;
    const span = VIEW_WIDTH + 2 * margin;
    cloud.position.set(0, c.y * (VIEW_HEIGHT / 2), layer.z);
    camera.add(cloud);
    return { cloud, ...c, layer, span, baseY: c.y * (VIEW_HEIGHT / 2) };
  });
  function update(t) {
    for (const c of clouds) {
      const u = ramp(t, c.layer.crossings, c.ph);
      c.cloud.position.x = c.layer.dir * (u * c.span - c.span / 2);
      c.cloud.position.y = c.baseY + 0.12 * Math.sin(cycles(t, 2) + c.ph * 6.28);
    }
  }
  return { update };
}
