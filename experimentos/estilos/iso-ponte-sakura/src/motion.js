/**
 * Tudo o que se move no diorama, sempre em funcao periodica de t/DURACAO:
 * trem de tres vagoes que sai do tunel, cruza a ponte, freia ate a estacao,
 * espera e volta de re ao tunel; fumaca continua da chamine; petalas de
 * cerejeira que caem, pousam e ficam (ou descem o rio); vaga-lumes piscando
 * na sombra; e o barquinho balancando com aneis de ondinha.
 *
 * Fluxo de dados: scene.js chama `createMotion(rng, chimneyTop)` uma vez e
 * `updateMotion(motion, t)` a cada quadro. Cada elemento le so `cycles(t, n)`
 * ou `ramp(t, n, fase)` com n inteiro, entao o quadro de t = DURACAO e igual
 * ao de t = 0 (laco perfeito).
 *
 * Trem: vaivem ao longo de z (x = TRACK_X) com perfil de onda triangular
 * suavizada (smoothstep) sobre `ramp(t, TRAIN_PASSES)`: escondido no tunel ->
 * ida com aceleracao e frenagem -> parado ao lado da estacao (~1 s) -> volta
 * de re -> escondido. O trem nunca passa do para-choque, entao nao ha corte na
 * face da frente; so um plano de recorte esconde o que esta dentro do tunel
 * (z < TUNNEL_Z), e a emenda do laco acontece com o trem inteiro la dentro.
 *
 * Petalas: a trajetoria de cada uma e funcao so da sua fase u; o ponto de
 * pouso e calculado uma vez na criacao contra `floorAt` (grama, agua, ponte,
 * estacao, morro e telhado do chale, medidas de config.js). Depois de pousar a
 * petala fica parada; so sobre o rio ela desce com a correnteza e some antes
 * da face cortada. Petala que nao pousaria dentro da base e sorteada de novo.
 */

import * as THREE from 'three';
import { BASE_HALF, BRIDGE_HALF, CHALET, COLORS, HILL, RIVER, STATION, TRACK_X, TRAIN_PASSES, TUNNEL_Z, cycles, ramp } from './config.js';
import { mesh, softDiscTexture } from './kit.js';

const CAR_LEN = 0.92;
const CAR_GAP = 0.1;
/** Frente do trem com ele inteiro dentro do tunel (atras do plano de recorte, com folga do engate). */
const TRAIN_HIDDEN = TUNNEL_Z - CAR_LEN / 2 - 0.12;
/** Frente do trem parado com o vagao do meio no centro da plataforma da estacao. */
const TRAIN_STOP = (STATION.z0 + STATION.z1) / 2 + CAR_LEN + CAR_GAP;
/** Fracoes de cada passagem: sai do tunel, chega na estacao, parte de re, entra no tunel. */
const TRAIN_SCHEDULE = { leave: 0.03, arrive: 0.45, depart: 0.55, back: 0.97 };
const WHEEL_R = 0.08;
const SMOKE_PUFFS = 40;
const SMOKE_CYCLES = 6;
const SMOKE_PEAK_OPACITY = 0.35;
const PETALS = 120;
/** Ultima fase em que a petala pode pousar (ela fica visivel no chao pelo menos o resto). */
const PETAL_LAND_BY = 0.8;
const PETAL_SAMPLES = 400;
/** Deslocamento em x de uma petala sobre o rio entre o pouso e o fim do seu ciclo, por unidade de fase. */
const RIVER_CURRENT = 2.2;
const FIREFLIES = 16;
const RIPPLES = 2;
/** Material do trem com recorte na boca do tunel (sombra recortada tambem). */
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
  // So o tunel recorta: mantem z > TUNNEL_Z + 0.015 (o trem nunca chega a face da frente).
  const clip = [new THREE.Plane(new THREE.Vector3(0, 0, 1), -(TUNNEL_Z + 0.015))];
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

function smoothstep(x) {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
}

/** Onda triangular suavizada em [0,1]: 0 no tunel, 1 na estacao (igual em u=0 e u->1). */
function trainProfile(u) {
  const { leave, arrive, depart, back } = TRAIN_SCHEDULE;
  if (u < arrive) return smoothstep((u - leave) / (arrive - leave));
  if (u < depart) return 1;
  return 1 - smoothstep((u - depart) / (back - depart));
}

function updateTrain(train, t) {
  const head = TRAIN_HIDDEN + (TRAIN_STOP - TRAIN_HIDDEN) * trainProfile(ramp(t, TRAIN_PASSES));
  train.group.position.z = head;
  train.group.position.y = 0.006 * Math.sin(head * 40); // trepidacao minima de brinquedo (some parado)
  for (const w of train.wheels) w.rotation.x = head / WHEEL_R;
}

/**
 * Fumaca: ~40 discos esfumados voltados a camera, bem sobrepostos (fio continuo),
 * nascendo na chamine, subindo com o vento (+x) e alargando mais do que crescem
 * em altura. O balanco lateral depende do instante de emissao, entao a coluna
 * inteira ondula como um fio, e nao bolinha por bolinha.
 */
function createSmoke(origin, rng) {
  const puffs = [];
  const group = new THREE.Group();
  for (let i = 0; i < SMOKE_PUFFS; i++) {
    const material = new THREE.SpriteMaterial({ map: softDiscTexture(), color: COLORS.smoke, transparent: true, depthWrite: false, opacity: 0 });
    const sprite = new THREE.Sprite(material);
    group.add(sprite);
    puffs.push({ sprite, phase: i / SMOKE_PUFFS, side: rng() - 0.5 });
  }
  return { group, puffs, origin };
}

function updateSmoke(smoke, t) {
  for (const p of smoke.puffs) {
    const u = ramp(t, SMOKE_CYCLES, p.phase);
    // Fase de emissao: cycles(t - idade, 2) com idade = u * DURACAO / SMOKE_CYCLES (ciclos inteiros).
    const emitted = cycles(t, 2) - (2 * Math.PI * 2 * u) / SMOKE_CYCLES;
    const sway = 0.16 * u * Math.sin(emitted);
    const x = smoke.origin.x + 0.8 * u * u + sway;
    const z = smoke.origin.z - 0.35 * u - sway * 0.5 + 0.06 * p.side * u;
    p.sprite.position.set(x, smoke.origin.y + 2.2 * u, z);
    p.sprite.scale.set(0.22 + 0.85 * u, 0.2 + 0.45 * u, 1);
    p.sprite.material.opacity = SMOKE_PEAK_OPACITY * Math.min(1, u / 0.08) * Math.pow(1 - u, 0.85);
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

/** Altura do telhado em prisma do chale (cumeeira ao longo de z), ou -Infinity fora dele. */
function roofAt(x, z) {
  const halfW = (CHALET.w + CHALET.roofOverW) / 2;
  const dx = Math.abs(x - CHALET.x);
  if (dx > halfW || Math.abs(z - CHALET.z) > (CHALET.d + CHALET.roofOverD) / 2) return -Infinity;
  return CHALET.plinth + CHALET.h + CHALET.roofH * (1 - dx / halfW);
}

/** Altura do lombo do morro do tunel, ou -Infinity fora dele. */
function hillAt(x, z) {
  const dx = x - TRACK_X;
  if (z > TUNNEL_Z || Math.abs(dx) >= HILL.radius) return -Infinity;
  return HILL.centerY + Math.sqrt(HILL.radius * HILL.radius - dx * dx);
}

/** Superficie onde a petala pousa: grama, agua, ponte, estacao, morro e telhado; -Infinity fora da base. */
function floorAt(x, z) {
  if (Math.abs(x) > BASE_HALF || Math.abs(z) > BASE_HALF) return -Infinity;
  const onBridge = Math.abs(x - TRACK_X) < 0.5 && Math.abs(z) < BRIDGE_HALF;
  const onStation = x > STATION.x0 && x < STATION.x1 && z > STATION.z0 && z < STATION.z1;
  let y = Math.abs(z) < RIVER.halfWidth && !onBridge ? RIVER.surface : 0;
  if (onStation) y = STATION.height;
  return Math.max(y, hillAt(x, z), roofAt(x, z)) + 0.015;
}

/** Posicao no ar da petala na fase u (so depende de u: o ponto de pouso pode ser pre-calculado). */
function petalFlight(p, u) {
  const swing = Math.sin(2 * Math.PI * p.sway * u + p.a);
  return {
    x: p.x0 + p.drift * u + 0.3 * swing,
    y: p.y0 - p.fall * u + 0.12 * swing,
    z: p.z0 + 0.9 * u + 0.2 * Math.cos(2 * Math.PI * p.sway * u + p.b),
  };
}

/** Primeira fase em que a petala toca o chao dentro da base, ou null (petala descartada). */
function findLanding(p) {
  for (let k = 1; k <= PETAL_SAMPLES * PETAL_LAND_BY; k++) {
    const u = k / PETAL_SAMPLES;
    const f = petalFlight(p, u);
    const floor = floorAt(f.x, f.z);
    if (f.y <= floor) return Number.isFinite(floor) ? { u, x: f.x, y: floor, z: f.z, river: floor < 0 } : null;
  }
  return null;
}

/** Sorteia uma petala que comece perto da base e pouse dentro dela (tenta de novo ate achar). */
function samplePetal(rng) {
  for (let tries = 0; tries < 200; tries++) {
    const p = {
      n: rng() < 0.55 ? 1 : 2,
      phase: rng(),
      x0: -5.6 + rng() * 8.0,
      z0: -5.0 + rng() * 8.6,
      y0: 1.4 + rng() * 2.4,
      drift: 2.4 + rng() * 2.0,
      fall: 2.4 + rng() * 1.6,
      sway: 1 + Math.floor(rng() * 3),
      spinA: 2 + Math.floor(rng() * 4),
      spinB: 1 + Math.floor(rng() * 3),
      a: rng() * 6.28,
      b: rng() * 6.28,
    };
    p.land = findLanding(p);
    if (p.land) return p;
  }
  throw new Error('petala sem ponto de pouso na base (revise os limites do sorteio)');
}

/** Petalas: cada uma cai com o vento, pousa e fica, em n voltas inteiras do laco. */
function createPetals(rng) {
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide, emissive: new THREE.Color(COLORS.petal), emissiveIntensity: 0.25 });
  const inst = new THREE.InstancedMesh(petalGeometry(), material, PETALS);
  inst.castShadow = false;
  const tint = new THREE.Color();
  const data = [];
  for (let i = 0; i < PETALS; i++) {
    tint.set(COLORS.blossom[i % COLORS.blossom.length]);
    inst.setColorAt(i, tint);
    data.push(samplePetal(rng));
  }
  inst.instanceColor.needsUpdate = true;
  return { inst, data, dummy: new THREE.Object3D() };
}

function updatePetals(petals, t) {
  const { inst, data, dummy } = petals;
  data.forEach((p, i) => {
    const u = ramp(t, p.n, p.phase);
    // Nasce e some encolhendo (envelope em u): nenhuma petala "pisca" na emenda.
    let env = Math.min(1, u / 0.08, (1 - u) / 0.12);
    if (u < p.land.u) {
      const f = petalFlight(p, u);
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(cycles(t, p.spinA) + p.a, cycles(t, p.spinB) + p.b, p.a);
    } else {
      // Pousada: x/z congelados no ponto de pouso; so no rio desce com a correnteza.
      const x = p.land.river ? p.land.x + RIVER_CURRENT * (u - p.land.u) : p.land.x;
      if (p.land.river) env = Math.min(env, (BASE_HALF - 0.1 - x) / 0.35);
      dummy.position.set(x, p.land.y, p.land.z);
      dummy.rotation.set(-Math.PI / 2, 0, p.a);
    }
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
  // Halo grande o bastante para ler de dia; as casas ficam na sombra (sob cerejeiras, boca do tunel).
  const halo = new THREE.SphereGeometry(0.16, 12, 8);
  const flies = [];
  const homes = [[2.35, -2.0], [0.45, -2.1], [-3.6, -2.0], [3.7, 2.4], [-3.7, 3.4], [1.3, 3.9], [TRACK_X + 0.85, TUNNEL_Z + 0.5], [TRACK_X - 0.9, TUNNEL_Z + 0.6]];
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
    f.haloMat.opacity = 0.1 + 0.42 * blink;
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

/** Aneis de ondinha em volta do barco: abrem e somem em ciclos inteiros, defasados. */
function createRipples(boat) {
  const geo = new THREE.RingGeometry(0.9, 1, 40);
  geo.rotateX(-Math.PI / 2);
  return Array.from({ length: RIPPLES }, (_, i) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(boat.position.x, RIVER.surface + 0.004, boat.position.z);
    m.rotation.y = boat.rotation.y;
    return { m, phase: i / RIPPLES };
  });
}

function updateRipples(ripples, t) {
  for (const r of ripples) {
    const u = ramp(t, 4, r.phase);
    const s = 0.35 + 0.45 * u;
    r.m.scale.set(s * 1.5, 1, s);
    r.m.material.opacity = 0.55 * Math.min(1, u / 0.15) * (1 - u);
  }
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
  const ripples = createRipples(boat);
  const group = new THREE.Group();
  group.add(train.group, smoke.group, petals.inst, fireflies.group, boat, ...ripples.map((r) => r.m));
  return { group, train, smoke, petals, fireflies, boat, ripples };
}

export function updateMotion(motion, t) {
  updateTrain(motion.train, t);
  updateSmoke(motion.smoke, t);
  updatePetals(motion.petals, t);
  updateFireflies(motion.fireflies, t);
  updateBoat(motion.boat, t);
  updateRipples(motion.ripples, t);
}
