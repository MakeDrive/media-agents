/**
 * Pecas reutilizaveis (props) low-poly usadas pelos mundos: ilha flutuante,
 * arvores, casas, cacto, cristal, bichinho que anda, nuvem, particulas.
 *
 * Fluxo de dados: worlds.js chama estas fabricas passando a fabrica de
 * materiais `M` (aesthetic.js) e o gerador `rng` (rng.js). Cada fabrica devolve
 * um THREE.Object3D (ou {group, update(t)} quando a peca anima), com a origem
 * no chao da peca para facilitar o posicionamento sobre a ilha (TOP_Y).
 * Geometrias tem poucos poligonos de proposito (estetica 32 bits).
 */

import * as THREE from 'three';
import { cycles, ramp } from './rng.js';
import { ISLAND_RADIUS } from './config.js';

/** Altura da superficie da ilha (topo do cilindro), referencia para todas as pecas. */
export const TOP_Y = 0.35;

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/**
 * Ilha flutuante: disco de topo + cone de rocha invertido + pedregulhos soltos.
 * `glow` (v2) da a rocha um brilho proprio (lava/cristais refletidos nas encostas);
 * o material fica em g.userData.rockMat para o mundo dosar o brilho pela noite.
 * `fog: false` (v3) para ilhas escuras que a nevoa desbotaria num cinza claro.
 */
export function island(M, { top, topTex = 'grass', rock = 0x6b5a4e, r = ISLAND_RADIUS, repeat = 3, topMat = null, glow = 0x000000, fog = true }) {
  const g = new THREE.Group();
  const rockMat = M.lambert(rock, 'rock', { repeat: 2, emissive: glow, fog });
  g.userData.rockMat = rockMat;
  const topMaterial = topMat || M.lambert(top, topTex, { repeat, fog });
  g.add(mesh(new THREE.CylinderGeometry(r, r * 0.95, 0.7, 10), [rockMat, topMaterial, rockMat]));
  g.add(mesh(new THREE.ConeGeometry(r * 0.95, 3.4, 10).rotateX(Math.PI), rockMat, 0, -0.35 - 1.7, 0));
  g.add(mesh(new THREE.ConeGeometry(r * 0.5, 2.4, 7).rotateX(Math.PI), rockMat, 0.9, -3.5, -0.6));
  const pebbles = [[-3.6, -1.6, 1.2, 0.35], [3.9, -2.4, -0.8, 0.28], [-2.2, -3.4, -2.8, 0.22]];
  const floaters = pebbles.map(([x, y, z, s], i) => {
    const p = mesh(new THREE.IcosahedronGeometry(s, 0), rockMat, x, y, z);
    g.add(p);
    return { p, y, i };
  });
  g.userData.animate = (t) => floaters.forEach(({ p, y, i }) => { p.position.y = y + 0.18 * Math.sin(cycles(t, 3) + i * 2); });
  return g;
}

/** Pinheiro: tronco + cones empilhados; `snow` pinta a ponta de branco. Balanca no vento. */
export function pine(M, { green = 0x2f7a3a, snow = false, scale = 1, phase = 0 } = {}) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 5), M.lambert(0x6a4a30, 'wood'), 0, 0.25, 0));
  const foliage = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const r = 0.75 - i * 0.2;
    foliage.add(mesh(new THREE.ConeGeometry(r, 0.8, 6), M.lambert(snow && i > 0 ? 0xeaf2ff : green, snow && i > 0 ? 'snow' : 'grass'), 0, 0.85 + i * 0.5, 0));
  }
  g.add(foliage);
  g.scale.setScalar(scale);
  g.userData.animate = (t) => { foliage.rotation.z = 0.05 * Math.sin(cycles(t, 3) + phase); foliage.rotation.x = 0.03 * Math.sin(cycles(t, 2) + phase); };
  return g;
}

/** Arvore redonda (copa de icosaedro) que balanca. */
export function roundTree(M, { green = 0x4fae4a, scale = 1, phase = 0 } = {}) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.8, 5), M.lambert(0x70482c, 'wood'), 0, 0.4, 0));
  const crown = new THREE.Group();
  crown.position.y = 0.8;
  crown.add(mesh(new THREE.IcosahedronGeometry(0.62, 0), M.lambert(green, 'grass'), 0, 0.45, 0));
  crown.add(mesh(new THREE.IcosahedronGeometry(0.4, 0), M.lambert(green, 'grass'), 0.38, 0.2, 0.15));
  g.add(crown);
  g.scale.setScalar(scale);
  g.userData.animate = (t) => { crown.rotation.z = 0.06 * Math.sin(cycles(t, 3) + phase); crown.rotation.x = 0.04 * Math.cos(cycles(t, 2) + phase); };
  return g;
}

/** Casa: caixa + telhado piramidal + janela frontal (+z) com material de luz proprio. */
export function house(M, { wall = 0xd8c8a0, roof = 0xb04a3a, snow = false, w = 1.0, h = 0.8, windowMat }) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, h, w), M.lambert(wall, 'wood'), 0, h / 2, 0));
  const roofMesh = mesh(new THREE.ConeGeometry(w * 0.85, 0.7, 4).rotateY(Math.PI / 4), M.lambert(snow ? 0xf2f6ff : roof, snow ? 'snow' : 'roof'), 0, h + 0.35, 0);
  g.add(roofMesh);
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), M.lambert(0x8a8a8a, 'rock'), w * 0.25, h + 0.6, -w * 0.15));
  g.add(mesh(new THREE.PlaneGeometry(0.28, 0.28), windowMat, 0, h * 0.55, w / 2 + 0.01));
  return g;
}

/** Cacto com dois bracos. */
export function cactus(M, scale = 1) {
  const g = new THREE.Group();
  const mat = M.lambert(0x3f9a4a, 'grass');
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.3, 6), mat, 0, 0.65, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.35, 5).rotateZ(Math.PI / 2), mat, s * 0.3, 0.6 + (s > 0 ? 0.15 : 0), 0));
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.4 + (s > 0 ? 0.2 : 0), 5), mat, s * 0.47, 0.8 + (s > 0 ? 0.25 : 0), 0));
  }
  g.add(mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), M.lambert(0xff6fa8), 0, 1.35, 0));
  g.scale.setScalar(scale);
  return g;
}

/** Cristal facetado (octaedro esticado) com brilho proprio animavel (emissiveIntensity). */
export function crystal(M, color, { h = 1.2, w = 0.35 } = {}) {
  // v3: fog:false, a nevoa nao lava o brilho proprio do cristal (cor saturada de longe).
  const mat = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.6, flatShading: true, fog: false });
  const m = mesh(new THREE.OctahedronGeometry(1, 0).scale(w, h, w), mat, 0, h, 0);
  const g = new THREE.Group();
  g.add(m);
  g.userData.mat = mat;
  return g;
}

/**
 * Bichinho de caixas que anda em circulo. update(t) move, vira na tangente e
 * balanca as pernas (n voltas inteiras no loop: I-MW-01).
 */
export function critter(M, { body = 0xd87a30, belly = 0xffffff, cx = 0, cz = 0, r = 1.2, laps = 1, y = TOP_Y, scale = 1 }) {
  const g = new THREE.Group();
  const root = new THREE.Group();
  root.add(mesh(new THREE.BoxGeometry(0.34, 0.26, 0.55), M.lambert(body), 0, 0.3, 0));
  root.add(mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), M.lambert(body), 0, 0.5, 0.36));
  root.add(mesh(new THREE.BoxGeometry(0.2, 0.2, 0.08), M.lambert(belly), 0, 0.28, 0.0));
  const legs = [[-0.12, 0.2], [0.12, 0.2], [-0.12, -0.2], [0.12, -0.2]].map(([x, z]) => {
    const l = mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), M.lambert(belly), x, 0.11, z);
    root.add(l);
    return l;
  });
  g.add(root);
  root.scale.setScalar(scale);
  g.userData.update = (t) => {
    const a = cycles(t, laps);
    g.position.set(cx + Math.sin(a) * r, y, cz + Math.cos(a) * r);
    g.rotation.y = a + Math.PI / 2;
    legs.forEach((l, i) => { l.rotation.x = 0.6 * Math.sin(cycles(t, 24 * laps) + (i % 2 ? Math.PI : 0)); });
    root.position.y = 0.03 * Math.abs(Math.sin(cycles(t, 24 * laps)));
  };
  return g;
}

/** Nuvem poligonal: tres blocos achatados. Sem nevoa: fica no ceu distante (v3). */
export function cloud(M, s = 1) {
  const g = new THREE.Group();
  const mat = M.lambert(0xffffff, 'snow', { emissive: 0x6c7080, fog: false });
  g.add(mesh(new THREE.IcosahedronGeometry(1.1 * s, 0).scale(1.5, 0.55, 1), mat));
  g.add(mesh(new THREE.IcosahedronGeometry(0.8 * s, 0).scale(1.4, 0.6, 1), mat, 1.4 * s, -0.1, 0.2));
  g.add(mesh(new THREE.IcosahedronGeometry(0.7 * s, 0).scale(1.3, 0.6, 1), mat, -1.3 * s, -0.12, -0.2));
  return g;
}

/**
 * Particulas quadradas que caem/sobem em rampa periodica (neve, brasas, faiscas).
 * `fog: false` para particulas que emitem luz (brasas, faiscas, vagalumes).
 */
export function particles(rng, { count, color, size, box, dir = -1, cyclesPerLoop = 2, spread = 0, fog = true }) {
  const seeds = Array.from({ length: count }, () => [rng(), rng(), rng()]);
  const pos = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, size, transparent: true, fog });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.update = (t) => {
    for (let i = 0; i < count; i++) {
      const [a, b, c] = seeds[i];
      const f = ramp(t, cyclesPerLoop, a);
      const yy = dir < 0 ? 1 - f : f;
      pos[i * 3] = (b - 0.5) * box[0] + Math.sin(cycles(t, 2) + a * 20) * spread;
      pos[i * 3 + 1] = yy * box[1];
      pos[i * 3 + 2] = (c - 0.5) * box[2];
    }
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
}

/** Tons da fumaca (fracoes do brilho da cor base), de baixo para cima: clareia ao subir. */
const SMOKE_TONES = [0.62, 0.8, 1.0];
/** Giro fixo de cada bloco (rad, +-30 graus) e deriva lateral do vento no topo (unidades). */
const SMOKE_MAX_TILT = Math.PI / 6;
const SMOKE_WIND = 0.55;
/** Fracao final da subida em que o bloco encolhe ate sumir (sem alpha). */
const SMOKE_FADE = 0.14;

/**
 * Coluna de fumaca 32 bits: sprites quadrados OPACOS (sem alpha nem blending suave).
 * v3: cada bloco tem giro proprio (+-30 graus), cresce com a altura, deriva com o
 * vento e clareia ao subir (3 tons em degraus); encolhe so no fim para sumir.
 * Ciclo inteiro no loop (I-MW-01).
 */
export function smoke({ color = 0xcfcfcf, count = 8, rise = 2.2, size = 0.3, cyclesPerLoop = 3 } = {}) {
  const g = new THREE.Group();
  const base = new THREE.Color(color);
  const tones = SMOKE_TONES.map((k) => base.clone().multiplyScalar(k));
  const puffs = Array.from({ length: count }, (_, i) => {
    const mat = new THREE.SpriteMaterial({ color: tones[0], fog: true });
    const sprite = new THREE.Sprite(mat);
    // Giro deterministico por bloco (sequencia de Weyl), em +-SMOKE_MAX_TILT.
    mat.rotation = (((i * 0.618034) % 1) * 2 - 1) * SMOKE_MAX_TILT;
    g.add(sprite);
    return { sprite, mat, i };
  });
  g.userData.update = (t) => puffs.forEach(({ sprite, mat, i }) => {
    const f = ramp(t, cyclesPerLoop, i / count);
    sprite.position.set(SMOKE_WIND * f * f + Math.sin(f * 5 + i) * 0.08, f * rise, 0);
    const envelope = Math.min(1, f * 6) * Math.min(1, (1 - f) / SMOKE_FADE);
    sprite.scale.setScalar(size * (0.7 + 2.0 * f) * envelope);
    mat.color.copy(tones[Math.min(tones.length - 1, Math.floor(f * tones.length))]);
  });
  return g;
}
