/**
 * Pessoinhas chibi (cabeca grande, corpo curto) caminhando pelas ruas em
 * trajetos fechados e dois clientes sentados no balcao da lanchonete.
 *
 * Fluxo de dados: scene.js chama `createPeople()` e recebe { group, update }.
 * Cada trajeto e um retangulo de quinas arredondadas sobre as linhas centrais
 * das ruas de base.js, com recuo por faixa: nas ruas compartilhadas entre
 * trajetos, `main` e `left` andam nas faixas laterais (+-LANE) e `cross` no
 * eixo (0), entao trajetos diferentes nunca usam a mesma faixa. As fases foram
 * escolhidas por busca numerica para manter os caminhantes a >= 0.5 um do
 * outro durante o laco inteiro (cruzamentos incluidos). `walkerXZ(w, t)`
 * converte u = ramp(t, voltas, fase) em ponto do perimetro; o passo usa
 * `cycles` com um numero inteiro de passadas por laco. Assim o quadro em
 * t = DURATION e o mesmo de t = 0. A altura acompanha o arco das pontes
 * (`groundHeightAt`).
 */

import * as THREE from 'three';
import { SEED, cycles, makeRng, ramp } from './config.js';
import { groundHeightAt } from './base.js';
import { ball, cyl, mat, shadowed } from './kit.js';

/** Retangulos de trajeto: [xmin, xmax, zmin, zmax] (linhas centrais das ruas). */
const ROUTES = {
  main: [0.9, 5.3, -2.0, 5.0],
  left: [-4.8, -2.4, -2.6, 5.0],
  cross: [-2.4, 0.9, 1.6, 5.0],
};
/** Recuo das faixas laterais (rua de 0.7: faixas em +-0.32 e eixo livre para `cross`). */
const LANE = 0.32;
/** Raio das quinas do trajeto (o boneco gira suave em vez de virar seco). */
const CORNER_R = 0.3;
const CORNER_SEGS = 6;
/** Escala dos bonecos (chibi grande o bastante para ler no celular). */
const PERSON_SCALE = 1.3;
const STRIDE = 0.2;

/**
 * Caminhantes: trajeto, sentido (+1 anti-horario), faixa (recuo), voltas por
 * laco, fase e acessorio. Fases: busca numerica de distancia minima (pior
 * instante do laco: 0.64 entre centros); sentido e faixa casados (faixa + anda num sentido, faixa - no
 * outro), como numa rua de mao dupla.
 */
export const WALKERS = [
  { route: 'main', dir: 1, inset: LANE, laps: 1, phase: 0.44, extra: 'parasol' },
  { route: 'main', dir: 1, inset: LANE, laps: 1, phase: 0.52, extra: 'none' },
  { route: 'main', dir: -1, inset: -LANE, laps: 1, phase: 0.21, extra: 'backpack' },
  { route: 'main', dir: -1, inset: -LANE, laps: 1, phase: 0.71, extra: 'none' },
  { route: 'left', dir: 1, inset: -LANE, laps: 1, phase: 0.67, extra: 'none' },
  { route: 'left', dir: -1, inset: LANE, laps: 1, phase: 0.6, extra: 'parasol' },
  { route: 'cross', dir: 1, inset: 0, laps: 1, phase: 0.65, extra: 'backpack' },
  { route: 'cross', dir: 1, inset: 0, laps: 1, phase: 0.74, extra: 'none' },
];
const CLOTHES = [0xf4a6a6, 0x9cc9ef, 0xf6d38b, 0xa9dcb5, 0xc7b3ea, 0xf7c3a3, 0x88b4d8, 0xf2b8d9];
const HAIR = [0x3a2f36, 0x5a3e34, 0x2c2a3a, 0x8a5a44, 0x6b4a5e];
const SKIN = 0xffe1cc;

/**
 * Perimetro de um retangulo com recuo (positivo = para dentro) e quinas em
 * arco de raio CORNER_R, como polilinha com comprimentos acumulados.
 */
function rectPath([x0, x1, z0, z1], inset) {
  const a = x0 + inset; const b = x1 - inset; const c = z0 + inset; const d = z1 - inset;
  const r = Math.min(CORNER_R, (b - a) / 2, (d - c) / 2);
  // Centro de cada arco e angulo inicial, na ordem do percurso (a,c)->(b,c)->(b,d)->(a,d).
  const corners = [[b - r, c + r, -Math.PI / 2], [b - r, d - r, 0], [a + r, d - r, Math.PI / 2], [a + r, c + r, Math.PI]];
  const pts = [];
  for (const [cx, cz, start] of corners) {
    for (let k = 0; k <= CORNER_SEGS; k++) {
      const ang = start + (k / CORNER_SEGS) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(ang), cz + r * Math.sin(ang)]);
    }
  }
  const lens = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
  return { pts, lens, total: lens.reduce((sum, l) => sum + l, 0) };
}

/** Ponto do perimetro a distancia s (com volta: s pode passar do total). */
function pointAt(path, s) {
  let r = ((s % path.total) + path.total) % path.total;
  const n = path.pts.length;
  for (let i = 0; i < n; i++) {
    if (r <= path.lens[i]) {
      const p = path.pts[i]; const q = path.pts[(i + 1) % n]; const u = path.lens[i] > 0 ? r / path.lens[i] : 0;
      return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
    }
    r -= path.lens[i];
  }
  return path.pts[0];
}

/** Trajeto (polilinha) de um caminhante de WALKERS. */
export function walkerPath(w) {
  return rectPath(ROUTES[w.route], w.inset);
}

/** Posicao (x, z) e distancia percorrida s do caminhante no instante t (laco exato). */
export function walkerXZ(w, path, t) {
  const s = w.dir * ramp(t, w.laps, w.phase) * path.total;
  return { s, xz: pointAt(path, s) };
}

/** Monta o boneco chibi; a frente do boneco e o eixo local +x. */
function makeChibi(rng, extra, seated = false) {
  const g = new THREE.Group();
  const cloth = mat(CLOTHES[Math.floor(rng() * CLOTHES.length)]);
  const hair = mat(HAIR[Math.floor(rng() * HAIR.length)]);
  const legMat = mat(0x5d5a6e);
  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.11, side * 0.05);
    const leg = cyl(0.03, 0.03, 0.11, legMat, 0, -0.11, 0, 6);
    pivot.add(leg);
    if (seated) pivot.rotation.z = Math.PI / 2;
    legs.push(pivot);
    g.add(pivot);
  }
  g.add(cyl(0.085, 0.12, 0.19, cloth, 0, 0.1, 0, 10));
  const head = new THREE.Group();
  head.position.y = 0.41;
  head.add(ball(0.135, mat(SKIN), 0, 0, 0, 1, 1, 1, 14));
  head.add(ball(0.145, hair, -0.025, 0.035, 0, 0.95, 0.9, 1, 14));
  for (const side of [-1, 1]) head.add(ball(0.016, mat(0x2b2430), 0.128, -0.01, side * 0.045, 1, 1.3, 1, 6));
  head.add(ball(0.02, mat(0xf6a5a5), 0.118, -0.045, 0.075, 1, 0.6, 1, 6));
  g.add(head);
  if (extra === 'parasol') {
    g.add(cyl(0.008, 0.008, 0.42, mat(0x6b5a55), 0.04, 0.3, 0.08, 5));
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.1, 12), mat([0xfbd1dc, 0xcfe6f7, 0xfff0b8][Math.floor(rng() * 3)]));
    top.position.set(0.04, 0.76, 0.08);
    g.add(shadowed(top));
  } else if (extra === 'backpack') {
    g.add(ball(0.08, mat(0xf3c06b), -0.11, 0.22, 0, 0.7, 1, 1.1, 8));
  }
  g.scale.setScalar(PERSON_SCALE);
  return { group: shadowed(g), legs, head };
}

export function createPeople() {
  const rng = makeRng(SEED * 7 + 3);
  const group = new THREE.Group();
  const walkers = WALKERS.map((w) => {
    const path = walkerPath(w);
    const chibi = makeChibi(rng, w.extra);
    group.add(chibi.group);
    const steps = Math.max(4, Math.round((path.total * w.laps) / STRIDE));
    return { ...w, path, chibi, steps, stepPhase: rng() * Math.PI };
  });
  // Clientes sentados nos banquinhos do balcao (de costas para a camera, comendo).
  const seated = [[3.16, 4.02], [3.88, 4.02]].map(([x, z], i) => {
    const c = makeChibi(rng, 'none', true);
    c.group.position.set(x, 0.24 - 0.11 * PERSON_SCALE, z);
    c.group.rotation.y = Math.PI / 2; // frente (+x local) para -z: olhando o balcao
    group.add(c.group);
    return { c, phase: i * 2.1 };
  });

  function update(t) {
    for (const w of walkers) {
      const { s, xz: [x, z] } = walkerXZ(w, w.path, t);
      const [ax, az] = pointAt(w.path, s - w.dir * 0.18);
      const [bx, bz] = pointAt(w.path, s + w.dir * 0.18);
      const step = cycles(t, w.steps) + w.stepPhase;
      const g = w.chibi.group;
      g.position.set(x, groundHeightAt(x, z) + 0.03 + 0.022 * Math.abs(Math.sin(step)), z);
      g.rotation.y = Math.atan2(-(bz - az), bx - ax);
      w.chibi.legs[0].rotation.z = 0.5 * Math.sin(step);
      w.chibi.legs[1].rotation.z = -0.5 * Math.sin(step);
      w.chibi.head.rotation.x = 0.05 * Math.sin(step);
    }
    for (const { c, phase } of seated) {
      // Inclina a cabeca para a tigela e volta: 6 vezes por laco.
      c.head.rotation.z = -0.12 - 0.12 * Math.max(0, Math.sin(cycles(t, 6) + phase));
    }
  }
  return { group, update };
}
