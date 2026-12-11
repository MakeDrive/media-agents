/**
 * Chao do "Synthwave Drive": planicie escura com grade neon em perspectiva
 * infinita e a estrada no meio (bordas ciano, faixa central tracejada).
 *
 * Fluxo de dados: scene.js cria o plano com `createGround()` e, a cada quadro,
 * chama `updateGround(ground, scroll)` com o deslocamento do cenario
 * (SPEED*t modulo SCENERY_TILE). A camera nunca anda em z: e a grade que
 * desliza no shader. Como SCENERY_TILE e multiplo do passo da grade e do
 * tracejado, o deslocamento modulo o periodo fecha o laco sem emenda.
 * As linhas sao antisserrilhadas por fwidth e somem com a distancia (nevoa
 * para o rosa do horizonte) para evitar moire.
 */

import * as THREE from 'three';
import { FAR_Z, GRID_STEP } from './config.js';

/** Meia largura da estrada e periodo do tracejado central (divisor de SCENERY_TILE). */
export const ROAD_HALF = 2.6;
const DASH_PERIOD = 10;

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uScroll;
  varying vec3 vWorld;

  // Intensidade de uma linha da grade em coord/step, com halo suave.
  float gridLine(float coord, float step, float width) {
    float c = coord / step;
    float fw = max(fwidth(c), 1e-4);
    float d = abs(fract(c - 0.5) - 0.5);
    float core = 1.0 - smoothstep(width, width + fw * 1.2, d);
    float halo = (1.0 - smoothstep(0.0, width * 5.0 + fw * 3.0, d)) * 0.35;
    float fade = 1.0 - smoothstep(0.18, 0.55, fw); // longe demais: some (anti-moire)
    return (core + halo) * fade;
  }

  void main() {
    float dist = -vWorld.z;
    float z = vWorld.z - uScroll;
    float ax = abs(vWorld.x);
    vec3 base = mix(vec3(0.06, 0.01, 0.10), vec3(0.03, 0.0, 0.06), smoothstep(0.0, 80.0, dist));
    vec3 magenta = vec3(1.0, 0.17, 0.84);
    vec3 cyan = vec3(0.18, 0.91, 0.94);
    vec3 col = base;

    if (ax > ${ROAD_HALF.toFixed(1)} + 0.2) {
      float g = max(gridLine(vWorld.x, ${GRID_STEP.toFixed(1)}, 0.035), gridLine(z, ${GRID_STEP.toFixed(1)}, 0.035));
      col += magenta * g;
    } else {
      col = mix(vec3(0.02, 0.0, 0.04), base, 0.3);
      col += magenta * gridLine(z, ${GRID_STEP.toFixed(1)}, 0.03) * 0.35;
      float dash = step(fract(z / ${DASH_PERIOD.toFixed(1)}), 0.45) * (1.0 - smoothstep(0.10, 0.16, ax));
      col += cyan * dash * 0.9;
    }
    float edge = gridLine(ax - ${ROAD_HALF.toFixed(1)}, 100.0, 0.0009);
    col += cyan * edge * 1.2;

    float fog = smoothstep(40.0, ${FAR_Z.toFixed(1)}, dist);
    col = mix(col, vec3(0.62, 0.12, 0.45), pow(fog, 1.3));
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Cria o plano do chao (y = 0) do pe da camera ate FAR_Z. */
export function createGround() {
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uScroll: { value: 0 } } });
  material.extensions = { derivatives: true };
  const geometry = new THREE.PlaneGeometry(900, FAR_Z + 20);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.z = -(FAR_Z + 20) / 2 + 10;
  return mesh;
}

/** Desloca a grade e o tracejado pelo scroll do cenario. */
export function updateGround(ground, scroll) {
  ground.material.uniforms.uScroll.value = scroll;
}
