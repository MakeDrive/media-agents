/**
 * Clima do modo de episodio ("Incident Island"): ceu que fecha (mistura do
 * degrade dourado com um degrade de tempestade e clarao de raio), nuvem de
 * falha roxo-escura com faiscas, chuva em camada de tela, raios (ziguezague
 * atras da ilha) e arco-iris pastel.
 *
 * Fluxo de dados: director.js cria cada peca e, a cada quadro, passa o estado
 * de episodes.js (`storyState(tau)`):
 *  - `createSkyMixer()` -> textura de fundo redesenhada so quando tempestade ou
 *    clarao mudam (canvas pequeno, `paintGoldenSky` de backdrop.js + ceu de
 *    tempestade daqui).
 *  - `createBugCloud(rng)` -> nuvens de backdrop.js (`cloud`) tingidas de roxo,
 *    posicionadas por enquadramento (screenToWorld) entre o horizonte e o alto
 *    da ilha; faiscas com o kit de pontos (particles.js).
 *  - `createRain(camera)` -> quad preso a camera com listras inclinadas.
 *  - `createLightning()` -> um raio pre-gerado por golpe de STRIKES.
 *  - `createRainbow()` -> arco em faixa no plano da tela, atras da ilha.
 * Segurança de fotossensibilidade: o clarao vem so dos golpes de STRIKES
 * (espacados >= 1,5 s), sobe em 0,05 s e decai em 0,3 s, e clareia o ceu no
 * maximo 40%: nada de estrobo.
 */

import * as THREE from 'three';
import { RENDER_H, RENDER_W, VIEW_HALF_WIDTH, makeRng, screenToWorld } from './config.js';
import { SKY_CANVAS_H, SKY_CANVAS_W, cloud, paintGoldenSky } from './backdrop.js';
import { createPointCloud } from './particles.js';
import { STRIKES } from './episodes.js';

const PX = RENDER_H / 960;
const FLASH_SKY_MAX = 0.4;
const SKY_REDRAW_STEP = 0.004;

/** Ceu de tempestade: ardosia-roxo no alto, lilas acinzentado embaixo, sem sol. */
function paintStormSky(g, w, h) {
  const lin = g.createLinearGradient(0, 0, 0, h);
  lin.addColorStop(0, '#2f2c4a');
  lin.addColorStop(0.35, '#4a4668');
  lin.addColorStop(0.7, '#6a6284');
  lin.addColorStop(1, '#7a6f96');
  g.fillStyle = lin;
  g.fillRect(0, 0, w, h);
}

/** Canvas do tamanho do ceu ja pintado por `paint`. */
function paintedCanvas(paint) {
  const c = document.createElement('canvas');
  c.width = SKY_CANVAS_W;
  c.height = SKY_CANVAS_H;
  paint(c.getContext('2d'), SKY_CANVAS_W, SKY_CANVAS_H);
  return c;
}

/** Fundo que mistura ceu dourado -> tempestade e aplica o clarao dos raios. */
export function createSkyMixer() {
  const golden = paintedCanvas(paintGoldenSky);
  const stormy = paintedCanvas(paintStormSky);
  const out = document.createElement('canvas');
  out.width = SKY_CANVAS_W;
  out.height = SKY_CANVAS_H;
  const g = out.getContext('2d');
  const texture = new THREE.CanvasTexture(out);
  texture.colorSpace = THREE.SRGBColorSpace;
  let last = { storm: -1, flash: -1 };
  function update(storm, flash) {
    if (Math.abs(storm - last.storm) < SKY_REDRAW_STEP && Math.abs(flash - last.flash) < SKY_REDRAW_STEP) return;
    last = { storm, flash };
    g.globalAlpha = 1;
    g.drawImage(golden, 0, 0);
    g.globalAlpha = storm;
    g.drawImage(stormy, 0, 0);
    if (flash > 0) {
      // Clarao lilas so no ceu alto (degrade), nunca a tela toda em branco.
      const grad = g.createLinearGradient(0, 0, 0, SKY_CANVAS_H * 0.8);
      grad.addColorStop(0, `rgba(236,228,255,${FLASH_SKY_MAX * flash})`);
      grad.addColorStop(1, 'rgba(236,228,255,0)');
      g.globalAlpha = 1;
      g.fillStyle = grad;
      g.fillRect(0, 0, SKY_CANVAS_W, SKY_CANVAS_H);
    }
    g.globalAlpha = 1;
    texture.needsUpdate = true;
  }
  return { texture, update };
}

/** Tinta roxo-escura da nuvem de falha (brilho proprio baixo para nao virar mancha preta). */
const BUG_TINT = { color: 0x4a2f6e, emissive: 0x2a1640, emissiveIntensity: 0.55 };
/** Horizonte (fim do ep. 1) e posicao sobre a ilha (ep. 2), em coordenadas de tela. */
const CLOUD_FAR = { sx: 3.1, sy: 6.9, d: -14, scale: 0.4 };
const CLOUD_NEAR = { sx: 0.4, sy: 7.6, d: -4, scale: 1 };
const BUG_PUFFS = [
  { sx: 0, sy: 0, w: 4.6 },
  { sx: -2.6, sy: -0.5, w: 3.0 },
  { sx: 2.7, sy: -0.35, w: 3.2 },
  { sx: 0.6, sy: 0.9, w: 3.2 },
];
const SPARKS = 34;
const BUG_COLOR = new THREE.Color(BUG_TINT.color);
const BUG_EMISSIVE = new THREE.Color(BUG_TINT.emissive);
const CLEAR_COLOR = new THREE.Color(0xfff6fa);
const CLEAR_EMISSIVE = new THREE.Color(0xffe6dc);

/** Nuvem de falha com faiscas; `update(cloudState, tau)`. */
export function createBugCloud() {
  const rng = makeRng(4242);
  const group = new THREE.Group();
  const origin = screenToWorld(0, 0, 0, new THREE.Vector3());
  const right = screenToWorld(1, 0, 0, new THREE.Vector3()).sub(origin);
  const up = screenToWorld(0, 1, 0, new THREE.Vector3()).sub(origin);
  const toCam = screenToWorld(0, 0, 1, new THREE.Vector3()).sub(origin).setY(0);
  const puffs = BUG_PUFFS.map((p) => {
    const c = cloud(rng, p.w, BUG_TINT);
    c.lookAt(toCam);
    c.userData.material.transparent = true;
    group.add(c);
    return { c, ...p, ph: rng() * Math.PI * 2 };
  });
  const sparks = createPointCloud(SPARKS, { additive: true, softness: 0.45 });
  const sparkSeeds = Array.from({ length: SPARKS }, () => ({ sx: (rng() - 0.5) * 5.5, sy: (rng() - 0.6) * 1.6, ph: rng(), sp: 0.8 + rng() * 0.9, size: 6 + rng() * 6, pink: rng() < 0.4 }));
  const sparkA = new THREE.Color(0xffe066);
  const sparkB = new THREE.Color(0xff7ad9);
  group.add(sparks.points);
  const center = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  function update(cs, tau) {
    const vis = cs.visible;
    group.visible = vis > 0.001;
    if (!group.visible) return;
    const a = cs.approach;
    const scale = lerpN(CLOUD_FAR.scale, CLOUD_NEAR.scale, a) * (1 + 0.5 * cs.dissolve);
    screenToWorld(
      lerpN(CLOUD_FAR.sx, CLOUD_NEAR.sx, a) + 1.6 * cs.dissolve,
      lerpN(CLOUD_FAR.sy, CLOUD_NEAR.sy, a) + 1.2 * cs.dissolve,
      lerpN(CLOUD_FAR.d, CLOUD_NEAR.d, a),
      center,
    );
    for (const p of puffs) {
      // Fervilha devagar (periodo 3 s, divide 72 s) e se espalha ao se desfazer.
      const boil = 1 + 0.04 * Math.sin((Math.PI * 2 * tau) / 3 + p.ph);
      const spread = 1 + 0.8 * cs.dissolve;
      p.c.position.copy(center).addScaledVector(right, p.sx * scale * spread).addScaledVector(up, p.sy * scale * spread);
      // Ao se desfazer, clareia para nuvem comum e encolhe (some sem virar fantasma).
      p.c.scale.setScalar(scale * boil * (1 - 0.75 * cs.dissolve));
      const m = p.c.userData.material;
      m.color.copy(BUG_COLOR).lerp(CLEAR_COLOR, cs.dissolve);
      m.emissive.copy(BUG_EMISSIVE).lerp(CLEAR_EMISSIVE, cs.dissolve);
      m.opacity = vis;
    }
    const sparkVis = vis * (1 - cs.dissolve);
    sparkSeeds.forEach((s, i) => {
      const k = (tau * s.sp + s.ph) % 1;
      tmp.copy(center).addScaledVector(right, s.sx * scale).addScaledVector(up, (s.sy - 0.5 * k) * scale);
      sparks.pos.set([tmp.x, tmp.y, tmp.z], i * 3);
      sparks.size[i] = s.size * PX * Math.max(0.5, scale);
      sparks.alpha[i] = sparkVis * Math.pow(Math.sin(Math.PI * k), 3);
      const c = s.pink ? sparkB : sparkA;
      sparks.color.set([c.r, c.g, c.b], i * 3);
    });
    sparks.commit();
  }
  return { group, update };
}

function lerpN(a, b, k) {
  return a + (b - a) * k;
}

const RAIN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Chuva: duas camadas de listras inclinadas (perto: grossa e rapida; longe: fina). */
const RAIN_FRAGMENT = /* glsl */ `
  uniform float uRain;
  uniform float uTime;
  uniform float uAspect;
  varying vec2 vUv;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float layer(vec2 uv, float cols, float speed, float len, float width, float seed) {
    vec2 p = vec2(uv.x * uAspect + uv.y * 0.18, uv.y);
    float col = floor(p.x * cols);
    float h = hash(col + seed);
    float x = fract(p.x * cols) - 0.5;
    float y = fract(p.y * (1.2 + h) + uTime * speed * (0.8 + 0.4 * h) + h * 7.0);
    float streak = smoothstep(len, 0.0, y) * smoothstep(0.0, 0.02, y);
    float line = 1.0 - smoothstep(width * 0.5, width, abs(x));
    return streak * line * step(0.35, h);
  }
  void main() {
    float a = 0.55 * layer(vUv, 34.0, 1.6, 0.22, 0.09, 1.0) + 0.35 * layer(vUv, 60.0, 1.1, 0.14, 0.12, 9.0);
    gl_FragColor = vec4(vec3(0.86, 0.88, 1.0), a * uRain);
    #include <colorspace_fragment>
  }
`;

/** Quad de chuva preso a camera ortografica (cobre a tela com folga para o zoom que respira). */
export function createRain(camera) {
  const halfW = VIEW_HALF_WIDTH * 1.08;
  const halfH = ((VIEW_HALF_WIDTH * RENDER_H) / RENDER_W) * 1.08;
  const mat = new THREE.ShaderMaterial({
    vertexShader: RAIN_VERTEX, fragmentShader: RAIN_FRAGMENT,
    uniforms: { uRain: { value: 0 }, uTime: { value: 0 }, uAspect: { value: halfW / halfH } },
    transparent: true, depthTest: false, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, halfH * 2), mat);
  mesh.position.set(0, 0, -1);
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  camera.add(mesh);
  return {
    mesh,
    update(rain, tau) {
      mesh.visible = rain > 0.001;
      mat.uniforms.uRain.value = rain;
      mat.uniforms.uTime.value = tau;
    },
  };
}

/** Faixa de largura `width` (tela) ao longo de pontos 2D de tela, na profundidade d. */
function screenRibbon(points, width, d) {
  const pos = [];
  const idx = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  points.forEach(([sx, sy], i) => {
    const k = i / (points.length - 1);
    const w = width * (1 - 0.6 * k);
    screenToWorld(sx - w / 2, sy, d, a);
    screenToWorld(sx + w / 2, sy, d, b);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    if (i > 0) { const j = i * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

/**
 * Posicao horizontal (tela) de cada raio: alternam dos dois lados, FORA da
 * silhueta da ilha (atras dela o raio sumia); o ziguezague fica dentro da tela.
 */
const BOLT_SX = [-5.0, 4.9, -4.8, 5.2, -5.3, 4.7, -4.9];
const BOLT_X_LIMIT = 5.7;
const BOLT_TOP = 7.0;
const BOLT_BOTTOM = -3.8;

/** Raios pre-gerados (ziguezague deterministico); `update(flash, strike)`. */
export function createLightning() {
  const group = new THREE.Group();
  const rng = makeRng(777);
  const bolts = STRIKES.map((_, i) => {
    const pts = [];
    let x = BOLT_SX[i % BOLT_SX.length];
    const n = 11;
    for (let k = 0; k <= n; k++) {
      pts.push([x, BOLT_TOP + (BOLT_BOTTOM - BOLT_TOP) * (k / n)]);
      x = THREE.MathUtils.clamp(x + (rng() - 0.5) * 0.9, -BOLT_X_LIMIT, BOLT_X_LIMIT);
    }
    const glow = new THREE.Mesh(screenRibbon(pts, 0.42, -7), new THREE.MeshBasicMaterial({ color: 0xa98cff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const core = new THREE.Mesh(screenRibbon(pts, 0.11, -6.9), new THREE.MeshBasicMaterial({ color: 0xf6f0ff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const g = new THREE.Group();
    g.add(glow, core);
    g.visible = false;
    group.add(g);
    return { g, glow, core };
  });
  function update(flash, strike) {
    bolts.forEach((b, i) => {
      b.g.visible = i === strike && flash > 0.02;
      b.glow.material.opacity = 0.6 * flash;
      b.core.material.opacity = flash;
    });
  }
  return { group, update };
}

const RAINBOW_FRAGMENT = /* glsl */ `
  uniform float uAmount;
  varying vec2 vUv;
  vec3 band(float u) {
    // vermelho (fora) -> violeta (dentro), em tons pastel
    vec3 c = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) - u * 0.8 + 0.02));
    return mix(c, vec3(1.0), 0.28);
  }
  void main() {
    float u = 1.0 - vUv.x;
    float across = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
    float ends = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
    gl_FragColor = vec4(band(u), 0.78 * uAmount * across * ends);
    #include <colorspace_fragment>
  }
`;

/** Arco-iris no plano da tela, centrado atras da ilha. */
export function createRainbow() {
  const center = [0.2, -1.2];
  const r0 = 6.1;
  const r1 = 7.0;
  const seg = 64;
  const pos = [];
  const uv = [];
  const idx = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const a = THREE.MathUtils.degToRad(18 + (144 * i) / seg);
    for (const [r, u] of [[r0, 0], [r1, 1]]) {
      screenToWorld(center[0] + r * Math.cos(a), center[1] + r * Math.sin(a), -11, p);
      pos.push(p.x, p.y, p.z);
      uv.push(u, i / seg);
    }
    if (i > 0) { const j = i * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    vertexShader: RAIN_VERTEX, fragmentShader: RAINBOW_FRAGMENT,
    uniforms: { uAmount: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    update(amount) {
      mesh.visible = amount > 0.001;
      mat.uniforms.uAmount.value = amount;
    },
  };
}
