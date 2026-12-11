/**
 * Terreno do diorama em corte: plinto de madeira chanfrado com borda clara,
 * camadas de grama/terra/rocha/rocha funda nas duas margens, leito do rio,
 * agua cintilante (shader proprio, periodico no laco), pedrinhas e cristais
 * nas faces cortadas (mais cristais no estrato fundo) e o morro do fundo com o
 * portal do tunel por onde o trem sai, com sombra de contato na boca.
 *
 * Fluxo de dados: scene.js chama `createTerrain(rng)` uma vez e recebe
 * { group, water }; a cada quadro chama `updateWater(water, t)`, que so troca
 * a fase `uPhase` = cycles(t, 1). No shader o tempo entra apenas como
 * multiplos inteiros de uPhase, entao a agua no fim do laco e igual a do inicio.
 *
 * O portal tem um plano escuro logo a frente da face do morro; o trem e
 * recortado (plano de recorte em motion.js) exatamente nessa profundidade e
 * parece sair de dentro do tunel. A forma do morro (HILL) vem de config.js
 * porque motion.js tambem a usa como chao das petalas.
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BASE_BOTTOM, BASE_HALF, COLORS, GRASS_DEPTH, HILL, PLINTH, RIVER, ROCK_BOTTOM, SOIL_BOTTOM, TRACK_X, TUNNEL_Z, cycles } from './config.js';
import { contactShadow, mat, mesh, pick, slab } from './kit.js';

const FACE_DETAILS = 64;

const WATER_VERTEX = /* glsl */ `
  varying vec3 vPos;
  varying vec3 vNormal;
  void main() {
    vPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal = normal;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
  }
`;

// Cores ja em espaco de tela (o ShaderMaterial nao converte espaco de cor).
const WATER_FRAGMENT = /* glsl */ `
  uniform float uPhase;
  uniform float uSurface;
  uniform float uBed;
  uniform float uHalfWidth;
  varying vec3 vPos;
  varying vec3 vNormal;
  void main() {
    vec3 shallow = vec3(0.62, 0.86, 0.90);
    vec3 deep = vec3(0.42, 0.68, 0.85);
    vec3 c;
    if (vNormal.y > 0.5) {
      float edge = abs(vPos.z) / uHalfWidth;
      c = mix(deep, shallow, smoothstep(0.35, 1.0, edge));
      float w = sin(vPos.x * 3.1 - 2.0 * uPhase) + sin(vPos.x * 1.7 - vPos.z * 4.3 - 3.0 * uPhase)
              + 0.7 * sin(vPos.z * 6.0 + vPos.x * 2.2 + 4.0 * uPhase);
      c += 0.035 * w;
      // Brilhos maiores e esparsos que cintilam (so multiplos inteiros de uPhase: laco exato).
      float s = sin(vPos.x * 7.0 - 3.0 * uPhase) * sin(vPos.z * 10.0 + 5.0 * uPhase)
              * sin((vPos.x - vPos.z) * 4.5 - 7.0 * uPhase);
      float twinkle = 0.55 + 0.45 * sin(vPos.x * 2.3 + vPos.z * 5.1 + 8.0 * uPhase);
      c = mix(c, vec3(1.0, 0.99, 0.96), smoothstep(0.72, 0.9, s) * twinkle);
      float foam = smoothstep(0.88, 0.99, edge) * (0.65 + 0.35 * sin(vPos.x * 9.0 - 6.0 * uPhase));
      c = mix(c, vec3(0.97, 0.99, 1.0), foam * 0.7);
    } else {
      float k = clamp((vPos.y - uBed) / (uSurface - uBed), 0.0, 1.0);
      c = mix(deep * 0.82, shallow, k);
      c += 0.025 * sin(vPos.y * 40.0 + vPos.z * 3.0 - 3.0 * uPhase);
      c = mix(c, vec3(0.95, 0.99, 1.0), smoothstep(0.93, 1.0, k) * 0.6);
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;

/** Estratos de baixo, iguais sob as margens e sob o rio: rocha e rocha funda (com cristais). */
function addDeepLayers(group, z0, z1) {
  const H = BASE_HALF;
  group.add(slab(-H, H, ROCK_BOTTOM, SOIL_BOTTOM, z0, z1, mat(COLORS.rock)));
  group.add(slab(-H, H, BASE_BOTTOM, ROCK_BOTTOM, z0, z1, mat(COLORS.deepRock)));
}

/** Camadas grama/terra/rocha de um trecho de margem (corte em lajes). */
function addBank(group, z0, z1) {
  const H = BASE_HALF;
  group.add(slab(-H, H, -GRASS_DEPTH, 0, z0, z1, mat(COLORS.grass)));
  group.add(slab(-H, H, SOIL_BOTTOM, -GRASS_DEPTH, z0, z1, mat(COLORS.soil)));
  addDeepLayers(group, z0, z1);
}

/** Laje com arestas chanfradas (arredondamento leve de brinquedo torneado). */
function roundedSlab(half, y0, y1, radius, material) {
  const geo = new RoundedBoxGeometry(2 * half, y1 - y0, 2 * half, 2, radius);
  return mesh(geo, material, 0, (y0 + y1) / 2, 0);
}

/** Plinto de madeira com uma faixa clara (a "borda" do brinquedo), ambos chanfrados. */
function addPlinth(group) {
  const e = BASE_HALF + PLINTH.lip;
  group.add(roundedSlab(e, BASE_BOTTOM - PLINTH.depth, BASE_BOTTOM, PLINTH.bevel, mat(COLORS.plinth)));
  group.add(roundedSlab(e + 0.03, BASE_BOTTOM - 0.05, BASE_BOTTOM + 0.04, 0.03, mat(COLORS.plinthTrim)));
}

/** Agua do rio: um bloco so, topo cintilante e laterais em degrade (visiveis no corte). */
function createWater() {
  const H = BASE_HALF;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uPhase: { value: 0 },
      uSurface: { value: RIVER.surface },
      uBed: { value: RIVER.bed },
      uHalfWidth: { value: RIVER.halfWidth },
    },
    vertexShader: WATER_VERTEX,
    fragmentShader: WATER_FRAGMENT,
  });
  return slab(-H, H, RIVER.bed, RIVER.surface, -RIVER.halfWidth, RIVER.halfWidth, material, { cast: false, receive: false });
}

/** Pedrinhas e cristais meio enterrados nas faces cortadas visiveis (+x e +z); cristais so na rocha, mais no fundo. */
function addFaceDetails(group, rng) {
  const geoPebble = new THREE.DodecahedronGeometry(1, 0);
  const geoCrystal = new THREE.OctahedronGeometry(1, 0);
  for (let i = 0; i < FACE_DETAILS; i++) {
    const onX = i % 2 === 0;
    const along = -BASE_HALF + 0.3 + rng() * (2 * BASE_HALF - 0.6);
    let y = BASE_BOTTOM + 0.25 + rng() * (-0.45 - BASE_BOTTOM - 0.25);
    // Na face +x o bloco da agua ocupa |z| < halfWidth acima do leito: ali so abaixo dele.
    if (onX && Math.abs(along) < RIVER.halfWidth + 0.15) y = Math.min(y, RIVER.bed - 0.3);
    const crystalOdds = y < ROCK_BOTTOM ? 0.6 : y < SOIL_BOTTOM ? 0.25 : 0;
    const crystal = rng() < crystalOdds;
    const r = crystal ? (y < ROCK_BOTTOM ? 0.11 : 0.09) + rng() * 0.07 : 0.05 + rng() * 0.09;
    const material = crystal ? mat(COLORS.crystal, { emissive: COLORS.crystal, emissiveIntensity: 0.45 }) : mat(COLORS.pebble);
    const m = mesh(crystal ? geoCrystal : geoPebble, material, onX ? BASE_HALF : along, y, onX ? along : BASE_HALF, { cast: false });
    m.scale.set(r, r * (crystal ? 1.6 : 0.8), r);
    m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    group.add(m);
  }
}

/** Contorno de arco (U invertido) para o portal do tunel. */
function portalShape(outerR, innerR, straight) {
  const s = new THREE.Shape();
  s.moveTo(-outerR, 0);
  s.lineTo(-outerR, straight);
  s.absarc(0, straight, outerR, Math.PI, 0, true);
  s.lineTo(outerR, 0);
  s.lineTo(innerR, 0);
  s.lineTo(innerR, straight);
  s.absarc(0, straight, innerR, 0, Math.PI, false);
  s.lineTo(-innerR, 0);
  s.closePath();
  return s;
}

/** Abertura escura do tunel (arco cheio). */
function openingShape(r, straight) {
  const s = new THREE.Shape();
  s.moveTo(-r, 0);
  s.lineTo(-r, straight);
  s.absarc(0, straight, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.closePath();
  return s;
}

/** Morro do fundo (meio cilindro deitado ao longo de z) com o portal de pedra. */
function addHill(group, rng) {
  const length = TUNNEL_Z + BASE_HALF; // do fundo da base ate a face do tunel
  const geo = new THREE.CylinderGeometry(HILL.radius, HILL.radius, length, 30, 1);
  geo.rotateX(Math.PI / 2);
  group.add(mesh(geo, mat(COLORS.grassDark, { flat: false }), TRACK_X, HILL.centerY, -BASE_HALF + length / 2));
  const straight = 0.46; // abertura (0,96 x 0,94) maior que o trem (0,52 x 0,8)
  const portal = new THREE.ExtrudeGeometry(portalShape(0.66, 0.48, straight), { depth: 0.14, bevelEnabled: false, curveSegments: 16 });
  group.add(mesh(portal, mat(COLORS.stone), TRACK_X, 0, TUNNEL_Z));
  const dark = new THREE.ShapeGeometry(openingShape(0.48, straight), 16);
  group.add(mesh(dark, new THREE.MeshBasicMaterial({ color: COLORS.tunnelDark }), TRACK_X, 0, TUNNEL_Z + 0.01, { cast: false, receive: false }));
  // Sombra de contato na boca do tunel: assenta o portal no chao (acima do lastro, abaixo dos dormentes).
  group.add(contactShadow(COLORS.contactShadow, TRACK_X, 0.016, TUNNEL_Z + 0.3, 1.9, 0.8, 0.4));
  // Moitas no lombo do morro (fora do eixo do trilho para nao parecerem sobre o tunel).
  const bush = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 0.8 + Math.PI * 0.1;
    const r = HILL.radius - 0.05;
    const x = TRACK_X + Math.cos(a) * r;
    const y = HILL.centerY + Math.sin(a) * r;
    if (y < 0.15) continue;
    const m = mesh(bush, mat(pick(rng, COLORS.leaf)), x, y, TUNNEL_Z - 0.25 - rng() * 0.9);
    m.scale.setScalar(0.16 + rng() * 0.12);
    group.add(m);
  }
}

export function createTerrain(rng) {
  const group = new THREE.Group();
  addPlinth(group);
  addBank(group, -BASE_HALF, -RIVER.halfWidth);
  addBank(group, RIVER.halfWidth, BASE_HALF);
  const H = BASE_HALF;
  const rw = RIVER.halfWidth;
  group.add(slab(-H, H, RIVER.bed - 0.18, RIVER.bed, -rw, rw, mat(COLORS.sand)));
  group.add(slab(-H, H, SOIL_BOTTOM, RIVER.bed - 0.18, -rw, rw, mat(COLORS.soil)));
  addDeepLayers(group, -rw, rw);
  const water = createWater();
  group.add(water);
  addFaceDetails(group, rng);
  addHill(group, rng);
  return { group, water };
}

/** Fase da agua: so multiplos inteiros de cycles(t, 1) entram no shader (laco exato). */
export function updateWater(water, t) {
  water.material.uniforms.uPhase.value = cycles(t, 1);
}
