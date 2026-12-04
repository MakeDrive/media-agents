/**
 * Moinho de madeira da Ilha Flutuante: torre conica de tabuas (com aneis mais
 * escuros), telhadinho conico, porta e janela, e quatro pas de treliça com
 * velas de tecido creme girando em velocidade constante.
 *
 * Fluxo de dados: scene.js chama `createWindmill(pos, rotY)` e, a cada quadro,
 * `windmill.update(t)`. O angulo das pas e `cycles(t, BLADE_TURNS)`: numero
 * inteiro de voltas na duracao, entao o laco fecha sem salto. As pas ficam no
 * +z local (o chamador vira o moinho para a camera com rotY).
 * Modo de episodio: `setBladeAngle(rad)` substitui o giro constante pelo
 * angulo integrado da linha do tempo (episodes.js), chamado depois do update.
 */


import * as THREE from 'three';
import { COLORS, cycles } from './config.js';
import { WINDOW_GLOW_OPTS, roundedBox, toyMaterial, withShadow } from './materials.js';

/** Geometria da torre exportada para o equipamento do modo de episodio (core.js). */
export const TOWER_H = 2.5;
export const TOWER_R_BASE = 0.62;
export const TOWER_R_TOP = 0.38;
const CAP_H = 0.75;
/** Altura do bico do telhado conico (onde o Nucleo e montado). */
export const CAP_TOP_Y = TOWER_H + 0.33 + CAP_H / 2;
const HUB_Y = 2.55;
const BLADE_LEN = 1.55;
/** Voltas das pas no laco (inteiro); 5 voltas em 24 s = giro tranquilo. */
const BLADE_TURNS = 5;

/** Uma pa: haste de madeira + vela de tecido com ripas, apontando para +y. */
function blade() {
  const g = new THREE.Group();
  const spar = roundedBox(0.07, BLADE_LEN, 0.06, 0.025, COLORS.woodDark);
  spar.position.y = BLADE_LEN / 2 + 0.08;
  const sail = roundedBox(0.36, BLADE_LEN * 0.72, 0.03, 0.015, COLORS.sail);
  sail.position.set(0.21, BLADE_LEN * 0.6, -0.01);
  g.add(spar, sail);
  for (let i = 0; i < 4; i++) {
    const slat = roundedBox(0.4, 0.03, 0.05, 0.01, COLORS.wood);
    slat.position.set(0.2, BLADE_LEN * (0.3 + i * 0.21), 0.01);
    g.add(slat);
  }
  return g;
}

/** Moinho posicionado no espaco da ilha, com `update(t)` que gira as pas. */
export function createWindmill(position, rotY) {
  const g = new THREE.Group();
  const towerMat = toyMaterial(COLORS.wood);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(TOWER_R_TOP, TOWER_R_BASE, TOWER_H, 16), towerMat);
  tower.position.y = TOWER_H / 2;
  g.add(tower);
  for (let i = 1; i <= 3; i++) {
    const y = (TOWER_H * i) / 4;
    const radius = TOWER_R_BASE - ((TOWER_R_BASE - TOWER_R_TOP) * y) / TOWER_H;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.01, 0.035, 8, 28), toyMaterial(COLORS.woodDark));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, CAP_H, 16), toyMaterial(COLORS.roof));
  cap.position.y = TOWER_H + 0.33;
  const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 16), toyMaterial(COLORS.woodDark));
  capBase.position.y = TOWER_H + 0.02;
  g.add(cap, capBase);

  const door = roundedBox(0.3, 0.5, 0.08, 0.05, COLORS.woodDark);
  door.position.set(0, 0.25, 0.6);
  const win = roundedBox(0.2, 0.22, 0.06, 0.04, COLORS.windowGlow, WINDOW_GLOW_OPTS);
  win.position.set(0, 1.45, 0.49);
  win.rotation.x = -0.09;
  g.add(door, win);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 14), toyMaterial(COLORS.woodDark));
  hub.rotation.x = Math.PI / 2;
  hub.position.set(0, HUB_Y, 0.48);
  g.add(hub);
  const blades = new THREE.Group();
  blades.position.set(0, HUB_Y, 0.66);
  for (let i = 0; i < 4; i++) {
    const b = blade();
    b.rotation.z = (i * Math.PI) / 2;
    blades.add(b);
  }
  g.add(blades);

  g.position.copy(position);
  g.rotation.y = rotY;
  withShadow(g);
  g.update = (t) => {
    blades.rotation.z = -cycles(t, BLADE_TURNS);
  };
  // Modo de episodio: o diretor sobrescreve o angulo (moinho que trava e volta).
  g.setBladeAngle = (angle) => { blades.rotation.z = angle; };
  return g;
}
