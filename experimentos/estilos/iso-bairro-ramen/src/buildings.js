/**
 * Construcoes do bairro: casinhas de telhado de duas aguas, a lanchonete de
 * lamen (fachada iluminada, cortina de pano na porta, placa so com glifos
 * abstratos, lanternas vermelhas), o varal de lanternas da pracinha, postes
 * com fios e a maquina de bebidas.
 *
 * Fluxo de dados: scene.js chama `createBuildings()` e recebe
 * { group, update }. `update(t)` so faz as lanternas respirarem (intensidade
 * emissiva e opacidade do halo com ciclos inteiros: laco exato). Janelas e
 * lanternas ficam nas faces +x/+z, as que a camera isometrica enxerga.
 * Nenhum elemento tem letra: placas usam discos e faixas (RO-03, sem texto).
 */

import * as THREE from 'three';
import { COLORS, cycles } from './config.js';
import { ball, box, cyl, gableRoof, mat, shadowed } from './kit.js';

const WALL = 0xf7efe3;
const BEAM = 0x9c6b52;
const GLASS = 0xbfe0ef;

/** Casinha: corpo, rodape de madeira, faixa de viga, telhado e janelas nas faces visiveis. */
function makeHouse({ x, z, w, d, h, roof, ridgeAlongX = true, door = true }) {
  const g = new THREE.Group();
  g.add(box(w + 0.04, 0.14, d + 0.04, mat(BEAM), x, 0, z));
  g.add(box(w, h, d, mat(WALL), x, 0, z));
  g.add(box(w + 0.03, 0.05, d + 0.03, mat(BEAM), x, h * 0.55, z));
  const roofW = (ridgeAlongX ? d : w) + 0.36;
  const roofLen = (ridgeAlongX ? w : d) + 0.3;
  g.add(gableRoof(roofW, Math.min(0.75, roofW * 0.34), roofLen, mat(roof), x, h, z, ridgeAlongX));
  g.add(box(ridgeAlongX ? roofLen : 0.08, 0.06, ridgeAlongX ? 0.08 : roofLen, mat(new THREE.Color(roof).multiplyScalar(0.8).getHex()), x, h + Math.min(0.75, roofW * 0.34) - 0.03, z));
  // Janelas nas faces +z e +x (as duas visiveis).
  const nz = Math.max(1, Math.floor(w / 0.75));
  for (let i = 0; i < nz; i++) {
    const wx = x - w / 2 + (i + 0.5) * (w / nz);
    if (door && i === 0) g.add(box(0.3, 0.55, 0.04, mat(BEAM), wx, 0.14, z + d / 2 + 0.01));
    else g.add(windowPane(wx, h * 0.3, z + d / 2 + 0.015, true));
    if (h > 1.2) g.add(windowPane(wx, h * 0.68, z + d / 2 + 0.015, true));
  }
  const nx = Math.max(1, Math.floor(d / 0.75));
  for (let i = 0; i < nx; i++) {
    const wz = z - d / 2 + (i + 0.5) * (d / nx);
    g.add(windowPane(x + w / 2 + 0.015, h * 0.3, wz, false));
    if (h > 1.2) g.add(windowPane(x + w / 2 + 0.015, h * 0.68, wz, false));
  }
  return g;
}

/** Janela com moldura de madeira; `onZ` = na face +z (senao na +x). */
function windowPane(x, y, z, onZ) {
  const g = new THREE.Group();
  const fw = onZ ? [0.34, 0.3, 0.03] : [0.03, 0.3, 0.34];
  const pw = onZ ? [0.26, 0.22, 0.04] : [0.04, 0.22, 0.26];
  g.add(box(...fw, mat(BEAM), x, y, z));
  g.add(box(...pw, mat(GLASS, { emissive: 0xfff3d6, glow: 0.25 }), x, y + 0.04, z));
  return g;
}

/** Lanterna de papel: corpo emissivo, tampas escuras e halo aditivo. */
function makeLantern(x, y, z, r, haloTex, lanterns) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: COLORS.lantern, emissive: COLORS.lantern, emissiveIntensity: 1.2, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), bodyMat);
  body.scale.set(1, 1.25, 1);
  body.position.set(x, y, z);
  g.add(body);
  const capMat = mat(0x2f2a33);
  g.add(cyl(r * 0.55, r * 0.55, 0.035, capMat, x, y + r * 1.15, z, 8));
  g.add(cyl(r * 0.55, r * 0.55, 0.035, capMat, x, y - r * 1.2, z, 8));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTex, color: COLORS.lanternGlow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8,
  }));
  halo.position.set(x, y, z);
  halo.scale.setScalar(r * 7);
  g.add(halo);
  lanterns.push({ bodyMat, halo, phase: lanterns.length * 1.7 });
  return g;
}

/** Textura radial suave (gerada em canvas) para o halo das lanternas. */
function makeHaloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Lanchonete de lamen centrada em (x, z), fachada voltada para +z. */
function makeRamenShop(x, z, haloTex, lanterns) {
  const g = new THREE.Group();
  const w = 2.4; const d = 1.8; const h = 1.25;
  const front = z + d / 2;
  g.add(box(w + 0.06, 0.16, d + 0.06, mat(0x6e4b3c), x, 0, z));
  g.add(box(w, h, d, mat(0xf3e2c8), x, 0, z));
  g.add(gableRoof(d + 0.5, 0.62, w + 0.4, mat(0x56638c), x, h, z, true));
  g.add(box(w + 0.4, 0.07, 0.09, mat(0x434e73), x, h + 0.59, z));
  // Fachada: vigas de madeira, vitrine quente e porta com cortina de pano.
  g.add(box(w + 0.02, 0.12, 0.06, mat(COLORS.wood), x, h - 0.12, front + 0.02));
  g.add(box(w * 0.62, 0.5, 0.04, mat(COLORS.windowWarm, { emissive: COLORS.windowWarm, glow: 0.9 }), x + 0.42, 0.32, front + 0.02));
  for (let i = 0; i < 4; i++) g.add(box(0.04, 0.52, 0.06, mat(COLORS.wood), x + 0.42 - w * 0.31 + i * (w * 0.62 / 3), 0.31, front + 0.03));
  const doorX = x - w / 2 + 0.42;
  g.add(box(0.5, 0.82, 0.04, mat(0xffd894, { emissive: 0xffc06a, glow: 0.7 }), doorX, 0.16, front + 0.02));
  const curtain = mat(0x3f5590);
  for (let i = 0; i < 3; i++) g.add(box(0.15, 0.32, 0.03, curtain, doorX - 0.16 + i * 0.16, 0.66, front + 0.06));
  g.add(ball(0.045, mat(0xffffff), doorX, 0.83, front + 0.08, 1, 1, 0.3, 10)); // glifo circular, sem letra
  // Toldo inclinado e placa de madeira com glifos abstratos (discos e onda).
  const awning = box(w + 0.1, 0.05, 0.5, mat(COLORS.vermilion), x, 1.0, front + 0.2);
  awning.rotation.x = 0.28;
  g.add(awning);
  g.add(box(1.3, 0.34, 0.06, mat(0x7b4a3a), x, h + 0.08, front + 0.08));
  g.add(box(1.1, 0.24, 0.02, mat(0xfff4e2), x, h + 0.13, front + 0.12));
  for (let i = 0; i < 3; i++) g.add(ball(0.06, mat(COLORS.vermilion), x - 0.32 + i * 0.32, h + 0.25, front + 0.135, 1, 1, 0.25, 10));
  // Janela lateral quente (face +x) e banquinhos com balcao externo.
  g.add(box(0.04, 0.4, 0.9, mat(COLORS.windowWarm, { emissive: COLORS.windowWarm, glow: 0.8 }), x + w / 2 + 0.01, 0.42, z + 0.1));
  g.add(box(1.1, 0.06, 0.22, mat(COLORS.woodLight), x + 0.42, 0.42, front + 0.42));
  for (let i = 0; i < 3; i++) g.add(cyl(0.07, 0.07, 0.24, mat(COLORS.vermilion), x + 0.06 + i * 0.36, 0, front + 0.72, 10));
  g.add(makeLantern(doorX - 0.36, 0.95, front + 0.14, 0.13, haloTex, lanterns));
  g.add(makeLantern(x + w / 2 - 0.1, 0.95, front + 0.42, 0.13, haloTex, lanterns));
  // Estandartes de pano (so cor, sem texto).
  for (const [bx, color] of [[x - w / 2 - 0.2, 0xf5c3d2], [x + w / 2 + 0.2, 0x9fd3e6]]) {
    g.add(cyl(0.02, 0.02, 1.25, mat(0x5b4a44), bx, 0, front + 0.3, 6));
    g.add(box(0.03, 0.75, 0.24, mat(color), bx, 0.38, front + 0.42));
  }
  return g;
}

/** Varal de lanternas na pracinha entre dois postes de madeira. */
function makeLanternString(x0, x1, z, haloTex, lanterns) {
  const g = new THREE.Group();
  const top = 1.55;
  for (const x of [x0, x1]) g.add(cyl(0.04, 0.05, top, mat(COLORS.wood), x, 0, z, 8));
  const pts = [];
  const n = 6;
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    pts.push(new THREE.Vector3(x0 + (x1 - x0) * u, top - 0.22 * Math.sin(Math.PI * u), z));
  }
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x4a3c3c })));
  for (let i = 1; i < n; i++) {
    const u = i / n;
    g.add(makeLantern(x0 + (x1 - x0) * u, top - 0.22 * Math.sin(Math.PI * u) - 0.15, z, 0.09, haloTex, lanterns));
  }
  return g;
}

/** Postes de concreto com travessa e fios caidos entre eles. */
function makePolesAndWires(points) {
  const g = new THREE.Group();
  const poleMat = mat(0xb9b3ad);
  const height = 2.5;
  for (const [x, z] of points) {
    g.add(cyl(0.045, 0.06, height, poleMat, x, 0, z, 8));
    g.add(box(0.06, 0.05, 0.5, mat(0x8e8782), x, height - 0.25, z));
  }
  const wireMat = new THREE.LineBasicMaterial({ color: 0x5a5560 });
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i]; const [bx, bz] = points[i + 1];
    for (const off of [-0.18, 0.18]) {
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        pts.push(new THREE.Vector3(ax + (bx - ax) * u, height - 0.22 - 0.35 * Math.sin(Math.PI * u), az + (bz - az) * u + off));
      }
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
    }
  }
  return g;
}

/** Maquina de bebidas com painel iluminado de quadradinhos coloridos (sem texto). */
function makeVendingMachine(x, z) {
  const g = new THREE.Group();
  g.add(box(0.32, 0.72, 0.36, mat(0xeef3f8), x, 0, z));
  g.add(box(0.02, 0.36, 0.28, mat(0xd8f0ff, { emissive: 0xcfeeff, glow: 0.8 }), x + 0.17, 0.3, z));
  const dots = [0xf08a8a, 0x8ac9f0, 0xf3d27a, 0x9ad99a];
  for (let i = 0; i < 4; i++) g.add(box(0.02, 0.05, 0.05, mat(dots[i]), x + 0.185, 0.52, z - 0.09 + i * 0.06));
  return shadowed(g);
}

export function createBuildings() {
  const group = new THREE.Group();
  const lanterns = [];
  const haloTex = makeHaloTexture();
  const houses = [
    { x: 3.1, z: -0.35, w: 2.6, d: 1.6, h: 1.55, roof: 0x7189b4 },
    { x: 3.6, z: -3.15, w: 2.0, d: 1.2, h: 1.0, roof: 0xd99480 },
    { x: -3.6, z: 0.2, w: 1.5, d: 2.2, h: 1.35, roof: 0x7caa92, ridgeAlongX: false },
    { x: -3.6, z: 3.35, w: 1.5, d: 1.8, h: 1.0, roof: 0xc990a6, ridgeAlongX: false },
    { x: -4.3, z: -3.4, w: 1.6, d: 1.0, h: 0.9, roof: 0x7189b4 },
  ];
  for (const h of houses) group.add(makeHouse(h));
  group.add(makeRamenShop(3.1, 2.4, haloTex, lanterns));
  group.add(makeLanternString(1.45, 4.75, 4.42, haloTex, lanterns));
  group.add(makePolesAndWires([[0.45, -3.3], [0.45, 1.1], [0.45, 4.45]]));
  group.add(makeVendingMachine(4.75, 0.95));
  function update(t) {
    // Respiracao suave das lanternas: 4 ciclos inteiros por laco, fase por lanterna.
    for (const l of lanterns) {
      const s = 0.5 + 0.5 * Math.sin(cycles(t, 4) + l.phase);
      l.bodyMat.emissiveIntensity = 1.05 + 0.35 * s;
      l.halo.material.opacity = 0.55 + 0.3 * s;
    }
  }
  return { group, update };
}
