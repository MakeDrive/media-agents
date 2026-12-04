/**
 * Ceu pastel de estudio: fundo em degrade (azul-claro no alto, pessego em
 * baixo, com uma nevoa luminosa) e nuvens fofas que flutuam devagar atras e
 * na frente da base.
 *
 * Fluxo de dados: scene.js chama `createSky(camera)`; tudo aqui e filho da
 * camera ortografica (o fundo e as nuvens ficam sempre enquadrados, a
 * qualquer distancia). `update(t)` balanca as nuvens com `cycles(t, 1)` e
 * fases diferentes (oscilacao, nao translacao: nada surge ou some na borda,
 * e o laco fecha exato).
 */

import * as THREE from 'three';
import { COLORS, RENDER_H, RENDER_W, VIEW_WIDTH, cycles } from './config.js';

const VIEW_HEIGHT = (VIEW_WIDTH * RENDER_H) / RENDER_W;

/** Nuvens: posicao no plano da camera (x, y), escala, profundidade (atras/frente) e amplitude do balanco. */
const CLOUDS = [
  { x: -6.2, y: 13.5, s: 1.3, back: true, amp: 0.7, ph: 0.0 },
  { x: 5.8, y: 10.8, s: 1.0, back: true, amp: 0.9, ph: 1.9 },
  { x: -1.0, y: 15.6, s: 0.8, back: true, amp: 0.6, ph: 3.1 },
  { x: 6.6, y: 15.2, s: 0.7, back: true, amp: 0.5, ph: 4.4 },
  { x: -7.0, y: 7.2, s: 0.75, back: true, amp: 0.6, ph: 2.4 },
  { x: -5.8, y: -12.5, s: 1.25, back: false, amp: 0.8, ph: 0.8 },
  { x: 6.0, y: -14.2, s: 1.45, back: false, amp: 0.7, ph: 2.7 },
  { x: 0.4, y: -15.8, s: 1.0, back: false, amp: 0.5, ph: 5.0 },
];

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

/** Nuvem: cacho de esferas achatadas em profundidade (fofas, iluminadas pela luz da cena). */
function makeCloud(scale) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf6eef8, emissiveIntensity: 0.45, roughness: 1 });
  const lumps = [[0, 0, 1.0], [-1.0, -0.25, 0.75], [1.05, -0.2, 0.8], [-0.45, 0.45, 0.7], [0.55, 0.4, 0.65], [1.8, -0.4, 0.5], [-1.8, -0.45, 0.5]];
  for (const [x, y, r] of lumps) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m);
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
  const clouds = CLOUDS.map((c) => {
    const cloud = makeCloud(c.s);
    cloud.position.set(c.x, c.y, c.back ? -180 : -8);
    camera.add(cloud);
    return { cloud, ...c };
  });
  function update(t) {
    for (const c of clouds) {
      c.cloud.position.x = c.x + c.amp * Math.sin(cycles(t, 1) + c.ph);
      c.cloud.position.y = c.y + 0.15 * Math.sin(cycles(t, 2) + c.ph);
    }
  }
  return { update };
}
