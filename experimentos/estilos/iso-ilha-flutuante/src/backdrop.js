/**
 * Fundo da Ilha Flutuante: degrade suave de fim de tarde (azul claro no alto,
 * pessego e rosa no meio, lilas embaixo) com um brilho de sol difuso, nuvens
 * fofas de esferas que balancam devagar (as de baixo tingidas de lavanda-rosa)
 * e poeira magica dourada piscando perto da ilha.
 *
 * Fluxo de dados: scene.js usa `createBackgroundTexture()` como
 * scene.background (pinta a tela inteira, independe da camera) e adiciona
 * `createClouds(...)` e `createDust(rng)` ao mundo, chamando `update(t)` de
 * cada um por quadro. Nuvens sao posicionadas em coordenadas de tela
 * (deslocamento lateral, altura, profundidade) via screenToWorld (config.js).
 * Todo movimento e senoidal com ciclos inteiros (laco exato).
 * Modo de episodio (director.js): reusa `paintGoldenSky` e `cloud`, e chama
 * `clouds.setTone(k)` para escurecer as nuvens; sem essas chamadas o video de
 * laco fica identico.
 */

import * as THREE from 'three';
import { RENDER_H, cycles, screenToWorld } from './config.js';
import { createPointCloud } from './particles.js';

const DUST = 70;
/** Faixa vertical (mundo) da poeira: em volta do tampo da ilha, nao no ceu todo. */
const DUST_Y_MIN = -2;
const DUST_Y_MAX = 4;
const DUST_MAX_ALPHA = 0.9;
/** Dourado denso (mistura normal): aditivo sobre o ceu claro estourava em branco. */
const DUST_GOLD_A = 0xffb648;
const DUST_GOLD_B = 0xffc65c;
/** Tintas das nuvens: branca quente (alto) e lavanda-rosa (rodape e ilhota). */
const CLOUD_WHITE = { color: 0xffffff, emissive: 0xffe6dc, emissiveIntensity: 0.55 };
const CLOUD_PINK = { color: 0xf6dff0, emissive: 0xe9c6e4, emissiveIntensity: 0.45 };
const PX = RENDER_H / 960;
/** Cinza-lavanda das nuvens comuns sob a tempestade (modo de episodio). */
const STORM_CLOUD_GRAY = 0x7a7392;

/** Pinta o degrade vertical + brilho de sol num contexto 2D (reusado pelo modo de episodio). */
export function paintGoldenSky(g, w, h) {
  const lin = g.createLinearGradient(0, 0, 0, h);
  lin.addColorStop(0, '#8db3e8');
  lin.addColorStop(0.32, '#c9c8ea');
  lin.addColorStop(0.55, '#f9d6c3');
  lin.addColorStop(0.8, '#f6bfcf');
  lin.addColorStop(1, '#c4b2ea');
  g.fillStyle = lin;
  g.fillRect(0, 0, w, h);
  // Brilho do sol encostado na borda direita (0,9w): a fumaca da chamine sobe fora dele.
  const sun = g.createRadialGradient(w * 0.9, h * 0.17, 0, w * 0.9, h * 0.17, w * 0.7);
  sun.addColorStop(0, 'rgba(255,240,200,0.85)');
  sun.addColorStop(0.35, 'rgba(255,214,160,0.35)');
  sun.addColorStop(1, 'rgba(255,214,160,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);
}

/** Tamanho do canvas do ceu (pequeno: o degrade e suave e a textura e ampliada). */
export const SKY_CANVAS_W = 270;
export const SKY_CANVAS_H = 480;

/** Degrade vertical + brilho de sol, desenhado num canvas (sem assets externos). */
export function createBackgroundTexture() {
  const c = document.createElement('canvas');
  c.width = SKY_CANVAS_W;
  c.height = SKY_CANVAS_H;
  paintGoldenSky(c.getContext('2d'), SKY_CANVAS_W, SKY_CANVAS_H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Uma nuvem fofa: esferas achatadas embaixo, brilho proprio na `tint` dada.
 * Exportada para a nuvem de falha do modo de episodio (weather.js); o material
 * fica em `userData.material` para quem precisa tingir a nuvem.
 */
export function cloud(rng, width, tint) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ ...tint, roughness: 1 });
  g.userData.material = mat;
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
  // Alto: uma nuvem so (gradiente limpo, ceu livre para a fumaca). Meio-esquerda: longe do
  // pe da cachoeira (nao se funde com a nevoa). Rodape: menores e lavanda-rosa. A pequena
  // rosada no meio-direita equilibra o quadrante inferior direito.
  const specs = [
    { sx: -3.0, sy: 8.6, d: -8, w: 3.4, n: 1, ph: 0.3, tint: CLOUD_WHITE },
    { sx: -4.1, sy: -7.6, d: -8, w: 2.0, n: 1, ph: 4.1, tint: CLOUD_WHITE },
    { sx: 3.3, sy: -5.9, d: -6, w: 1.7, n: 1, ph: 2.0, tint: CLOUD_PINK },
    { sx: 0.6, sy: -10.8, d: 8, w: 4.4, n: 1, ph: 1.2, tint: CLOUD_PINK },
    { sx: -4.3, sy: -10.4, d: 9, w: 2.8, n: 2, ph: 3.3, tint: CLOUD_PINK },
    { sx: 4.4, sy: -10.1, d: 7, w: 2.6, n: 2, ph: 5.0, tint: CLOUD_PINK },
  ];
  const items = specs.map((s) => {
    const c = cloud(rng, s.w, s.tint);
    c.lookAt(toCam); // largura da nuvem paralela a tela
    const base = screenToWorld(s.sx, s.sy, s.d, new THREE.Vector3());
    c.position.copy(base);
    group.add(c);
    return { c, base, ...s };
  });
  // Modo de episodio: `setTone(k)` escurece as nuvens na tempestade (k=0 mantem a tinta original).
  const tones = items.map((it) => {
    const mat = it.c.userData.material;
    return { mat, color: mat.color.clone(), emissive: mat.emissive.clone(), intensity: mat.emissiveIntensity };
  });
  const stormGray = new THREE.Color(STORM_CLOUD_GRAY);
  group.setTone = (k) => {
    for (const tn of tones) {
      tn.mat.color.copy(tn.color).lerp(stormGray, 0.85 * k);
      tn.mat.emissive.copy(tn.emissive).lerp(stormGray, 0.85 * k);
      tn.mat.emissiveIntensity = tn.intensity * (1 - 0.7 * k);
    }
  };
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
  // Mistura normal (nao aditiva): sobre o ceu claro a soma saturava em branco.
  const dust = createPointCloud(DUST, { softness: 0.7 });
  const goldA = new THREE.Color(DUST_GOLD_A);
  const goldB = new THREE.Color(DUST_GOLD_B);
  const seeds = Array.from({ length: DUST }, () => {
    // Anel em volta da ilha (raio 3,5..6,5), concentrado na altura do tampo.
    const th = rng() * Math.PI * 2;
    const r = 3.5 + rng() * 3;
    return {
      x: r * Math.cos(th), y: DUST_Y_MIN + rng() * (DUST_Y_MAX - DUST_Y_MIN), z: r * Math.sin(th),
      n: 2 + Math.floor(rng() * 4), ph: rng() * Math.PI * 2, size: 7 + rng() * 7,
      color: goldA.clone().lerp(goldB, rng()),
    };
  });
  dust.points.update = (t) => {
    seeds.forEach((s, i) => {
      dust.pos.set([s.x, s.y + 0.3 * Math.sin(cycles(t, 1) + s.ph), s.z], i * 3);
      dust.size[i] = s.size * PX;
      const tw = 0.5 + 0.5 * Math.sin(cycles(t, s.n) + s.ph);
      dust.alpha[i] = DUST_MAX_ALPHA * tw * tw;
      dust.color.set([s.color.r, s.color.g, s.color.b], i * 3);
    });
    dust.commit();
  };
  return dust.points;
}
