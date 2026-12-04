/**
 * Via elevada e trem de metro em miniatura: tabuleiro sobre pilares, ponte em
 * arco vermelho sobre o canal e um trem de tres vagoes que sai de um tunel e
 * entra no outro.
 *
 * Fluxo de dados: scene.js chama `createTrain(renderer)` e recebe
 * { group, update }. `update(t)` posiciona o trem a partir de
 * u = ramp(t, 1) dividido em PASSES janelas: em cada passagem ele percorre a via em TRAVEL_FRAC do
 * periodo e passa o resto escondido nos tuneis; o sentido alterna a cada
 * passagem (PASSES e par, entao t = DURATION repete t = 0). Planos de corte
 * (clipping) escondem os vagoes alem dos portais, para que nada apareca fora
 * da base flutuante.
 */

import * as THREE from 'three';
import { CANAL, COLORS, RAIL, ramp } from './config.js';
import { box, mat, shadowed } from './kit.js';

/**
 * Passagens por laco (PAR: o sentido alterna e o laco fecha) e fracao de cada
 * passagem em que o trem esta na via (o resto, dentro dos tuneis). Com 2
 * passagens a 0.6 o trem sumia ~40% do laco; 4 a 0.8 deixa a via vazia so
 * ~1,2 s por passagem.
 */
const PASSES = 4;
const TRAVEL_FRAC = 0.8;
/** Vagao: comprimento, largura e altura (cabe no portal de 0.78 x 0.78). */
const CAR_LEN = 1.45;
const CAR_W = 0.58;
const CAR_H = 0.58;
const CAR_GAP = 0.08;
const CARS = 3;
const TRAIN_LEN = CARS * CAR_LEN + (CARS - 1) * CAR_GAP;

function buildViaduct() {
  const g = new THREE.Group();
  const deckMat = mat(0xe3ddd3);
  const len = RAIL.portalX * 2 + 0.2;
  g.add(box(len, 0.16, 0.74, deckMat, 0, RAIL.deckY - 0.16, RAIL.z));
  // Trilhos e dormentes.
  g.add(box(len, 0.03, 0.05, mat(0x6d6870), 0, RAIL.deckY + 0.02, RAIL.z - 0.17));
  g.add(box(len, 0.03, 0.05, mat(0x6d6870), 0, RAIL.deckY + 0.02, RAIL.z + 0.17));
  for (let x = -RAIL.portalX + 0.1; x < RAIL.portalX; x += 0.3) g.add(box(0.08, 0.02, 0.5, mat(0xa58a74), x, RAIL.deckY, RAIL.z));
  // Pilares fora do vao do canal; sobre o canal, arco vermelho com montantes.
  const pillarMat = mat(0xd6cfc6);
  for (let x = -3.6; x <= 3.7; x += 1.45) {
    if (x > CANAL.x0 - 0.4 && x < CANAL.x1 + 0.4) continue;
    g.add(box(0.26, RAIL.deckY - 0.16, 0.5, pillarMat, x, 0, RAIL.z));
  }
  const arcMat = mat(COLORS.vermilion);
  const span = CANAL.x1 - CANAL.x0 + 1.2;
  const cx = (CANAL.x0 + CANAL.x1) / 2;
  for (const side of [-0.3, 0.3]) {
    const pts = Array.from({ length: 13 }, (_, i) => {
      const u = i / 12;
      return new THREE.Vector3(cx - span / 2 + span * u, (RAIL.deckY - 0.2) * Math.sin(Math.PI * u) - 0.15, RAIL.z + side);
    });
    g.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.06, 6), arcMat)));
    for (let i = 1; i < 6; i++) {
      const u = i / 6;
      const y = (RAIL.deckY - 0.2) * Math.sin(Math.PI * u) - 0.15;
      g.add(box(0.05, RAIL.deckY - 0.16 - y, 0.05, arcMat, cx - span / 2 + span * u, y, RAIL.z + side));
    }
  }
  return g;
}

/** Um vagao: caixa verde-menta com faixa creme e faixa vermelha, janelas e teto cinza-lilas. */
function buildCar(clipMats, isCab, facing) {
  const g = new THREE.Group();
  const clip = (m) => { const c = m.clone(); clipMats.push(c); return c; };
  const body = clip(mat(0x63c2a8));
  const stripe = clip(mat(COLORS.vermilion));
  const glass = clip(mat(0x51618c, { emissive: 0xcfe6ff, glow: 0.25 }));
  const roof = clip(mat(0xc9c6cf));
  const h = CAR_H; const w = CAR_W;
  g.add(box(CAR_LEN, h, w, body, 0, 0.06, 0));
  g.add(box(CAR_LEN + 0.005, 0.07, w + 0.01, stripe, 0, 0.12, 0));
  g.add(box(CAR_LEN + 0.004, 0.24, w + 0.008, clip(mat(0xfbf4e6)), 0, 0.3, 0));
  g.add(box(CAR_LEN * 0.86, 0.15, w + 0.014, glass, 0, 0.345, 0));
  g.add(box(CAR_LEN * 0.96, 0.06, w * 0.8, roof, 0, 0.06 + h, 0));
  g.add(box(CAR_LEN * 0.9, 0.06, w * 0.7, clip(mat(0x55515c)), 0, 0, 0));
  if (isCab) {
    const nose = box(0.06, 0.22, w * 0.86, glass, facing * (CAR_LEN / 2 + 0.01), 0.33, 0);
    g.add(nose);
    g.add(box(0.03, 0.05, 0.08, clip(mat(0xfff1b8, { emissive: 0xfff1b8, glow: 1 })), facing * (CAR_LEN / 2 + 0.02), 0.1, 0.13));
    g.add(box(0.03, 0.05, 0.08, clip(mat(0xfff1b8, { emissive: 0xfff1b8, glow: 1 })), facing * (CAR_LEN / 2 + 0.02), 0.1, -0.13));
  }
  return g;
}

export function createTrain(renderer) {
  renderer.localClippingEnabled = true;
  const group = new THREE.Group();
  group.add(buildViaduct());
  const clipMats = [];
  const train = new THREE.Group();
  const cars = [];
  for (let i = 0; i < CARS; i++) {
    const car = buildCar(clipMats, i === 0 || i === CARS - 1, i === 0 ? 1 : -1);
    car.position.x = -i * (CAR_LEN + CAR_GAP);
    cars.push(car);
    train.add(car);
  }
  // Recorte alem dos portais (o trem "some" dentro do morro).
  const planes = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), RAIL.portalX), new THREE.Plane(new THREE.Vector3(1, 0, 0), RAIL.portalX)];
  // clipShadows: sem ele o trem escondido no tunel ainda projetava sombra em
  // degraus na face do morro (o recorte so valia para a cor, nao para a sombra).
  for (const m of clipMats) { m.clippingPlanes = planes; m.clipShadows = true; }
  train.position.set(0, RAIL.deckY + 0.03, RAIL.z);
  group.add(train);

  const travel = RAIL.portalX * 2 + TRAIN_LEN + 0.1; // da cabeca escondida a cauda escondida
  function update(t) {
    // u percorre o laco UMA vez e e dividido em PASSES janelas. (Antes era
    // ramp(t, PASSES) e depois * PASSES de novo: PASSES^2 passagens por laco.)
    const u = ramp(t, 1);
    const pass = Math.floor(u * PASSES);
    const local = u * PASSES - pass;
    const dir = pass % 2 === 0 ? 1 : -1;
    // Movimento com partida e chegada suaves (smoothstep) dentro da janela de viagem.
    const k = Math.min(1, local / TRAVEL_FRAC);
    const eased = k * k * (3 - 2 * k) * 0.35 + k * 0.65;
    const head = -RAIL.portalX - CAR_LEN / 2 + eased * travel;
    train.visible = local < TRAVEL_FRAC;
    train.scale.x = dir;
    train.position.x = dir * head;
    // Pequeno balanco vertical dos vagoes (apenas visual, sempre periodico em u).
    cars.forEach((c, i) => { c.position.y = 0.012 * Math.sin(local * 40 + i * 1.3); });
  }
  return { group, update };
}
