/**
 * Pos-processamento CRT do "Synthwave Drive": leve curvatura de tubo,
 * aberracao cromatica pequena, brilho (bloom barato), linhas de varredura e
 * vinheta.
 *
 * Fluxo de dados: scene.js desenha a cena 3D num render target (MSAA) e chama
 * `renderCrt(renderer, crt, target)`, que pinta um quad de tela cheia
 * amostrando a textura da cena. O efeito e estatico no tempo (sem ruido
 * animado): nao quebra o laco e nao custa bits na compressao.
 */

import * as THREE from 'three';
import { RENDER_H, RENDER_W } from './config.js';

/** Forca dos efeitos (pequenos de proposito: a cena tem que continuar legivel). */
const BARREL = 0.035;
const CHROMA = 0.0045;
const SCANLINE_DEPTH = 0.22;
const BLOOM = 0.55;

const fragmentShader = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 uRes;
  varying vec2 vUv;

  vec2 barrel(vec2 uv) {
    vec2 c = uv * 2.0 - 1.0;
    c *= (1.0 + ${BARREL.toFixed(4)} * dot(c, c)) / (1.0 + ${(2 * BARREL).toFixed(4)});
    return c * 0.5 + 0.5;
  }

  vec3 bloomAt(vec2 uv) {
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 0.5236;
      vec2 dir = vec2(cos(a), sin(a)) / uRes;
      acc += max(texture2D(tScene, uv + dir * 4.0).rgb - 0.45, 0.0);
      acc += max(texture2D(tScene, uv + dir * 11.0).rgb - 0.45, 0.0) * 0.6;
    }
    return acc / 12.0;
  }

  void main() {
    vec2 uv = barrel(vUv);
    vec2 off = (uv - 0.5) * ${CHROMA.toFixed(4)};
    vec3 col = vec3(texture2D(tScene, uv + off).r, texture2D(tScene, uv).g, texture2D(tScene, uv - off).b);
    col += bloomAt(uv) * ${BLOOM.toFixed(2)};
    float scan = 1.0 - ${SCANLINE_DEPTH.toFixed(2)} * (0.5 + 0.5 * cos(uv.y * uRes.y * 3.14159265));
    col *= scan;
    float v = smoothstep(1.15, 0.45, length((vUv - 0.5) * vec2(1.0, 1.15)));
    col *= mix(0.55, 1.0, v);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Cria o render target da cena e o quad do CRT. */
export function createCrt() {
  const target = new THREE.WebGLRenderTarget(RENDER_W, RENDER_H, { samples: 4 });
  const material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: { tScene: { value: target.texture }, uRes: { value: new THREE.Vector2(RENDER_W, RENDER_H) } },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  return { target, scene, camera: new THREE.Camera() };
}

/** Desenha o quad CRT na tela a partir do render target ja preenchido. */
export function renderCrt(renderer, crt) {
  renderer.setRenderTarget(null);
  renderer.render(crt.scene, crt.camera);
}
