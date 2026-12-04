/**
 * Fundo e nuvens: degrade pastel (lilas -> rosa -> pessego) com halo quente
 * atras do diorama, desenhado num canvas com ruido leve (evita faixas no
 * H.264), e nuvens fofas de esferas que boiam acima e (menores) abaixo da base, dando a
 * sensacao de miniatura flutuando num ceu magico.
 *
 * Fluxo de dados: scene.js chama `createBackdrop(rng)` (textura usada como
 * scene.background) e `createClouds(rng, basis)`, onde `basis` traz o alvo e
 * os eixos direita/cima/tras da camera ortografica para posicionar cada nuvem
 * em coordenadas de tela. `updateClouds(clouds, t)` so balanca as nuvens com
 * ciclos inteiros do laco (camera continua estatica).
 */

import * as THREE from 'three';
import { COLORS, RENDER_H, RENDER_W, cycles } from './config.js';

/** Nuvens em coordenadas de tela (unidades de mundo a partir do alvo): x, y, profundidade, tamanho. */
const CLOUD_SPOTS = [
  [-5.4, 10.2, -14, 1.15], [4.9, 11.6, -14, 1.3], [0.6, 8.2, -16, 0.75], [-2.6, 12.9, -16, 0.8], [6.2, 7.9, -16, 0.6],
  // Embaixo so tres nuvens menores: o olho fica no diorama, nao num tapete de nuvens.
  [-4.6, -10.6, -12, 0.85], [4.5, -11.6, 6, 0.95], [6.6, -8.9, -12, 0.55],
];

export function createBackdrop(rng) {
  const w = RENDER_W;
  const h = RENDER_H;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#c9d2f3');
  grad.addColorStop(0.45, '#f6dde7');
  grad.addColorStop(1, '#fde3cc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.52, 0, w * 0.5, h * 0.52, w * 0.85);
  halo.addColorStop(0, 'rgba(255,248,236,0.75)');
  halo.addColorStop(1, 'rgba(255,248,236,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  // Ruido de +-2 niveis: quebra as faixas do degrade depois da compressao.
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rng() - 0.5) * 4;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Uma nuvem: esferas alinhadas ao eixo "direita" da tela, base achatada. */
function cloudMesh(rng, size, right, up) {
  const group = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const material = new THREE.MeshStandardMaterial({ color: COLORS.cloud, roughness: 1, emissive: new THREE.Color('#f6dbe4'), emissiveIntensity: 0.45 });
  const lobes = [[-1.1, -0.1, 0.55], [-0.45, 0.25, 0.8], [0.35, 0.3, 0.9], [1.1, 0, 0.6], [0, -0.25, 0.7]];
  for (const [ox, oy, r] of lobes) {
    const m = new THREE.Mesh(geo, material);
    m.position.copy(right).multiplyScalar(ox * size).addScaledVector(up, oy * size);
    m.scale.setScalar(r * size * (0.9 + rng() * 0.2));
    group.add(m);
  }
  return group;
}

export function createClouds(rng, basis) {
  const group = new THREE.Group();
  const items = CLOUD_SPOTS.map(([sx, sy, depth, size]) => {
    const m = cloudMesh(rng, size, basis.right, basis.up);
    const home = basis.target.clone().addScaledVector(basis.right, sx).addScaledVector(basis.up, sy).addScaledVector(basis.back, depth);
    m.position.copy(home);
    group.add(m);
    return { m, home, a: rng() * 6.28, n: 1 + Math.floor(rng() * 2) };
  });
  return { group, items, right: basis.right, up: basis.up };
}

export function updateClouds(clouds, t) {
  for (const c of clouds.items) {
    c.m.position.copy(c.home)
      .addScaledVector(clouds.right, 0.35 * Math.sin(cycles(t, c.n) + c.a))
      .addScaledVector(clouds.up, 0.12 * Math.sin(cycles(t, 2) + c.a));
  }
}
