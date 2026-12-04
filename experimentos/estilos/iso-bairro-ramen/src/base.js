/**
 * Base flutuante do diorama: bloco quadrado em corte com as camadas de terra
 * e rocha aparentes na lateral (com pedrinhas incrustadas), rochas pendentes
 * por baixo, canal com agua animada que despenca em cascata pela borda frontal, ruas claras, cercas-vivas e os dois
 * morros com portal de tunel por onde o trem entra e sai.
 *
 * Fluxo de dados: scene.js chama `createBase()` e recebe { group, update };
 * `update(t)` so desloca as ondinhas da agua, o ruido da cascata (ruido de
 * valor PERIODICO na vertical, rolado um numero inteiro de periodos por laco)
 * e pulsa a nevoa de espuma no pe da queda (laco exato). As faixas de rua exportadas em ROADS sao as mesmas
 * linhas que people.js usa como trajeto das pessoinhas.
 */

import * as THREE from 'three';
import { CANAL, COLORS, HALF, LAYERS, RAIL, cycles, makeRng, ramp, SEED } from './config.js';
import { ball, box, mat, shadowed } from './kit.js';

/** Largura das ruas e segmentos (x0,z0)->(x1,z1) das linhas centrais. */
export const ROAD_W = 0.7;
export const ROADS = [
  [0.9, -2.0, 5.3, -2.0], [-4.8, 5.0, 5.3, 5.0], [0.9, -2.0, 0.9, 5.0], [5.3, -2.0, 5.3, 5.0],
  [-2.4, -2.6, -2.4, 5.0], [-4.8, -2.6, -4.8, 5.0], [-4.8, -2.6, -2.4, -2.6], [-2.4, 1.6, 0.9, 1.6],
];
/** Pontes de pedestre sobre o canal (z de cada travessia) e altura do arco. */
export const FOOTBRIDGES_Z = [1.6, 5.0];
export const FOOTBRIDGE_RISE = 0.22;

/** Altura da rua sobre o arco da ponte (0 fora do canal): usada por people.js. */
export function groundHeightAt(x, z) {
  const margin = 0.15;
  if (x < CANAL.x0 - margin || x > CANAL.x1 + margin) return 0;
  if (!FOOTBRIDGES_Z.some((bz) => Math.abs(z - bz) < ROAD_W)) return 0;
  const u = (x - (CANAL.x0 - margin)) / (CANAL.x1 - CANAL.x0 + 2 * margin);
  return FOOTBRIDGE_RISE * Math.sin(Math.PI * u);
}

const WATER_FLOW_CYCLES = 6;
/**
 * Cascata na borda frontal do canal: altura da queda, ciclos de rolagem por
 * laco e celulas de ruido ao longo da altura (= periodo vertical do ruido, em
 * celulas; a rolagem de ramp * FALL_NOISE_CELLS fecha o laco). O padrao antigo
 * (seno de vUv.y) desenhava chevrons regulares; o ruido de valor esticado na
 * vertical da fios irregulares de agua.
 */
const FALL_HEIGHT = 8.2;
const FALL_CYCLES = 12;
const FALL_NOISE_CELLS = 5;
/** Nevoa de espuma no pe da queda: bolotas (dx, dy, raio) relativas ao pe. */
const MIST = [[0, 0, 0.55], [-0.5, 0.15, 0.4], [0.5, 0.1, 0.42], [-0.22, -0.3, 0.38], [0.28, -0.28, 0.34]];

const fallShader = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform float uScroll; uniform vec3 uDeep; uniform vec3 uLight; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // Ruido de valor com a coordenada y periodica (periodo py celulas).
    float vnoise(vec2 p, float py){
      vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      float y0 = mod(i.y, py); float y1 = mod(i.y + 1.0, py);
      float a = hash(vec2(i.x, y0)); float b = hash(vec2(i.x + 1.0, y0));
      float c = hash(vec2(i.x, y1)); float d = hash(vec2(i.x + 1.0, y1));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    void main(){
      float P = ${FALL_NOISE_CELLS.toFixed(1)};
      vec2 p = vec2(vUv.x * 11.0, vUv.y * P + uScroll);
      float n = vnoise(p, P) * 0.6 + vnoise(p * 2.0, 2.0 * P) * 0.4;
      float streak = smoothstep(0.3, 0.85, n);
      vec3 c = mix(uDeep, uLight, 0.3 + streak * 0.65);
      // Espuma branca na borda de onde a agua despenca.
      c = mix(c, uLight, smoothstep(0.9, 1.0, vUv.y) * 0.85);
      float side = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
      float a = smoothstep(0.0, 0.4, vUv.y) * (0.55 + 0.4 * side) * (0.75 + 0.25 * streak);
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
};

const waterShader = {
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `
    uniform float uPhase; uniform vec3 uDeep; uniform vec3 uLight; varying vec3 vW;
    void main(){
      float a = sin(vW.z * 3.1 + uPhase + sin(vW.x * 5.0) * 0.8);
      float b = sin(vW.z * 5.3 - uPhase * 1.0 + vW.x * 2.0);
      float ripple = smoothstep(0.72, 0.98, a * 0.6 + b * 0.4);
      float edge = smoothstep(0.55, 0.0, min(vW.x - ${CANAL.x0.toFixed(2)}, ${CANAL.x1.toFixed(2)} - vW.x));
      vec3 c = mix(uDeep, uLight, ripple * 0.8 + edge * 0.35);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

/** Camadas da lateral em corte + rochas penduradas por baixo. */
function buildStrata(group, rng) {
  let top = 0;
  LAYERS.forEach((layer, i) => {
    const y = top - layer.thick;
    if (i === 0) {
      // Grama dividida pelo canal (o corte frontal mostra o entalhe com a agua).
      const leftW = CANAL.x0 + HALF;
      const rightW = HALF - CANAL.x1;
      group.add(box(leftW, layer.thick, HALF * 2, mat(layer.color), -HALF + leftW / 2, y, 0));
      group.add(box(rightW, layer.thick, HALF * 2, mat(layer.color), HALF - rightW / 2, y, 0));
    } else {
      group.add(box(HALF * 2, layer.thick, HALF * 2, mat(layer.color), 0, y, 0));
    }
    addPebbles(group, rng, layer, y, top);
    top = y;
  });
  const rockMat = mat(0x9893aa, { flat: true });
  const darkRock = mat(0x857f99, { flat: true });
  for (let i = 0; i < 26; i++) {
    const gx = (rng() * 2 - 1) * (HALF - 1.2);
    const gz = (rng() * 2 - 1) * (HALF - 1.2);
    const centrality = 1 - Math.max(Math.abs(gx), Math.abs(gz)) / HALF;
    const r = 0.9 + centrality * 1.7 + rng() * 0.5;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), i % 3 === 0 ? darkRock : rockMat);
    // Rochas mais pendentes no miolo: o diorama ganha altura no 9:16.
    m.position.set(gx, top - r * 0.3 - centrality * 3.2, gz);
    m.scale.set(1, 0.9 + centrality * 2.1, 1);
    m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    group.add(shadowed(m));
  }
}

/** Pedrinhas incrustadas nas duas faces laterais visiveis (+x e +z). */
function addPebbles(group, rng, layer, yBottom, yTop) {
  if (layer.thick < 0.5) return;
  const c = new THREE.Color(layer.color);
  const tones = [c.clone().multiplyScalar(0.82).getHex(), c.clone().lerp(new THREE.Color(0xffffff), 0.25).getHex()];
  for (let i = 0; i < 16; i++) {
    const along = (rng() * 2 - 1) * (HALF - 0.3);
    const y = yBottom + 0.12 + rng() * (yTop - yBottom - 0.24);
    const r = 0.05 + rng() * 0.09;
    const p = ball(r, mat(tones[i % 2]), 0, y, 0, 1.3, 0.8, 0.35, 8);
    if (i % 2 === 0) { p.position.set(along, y, HALF); } else { p.position.set(HALF, y, along); p.scale.set(0.35, 0.8, 1.3); }
    group.add(p);
  }
}

/** Ruas (faixas claras com meio-fio) fora do vao do canal. */
function buildRoads(group) {
  const roadMat = mat(COLORS.road);
  const edgeMat = mat(COLORS.roadEdge);
  for (const [x0, z0, x1, z1] of ROADS) {
    const alongX = z0 === z1;
    const a = alongX ? Math.min(x0, x1) - ROAD_W / 2 : Math.min(z0, z1) - ROAD_W / 2;
    const b = alongX ? Math.max(x0, x1) + ROAD_W / 2 : Math.max(z0, z1) + ROAD_W / 2;
    const pieces = alongX && a < CANAL.x0 && b > CANAL.x1 ? [[a, CANAL.x0 - 0.05], [CANAL.x1 + 0.05, b]] : [[a, b]];
    for (const [p, q] of pieces) {
      const len = q - p;
      const mid = (p + q) / 2;
      const edge = alongX ? box(len, 0.02, ROAD_W + 0.08, edgeMat, mid, 0, z0) : box(ROAD_W + 0.08, 0.02, len, edgeMat, x0, 0, mid);
      const road = alongX ? box(len - 0.02, 0.03, ROAD_W, roadMat, mid, 0, z0) : box(ROAD_W, 0.03, len - 0.02, roadMat, x0, 0, mid);
      edge.castShadow = false; road.castShadow = false;
      group.add(edge, road);
    }
  }
}

/** Canal: leito, agua com ondinhas, muretas de pedra e as pontes arqueadas. */
function buildCanal(group) {
  const width = CANAL.x1 - CANAL.x0;
  const midX = (CANAL.x0 + CANAL.x1) / 2;
  const water = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, HALF * 2), new THREE.ShaderMaterial({
    ...waterShader,
    uniforms: { uPhase: { value: 0 }, uDeep: { value: new THREE.Color(COLORS.water) }, uLight: { value: new THREE.Color(COLORS.waterLight) } },
  }));
  water.position.set(midX, -LAYERS[0].thick + 0.08, 0);
  group.add(water);
  for (const x of [CANAL.x0 + 0.05, CANAL.x1 - 0.05]) group.add(box(0.1, 0.08, HALF * 2, mat(COLORS.stone), x, -0.02, 0));
  for (const z of FOOTBRIDGES_Z) group.add(buildFootbridge(z));
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.12, FALL_HEIGHT), new THREE.ShaderMaterial({
    ...fallShader,
    transparent: true,
    depthWrite: false,
    uniforms: { uScroll: { value: 0 }, uDeep: { value: new THREE.Color(COLORS.water) }, uLight: { value: new THREE.Color(0xffffff) } },
  }));
  fall.position.set(midX, -0.1 - FALL_HEIGHT / 2, HALF + 0.04);
  group.add(fall);
  // Nevoa de espuma onde a queda se desfaz (bolotas brancas translucidas).
  const mistMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf6f6, emissiveIntensity: 0.5, roughness: 1, transparent: true, opacity: 0.82, depthWrite: false });
  const footY = -0.1 - FALL_HEIGHT * 0.78;
  const mist = MIST.map(([dx, dy, r]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mistMat);
    m.position.set(midX + dx, footY + dy, HALF + 0.25);
    m.scale.z = 0.5;
    group.add(m);
    return m;
  });
  return [water, fall, mist];
}

/** Ponte de pedestre em arco (tabuleiro em gomos e guarda-corpo vermelho). */
function buildFootbridge(z) {
  const g = new THREE.Group();
  const n = 9;
  const x0 = CANAL.x0 - 0.15;
  const span = CANAL.x1 - CANAL.x0 + 0.3;
  for (let i = 0; i < n; i++) {
    const u0 = i / n; const u1 = (i + 1) / n;
    const y0 = FOOTBRIDGE_RISE * Math.sin(Math.PI * u0);
    const y1 = FOOTBRIDGE_RISE * Math.sin(Math.PI * u1);
    const seg = box(span / n + 0.02, 0.06, ROAD_W * 0.9, mat(COLORS.woodLight), x0 + span * (u0 + u1) / 2, (y0 + y1) / 2 - 0.03, z);
    seg.rotation.z = Math.atan2(y1 - y0, span / n);
    g.add(seg);
  }
  const railMat = mat(COLORS.vermilion);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      g.add(box(0.05, 0.24, 0.05, railMat, x0 + span * u, FOOTBRIDGE_RISE * Math.sin(Math.PI * u), z + side * ROAD_W * 0.45));
    }
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3(
      x0 + span * (i / 8), FOOTBRIDGE_RISE * Math.sin(Math.PI * i / 8) + 0.24, z + side * ROAD_W * 0.45)));
    g.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.03, 6), railMat)));
  }
  return g;
}

/** Morro com portal de tunel numa das pontas da via elevada (sign = -1 ou +1). */
function buildHill(sign) {
  const g = new THREE.Group();
  const cx = sign * (HALF + RAIL.portalX) / 2;
  const w = HALF - RAIL.portalX;
  const grassA = mat(0x8cc67d);
  const grassB = mat(0x9dd18a);
  g.add(box(w, 1.9, 3.3, grassA, cx, 0, RAIL.z));
  // Topo arredondado em gomos (sem passar da projecao da base: nada sai do corte).
  [[-1.1, 0.75], [-0.35, 0.95], [0.45, 0.9], [1.15, 0.7]].forEach(([dz, r], i) => {
    g.add(ball(r, i % 2 ? grassB : grassA, cx, 1.9, RAIL.z + dz, (w / 2) / r, 0.85, Math.min(1, (1.65 - Math.abs(dz)) / r), 18));
  });
  const face = sign * RAIL.portalX;
  g.add(box(0.12, 1.05, 1.05, mat(COLORS.stone), face - sign * 0.04, RAIL.deckY, RAIL.z));
  g.add(box(0.1, 0.78, 0.78, mat(0x3b3350), face - sign * 0.07, RAIL.deckY + 0.02, RAIL.z));
  // Arbustinhos no topo do morro.
  for (const dz of [-0.8, 0.5]) g.add(ball(0.26, mat(COLORS.hedge), cx + sign * 0.15, 2.65 - Math.abs(dz) * 0.2, RAIL.z + dz));
  return g;
}

/** Cercas-vivas arredondadas nas bordas e entre os lotes. */
function buildHedges(group, rng) {
  const hedgeMats = [mat(COLORS.hedge), mat(0x93cc84), mat(0x6fb171)];
  const rows = [
    [-HALF + 0.4, 5.75, HALF - 0.4, 5.75], [5.8, -2.3, 5.8, 5.3], [-5.6, -2.0, -5.6, 3.8],
  ];
  for (const [x0, z0, x1, z1] of rows) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(2, Math.round(len / 0.45));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = x0 + (x1 - x0) * u; const z = z0 + (z1 - z0) * u;
      if (x > CANAL.x0 - 0.2 && x < CANAL.x1 + 0.2) continue;
      const r = 0.2 + rng() * 0.08;
      group.add(ball(r, hedgeMats[i % 3], x, r * 0.75, z, 1, 0.85, 1, 10));
    }
  }
}

export function createBase() {
  const rng = makeRng(SEED * 13 + 1);
  const group = new THREE.Group();
  buildStrata(group, rng);
  buildRoads(group);
  const [water, fall, mist] = buildCanal(group);
  group.add(buildHill(-1), buildHill(1));
  buildHedges(group, rng);
  function update(t) {
    water.material.uniforms.uPhase.value = cycles(t, WATER_FLOW_CYCLES);
    fall.material.uniforms.uScroll.value = ramp(t, FALL_CYCLES) * FALL_NOISE_CELLS;
    // Espuma pulsando (ciclos inteiros, fase por bolota): laco exato.
    mist.forEach((m, i) => { m.scale.x = m.scale.y = 1 + 0.12 * Math.sin(cycles(t, 6) + i * 1.9); });
  }
  return { group, update };
}
