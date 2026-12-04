/**
 * Materiais e geometrias de "brinquedo" compartilhados pela Ilha Flutuante:
 * superficies foscas e macias (rugosidade alta, sem metal), caixas de cantos
 * arredondados e uma textura de ponto macio para particulas.
 *
 * Fluxo de dados: os modulos de cena (island, cottage, windmill, flora,
 * waterfall, backdrop) pedem `toyMaterial(cor)` e `roundedBox(...)`; o cache
 * evita criar materiais iguais repetidos. `softDotTexture()` e usada pelos
 * sprites de fumaca, nevoa e brilho. `windowGlowMaterial()` e o vidro aceso
 * unico das janelas (chale e moinho), que o modo de episodio apaga e reacende.
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS } from './config.js';

const materialCache = new Map();

/** Material fosco de brinquedo (cache por cor+emissivo), recebe e projeta sombra suave. */
export function toyMaterial(color, { emissive = 0x000000, emissiveIntensity = 0, roughness = 0.85, flat = false } = {}) {
  const key = `${color}|${emissive}|${emissiveIntensity}|${roughness}|${flat}`;
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity, roughness, metalness: 0, flatShading: flat }));
  }
  return materialCache.get(key);
}

/** Opcoes do vidro aceso das janelas (brilho quente). */
export const WINDOW_GLOW_OPTS = { emissive: COLORS.windowGlow, emissiveIntensity: 0.9 };

/** Material compartilhado do vidro aceso (chale e moinho): um so, para acender/apagar tudo junto. */
export function windowGlowMaterial() {
  return toyMaterial(COLORS.windowGlow, WINDOW_GLOW_OPTS);
}

/** Malha de caixa arredondada pronta, com sombra ligada. */
export function roundedBox(w, h, d, radius, color, opts) {
  const r = Math.min(radius, w / 2, h / 2, d / 2) * 0.999;
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), toyMaterial(color, opts));
  return withShadow(mesh);
}

/** Liga projetar/receber sombra em uma malha (ou em todas as malhas de um grupo). */
export function withShadow(obj) {
  obj.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return obj;
}

let dotTexture = null;
/** Textura radial macia (centro branco, borda transparente) para sprites. */
export function softDotTexture() {
  if (dotTexture) return dotTexture;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  dotTexture = new THREE.CanvasTexture(c);
  dotTexture.colorSpace = THREE.SRGBColorSpace;
  return dotTexture;
}
