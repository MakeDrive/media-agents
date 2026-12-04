/**
 * Fio condutor do video: o ceu percorre amanhecer -> dia -> por do sol -> noite
 * -> madrugada e volta ao amanhecer (I-MW-01: primeiro e ultimo keyframe iguais).
 *
 * Fluxo de dados: scene.js chama `skyAt(u)` com u = t/DURATION em [0,1) e recebe
 * as cores do ceu/neblina/luzes e o fator de noite (0..1) que os mundos usam
 * para acender janelas, cristais e lava. `createSky` monta a cupula do ceu
 * (gradiente por vertice, com poucas faixas de proposito), as estrelas, o sol e
 * a lua, e os reposiciona junto da camera a cada quadro.
 */

import * as THREE from 'three';
import { clamp01, smooth } from './rng.js';

const KEYS = [
  { u: 0.0, top: 0x7a5aa8, hor: 0xf4a27c, sun: 0xffb48a, sunI: 1.0, amb: 0x9a82b0, ambI: 0.75, night: 0.15 },
  { u: 0.17, top: 0x6aa8e8, hor: 0xf8dcb0, sun: 0xfff0d0, sunI: 1.3, amb: 0xb0c0e0, ambI: 0.85, night: 0 },
  { u: 0.33, top: 0x3d86e0, hor: 0xc4e4f6, sun: 0xffffff, sunI: 1.5, amb: 0xc4d4ec, ambI: 0.9, night: 0 },
  { u: 0.5, top: 0x6a3c94, hor: 0xff8458, sun: 0xff9a60, sunI: 1.25, amb: 0x9a72a4, ambI: 0.75, night: 0.4 },
  { u: 0.67, top: 0x12123a, hor: 0x40387c, sun: 0x9ab0ff, sunI: 0.85, amb: 0x4a548c, ambI: 0.85, night: 1 },
  { u: 0.83, top: 0x1c1a4a, hor: 0x5a3e86, sun: 0xa0b0ff, sunI: 0.8, amb: 0x525a94, ambI: 0.85, night: 0.9 },
  { u: 1.0, top: 0x7a5aa8, hor: 0xf4a27c, sun: 0xffb48a, sunI: 1.0, amb: 0x9a82b0, ambI: 0.75, night: 0.15 },
];

const scratch = { top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), amb: new THREE.Color(), sunI: 0, ambI: 0, night: 0 };
const cA = new THREE.Color();
const cB = new THREE.Color();

/** Interpola os keyframes em u (reaproveita o mesmo objeto para nao gerar lixo). */
export function skyAt(u) {
  let i = 0;
  while (i < KEYS.length - 2 && u >= KEYS[i + 1].u) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const k = smooth(0, 1, clamp01((u - a.u) / (b.u - a.u)));
  for (const name of ['top', 'hor', 'sun', 'amb']) scratch[name].copy(cA.set(a[name])).lerp(cB.set(b[name]), k);
  scratch.sunI = a.sunI + (b.sunI - a.sunI) * k;
  scratch.ambI = a.ambI + (b.ambI - a.ambI) * k;
  scratch.night = a.night + (b.night - a.night) * k;
  scratch.u = u;
  return scratch;
}

/** Disco chapado (sol/lua) sem iluminacao nem neblina. */
function disc(color, radius) {
  return new THREE.Mesh(new THREE.CircleGeometry(radius, 8), new THREE.MeshBasicMaterial({ color, fog: false }));
}

export function createSky(rng) {
  const domeGeo = new THREE.SphereGeometry(120, 14, 10);
  const colors = new Float32Array(domeGeo.attributes.position.count * 3);
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -10;

  const starCount = 140;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const az = rng.range(0, Math.PI * 2);
    const el = rng.range(0.05, 1.2);
    starPos.set([Math.cos(az) * Math.cos(el) * 110, Math.sin(el) * 110, Math.sin(az) * Math.cos(el) * 110], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, fog: false, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);

  const sun = disc(0xfff2a0, 5);
  const moon = disc(0xdfe8ff, 3.6);
  const group = new THREE.Group();
  group.add(dome, stars, sun, moon);

  const top = new THREE.Color();
  const tmp = new THREE.Color();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();

  return {
    group,
    /** Atualiza cores e posicoes do ceu para o estado `s` e a camera atual. */
    update(s, camera) {
      const pos = domeGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const h = clamp01(pos.getY(i) / 120);
        top.copy(s.hor).lerp(tmp.copy(s.top), Math.pow(h, 0.7));
        colors.set([top.r, top.g, top.b], i * 3);
      }
      domeGeo.attributes.color.needsUpdate = true;
      group.position.copy(camera.position);
      starMat.opacity = clamp01((s.night - 0.5) * 2);
      // Sol e lua ficam presos ao enquadramento (I-MW-02: sempre no horizonte visivel).
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      right.set(-forward.z, 0, forward.x);
      const place = (mesh, elev, side) => {
        mesh.position.copy(forward).multiplyScalar(Math.cos(elev) * 95).addScaledVector(right, side).setY(Math.sin(elev) * 95);
        mesh.quaternion.copy(camera.quaternion); // billboard: o disco sempre encara a camera
      };
      const sunE = 0.08 + 0.17 * Math.sin(Math.PI * clamp01(s.u / 0.52)) - (s.u > 0.52 ? 0.6 : 0);
      const moonE = 0.07 + 0.2 * Math.sin(Math.PI * clamp01((s.u - 0.5) / 0.5)) - (s.u < 0.5 ? 0.6 : 0);
      place(sun, sunE, 22);
      place(moon, moonE, -24);
      sun.visible = s.u < 0.55; // fora desse trecho o disco estaria abaixo do horizonte
      moon.visible = s.u > 0.5;
    },
  };
}
