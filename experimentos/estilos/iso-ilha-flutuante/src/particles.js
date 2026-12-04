/**
 * Nuvens de pontos macios reutilizaveis (gotas, nevoa e poeira magica) da
 * Ilha Flutuante: um THREE.Points com tamanho, cor e opacidade por ponto,
 * desenhado como disco de borda suave.
 *
 * Fluxo de dados: o modulo dono (waterfall.js, backdrop.js) cria o sistema com
 * `createPointCloud(count, opts)` e, a cada quadro, escreve posicao, tamanho
 * (pixels na resolucao de render), opacidade e cor nos arrays `pos`, `size`,
 * `alpha`, `color` e chama `commit()`, que marca os atributos para envio a GPU.
 * O dono calcula tudo a partir de t com ciclos inteiros (laco exato).
 * `uOpacity` (padrao 1) e um multiplicador global usado pelo modo de episodio
 * (poeira some na tempestade, faiscas da nuvem de falha).
 */

import * as THREE from 'three';

const VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uSoftness;
  uniform float uOpacity;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(1.0 - uSoftness, 1.0, r);
    float alpha = a * vAlpha * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor, alpha);
    #include <colorspace_fragment>
  }
`;

/** Cria um sistema de `count` pontos; softness 0..1 (1 = borda bem difusa). */
export function createPointCloud(count, { additive = false, softness = 0.6 } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const alpha = new Float32Array(count);
  const color = new Float32Array(count * 3).fill(1);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { uSoftness: { value: softness }, uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; // posicoes mudam todo quadro
  const commit = () => {
    for (const name of ['position', 'aSize', 'aAlpha', 'aColor']) geo.attributes[name].needsUpdate = true;
  };
  return { points, pos, size, alpha, color, commit };
}
