/**
 * Vida do "Voxel City": carrinhos no anel viario (mao dupla, farois e
 * lanternas que acendem a noite com facho no asfalto), pessoinhas andando na
 * trilha do parque e um barquinho indo e voltando no rio.
 *
 * Fluxo de dados: scene.js chama `createTraffic(layout, rng)` uma vez e
 * `updateTraffic(traffic, t, light)` a cada quadro. Posicoes vem dos circuitos
 * de layout.js (`pointAt(s)`); cada carro anda CAR_LAPS voltas inteiras e cada
 * pessoa PEOPLE_LAPS voltas no laco, o barco faz um vaivem senoidal com ciclo
 * inteiro: o ultimo quadro encontra o primeiro.
 */

import * as THREE from 'three';
import { CAR_LAPS, DURATION, PEOPLE_LAPS, cycles } from './config.js';
import { tileCenter } from './layout.js';
import { createDynamicBoxes, placeBox } from './voxels.js';

const CARS_OUTER = 7;
const CARS_INNER = 6;
const PEOPLE = 12;
const CAR_COLORS = [0xe84a3c, 0xf2c94c, 0x3c8de8, 0xf5f5f0, 0x2fb37a, 0xff8a3c, 0x7a5cd6];
const SHIRTS = [0xe85a5a, 0x5a8ae8, 0xf2d24c, 0x58c27a, 0xf29ad6, 0xffffff];
const SKIN = 0xf0c8a0;
const HEAD_DIM = new THREE.Color(0xd8d4c0);
const HEAD_ON = new THREE.Color(0xfff6c8);
const TAIL_DIM = new THREE.Color(0x7a2020);
const TAIL_ON = new THREE.Color(0xff3020);
const BEAM_ON = new THREE.Color(0x8a7a48);
const STEP_CYCLES = 96;
/** Meia amplitude do vaivem do barco: fica entre as duas pontes (x = +-3,5). */
const BOAT_RANGE = 2.7;

const tmp = new THREE.Color();

/** Cria as malhas instanciadas e os parametros fixos de cada carro, pessoa e barco. */
export function createTraffic(layout, rng) {
  const lit = new THREE.MeshLambertMaterial();
  const unlit = new THREE.MeshBasicMaterial();
  const glow = new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const cars = [];
  for (let i = 0; i < CARS_OUTER; i++) cars.push({ lane: layout.outerLane, dir: 1, s0: (i + rng() * 0.4) * (layout.outerLane.length / CARS_OUTER) });
  for (let i = 0; i < CARS_INNER; i++) cars.push({ lane: layout.innerLane, dir: -1, s0: (i + rng() * 0.4) * (layout.innerLane.length / CARS_INNER) });
  cars.forEach((c) => { c.color = CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)]; });
  const people = Array.from({ length: PEOPLE }, (_, i) => ({
    dir: i % 2 ? 1 : -1,
    s0: rng() * layout.parkTrail.length,
    side: (rng() - 0.5) * 0.5,
    shirt: SHIRTS[Math.floor(rng() * SHIRTS.length)],
    legs: rng() < 0.5 ? 0x34384a : 0x6a5a48,
    stepPhase: rng() * Math.PI * 2,
  }));
  const meshes = {
    body: createDynamicBoxes(cars.length * 2 + 2, lit), // carrocerias + cabines + barco (casco e cabine)
    lights: createDynamicBoxes(cars.length * 4, unlit),
    beams: createDynamicBoxes(cars.length, glow),
    people: createDynamicBoxes(people.length * 3, lit),
  };
  Object.values(meshes).forEach((m) => { m.castShadow = m.material === lit; });
  const group = new THREE.Group();
  group.add(...Object.values(meshes));
  return { group, cars, people, meshes, layout };
}

/** Ponto deslocado no referencial do carro/pessoa (frente = rumo). */
function local(p, forward, side) {
  const s = Math.sin(p.heading);
  const c = Math.cos(p.heading);
  return { x: p.x + s * forward + c * side, z: p.z + c * forward - s * side };
}

function updateCars(tr, t, night) {
  const { body, lights, beams } = tr.meshes;
  const headC = tmp.clone().copy(HEAD_DIM).lerp(HEAD_ON, night);
  const tailC = TAIL_DIM.clone().lerp(TAIL_ON, night);
  tr.cars.forEach((car, i) => {
    const s = car.s0 + car.dir * CAR_LAPS * car.lane.length * (t / DURATION);
    const p = car.lane.pointAt(s);
    if (car.dir < 0) p.heading += Math.PI;
    placeBox(body, i * 2, p.x, 0.03, p.z, 0.26, 0.13, 0.46, p.heading, car.color);
    const cab = local(p, -0.04, 0);
    placeBox(body, i * 2 + 1, cab.x, 0.16, cab.z, 0.22, 0.1, 0.24, p.heading, 0xdfe8f0);
    for (const k of [0, 1]) {
      const sd = k ? 0.08 : -0.08;
      const f = local(p, 0.235, sd);
      const b = local(p, -0.235, sd);
      placeBox(lights, i * 4 + k, f.x, 0.08, f.z, 0.05, 0.04, 0.02, p.heading, headC);
      placeBox(lights, i * 4 + 2 + k, b.x, 0.08, b.z, 0.05, 0.04, 0.02, p.heading, tailC);
    }
    const beam = local(p, 0.62, 0);
    placeBox(beams, i, beam.x, 0.006, beam.z, 0.34, 0.004, 0.75, p.heading, tmp.copy(BEAM_ON).multiplyScalar(night));
  });
}

function updatePeople(tr, t) {
  const trail = tr.layout.parkTrail;
  tr.people.forEach((pp, i) => {
    const s = pp.s0 + pp.dir * PEOPLE_LAPS * trail.length * (t / DURATION);
    const p = trail.pointAt(s);
    if (pp.dir < 0) p.heading += Math.PI;
    const q = local(p, 0, pp.side);
    const bob = 0.012 * Math.abs(Math.sin(cycles(t, STEP_CYCLES) + pp.stepPhase));
    placeBox(tr.meshes.people, i * 3, q.x, 0, q.z, 0.07, 0.08 + bob, 0.05, p.heading, pp.legs);
    placeBox(tr.meshes.people, i * 3 + 1, q.x, 0.08 + bob, q.z, 0.09, 0.09, 0.06, p.heading, pp.shirt);
    placeBox(tr.meshes.people, i * 3 + 2, q.x, 0.17 + bob, q.z, 0.06, 0.06, 0.06, p.heading, SKIN);
  });
}

function updateBoat(tr, t) {
  const n = tr.cars.length * 2;
  const river = tileCenter(0, tr.layout.riverRows[0]);
  const a = cycles(t, 1);
  // Vaivem em elipse achatada: o barco troca de margem e faz a curva sem salto.
  const x = BOAT_RANGE * Math.sin(a);
  const z = river.z + 0.5 + 0.22 * Math.cos(a);
  const heading = Math.atan2(BOAT_RANGE * Math.cos(a), -0.22 * Math.sin(a));
  placeBox(tr.meshes.body, n, x, -0.15, z, 0.3, 0.12, 0.7, heading, 0xf2efe6);
  placeBox(tr.meshes.body, n + 1, x, -0.03, z, 0.2, 0.1, 0.26, heading, 0xc84a3a);
}

/** Atualiza carros, pessoas e barco para o instante t. */
export function updateTraffic(tr, t, light) {
  updateCars(tr, t, light.night);
  updatePeople(tr, t);
  updateBoat(tr, t);
}
