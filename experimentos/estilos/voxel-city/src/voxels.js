/**
 * Blocos de construcao do "Voxel City": tudo na cena e caixa (voxel) desenhada
 * por InstancedMesh, uma chamada de desenho por familia de objetos.
 *
 * Fluxo de dados: city.js e traffic.js juntam caixas num `VoxelBatch`
 * (estatico: predios, chao, arvores) e chamam `build(material)`; para objetos
 * que se movem (carros, pessoas, luzes que mudam de cor) usam
 * `createDynamicBoxes(count, material)` + `placeBox(...)` a cada quadro.
 * Convencao: (x, z) e o centro da caixa e y e a BASE (a caixa cresce para cima).
 */

import * as THREE from 'three';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const tmpMatrix = new THREE.Matrix4();
const tmpPos = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpScale = new THREE.Vector3();
const tmpColor = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** Acumula caixas estaticas e gera um InstancedMesh com cor por instancia. */
export class VoxelBatch {
  constructor() {
    this.boxes = [];
  }

  /** Acrescenta uma caixa: centro (x, z), base y, tamanho (sx, sy, sz), cor hex e giro em y. */
  add(x, y, z, sx, sy, sz, color, rotY = 0) {
    this.boxes.push({ x, y, z, sx, sy, sz, color, rotY });
  }

  /** Cria o InstancedMesh (projeta e recebe sombra). */
  build(material) {
    const mesh = new THREE.InstancedMesh(UNIT_BOX, material, Math.max(1, this.boxes.length));
    this.boxes.forEach((b, i) => placeBox(mesh, i, b.x, b.y, b.z, b.sx, b.sy, b.sz, b.rotY, b.color));
    mesh.count = this.boxes.length;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** InstancedMesh de caixas para objetos animados (posicao/cor reescritas a cada quadro). */
export function createDynamicBoxes(count, material) {
  const mesh = new THREE.InstancedMesh(UNIT_BOX, material, Math.max(1, count));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  placeBox(mesh, 0, 0, -99, 0, 0, 0, 0, 0, 0x000000); // garante instanceColor alocado
  return mesh;
}

/** Posiciona a caixa i; `color` pode ser hex ou THREE.Color. Marca os buffers para envio. */
export function placeBox(mesh, i, x, y, z, sx, sy, sz, rotY, color) {
  tmpPos.set(x, y, z);
  tmpQuat.setFromAxisAngle(UP, rotY);
  tmpScale.set(Math.max(sx, 1e-4), Math.max(sy, 1e-4), Math.max(sz, 1e-4));
  mesh.setMatrixAt(i, tmpMatrix.compose(tmpPos, tmpQuat, tmpScale));
  mesh.setColorAt(i, color instanceof THREE.Color ? color : tmpColor.setHex(color));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}
