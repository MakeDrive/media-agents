/**
 * Kit de montagem do diorama: materiais em cache, atalhos para criar caixas,
 * esferas, cilindros e telhados de duas aguas ja posicionados e com sombra, e
 * decalques de chao (oclusao cozida sob construcoes e copas; poca de luz
 * quente diante do lamen).
 *
 * Fluxo de dados: base.js, buildings.js, nature.js, train.js e people.js
 * chamam `mat`, `box`, `ball`, `cyl`, `gableRoof` e `groundDecal` para criar
 * malhas; o cache de materiais e de texturas evita centenas de objetos
 * repetidos (menos trocas de estado no WebGL por software). Nada aqui
 * depende do tempo.
 */

import * as THREE from 'three';

const materialCache = new Map();

/**
 * Material fosco de "maquete pintada" (Standard com rugosidade alta).
 * `opts.emissive`/`opts.glow` fazem o objeto brilhar (lanternas, janelas).
 */
export function mat(color, opts = {}) {
  const key = `${color}|${opts.emissive ?? ''}|${opts.glow ?? ''}|${opts.flat ? 1 : 0}|${opts.side ?? ''}`;
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshStandardMaterial({
      color,
      roughness: 0.88,
      metalness: 0,
      flatShading: Boolean(opts.flat),
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.glow ?? 1,
      side: opts.side ?? THREE.FrontSide,
    }));
  }
  return materialCache.get(key);
}

/** Liga sombra projetada e recebida numa malha (ou grupo inteiro). */
export function shadowed(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; }
  });
  return obj;
}

/** Caixa com a BASE em y (nao o centro): facilita empilhar sobre o chao. */
export function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  return shadowed(m);
}

/** Esfera centrada em (x, y, z), com escala opcional por eixo. */
export function ball(r, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, detail = 16) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, detail, Math.max(8, Math.round(detail * 0.7))), material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return shadowed(m);
}

/** Cilindro em pe com a base em y. */
export function cyl(rTop, rBottom, h, material, x = 0, y = 0, z = 0, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
  m.position.set(x, y + h / 2, z);
  return shadowed(m);
}

/**
 * Telhado de duas aguas: prisma triangular (largura w, altura h) extrudado em
 * comprimento `len`, com a cumeeira ao longo de z (ou de x com `alongX`).
 * A base do telhado fica em y.
 */
export function gableRoof(w, h, len, material, x, y, z, alongX = false) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false });
  geo.translate(0, 0, -len / 2);
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (alongX) m.rotation.y = Math.PI / 2;
  return shadowed(m);
}

/** Altura dos decalques: acima da rua (0.05) para nao brigar no depth. */
const DECAL_Y = 0.056;
const decalTextures = new Map();

/**
 * Mascara de bordas esfumadas (canvas, gerada uma vez por forma): branco no
 * miolo caindo a preto nas bordas, retangular ou redonda. Serve de alphaMap
 * dos decalques (o three le a mascara do canal verde, por isso o valor vai no
 * RGB).
 */
function decalTexture(round) {
  if (decalTextures.has(round)) return decalTextures.get(round);
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      // Distancia ate a borda, em fracao (0 na borda, 1 no centro).
      const c = (size - 1) / 2;
      const e = round ? Math.max(0, 1 - Math.hypot(i - c, j - c) / c) : Math.min(i, j, size - 1 - i, size - 1 - j) / (size / 2);
      const v = Math.round(255 * Math.min(1, e / 0.55) ** 1.6);
      img.data.set([v, v, v, 255], (j * size + i) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  decalTextures.set(round, new THREE.CanvasTexture(c));
  return decalTextures.get(round);
}

/**
 * Decalque deitado no chao, centrado em (x, z), de w x d unidades.
 * Escuro e translucido = oclusao de contato cozida (pe de parede, sombra de
 * copa); `additive` = luz que vaza para o chao (lanterna, porta acesa).
 */
export function groundDecal(w, d, x, z, { color = 0x3d3046, opacity = 0.3, additive = false, round = false } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({
    color, alphaMap: decalTexture(round), transparent: true, opacity, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, DECAL_Y, z);
  return m;
}
