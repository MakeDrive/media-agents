/**
 * Corpo da Ilha Flutuante: tampo de grama com bordas arredondadas, camada de
 * terra, base de rocha em cone com faixas de cor (estratos), cipos pendurados
 * na borda e tres ilhotas satelites que flutuam fora de fase.
 *
 * Fluxo de dados: scene.js chama `createIsland(rng)` (grupo que vai dentro do
 * grupo flutuante principal) e `createIslets(rng)` (grupo no mundo, com
 * `update(t)` proprio). `islandRadiusAt(theta)` define o contorno organico e
 * e reutilizado por flora.js e waterfall.js para posicionar coisas na borda.
 * O topo da grama fica em y=0 no espaco da ilha.
 */

import * as THREE from 'three';
import { COLORS, ISLAND_RADIUS, WATERFALL_ANGLE, cycles, screenToWorld } from './config.js';
import { toyMaterial, withShadow } from './materials.js';

const OUTLINE_POINTS = 120;
const GRASS_DEPTH = 0.35;
const GRASS_BEVEL = 0.22;
const ROCK_RINGS = 8;
const ROCK_SEGMENTS = 56;
const ROCK_TOP_Y = -0.95;
const ROCK_TIP_Y = -6.4;

/** Raio do contorno da ilha no angulo theta (contorno organico, deterministico). */
export function islandRadiusAt(theta) {
  return ISLAND_RADIUS * (1 + 0.07 * Math.sin(3 * theta + 1.3) + 0.04 * Math.sin(5 * theta + 0.4) + 0.025 * Math.sin(7 * theta + 2));
}

/** Contorno como THREE.Shape no plano (x, -z), escalado por `scale`. */
function outlineShape(scale) {
  const shape = new THREE.Shape();
  for (let i = 0; i < OUTLINE_POINTS; i++) {
    const th = (i / OUTLINE_POINTS) * Math.PI * 2;
    const r = islandRadiusAt(th) * scale;
    const x = r * Math.cos(th);
    const y = -r * Math.sin(th); // apos rotateX(-90 graus), shape.y vira -z
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/** Laje com bevel macio (cantos arredondados); topo em y=topY. */
function slab(scale, depth, bevel, color, topY) {
  const geo = new THREE.ExtrudeGeometry(outlineShape(scale), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 4 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, topY - depth - bevel, 0);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, toyMaterial(color, { roughness: 0.95 }));
}

/** Cor do estrato da rocha conforme a profundidade relativa (0 = topo, 1 = ponta). */
function strataColor(f, out) {
  const stops = [[0, COLORS.dirt], [0.3, COLORS.rockLight], [0.62, COLORS.rockMid], [1, COLORS.rockDeep]];
  for (let i = 1; i < stops.length; i++) {
    if (f <= stops[i][0]) {
      const k = (f - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
      return out.set(stops[i - 1][1]).lerp(new THREE.Color(stops[i][1]), k);
    }
  }
  return out.set(COLORS.rockDeep);
}

/** Base de rocha em cone irregular, com faixas de cor por vertice. */
function rockBase(rng) {
  const pos = [];
  const col = [];
  const idx = [];
  const c = new THREE.Color();
  const jitter = Array.from({ length: (ROCK_RINGS + 1) * ROCK_SEGMENTS }, () => rng());
  for (let k = 0; k <= ROCK_RINGS; k++) {
    const f = k / ROCK_RINGS;
    const y = ROCK_TOP_Y + (ROCK_TIP_Y - ROCK_TOP_Y) * f;
    const shrink = 0.96 * Math.pow(1 - f, 0.85) + 0.04;
    for (let s = 0; s < ROCK_SEGMENTS; s++) {
      const th = (s / ROCK_SEGMENTS) * Math.PI * 2;
      // Saliencias em degraus: anel par mais largo da a leitura de "estratos" empilhados.
      const ledge = k % 2 === 0 && k > 0 ? 1.06 : 1;
      const r = islandRadiusAt(th) * shrink * ledge * (1 + (jitter[k * ROCK_SEGMENTS + s] - 0.5) * 0.12 * f);
      pos.push(r * Math.cos(th) + 0.25 * f * Math.sin(th * 2), y + (jitter[k * ROCK_SEGMENTS + s] - 0.5) * 0.25 * f, r * Math.sin(th));
      strataColor(f, c);
      col.push(c.r, c.g, c.b);
    }
  }
  const tip = pos.length / 3;
  pos.push(0.3, ROCK_TIP_Y - 0.5, -0.2);
  strataColor(1, c);
  col.push(c.r, c.g, c.b);
  for (let k = 0; k < ROCK_RINGS; k++) {
    for (let s = 0; s < ROCK_SEGMENTS; s++) {
      const a = k * ROCK_SEGMENTS + s;
      const b = k * ROCK_SEGMENTS + ((s + 1) % ROCK_SEGMENTS);
      idx.push(a, b, a + ROCK_SEGMENTS, b, b + ROCK_SEGMENTS, a + ROCK_SEGMENTS);
    }
  }
  for (let s = 0; s < ROCK_SEGMENTS; s++) {
    const a = ROCK_RINGS * ROCK_SEGMENTS + s;
    const b = ROCK_RINGS * ROCK_SEGMENTS + ((s + 1) % ROCK_SEGMENTS);
    idx.push(a, b, tip);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  return new THREE.Mesh(geo, mat);
}

/** Cipos verdes pendurados na borda (evitando a cachoeira), com folhinha na ponta. */
function vines(rng) {
  const group = new THREE.Group();
  const vineMat = toyMaterial(COLORS.grassDark);
  const leafMat = toyMaterial(COLORS.grass);
  for (let i = 0; i < 14; i++) {
    const th = rng() * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(th - WATERFALL_ANGLE), Math.cos(th - WATERFALL_ANGLE))) < 0.35) continue;
    const r = islandRadiusAt(th) * 0.99 + 0.1;
    const len = 0.5 + rng() * 1.1;
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, len, 6), vineMat);
    vine.position.set(r * Math.cos(th), -0.55 - len / 2, r * Math.sin(th));
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), leafMat);
    leaf.position.set(0, -len / 2, 0);
    vine.add(leaf);
    group.add(vine);
  }
  return group;
}

/** Ilha principal (sem animacao propria: o grupo pai faz a flutuacao). */
export function createIsland(rng) {
  const group = new THREE.Group();
  group.add(slab(1, GRASS_DEPTH, GRASS_BEVEL, COLORS.grass, 0));
  group.add(slab(0.965, 0.3, 0.16, COLORS.dirt, -0.5));
  group.add(rockBase(rng));
  group.add(vines(rng));
  return withShadow(group);
}

/** Uma ilhota: tampo de grama arredondado sobre um cone de rocha, com tufo opcional. */
function islet(rng, size) {
  const g = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(size, size * 0.92, size * 0.35, 20), toyMaterial(COLORS.grass));
  const rock = new THREE.Mesh(new THREE.ConeGeometry(size * 0.95, size * 2.2, 9), toyMaterial(COLORS.rockMid, { flat: true }));
  rock.rotation.x = Math.PI;
  rock.position.y = -size * 1.25;
  g.add(cap, rock);
  if (size > 0.5) {
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(size * 0.45, 2), toyMaterial(COLORS.grassDark));
    bush.position.set(size * 0.2 * (rng() - 0.5), size * 0.35, size * 0.2 * (rng() - 0.5));
    g.add(bush);
  }
  return withShadow(g);
}

/** Ilhotas satelites posicionadas em coordenadas de tela (ver screenToWorld em config.js). */
export function createIslets(rng) {
  const group = new THREE.Group();
  const specs = [
    { sx: -4.9, sy: -3.0, d: 2, size: 0.65, cyclesN: 2, phase: 0.8 },
    { sx: 4.7, sy: 4.4, d: -2, size: 0.5, cyclesN: 3, phase: 2.1 },
    // Quadrante inferior direito: ilhota media pousada sobre a nuvem rosada (backdrop.js),
    // mais para dentro que a antiga ilhota minuscula do canto, para equilibrar o peso.
    { sx: 3.4, sy: -5.0, d: -5, size: 0.5, cyclesN: 2, phase: 4.0 },
  ];
  const items = specs.map((s) => {
    const mesh = islet(rng, s.size);
    const base = screenToWorld(s.sx, s.sy, s.d, new THREE.Vector3());
    mesh.position.copy(base);
    group.add(mesh);
    return { mesh, base, ...s };
  });
  group.update = (t) => {
    for (const it of items) {
      // Laco: ciclos inteiros por item, fases diferentes para nao subirem juntas.
      it.mesh.position.y = it.base.y + 0.22 * Math.sin(cycles(t, it.cyclesN) + it.phase);
      it.mesh.rotation.y = 0.15 * Math.sin(cycles(t, 1) + it.phase);
    }
  };
  return group;
}
