/**
 * Diretor do modo de episodio ("Incident Island", ?ep=1|2|3): liga a linha do
 * tempo (episodes.js) as pecas da Ilha Flutuante sem mexer no video de laco.
 *
 * Fluxo de dados: scene.js so cria o diretor quando EPISODE > 0, passando as
 * referencias da cena (camera, grupo flutuante, luzes, moinho, agua, nuvens,
 * poeira, lampiao e o layout). O diretor cria o Nucleo e o equipamento do
 * moinho (core.js), o Cuidador (keeper.js) e o clima (weather.js). A cada
 * quadro:
 *   1. `time(t)` converte o tempo local (0..24 s) em tempo de historia tau;
 *   2. scene.js roda o `update(tau)` dos modulos de sempre (ciclos de 24 s
 *      continuam continuos atraves dos episodios);
 *   3. `apply(tau)` sobrescreve o que a historia controla: angulo das pas,
 *      fluxo da cachoeira, janelas, luzes, ceu, nuvens, chuva, raios,
 *      arco-iris, Nucleo, escudo e pose do Cuidador.
 * Com tempestade 0 e flash 0, luzes e materiais voltam exatamente aos valores
 * originais (guardados aqui na criacao).
 */

import * as THREE from 'three';
import { EPISODE_SECONDS, KEEPER_SEGMENTS, KEEPER_SPOTS, storyState, storyTime } from './episodes.js';
import { BALCONY_WORK_PHI, BALCONY_Y, LADDER_PHI, createCoreRig, towerRadiusAt } from './core.js';
import { createKeeper, createKeeperPath } from './keeper.js';
import { createBugCloud, createLightning, createRain, createRainbow, createSkyMixer } from './weather.js';
import { windowGlowMaterial } from './materials.js';

const STORM_SUN = new THREE.Color(0xb9b6d6);
const STORM_HEMI_SKY = new THREE.Color(0x9ea2c8);
const STORM_HEMI_GROUND = new THREE.Color(0x4f4a72);
const WINDOW_OFF = new THREE.Color(0x5a566c);
/** Distancia radial do Cuidador ao eixo da torre: corpo + folga ate o degrau. */
const KEEPER_LADDER_GAP = 0.21;

/** Cria o diretor; `refs` vem de scene.js. */
export function createDirector(ep, refs) {
  const { scene, camera, floating, lights, windmill, water, clouds, dust, lamp, layout } = refs;

  const rig = createCoreRig(layout.windmill, layout.faceCam + 0.15);
  const { towerPoint } = rig;
  const spots = {};
  for (const [name, p] of Object.entries(KEEPER_SPOTS)) spots[name] = new THREE.Vector3(p.x, p.y, p.z);
  spots.millFront = towerPoint(1.4, 70, 0);
  spots.ladderBase = towerPoint(towerRadiusAt(0) + KEEPER_LADDER_GAP, LADDER_PHI, 0);
  spots.ladderTop = towerPoint(towerRadiusAt(BALCONY_Y) + KEEPER_LADDER_GAP, LADDER_PHI, BALCONY_Y);
  spots.balcony = towerPoint(0.8, BALCONY_WORK_PHI, BALCONY_Y);
  const keeper = createKeeper();
  const poseAt = createKeeperPath(KEEPER_SEGMENTS, spots, layout.windmill);
  floating.add(rig.group, keeper.group);

  const sky = createSkyMixer();
  scene.background = sky.texture;
  const bugCloud = createBugCloud();
  const lightning = createLightning();
  const rainbow = createRainbow();
  scene.add(camera, bugCloud.group, lightning.group, rainbow.mesh);
  const rain = createRain(camera);

  // Valores originais das luzes e vidros (tempestade 0 = video de sempre).
  const base = {
    sun: lights.sun.color.clone(), sunI: lights.sun.intensity,
    hemiSky: lights.hemi.color.clone(), hemiGround: lights.hemi.groundColor.clone(), hemiI: lights.hemi.intensity,
    fillI: lights.fill.intensity,
  };
  const glass = windowGlowMaterial();
  const glassBase = { color: glass.color.clone(), emissive: glass.emissive.clone(), intensity: glass.emissiveIntensity };
  const lampBase = { color: lamp.material.color.clone(), intensity: lamp.glow };
  const beacon = new THREE.Color();
  const carry = new THREE.Vector3();

  /** Tempo de historia do quadro (o modulo protege o modo ao vivo, que passa t crescente). */
  function time(t) {
    const local = ((t % EPISODE_SECONDS) + EPISODE_SECONDS) % EPISODE_SECONDS;
    return storyTime(ep, local);
  }

  function applyLights(s) {
    const { sun, hemi, fill } = lights;
    sun.color.copy(base.sun).lerp(STORM_SUN, s.storm);
    sun.intensity = base.sunI * (1 - 0.8 * s.storm) + 0.8 * s.flash;
    hemi.color.copy(base.hemiSky).lerp(STORM_HEMI_SKY, s.storm);
    hemi.groundColor.copy(base.hemiGround).lerp(STORM_HEMI_GROUND, s.storm);
    hemi.intensity = base.hemiI * (1 - 0.2 * s.storm) + 0.9 * s.flash;
    fill.intensity = base.fillI * (1 + 0.4 * s.storm);
  }

  function applyWindows(w) {
    glass.color.copy(WINDOW_OFF).lerp(glassBase.color, w);
    glass.emissive.copy(glassBase.emissive);
    glass.emissiveIntensity = glassBase.intensity * w;
    lamp.material.color.copy(WINDOW_OFF).lerp(lampBase.color, w);
    lamp.material.emissiveIntensity = lampBase.intensity * w;
  }

  function apply(tau) {
    const s = storyState(tau);
    windmill.setBladeAngle(s.millAngle);
    water.setFlow(s.flow);
    applyWindows(s.windows);
    applyLights(s);
    sky.update(s.storm, s.flash);
    clouds.setTone(s.storm);
    dust.material.uniforms.uOpacity.value = 1 - s.storm;
    bugCloud.update(s.cloud, tau);
    rain.update(s.rain, tau);
    lightning.update(s.flash, s.strike);
    rainbow.update(s.rainbow);

    const pose = poseAt(tau);
    keeper.apply(pose, tau);
    // Antena do Cuidador repete a cor do Nucleo (ele "sente" o sistema).
    beacon.set(s.core.red > 0.5 ? 0xff3434 : (s.core.level > 0.05 ? 0x5cc8ff : 0x555566));
    keeper.setBeacon(beacon, Math.max(0.2, s.core.level));
    // Escudo sai da frente do peito do Cuidador.
    carry.set(Math.sin(pose.yaw) * 0.22, 0.62, Math.cos(pose.yaw) * 0.22).add(pose.pos);
    rig.update(s, tau, carry);
  }

  return { time, apply };
}
