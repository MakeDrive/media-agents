/**
 * Chale de fantasia da Ilha Flutuante: base de pedra, paredes creme, telhado
 * de duas aguas coral com beiral, porta de madeira, janelas acesas (brilho
 * quente), floreiras, lampiao e chamine com fumaca em bolinhas fofas.
 *
 * Fluxo de dados: scene.js chama `createCottage(pos, rotY)`; o modulo devolve
 * { group, smoke }. `group` e o chale ja posicionado no espaco da ilha;
 * `smoke` e um grupo separado (tambem no espaco da ilha, a partir do topo da
 * chamine) cujo `update(t)` sobe, cresce e apaga cada bolinha. Cada bolinha
 * segue `ramp(t, ciclos, fase)`, entao a fumaca fecha o laco sem salto.
 * `lamp` expoe o material do lampiao para o modo de episodio apaga-lo; as
 * janelas usam o vidro compartilhado `windowGlowMaterial()` (materials.js).
 */

import * as THREE from 'three';
import { COLORS, ramp, cycles } from './config.js';
import { WINDOW_GLOW_OPTS, roundedBox, toyMaterial, windowGlowMaterial, withShadow } from './materials.js';

const WALL_W = 1.6;
const WALL_H = 1.1;
const WALL_D = 1.35;
const BASE_H = 0.25;
const GABLE_H = 0.78;
/** Brilho do lampiao da porta (o modo de episodio o apaga junto com as janelas). */
const LAMP_GLOW = 1.2;
const SMOKE_PUFFS = 9;
const SMOKE_CYCLES = 6; // cada bolinha vive DURATION/6 s (rampa longa: a coluna fica comprida)
const SMOKE_RISE = 2.8;
/** Lilas-cinza quente: contrasta com o ceu claro e o brilho do sol (fumaca branca sumia nele). */
const SMOKE_COLOR = 0xe2d6e6;
const SMOKE_SHADE = 0x6f6280;
/** Vento da fumaca no espaco da ilha (aponta para a direita da tela). */
const SMOKE_WIND = new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(0.8);

/** Janela acesa com moldura de madeira em cruz, voltada para +z local. */
function windowPane(w, h) {
  const g = new THREE.Group();
  g.add(roundedBox(w + 0.08, h + 0.08, 0.05, 0.02, COLORS.woodDark));
  const glass = roundedBox(w, h, 0.07, 0.02, COLORS.windowGlow, WINDOW_GLOW_OPTS);
  g.add(glass);
  const barV = roundedBox(0.035, h, 0.09, 0.01, COLORS.woodDark);
  const barH = roundedBox(w, 0.035, 0.09, 0.01, COLORS.woodDark);
  g.add(barV, barH);
  return g;
}

/** Telhado de duas aguas (cumeeira ao longo de z), com a empena triangular em creme. */
function roof() {
  const g = new THREE.Group();
  const half = WALL_W / 2;
  const tri = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, GABLE_H)]);
  const gableGeo = new THREE.ExtrudeGeometry(tri, { depth: WALL_D - 0.06, bevelEnabled: false });
  gableGeo.translate(0, 0, -(WALL_D - 0.06) / 2);
  g.add(new THREE.Mesh(gableGeo, toyMaterial(COLORS.wall)));
  const slope = Math.atan2(GABLE_H, half);
  const len = Math.hypot(half, GABLE_H) + 0.28;
  for (const side of [-1, 1]) {
    const slab = roundedBox(len, 0.16, WALL_D + 0.4, 0.07, side < 0 ? COLORS.roof : COLORS.roofDark);
    const nx = side * Math.sin(slope);
    const ny = Math.cos(slope);
    slab.position.set(side * (half / 2) + nx * 0.06 + side * 0.06, GABLE_H / 2 + ny * 0.06, 0);
    slab.rotation.z = -side * slope;
    g.add(slab);
  }
  // Janelinha redonda na empena da frente.
  const round = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 20), windowGlowMaterial());
  round.rotation.x = Math.PI / 2;
  round.position.set(0, 0.3, WALL_D / 2 - 0.02);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 24), toyMaterial(COLORS.woodDark));
  ring.position.copy(round.position);
  g.add(round, ring);
  return g;
}

/** Floreira de janela com bolinhas de flor. */
function flowerBox(colors) {
  const g = new THREE.Group();
  g.add(roundedBox(0.42, 0.1, 0.12, 0.03, COLORS.woodDark));
  colors.forEach((c, i) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), toyMaterial(c));
    f.position.set(-0.15 + i * 0.1, 0.08, 0);
    g.add(f);
  });
  return g;
}

/** Bolinhas de fumaca: cada uma com material proprio para controlar a opacidade. */
function createSmoke(origin) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const puffs = [];
  for (let i = 0; i < SMOKE_PUFFS; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: SMOKE_COLOR, roughness: 1, transparent: true, depthWrite: false, emissive: SMOKE_SHADE, emissiveIntensity: 0.2 });
    const m = new THREE.Mesh(geo, mat);
    group.add(m);
    puffs.push({ m, phase: i / SMOKE_PUFFS });
  }
  group.update = (t) => {
    for (const p of puffs) {
      const k = ramp(t, SMOKE_CYCLES, p.phase);
      const wobble = 0.08 * Math.sin(cycles(t, 2) + p.phase * 12);
      p.m.position.set(SMOKE_WIND.x * k * k + wobble, SMOKE_RISE * k, SMOKE_WIND.z * k * k - wobble);
      p.m.scale.setScalar(0.14 + 0.46 * k);
      // Nasce e some com opacidade zero: a troca de fase no laco nao aparece.
      p.m.material.opacity = 0.95 * THREE.MathUtils.smoothstep(k, 0, 0.1) * (1 - THREE.MathUtils.smoothstep(k, 0.55, 1));
    }
  };
  return group;
}

/** Chale posicionado no espaco da ilha; a porta fica no +z local (virar com rotY). */
export function createCottage(position, rotY) {
  const g = new THREE.Group();
  const base = roundedBox(WALL_W + 0.2, BASE_H, WALL_D + 0.2, 0.08, COLORS.stone);
  base.position.y = BASE_H / 2;
  const walls = roundedBox(WALL_W, WALL_H, WALL_D, 0.08, COLORS.wall);
  walls.position.y = BASE_H + WALL_H / 2;
  const r = roof();
  r.position.y = BASE_H + WALL_H;
  g.add(base, walls, r);

  const front = WALL_D / 2 + 0.01;
  const door = roundedBox(0.38, 0.64, 0.08, 0.05, COLORS.woodDark);
  door.position.set(0, BASE_H + 0.32, front);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), toyMaterial(0xffd36b, { emissive: 0xffb84a, emissiveIntensity: 0.4 }));
  knob.position.set(0.11, BASE_H + 0.32, front + 0.05);
  g.add(door, knob);
  for (const x of [-0.5, 0.5]) {
    const w = windowPane(0.3, 0.3);
    w.position.set(x, BASE_H + 0.66, front);
    const fb = flowerBox([0xff8fb3, 0xffd75e, 0xc9a0ff, 0xff8fb3]);
    fb.position.set(x, BASE_H + 0.43, front + 0.06);
    g.add(w, fb);
  }
  const side = windowPane(0.34, 0.3);
  side.rotation.y = Math.PI / 2;
  side.position.set(WALL_W / 2 + 0.01, BASE_H + 0.66, 0.05);
  g.add(side);

  const chimney = roundedBox(0.32, 0.95, 0.32, 0.06, COLORS.stone);
  chimney.position.set(-0.42, BASE_H + WALL_H + 0.72, -0.3);
  const cap = roundedBox(0.42, 0.1, 0.42, 0.04, 0x9c8f8a);
  cap.position.set(-0.42, BASE_H + WALL_H + 1.22, -0.3);
  g.add(chimney, cap);

  // Lampiao ao lado da porta (brilho quente).
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.75, 8), toyMaterial(COLORS.woodDark));
  pole.position.set(0.62, 0.375, front + 0.35);
  const lampMaterial = toyMaterial(0xffe1a0, { emissive: 0xffc35a, emissiveIntensity: LAMP_GLOW });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), lampMaterial);
  lamp.position.set(0.62, 0.8, front + 0.35);
  g.add(pole, lamp);

  g.position.copy(position);
  g.rotation.y = rotY;
  withShadow(g);
  g.updateMatrixWorld(true);
  const chimneyTop = g.localToWorld(new THREE.Vector3(-0.42, BASE_H + WALL_H + 1.3, -0.3));
  return { group: g, smoke: createSmoke(chimneyTop), lamp: { material: lampMaterial, glow: LAMP_GLOW } };
}
