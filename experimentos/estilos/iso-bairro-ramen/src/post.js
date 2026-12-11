/**
 * Pos-processamento de "miniatura": profundidade de campo tilt-shift (desfoque
 * gaussiano separavel cujo raio cresce nas faixas superior e inferior da
 * tela, com uma faixa nitida no meio do diorama) e correcao de cor leve
 * (saturacao, calor, vinheta suave).
 *
 * Fluxo de dados: scene.js desenha a cena 3D no `target` (MSAA, linear) ->
 * passe horizontal para `mid` -> passe vertical + cor direto no canvas
 * (conversao para sRGB pelo proprio three via colorspace_fragment). O efeito
 * e estatico no tempo: nao quebra o laco e nao gasta bits na compressao.
 */

import * as THREE from 'three';
import { PX_SCALE, RENDER_H, RENDER_W } from './config.js';

/**
 * Faixa nitida (centro e meia-altura em fracao da tela, a partir de baixo) e
 * raio maximo do desfoque. O centro fica no miolo do bairro (lamen, ponte do
 * trem); faixa estreita + rampa curta = efeito miniatura bem marcado. O raio
 * e dado em px da referencia 540 e escala com a resolucao real (PX_SCALE),
 * senao o desfoque encolheria pela metade ao desenhar em 1080x1920.
 */
export const FOCUS_Y = 0.6;
const FOCUS_HALF = 0.09;
const FOCUS_RAMP = 0.2;
const MAX_RADIUS = 7 * PX_SCALE;
const SATURATION = 1.14;

const blurCommon = `
  uniform sampler2D tSrc; uniform vec2 uDir; uniform vec2 uRes; varying vec2 vUv;
  float radiusAt(float y) {
    float d = abs(y - ${FOCUS_Y.toFixed(3)});
    return ${MAX_RADIUS.toFixed(2)} * smoothstep(${FOCUS_HALF.toFixed(3)}, ${(FOCUS_HALF + FOCUS_RAMP).toFixed(3)}, d);
  }
  vec3 blur(vec2 uv) {
    float r = radiusAt(uv.y);
    if (r < 0.05) return texture2D(tSrc, uv).rgb;
    vec3 acc = vec3(0.0); float wsum = 0.0;
    for (int i = -6; i <= 6; i++) {
      float k = float(i) / 6.0;
      float w = exp(-k * k * 2.5);
      acc += texture2D(tSrc, uv + uDir * k * r / uRes).rgb * w;
      wsum += w;
    }
    return acc / wsum;
  }`;

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const horizontalFrag = `${blurCommon}
  void main(){ gl_FragColor = vec4(blur(vUv), 1.0); }`;

const finalFrag = `${blurCommon}
  void main(){
    vec3 c = blur(vUv);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, ${SATURATION.toFixed(2)});
    c *= vec3(1.02, 1.0, 0.975);
    float v = smoothstep(1.25, 0.35, length((vUv - 0.5) * vec2(1.0, 0.8)));
    c *= mix(0.88, 1.0, v);
    gl_FragColor = vec4(max(c, 0.0), 1.0);
    #include <colorspace_fragment>
  }`;

function makePass(fragmentShader, src, dir) {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false,
    uniforms: { tSrc: { value: src.texture }, uDir: { value: new THREE.Vector2(...dir) }, uRes: { value: new THREE.Vector2(RENDER_W, RENDER_H) } },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  return scene;
}

/** Cria os alvos (cena e intermediario) e os dois passes do tilt-shift. */
export function createPost() {
  const opts = { type: THREE.HalfFloatType };
  const target = new THREE.WebGLRenderTarget(RENDER_W, RENDER_H, { ...opts, samples: 4 });
  const mid = new THREE.WebGLRenderTarget(RENDER_W, RENDER_H, opts);
  const camera = new THREE.Camera();
  const horizontal = makePass(horizontalFrag, target, [1, 0]);
  const vertical = makePass(finalFrag, mid, [0, 1]);
  function render(renderer) {
    renderer.setRenderTarget(mid);
    renderer.render(horizontal, camera);
    renderer.setRenderTarget(null);
    renderer.render(vertical, camera);
  }
  return { target, render };
}
