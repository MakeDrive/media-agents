/**
 * Tudo o que se move no diorama, sempre em funcao periodica de t/DURACAO:
 * trem de tres vagoes saindo do tunel e cruzando a ponte, fumaca da chamine,
 * petalas de cerejeira a deriva, vaga-lumes piscando e o barquinho balancando.
 *
 * Fluxo de dados: scene.js chama `createMotion(rng, chimneyTop)` uma vez e
 * `updateMotion(motion, t)` a cada quadro. Cada elemento le so `cycles(t, n)`
 * ou `ramp(t, n, fase)` com n inteiro, entao o quadro de t = DURACAO e igual
 * ao de t = 0 (laco perfeito).
 *
 * Trem: anda em velocidade constante ao longo de z (x = TRACK_X); planos de
 * recorte escondem o que esta dentro do tunel (z < TUNNEL_Z) e o que passou
 * da face cortada da frente (z > BASE_HALF). A troca de passagem (ramp volta a
 * 0) acontece com o trem inteiro escondido, sem salto visivel.
 */

import * as THREE from 'three';
import { BASE_HALF, COLORS, RIVER, TRACK_X, TRAIN_PASSES, TUNNEL_Z, cycles, ramp } from './config.js';
import { mesh } from './kit.js';

const CAR_LEN = 0.92;
const CAR_GAP = 0.1;
const TRAIN_LEN = 3 * CAR_LEN + 2 * CAR_GAP;
/** Fracao de cada passagem em que o trem anda; o resto ele espera dentro do tunel. */
const TRAIN_ACTIVE = 0.86;
const WHEEL_R = 0.08;
const SMOKE_PUFFS = 16;
const SMOKE_CYCLES = 6;
const PETALS = 120;
const FIREFLIES = 16;

/** Material do trem com recorte no tunel e na borda da frente (sombra recortada tambem). */
function trainMaterial(color, clip, emissive = null) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, flatShading: true, clippingPlanes: clip, clipShadows: true });
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 0.8; }
  return m;
}

/** Um vagao (ou a locomotiva) com rodas; devolve { group, wheels }. */
function createCar(kind, clip) {
  const c = COLORS.train;
  const group = new THREE.Group();
  const wheels = [];
  const body = kind === 'loco' ? c.loco : kind === 'car' ? c.car : c.car2;
  const wheelGeo = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.06, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const dz of [-0.28, 0.28]) {
    for (const dx of [-0.2, 0.2]) {
      const w = mesh(wheelGeo, trainMaterial(c.wheel, clip), dx, 0.1 + WHEEL_R - 0.02, dz);
      wheels.push(w);
      group.add(w);
    }
  }
  group.add(mesh(new THREE.BoxGeometry(0.46, 0.06, CAR_LEN), trainMaterial(c.wheel, clip), 0, 0.25, 0));
  const glow = trainMaterial(COLORS.windowGlow, clip, COLORS.windowGlow);
  if (kind === 'loco') {
    const boiler = new THREE.CylinderGeometry(0.19, 0.19, 0.56, 14);
    boiler.rotateX(Math.PI / 2);
    group.add(mesh(boiler, trainMaterial(body, clip), 0, 0.47, 0.16));
    group.add(mesh(new THREE.BoxGeometry(0.46, 0.46, 0.36), trainMaterial(body, clip), 0, 0.51, -0.27));
    group.add(mesh(new THREE.BoxGeometry(0.52, 0.06, 0.44), trainMaterial(c.roof, clip), 0, 0.77, -0.27));
    group.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 10), trainMaterial(c.roof, clip), 0, 0.72, 0.3));
    group.add(mesh(new THREE.BoxGeometry(0.42, 0.06, 0.05), trainMaterial(c.trim, clip), 0, 0.35, 0.47));
    for (const dx of [-0.235, 0.235]) group.add(mesh(new THREE.BoxGeometry(0.02, 0.14, 0.16), glow, dx, 0.58, -0.27, { cast: false }));
  } else {
    group.add(mesh(new THREE.BoxGeometry(0.46, 0.42, CAR_LEN - 0.06), trainMaterial(body, clip), 0, 0.49, 0));
    group.add(mesh(new THREE.BoxGeometry(0.47, 0.05, CAR_LEN - 0.1), trainMaterial(c.trim, clip), 0, 0.36, 0));
    group.add(mesh(new THREE.BoxGeometry(0.52, 0.06, CAR_LEN), trainMaterial(c.roof, clip), 0, 0.73, 0));
    for (const dz of [-0.24, 0, 0.24]) {
      for (const dx of [-0.235, 0.235]) group.add(mesh(new THREE.BoxGeometry(0.02, 0.13, 0.15), glow, dx, 0.55, dz, { cast: false }));
    }
  }
  return { group, wheels };
}

function createTrain() {
  // Mantem z > TUNNEL_Z + 0.01 (fora do tunel) e z < BASE_HALF (dentro da base).
  const clip = [new THREE.Plane(new THREE.Vector3(0, 0, 1), -(TUNNEL_Z + 0.015)), new THREE.Plane(new THREE.Vector3(0, 0, -1), BASE_HALF)];
  const group = new THREE.Group();
  const cars = ['loco', 'car', 'car2'].map((kind, i) => {
    const car = createCar(kind, clip);
    car.group.position.z = -i * (CAR_LEN + CAR_GAP);
    group.add(car.group);
    return car;
  });
  group.position.x = TRACK_X;
  return { group, wheels: cars.flatMap((c) => c.wheels) };
}

function updateTrain(train, t) {
  const u = ramp(t, TRAIN_PASSES);
  const k = Math.min(1, u / TRAIN_ACTIVE);
  // Frente do trem: de logo antes do portal ate a cauda passar da face da frente.
  const start = TUNNEL_Z - CAR_LEN / 2 - 0.05;
  const end = BASE_HALF + TRAIN_LEN + 0.1;
  const head = start + (end - start) * k;
  train.group.position.z = head;
  train.group.position.y = 0.006 * Math.sin(head * 40); // trepidacao minima de brinquedo
  for (const w of train.wheels) w.rotation.x = head / WHEEL_R;
}

/** Fumaca: bolinhas que nascem na chamine, sobem com o vento (+x), crescem e somem. */
function createSmoke(origin, rng) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const puffs = [];
  const group = new THREE.Group();
  for (let i = 0; i < SMOKE_PUFFS; i++) {
    const material = new THREE.MeshStandardMaterial({ color: COLORS.smoke, roughness: 1, transparent: true, depthWrite: false, opacity: 0 });
    const m = new THREE.Mesh(geo, material);
    group.add(m);
    puffs.push({ m, phase: i / SMOKE_PUFFS, wobble: rng() * Math.PI * 2, side: rng() - 0.5 });
  }
  return { group, puffs, origin };
}

function updateSmoke(smoke, t) {
  for (const p of smoke.puffs) {
    const u = ramp(t, SMOKE_CYCLES, p.phase);
    const rise = 2.1 * u;
    const x = smoke.origin.x + 0.75 * u * u + 0.08 * Math.sin(u * 7 + p.wobble);
    const z = smoke.origin.z - 0.35 * u + 0.15 * p.side * u;
    p.m.position.set(x, smoke.origin.y + rise, z);
    p.m.scale.setScalar(0.12 + 0.42 * u);
    p.m.material.opacity = 0.62 * Math.min(1, u / 0.1) * Math.pow(1 - u, 1.3);
  }
}

/** Formato de petala (gota achatada). */
function petalGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.06);
  s.quadraticCurveTo(0.065, -0.01, 0.03, 0.05);
  s.lineTo(0, 0.035);
  s.lineTo(-0.03, 0.05);
  s.quadraticCurveTo(-0.065, -0.01, 0, -0.06);
  return new THREE.ShapeGeometry(s, 4);
}

/** Petalas: cada uma percorre um trecho com o vento em n voltas inteiras do laco. */
function createPetals(rng) {
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide, emissive: new THREE.Color(COLORS.petal), emissiveIntensity: 0.25 });
  const inst = new THREE.InstancedMesh(petalGeometry(), material, PETALS);
  inst.castShadow = false;
  const tint = new THREE.Color();
  const data = [];
  for (let i = 0; i < PETALS; i++) {
    tint.set(COLORS.blossom[i % COLORS.blossom.length]);
    inst.setColorAt(i, tint);
    data.push({
      n: rng() < 0.55 ? 1 : 2,
      phase: rng(),
      x0: -6.2 + rng() * 8.5,
      z0: -5.2 + rng() * 9.0,
      y0: 1.4 + rng() * 2.4,
      drift: 3.6 + rng() * 2.2,
      fall: 1.8 + rng() * 1.6,
      sway: 1 + Math.floor(rng() * 3),
      spinA: 2 + Math.floor(rng() * 4),
      spinB: 1 + Math.floor(rng() * 3),
      a: rng() * 6.28,
      b: rng() * 6.28,
    });
  }
  inst.instanceColor.needsUpdate = true;
  return { inst, data, dummy: new THREE.Object3D() };
}

/** Altura do chao sob a petala (grama, agua ou nada fora da base). */
function floorAt(x, z) {
  if (Math.abs(x) > BASE_HALF || Math.abs(z) > BASE_HALF) return -Infinity;
  return Math.abs(z) < RIVER.halfWidth ? RIVER.surface + 0.015 : 0.02;
}

function updatePetals(petals, t) {
  const { inst, data, dummy } = petals;
  data.forEach((p, i) => {
    const u = ramp(t, p.n, p.phase);
    const swing = Math.sin(cycles(t, p.sway) + p.a);
    const x = p.x0 + p.drift * u + 0.3 * swing;
    const z = p.z0 + 0.9 * u + 0.2 * Math.cos(cycles(t, p.sway) + p.b);
    const floor = floorAt(x, z);
    const yFree = p.y0 - p.fall * u + 0.12 * swing;
    const landed = yFree <= floor;
    dummy.position.set(x, landed ? floor : yFree, z);
    if (landed) dummy.rotation.set(-Math.PI / 2, 0, p.a);
    else dummy.rotation.set(cycles(t, p.spinA) + p.a, cycles(t, p.spinB) + p.b, p.a);
    // Nasce e some encolhendo (envelope em u): nenhuma petala "pisca" na emenda.
    const env = Math.min(1, u / 0.08, (1 - u) / 0.12);
    dummy.scale.setScalar(1.9 * Math.max(0, env));
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
}

/** Vaga-lumes: nucleo claro e halo aditivo, orbitando devagar e piscando. */
function createFireflies(rng) {
  const group = new THREE.Group();
  const core = new THREE.SphereGeometry(0.028, 8, 6);
  const halo = new THREE.SphereGeometry(0.09, 10, 8);
  const flies = [];
  const homes = [[2.35, -2.0], [0.45, -2.1], [-3.6, -2.0], [3.7, 2.4], [-3.7, 3.4], [1.3, 3.9], [-2.3, 3.0], [-0.6, -1.5]];
  for (let i = 0; i < FIREFLIES; i++) {
    const [hx, hz] = homes[i % homes.length];
    const haloMat = new THREE.MeshBasicMaterial({ color: COLORS.firefly, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(core, new THREE.MeshBasicMaterial({ color: COLORS.firefly })));
    g.add(new THREE.Mesh(halo, haloMat));
    group.add(g);
    flies.push({ g, haloMat, hx: hx + (rng() - 0.5) * 0.9, hz: hz + (rng() - 0.5) * 0.9, hy: 0.6 + rng() * 1.2, k: 2 + Math.floor(rng() * 4), a: rng() * 6.28, b: rng() * 6.28 });
  }
  return { group, flies };
}

function updateFireflies(ff, t) {
  for (const f of ff.flies) {
    const o = cycles(t, 1) + f.a;
    f.g.position.set(f.hx + 0.3 * Math.sin(o), f.hy + 0.15 * Math.sin(cycles(t, 2) + f.b), f.hz + 0.3 * Math.cos(o));
    const blink = Math.pow(Math.max(0, Math.sin(cycles(t, f.k) + f.b)), 2);
    f.g.scale.setScalar(0.35 + 0.85 * blink);
    f.haloMat.opacity = 0.12 + 0.35 * blink;
  }
}

/** Barquinho a remo ancorado no rio, balancando. */
function createBoat() {
  const group = new THREE.Group();
  // Casco: meia esfera de baixo achatada (aberta em cima, interior visivel).
  const hull = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  hull.scale(0.4, 0.16, 0.17);
  group.add(mesh(hull, new THREE.MeshStandardMaterial({ color: COLORS.boat, roughness: 0.8, flatShading: true, side: THREE.DoubleSide }), 0, 0.1, 0));
  const rim = new THREE.TorusGeometry(1, 0.06, 4, 20);
  rim.rotateX(Math.PI / 2);
  rim.scale(0.4, 1, 0.17);
  group.add(mesh(rim, new THREE.MeshStandardMaterial({ color: COLORS.train.trim, roughness: 0.8 }), 0, 0.1, 0));
  group.add(mesh(new THREE.BoxGeometry(0.05, 0.025, 0.3), new THREE.MeshStandardMaterial({ color: COLORS.wood, roughness: 0.9 }), 0, 0.07, 0));
  group.position.set(3.3, RIVER.surface, 0.25);
  group.rotation.y = 0.25;
  return group;
}

function updateBoat(boat, t) {
  boat.position.y = RIVER.surface - 0.03 + 0.02 * Math.sin(cycles(t, 4));
  boat.rotation.z = 0.06 * Math.sin(cycles(t, 4) + 1.1);
  boat.rotation.x = 0.04 * Math.sin(cycles(t, 3));
}

export function createMotion(rng, chimneyTop) {
  const train = createTrain();
  const smoke = createSmoke(chimneyTop, rng);
  const petals = createPetals(rng);
  const fireflies = createFireflies(rng);
  const boat = createBoat();
  const group = new THREE.Group();
  group.add(train.group, smoke.group, petals.inst, fireflies.group, boat);
  return { group, train, smoke, petals, fireflies, boat };
}

export function updateMotion(motion, t) {
  updateTrain(motion.train, t);
  updateSmoke(motion.smoke, t);
  updatePetals(motion.petals, t);
  updateFireflies(motion.fireflies, t);
  updateBoat(motion.boat, t);
}
