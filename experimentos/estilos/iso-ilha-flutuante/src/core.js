/**
 * Nucleo da ilha e o equipamento do moinho no modo de episodio ("Incident
 * Island"): cristal pulsante no bico do telhado do moinho (com halo e luz
 * propria), escada na lateral da torre, sacada em arco sob o telhado, escudo de
 * protecao que o Cuidador instala e faiscas douradas do conserto.
 *
 * Fluxo de dados: director.js chama `createCoreRig(pos, rotY)` com a mesma
 * posicao/rotacao do moinho (scene.js), entao tudo aqui fica no espaco LOCAL do
 * moinho (+z para a frente das pas). `towerPoint(r, phiDeg, y)` converte um
 * ponto local (raio, angulo a partir de +x em direcao a +z, altura) para o
 * espaco da ilha e e a fonte dos pontos do Cuidador na escada e na sacada. A
 * cada quadro o diretor chama `update(state, tau, carryFrom)` com o estado de
 * episodes.js: nivel/vermelho do Nucleo, escudo, faiscas.
 *
 * Leitura de estado no celular: azul estavel (nivel 1, respiracao lenta),
 * vermelho piscando (no maximo 1,4 Hz), apagado (cristal escuro, sem halo) e
 * azul forte (cristal mais claro e halo maior). Nada aqui pisca mais rapido.
 */

import * as THREE from 'three';
import { RENDER_H } from './config.js';
import { roundedBox, softDotTexture, toyMaterial, withShadow } from './materials.js';
import { CAP_TOP_Y, TOWER_H, TOWER_R_BASE, TOWER_R_TOP } from './windmill.js';
import { createPointCloud } from './particles.js';

/** Angulos (graus, de +x para +z no espaco do moinho) da escada e do ponto de trabalho. */
export const LADDER_PHI = 18;
export const BALCONY_WORK_PHI = 2;
/** Altura do piso da sacada (logo abaixo da base do telhado). */
export const BALCONY_Y = TOWER_H - 0.08;
const BALCONY_INNER = 0.36;
const BALCONY_OUTER = 1.05;
// Arco da sacada: termina antes de z=0,6 local para nao cruzar o disco das pas (z=0,66).
const BALCONY_PHI_MIN = -80;
const BALCONY_PHI_MAX = 30;
const LADDER_OFFSET = 0.05;
const RUNG_STEP = 0.22;

const CRYSTAL_Y = CAP_TOP_Y + 0.42;
const CRYSTAL_R = 0.23;
const CRYSTAL_STRETCH = 1.55;
const CORE_BLUE = new THREE.Color(0x3aa2ff);
const CORE_STRONG = new THREE.Color(0x7fe4ff);
const CORE_RED = new THREE.Color(0xff3434);
const CORE_OFF = new THREE.Color(0x3b3d55);
const HALO_BASE = 1.5;
const PX = RENDER_H / 960;

/** Ponto local do moinho (raio, angulo em graus, altura) convertido para o espaco da ilha. */
export function makeTowerPoint(position, rotY) {
  return (r, phiDeg, y) => {
    const phi = THREE.MathUtils.degToRad(phiDeg);
    return new THREE.Vector3(r * Math.cos(phi), y, r * Math.sin(phi)).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(position);
  };
}

/** Raio da torre conica na altura y. */
export function towerRadiusAt(y) {
  return TOWER_R_BASE - ((TOWER_R_BASE - TOWER_R_TOP) * Math.min(TOWER_H, Math.max(0, y))) / TOWER_H;
}

/** Barra cilindrica entre dois pontos (trilhos e degraus). */
function bar(a, b, radius, color) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), toyMaterial(color));
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

/** Escada encostada na torre, seguindo a inclinacao do cone. */
function ladder() {
  const g = new THREE.Group();
  const phi = THREE.MathUtils.degToRad(LADDER_PHI);
  const radial = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi));
  const side = new THREE.Vector3(-radial.z, 0, radial.x);
  const at = (y, s) => radial.clone().multiplyScalar(towerRadiusAt(y) + LADDER_OFFSET).setY(y).addScaledVector(side, s);
  const top = BALCONY_Y + 0.05;
  for (const s of [-0.13, 0.13]) g.add(bar(at(0, s), at(top, s), 0.025, 0x6e4630));
  for (let y = RUNG_STEP; y < top - 0.05; y += RUNG_STEP) g.add(bar(at(y, -0.13), at(y, 0.13), 0.018, 0x8d5a3a));
  return g;
}

/** Sacada em arco (piso + mureta de postes) presa sob o telhado do moinho. */
function balcony() {
  const g = new THREE.Group();
  const a0 = THREE.MathUtils.degToRad(BALCONY_PHI_MIN);
  const a1 = THREE.MathUtils.degToRad(BALCONY_PHI_MAX);
  // Shape no plano XY; depois de rotateX(-90 graus), y vira -z: por isso o sinal trocado.
  const shape = new THREE.Shape();
  shape.absarc(0, 0, BALCONY_OUTER, -a0, -a1, true);
  shape.absarc(0, 0, BALCONY_INNER, -a1, -a0, false);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, BALCONY_Y - 0.07, 0);
  g.add(new THREE.Mesh(geo, toyMaterial(0x9a6442)));
  const posts = 6;
  let prev = null;
  for (let i = 0; i <= posts; i++) {
    const phi = a0 + ((a1 - a0) * i) / posts;
    const base = new THREE.Vector3(Math.cos(phi) * (BALCONY_OUTER - 0.05), BALCONY_Y, Math.sin(phi) * (BALCONY_OUTER - 0.05));
    const tip = base.clone().setY(BALCONY_Y + 0.26);
    g.add(bar(base, tip, 0.022, 0x6e4630));
    if (prev) g.add(bar(prev, tip, 0.02, 0x6e4630));
    prev = tip;
  }
  return g;
}

/** Escudo de protecao: placa azul com borda dourada e losango claro no centro (sem texto). */
function shieldMesh() {
  const g = new THREE.Group();
  const outline = (s) => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.15 * s, 0.17 * s);
    sh.lineTo(0.15 * s, 0.17 * s);
    sh.quadraticCurveTo(0.16 * s, -0.04 * s, 0, -0.2 * s);
    sh.quadraticCurveTo(-0.16 * s, -0.04 * s, -0.15 * s, 0.17 * s);
    return sh;
  };
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(1.18), { depth: 0.04, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xffc94a, emissive: 0xb07a10, emissiveIntensity: 0.4, roughness: 0.6 }));
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(1), { depth: 0.06, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x3f7cf0, emissive: 0x2a63e0, emissiveIntensity: 0.35, roughness: 0.7 }));
  plate.position.z = 0.005;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: 0xdff6ff, emissive: 0x9fe6ff, emissiveIntensity: 0.6, roughness: 0.4 }));
  gem.position.set(0, 0.0, 0.075);
  gem.scale.set(1, 1.3, 0.5);
  g.add(rim, plate, gem);
  withShadow(g);
  g.userData.materials = [rim.material, plate.material, gem.material];
  return g;
}

/** Halo aditivo (sprite macio) com material proprio. */
function haloSprite() {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: CORE_BLUE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.renderOrder = 2;
  return s;
}

/** Equipamento completo; `update(state, tau, carryFrom)` aplica o estado da historia. */
export function createCoreRig(position, rotY) {
  const group = new THREE.Group();
  group.position.copy(position);
  group.rotation.y = rotY;
  const towerPoint = makeTowerPoint(position, rotY);

  // Suporte de latao no bico do telhado + cristal facetado.
  const mount = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.14, 12), toyMaterial(0xd9a441, { roughness: 0.5 }));
  collar.position.y = CAP_TOP_Y + 0.02;
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 8, 20), toyMaterial(0xd9a441, { roughness: 0.5 }));
  cradle.rotation.x = Math.PI / 2;
  cradle.position.y = CAP_TOP_Y + 0.12;
  mount.add(collar, cradle);
  const crystalMat = new THREE.MeshStandardMaterial({ color: CORE_BLUE, emissive: CORE_BLUE, emissiveIntensity: 1, roughness: 0.25, flatShading: true });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(CRYSTAL_R, 0), crystalMat);
  crystal.scale.set(1, CRYSTAL_STRETCH, 1);
  crystal.position.y = CRYSTAL_Y;
  const halo = haloSprite();
  halo.position.y = CRYSTAL_Y;
  const ring = haloSprite(); // onda do reacendimento
  ring.position.y = CRYSTAL_Y;
  const light = new THREE.PointLight(CORE_BLUE, 0, 4.5, 2);
  light.position.set(0, CRYSTAL_Y, 0.25);
  group.add(withShadow(mount), crystal, halo, ring, light, withShadow(ladder()), withShadow(balcony()));

  // Escudo: montado ao lado do cristal, voltado para a frente (+z local).
  const shield = shieldMesh();
  const shieldMount = new THREE.Vector3(0.34, CRYSTAL_Y - 0.12, 0.12);
  const shieldBracket = roundedBox(0.08, 0.05, 0.05, 0.015, 0xd9a441);
  shieldBracket.position.set(0.24, CRYSTAL_Y - 0.12, 0.06);
  shield.visible = false;
  shieldBracket.visible = false;
  group.add(shield, shieldBracket);

  // Faiscas douradas do conserto, em volta do cristal.
  const SPARKS = 26;
  const sparks = createPointCloud(SPARKS, { additive: true, softness: 0.55 });
  const sparkSeeds = Array.from({ length: SPARKS }, (_, i) => ({ a: i * 2.39996, ph: (i * 0.618) % 1, sp: 0.6 + (i % 5) * 0.12 }));
  const sparkColor = new THREE.Color(0xffd77a);
  sparks.points.position.y = CRYSTAL_Y;
  group.add(sparks.points);

  const tmpColor = new THREE.Color();
  const toLocal = new THREE.Matrix4();

  /** Cor do cristal para o estado: azul -> azul forte, misturado com vermelho e apagado. */
  function coreColor(core, out) {
    const strong = THREE.MathUtils.clamp(core.level - 1, 0, 1);
    out.copy(CORE_BLUE).lerp(CORE_STRONG, strong).lerp(CORE_RED, core.red);
    return out;
  }

  function update(state, tau, carryFrom) {
    const { core } = state;
    // Respiracao lenta (periodo 2 s, divide 72 s: laco exato).
    const breath = 1 + 0.1 * Math.sin(Math.PI * tau);
    const level = core.level * (core.red > 0.01 ? 1 : breath);
    const lit = THREE.MathUtils.clamp(level, 0, 1);
    coreColor(core, tmpColor);
    crystalMat.color.copy(CORE_OFF).lerp(tmpColor, lit);
    crystalMat.emissive.copy(tmpColor);
    crystalMat.emissiveIntensity = 1.25 * level;
    const haloSize = HALO_BASE * (0.75 + 0.45 * level + 0.25 * core.red);
    halo.scale.setScalar(haloSize);
    halo.material.color.copy(tmpColor);
    halo.material.opacity = 0.75 * Math.min(1.4, level);
    ring.material.color.copy(CORE_STRONG);
    ring.scale.setScalar(HALO_BASE * (1 + 3 * core.burst));
    ring.material.opacity = 0.6 * Math.sin(Math.PI * core.burst);
    light.color.copy(tmpColor);
    light.intensity = 3.2 * level;
    crystal.rotation.y = 0.25 * tau; // gira devagar: facetas cintilam sem piscar

    // Faiscas: sobem e somem com opacidade zero nas pontas.
    sparkSeeds.forEach((s, i) => {
      const p = (tau * s.sp * 1.7 + s.ph) % 1;
      const r = 0.2 + 0.45 * p;
      sparks.pos.set([Math.cos(s.a + p) * r + 0.25, (p - 0.4) * 0.6, Math.sin(s.a + p) * r + 0.2], i * 3);
      sparks.size[i] = (5 + 5 * (1 - p)) * PX;
      sparks.alpha[i] = state.workSparks * Math.sin(Math.PI * p);
      sparks.color.set([sparkColor.r, sparkColor.g, sparkColor.b], i * 3);
    });
    sparks.commit();

    updateShield(state.shield, carryFrom);
  }

  /** Escudo: aparece na mao do Cuidador, vai ate o suporte e, no fim, e absorvido pelo cristal. */
  function updateShield(sh, carryFrom) {
    const visible = sh.mode !== 'hidden';
    shield.visible = visible;
    shieldBracket.visible = sh.mode === 'mounted' || sh.mode === 'merge';
    if (!visible) return;
    let scale = 1;
    if (sh.mode === 'carry') {
      // carryFrom vem no espaco da ilha: leva para o espaco local do moinho.
      group.updateMatrix();
      const from = carryFrom.clone().applyMatrix4(toLocal.copy(group.matrix).invert());
      shield.position.copy(from).lerp(shieldMount, sh.k);
      scale = sh.pop;
    } else if (sh.mode === 'mounted') {
      shield.position.copy(shieldMount);
    } else {
      // merge: o escudo encolhe e desliza para dentro do cristal (a protecao vira parte do sistema).
      shield.position.copy(shieldMount).lerp(new THREE.Vector3(0, CRYSTAL_Y, 0), sh.k);
      scale = 1 - sh.k;
    }
    shield.scale.setScalar(Math.max(0.001, scale));
    shield.rotation.set(0, 0.35, 0);
    const [rim, plate, gem] = shield.userData.materials;
    rim.emissiveIntensity = 0.4 + 1.2 * sh.glow;
    plate.emissiveIntensity = 0.35 + 0.9 * sh.glow;
    gem.emissiveIntensity = 0.6 + 1.4 * sh.glow;
  }

  return { group, update, towerPoint };
}
