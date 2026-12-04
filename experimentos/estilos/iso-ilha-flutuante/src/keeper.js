/**
 * Cuidador da ilha (modo de episodio "Incident Island"): robo amarelo pequeno,
 * sem rosto humano (visor escuro com dois olhos de luz e antena), que anda,
 * corre, sobe e desce a escada do moinho e gesticula (alcancar, consertar,
 * pular, instalar o escudo).
 *
 * Fluxo de dados: director.js cria o robo com `createKeeper()` (dentro do grupo
 * que flutua, no espaco da ilha) e um interpretador de trajeto com
 * `createKeeperPath(segments, spots, faceTarget)`, que transforma os segmentos
 * de episodes.js em `poseAt(tau)` (posicao, guinada, modo, fase da passada,
 * amplitude, olhar, gesto). A cada quadro: `keeper.apply(poseAt(tau), tau)`.
 *
 * Continuidade: posicao e guinada sao continuas entre segmentos (cada segmento
 * comeca onde o anterior terminou) e a amplitude dos membros cai a zero nas
 * bordas de cada deslocamento, entao a pose nunca salta; nas fronteiras dos
 * episodios o robo esta parado.
 * Legibilidade no celular: ~0,8 unidade de altura (~70 px a 1080x1920),
 * amarelo com leve brilho proprio para continuar legivel sob a tempestade.
 */

import * as THREE from 'three';
import { roundedBox, toyMaterial, withShadow } from './materials.js';
import { easing } from './episodes.js';

const { smooth, clamp01, lerp, pulse } = easing;
const YELLOW = 0xffc61a;
const YELLOW_GLOW = { emissive: 0x6b4a00, emissiveIntensity: 0.35, roughness: 0.6 };
const DARK = 0x37324a;
const EYE = 0x8ff3ff;
const HIP_Y = 0.2;
const SHOULDER_Y = 0.44;
const NECK_Y = 0.48;
const WALK_STRIDE = 0.34;
const RUN_STRIDE = 0.5;
const CLIMB_STEPS_PER_UNIT = 3.2;
const EDGE_S = 0.2; // rampa de entrada/saida da amplitude dos membros
const TURN_S = 0.4;

/** Membro (perna ou braco) pendurado de um pivo, com ponta escura. */
function limb(w, len, d, color, tipRadius) {
  const pivot = new THREE.Group();
  const seg = roundedBox(w, len, d, Math.min(w, d) * 0.45, color, color === YELLOW ? YELLOW_GLOW : undefined);
  seg.position.y = -len / 2;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(tipRadius, 12, 10), toyMaterial(DARK));
  tip.position.y = -len - tipRadius * 0.4;
  pivot.add(seg, tip);
  return pivot;
}

/** Malha do robo; `apply(pose, tau)` posiciona e anima. */
export function createKeeper() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const legs = [-0.075, 0.075].map((x) => {
    const l = limb(0.09, 0.15, 0.1, DARK, 0.06);
    l.position.set(x, HIP_Y, 0);
    body.add(l);
    return l;
  });
  const torso = roundedBox(0.32, 0.28, 0.24, 0.08, YELLOW, YELLOW_GLOW);
  torso.position.y = HIP_Y + 0.13;
  const chest = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), new THREE.MeshBasicMaterial({ color: EYE }));
  chest.position.set(0, HIP_Y + 0.14, 0.122);
  body.add(torso, chest);
  const arms = [-1, 1].map((side) => {
    const a = limb(0.075, 0.2, 0.08, YELLOW, 0.05);
    a.position.set(side * 0.2, SHOULDER_Y, 0);
    body.add(a);
    return a;
  });

  const head = new THREE.Group();
  head.position.y = NECK_Y;
  const skull = roundedBox(0.34, 0.24, 0.27, 0.09, YELLOW, YELLOW_GLOW);
  skull.position.y = 0.14;
  const visor = roundedBox(0.27, 0.12, 0.04, 0.04, DARK);
  visor.position.set(0, 0.15, 0.13);
  const eyeMat = new THREE.MeshBasicMaterial({ color: EYE });
  const eyes = [-0.06, 0.06].map((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), eyeMat);
    e.position.set(x, 0.155, 0.152);
    e.scale.z = 0.5;
    return e;
  });
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 6), toyMaterial(DARK));
  stalk.position.y = 0.31;
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xff6b5a, emissive: 0xff6b5a, emissiveIntensity: 0.9, roughness: 0.4 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), bulbMat);
  bulb.position.y = 0.38;
  head.add(skull, visor, ...eyes, stalk, bulb);
  body.add(head);
  withShadow(root);

  /** Aplica a pose do instante; limbs em rad (x positivo = para tras). */
  function apply(p, tau) {
    root.position.copy(p.pos);
    root.rotation.y = p.yaw;
    const s = Math.sin(p.gait);
    let legSwing = 0;
    let armSwing = 0;
    let lean = 0;
    let bob = 0.008 * Math.sin(Math.PI * tau); // respiracao (periodo 2 s, laco exato)
    let armL = 0;
    let armR = 0;
    let legL = 0;
    let legR = 0;
    if (p.mode === 'walk' || p.mode === 'run') {
      const run = p.mode === 'run';
      legSwing = (run ? 0.85 : 0.5) * p.amp * s;
      armSwing = (run ? 0.9 : 0.4) * p.amp * s;
      lean = (run ? 0.22 : 0.05) * p.amp;
      bob += (run ? 0.045 : 0.02) * p.amp * Math.abs(Math.cos(p.gait));
      armL = -armSwing;
      armR = armSwing;
      legL = legSwing;
      legR = -legSwing;
    } else if (p.mode === 'climb' || p.mode === 'climbDown') {
      // Maos alternam no alto da escada; pernas alternam degrau.
      const up = -2.5 * p.amp;
      armL = up + 0.45 * p.amp * s;
      armR = up - 0.45 * p.amp * s;
      legL = -0.55 * p.amp * Math.max(0, s);
      legR = -0.55 * p.amp * Math.max(0, -s);
    }
    // Gestos (envelope proprio: entram e saem suaves).
    const k = p.actK;
    if (p.act === 'reach') {
      armR = lerp(armR, -2.7 + 0.15 * Math.sin(tau * 9), k);
    } else if (p.act === 'work') {
      armL = lerp(armL, -2.6 + 0.3 * Math.sin(tau * 11), k);
      armR = lerp(armR, -2.6 - 0.3 * Math.sin(tau * 11), k);
    } else if (p.act === 'hop') {
      bob += 0.14 * k * Math.abs(Math.sin(Math.PI * 2 * p.actU));
      armL = lerp(armL, -2.4, k);
      armR = lerp(armR, -2.4, k);
    } else if (p.act === 'place') {
      armR = lerp(armR, -2.3, k);
      armL = lerp(armL, -1.2, k * 0.6);
    }
    body.position.y = bob;
    body.rotation.x = lean;
    legs[0].rotation.x = legL;
    legs[1].rotation.x = legR;
    arms[0].rotation.x = armL;
    arms[1].rotation.x = armR;
    arms[0].rotation.z = -0.08;
    arms[1].rotation.z = 0.08;
    head.rotation.x = -p.look;
    head.rotation.y = p.scan;
  }

  /** Cor da lampada da antena (acompanha o Nucleo, com piso para ficar visivel). */
  function setBeacon(color, level) {
    bulbMat.color.copy(color);
    bulbMat.emissive.copy(color);
    bulbMat.emissiveIntensity = 0.4 + 0.8 * Math.min(1, level);
  }

  return { group: root, apply, setBeacon };
}

/** Menor diferenca angular (rad) de a para b. */
function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const MOVING = new Set(['walk', 'run', 'climb', 'climbDown']);
const ACCEL_FRACTION = 0.12;

/** Progresso 0..1 com velocidade trapezoidal (acelera, anda constante, freia). */
function trapezoid(u) {
  const a = ACCEL_FRACTION;
  const v = 1 / (1 - a);
  if (u < a) return (v * u * u) / (2 * a);
  if (u > 1 - a) return 1 - (v * (1 - u) * (1 - u)) / (2 * a);
  return v * (u - a / 2);
}

/**
 * Interpreta os segmentos de episodes.js. `spots` mapeia nome -> Vector3 (espaco
 * da ilha); `faceTarget` e o ponto para onde 'mill'/'ladder'/'core' fazem o
 * robo olhar (o eixo do moinho).
 */
export function createKeeperPath(segments, spots, faceTarget) {
  const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  const resolveYaw = (yaw, pos, prevYaw, travelYaw) => {
    if (yaw === undefined) return prevYaw;
    if (typeof yaw === 'number') return yaw;
    if (yaw === 'travel' || yaw === 'travelNext') return travelYaw;
    return yawTo(pos, faceTarget); // 'mill' | 'ladder' | 'core'
  };
  const recs = [];
  let t0 = 0;
  let pos = spots[segments[0].to].clone();
  let yaw = typeof segments[0].yaw === 'number' ? segments[0].yaw : 0;
  segments.forEach((seg, i) => {
    const to = spots[seg.to];
    if (!to) throw new Error(`ponto desconhecido do Cuidador: ${seg.to}`);
    const dist = pos.distanceTo(to);
    const flat = Math.hypot(to.x - pos.x, to.z - pos.z);
    let endYaw;
    if (MOVING.has(seg.mode) && seg.mode !== 'climb' && seg.mode !== 'climbDown' && flat > 0.4) {
      endYaw = yawTo(pos, to);
    } else if (seg.mode === 'climb' || seg.mode === 'climbDown') {
      endYaw = yawTo(pos, faceTarget);
    } else {
      const next = segments.slice(i + 1).find((s) => MOVING.has(s.mode));
      const travelYaw = next ? yawTo(to, spots[next.to]) : yaw;
      endYaw = resolveYaw(seg.yaw, to, yaw, travelYaw);
    }
    recs.push({ ...seg, t0, from: pos.clone(), to: to.clone(), dist, startYaw: yaw, endYaw: yaw + angleDelta(yaw, endYaw) });
    t0 = seg.t1;
    pos = to.clone();
    yaw = recs[recs.length - 1].endYaw;
  });
  let prevLook = 0;
  recs.forEach((r) => { r.lookStart = prevLook; r.lookEnd = r.look ?? (MOVING.has(r.mode) ? 0 : prevLook); prevLook = r.lookEnd; });

  /** Pose no tempo de historia. */
  return function poseAt(tau) {
    const r = recs.find((x) => tau < x.t1) || recs[recs.length - 1];
    const dur = Math.max(1e-6, r.t1 - r.t0);
    const el = clamp01((tau - r.t0) / dur) * dur;
    const u = el / dur;
    const amp = MOVING.has(r.mode) ? smooth(Math.min(el, dur - el) / EDGE_S) : 0;
    let along;
    if (r.mode === 'climb' || r.mode === 'climbDown') {
      // Degrau por degrau: avanca em passos suaves.
      const steps = Math.max(1, Math.round(r.dist * CLIMB_STEPS_PER_UNIT));
      const x = u * steps;
      along = (Math.floor(x) + smooth(x - Math.floor(x))) / steps;
    } else if (MOVING.has(r.mode)) {
      along = trapezoid(u);
    } else {
      along = 1;
    }
    const posNow = r.from.clone().lerp(r.to, MOVING.has(r.mode) ? along : 1);
    const turnK = smooth(el / Math.min(TURN_S, dur * 0.6));
    const yawNow = lerp(r.startYaw, r.endYaw, turnK);
    const stride = r.mode === 'run' ? RUN_STRIDE : WALK_STRIDE;
    const gait = r.mode === 'climb' || r.mode === 'climbDown'
      ? Math.PI * u * Math.max(1, Math.round(r.dist * CLIMB_STEPS_PER_UNIT))
      : (Math.PI * 2 * along * r.dist) / stride;
    const actK = r.act ? pulse(u, 0, 1, Math.min(0.45, 0.3 * dur) / dur) : 0;
    const scan = r.scan ? 0.55 * Math.sin(Math.PI * 2 * u) * smooth(Math.min(u, 1 - u) * 4) : 0;
    return {
      pos: posNow, yaw: yawNow, mode: r.mode, gait, amp,
      look: lerp(r.lookStart, r.lookEnd, smooth(el / 0.5)), act: r.act, actK, actU: u, scan,
    };
  };
}
