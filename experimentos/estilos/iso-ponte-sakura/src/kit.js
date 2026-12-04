/**
 * Kit de montagem do diorama: materiais foscos de brinquedo (com cache por
 * cor) e atalhos para criar malhas que projetam e recebem sombra.
 *
 * Fluxo de dados: terrain.js, props.js e motion.js pedem `mat(cor)` e montam
 * caixas com `box`/`slab`; o mesmo material e reaproveitado entre pecas da
 * mesma cor (menos programas e uniformes por quadro no WebGL por software).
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
