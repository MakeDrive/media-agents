/**
 * Pos-processamento "miniatura" do "Voxel City": tilt-shift (faixa central
 * nitida, desfoque crescente para cima e para baixo), brilho das luzes a
 * noite, saturacao/contraste de maquete e vinheta.
 *
 * Fluxo de dados: scene.js desenha a cidade num render target (MSAA) e chama
 * `renderTiltShift(renderer, post, night)`; o quad de tela cheia amostra a
 * textura em disco (angulo aureo) com raio proporcional a distancia da faixa
 * de foco. Efeito estatico no tempo (o foco nao anda): nao afeta o laco.
 */

import * as THREE from 'three';
import { RENDER_H, RENDER_W } from './config.js';

/** Centro e meia altura da faixa nitida (fracao da tela, de baixo para cima) e desfoque maximo em px. */
const FOCUS_CENTER = 0.47;
const FOCUS_HALF = 0.12;
const FOCUS_RAMP = 0.26;
const MAX_BLUR_PX = 7.5;
const SATURATION = 1.22;

const fragmentShader = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 uRes;
  uniform float uNight;
  varying vec2 vUv;

  void main() {
    float d = abs(vUv.y - ${FOCUS_CENTER.toFixed(3)});
    float blur = smoothstep(${FOCUS_HALF.toFixed(3)}, ${(FOCUS_HALF + FOCUS_RAMP).toFixed(3)}, d) * ${MAX_BLUR_PX.toFixed(2)};
    vec3 acc = texture2D(tScene, vUv).rgb;
    vec3 glow = vec3(0.0);
    for (int i = 0; i < 24; i++) {
      float fi = float(i);
      float r = sqrt((fi + 0.5) / 24.0);
      float a = fi * 2.39996;
      vec2 dir = vec2(cos(a), sin(a)) / uRes;
      acc += texture2D(tScene, vUv + dir * r * blur).rgb;
      glow += max(texture2D(tScene, vUv + dir * (2.0 + r * 9.0)).rgb - 0.62, 0.0);
    }
    vec3 col = acc / 25.0;
    col += glow / 24.0 * (0.6 + 1.6 * uNight);
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(l), col, ${SATURATION.toFixed(2)});
    col = (col - 0.5) * 1.06 + 0.5;
    float v = smoothstep(1.2, 0.4, length((vUv - 0.5) * vec2(1.0, 1.1)));
    col *= mix(0.7, 1.0, v);
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

/** Cria o render target da cena e o quad do tilt-shift. */
export function createTiltShift() {
  const target = new THREE.WebGLRenderTarget(RENDER_W, RENDER_H, { samples: 4 });
  const material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: { tScene: { value: target.texture }, uRes: { value: new THREE.Vector2(RENDER_W, RENDER_H) }, uNight: { value: 0 } },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  return { target, scene, camera: new THREE.Camera(), material };
}

/** Desenha o quad do tilt-shift na tela a partir do render target ja preenchido. */
export function renderTiltShift(renderer, post, night) {
  post.material.uniforms.uNight.value = night;
  renderer.setRenderTarget(null);
  renderer.render(post.scene, post.camera);
}
