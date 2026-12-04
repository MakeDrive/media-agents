/**
 * Fundo da Ilha Flutuante: degrade suave de fim de tarde (azul claro no alto,
 * pessego e rosa no meio, lilas embaixo) com um brilho de sol difuso, nuvens
 * fofas de esferas que balancam devagar e poeira magica dourada piscando.
 *
 * Fluxo de dados: scene.js usa `createBackgroundTexture()` como
 * scene.background (pinta a tela inteira, independe da camera) e adiciona
 * `createClouds(...)` e `createDust(rng)` ao mundo, chamando `update(t)` de
 * cada um por quadro. Nuvens sao posicionadas em coordenadas de tela
 * (deslocamento lateral, altura, profundidade) via screenToWorld (config.js).
 * Todo movimento e senoidal com ciclos inteiros (laco exato).
 */

import * as THREE from 'three';
import { RENDER_H, cycles, screenToWorld } from './config.js';
import { createPointCloud } from './particles.js';

const DUST = 54;
const PX = RENDER_H / 960;

/** Degrade vertical + brilho de sol, desenhado num canvas (sem assets externos). */
export function createBackgroundTexture() {
  const w = 270;
  const h = 480;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const lin = g.createLinearGradient(0, 0, 0, h);
  lin.addColorStop(0, '#8db3e8');
  lin.addColorStop(0.32, '#c9c8ea');
  lin.addColorStop(0.55, '#f9d6c3');
  lin.addColorStop(0.8, '#f6bfcf');
  lin.addColorStop(1, '#c4b2ea');
  g.fillStyle = lin;
  g.fillRect(0, 0, w, h);
  const sun = g.createRadialGradient(w * 0.8, h * 0.2, 0, w * 0.8, h * 0.2, w * 0.75);
  sun.addColorStop(0, 'rgba(255,240,200,0.85)');
  sun.addColorStop(0.35, 'rgba(255,214,160,0.35)');
  sun.addColorStop(1, 'rgba(255,214,160,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Uma nuvem fofa: esferas achatadas embaixo, brilho quente proprio. */
function cloud(rng, width) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe6dc, emissiveIntensity: 0.55, roughness: 1 });
  const n = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1) - 0.5;
    const r = (0.55 + rng() * 0.35) * (1 - Math.abs(k) * 0.9) * width * 0.38;
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 3), mat);
    s.position.set(k * width, r * 0.35, (rng() - 0.5) * 0.4);
    s.scale.y = 0.85;
    g.add(s);
  }
  return g;
}

/** Nuvens do fundo e de primeiro plano, com balanco lateral lento. */
export function createClouds(rng) {
  const group = new THREE.Group();
  const origin = screenToWorld(0, 0, 0, new THREE.Vector3());
  const right = screenToWorld(1, 0, 0, new THREE.Vector3()).sub(origin);
  const toCam = screenToWorld(0, 0, 1, new THREE.Vector3()).sub(origin).setY(0);
  // Coordenadas de tela (sx, sy) com meia-largura VIEW_HALF_WIDTH; d < 0 fica atras da ilha.
  const specs = [
    { sx: -3.0, sy: 8.6, d: -8, w: 3.4, n: 1, ph: 0.3 },
    { sx: 3.4, sy: 6.6, d: -9, w: 2.4, n: 1, ph: 2.0 },
    { sx: -3.5, sy: -6.4, d: -8, w: 2.6, n: 1, ph: 4.1 },
    { sx: 0.4, sy: -10.9, d: 8, w: 6.5, n: 1, ph: 1.2 },
    { sx: -4.2, sy: -10.3, d: 9, w: 3.6, n: 2, ph: 3.3 },
    { sx: 4.5, sy: -9.9, d: 7, w: 3.2, n: 2, ph: 5.0 },
  ];
  const items = specs.map((s) => {
    const c = cloud(rng, s.w);
    c.lookAt(toCam); // largura da nuvem paralela a tela
    const base = screenToWorld(s.sx, s.sy, s.d, new THREE.Vector3());
    c.position.copy(base);
    group.add(c);
    return { c, base, ...s };
  });
  group.update = (t) => {
    for (const it of items) {
      it.c.position.copy(it.base).addScaledVector(right, 0.35 * Math.sin(cycles(t, it.n) + it.ph));
      it.c.position.y = it.base.y + 0.12 * Math.sin(cycles(t, 2) + it.ph);
    }
  };
  return group;
}

/** Poeira magica dourada em volta da ilha (pisca com ciclos inteiros). */
export function createDust(rng) {
  const dust = createPointCloud(DUST, { additive: true, softness: 0.85 });
  const seeds = Array.from({ length: DUST }, () => ({
    x: (rng() - 0.5) * 13, y: -5 + rng() * 10, z: (rng() - 0.5) * 13,
    n: 2 + Math.floor(rng() * 4), ph: rng() * Math.PI * 2, size: 5 + rng() * 7,
  }));
  const gold = new THREE.Color(0xffe39a);
  dust.points.update = (t) => {
    seeds.forEach((s, i) => {
      dust.pos.set([s.x, s.y + 0.3 * Math.sin(cycles(t, 1) + s.ph), s.z], i * 3);
      dust.size[i] = s.size * PX;
      const tw = 0.5 + 0.5 * Math.sin(cycles(t, s.n) + s.ph);
      dust.alpha[i] = 0.75 * tw * tw;
      dust.color.set([gold.r, gold.g, gold.b], i * 3);
    });
    dust.commit();
  };
  return dust.points;
}
