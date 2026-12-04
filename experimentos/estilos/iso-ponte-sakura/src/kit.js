/**
 * Kit de montagem do diorama: materiais foscos de brinquedo (com cache por
 * cor), atalhos para criar malhas que projetam e recebem sombra e a textura
 * procedural de degrade radial (desenhada em canvas, sem asset externo).
 *
 * Fluxo de dados: terrain.js, props.js e motion.js pedem `mat(cor)` e montam
 * caixas com `box`/`slab`; o mesmo material e reaproveitado entre pecas da
 * mesma cor (menos programas e uniformes por quadro no WebGL por software).
 * `softDiscTexture()` e gerada uma vez e compartilhada pela fumaca (puffs
 * voltados a camera, motion.js) e pelas sombras de contato (props.js).
 */

import * as THREE from 'three';

const cache = new Map();

/** Material fosco de brinquedo (plastico/madeira pintada), facetado por padrao. */
export function mat(color, { flat = true, emissive = null, emissiveIntensity = 0 } = {}) {
  const key = `${color}|${flat}|${emissive}|${emissiveIntensity}`;
  if (!cache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0, flatShading: flat });
    if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = emissiveIntensity; }
    cache.set(key, m);
  }
  return cache.get(key);
}

/** Malha posicionada que projeta e recebe sombra (desligavel por opcao). */
export function mesh(geo, material, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** Caixa pelo centro e tamanho. */
export function box(w, h, d, material, x, y, z, opts) {
  return mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, opts);
}

/** Caixa pelos limites [x0,x1] x [y0,y1] x [z0,z1] (camadas do corte, lajes). */
export function slab(x0, x1, y0, y1, z0, z1, material, opts) {
  return box(x1 - x0, y1 - y0, z1 - z0, material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, opts);
}

/** Escolhe um item de uma lista com o sorteador deterministico. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

let softDisc = null;

/** Disco branco com borda esfumada (alfa em degrade radial), gerado em canvas uma unica vez. */
export function softDiscTexture() {
  if (softDisc) return softDisc;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  softDisc = new THREE.CanvasTexture(canvas);
  softDisc.colorSpace = THREE.SRGBColorSpace;
  return softDisc;
}

/** Sombra de contato: disco escuro esfumado deitado no chao (y), sem projetar nem receber sombra. */
export function contactShadow(color, x, y, z, sx, sz, opacity = 0.32) {
  const material = new THREE.MeshBasicMaterial({ color, map: softDiscTexture(), transparent: true, opacity, depthWrite: false });
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(sx, 1, sz);
  return m;
}
