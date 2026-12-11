/**
 * Camera de travelling: percorre o anel de mundos em movimento continuo.
 *
 * Fluxo de dados: scene.js chama `placeCamera(camera, u)` com u em [0,1) e
 * `worldFocus(u, i)` para saber quanto cada mundo esta "em cena". A camera
 * orbita o anel por fora e sempre olha para o ponto do anel logo a sua frente.
 *
 * v2: cada trecho de mundo (DURATION/WORLD_COUNT s) tem uma estadia com deriva
 * lenta (DWELL_DRIFT do arco) e uma travessia curta (TRANSIT_SECONDS) com easing
 * quintico in-out centrada no meio do trecho, para nao sobrar ceu vazio entre
 * ilhas. A derivada nunca zera (a deriva garante movimento continuo) e e
 * continua entre trechos. A distancia e a altura variam periodicamente, e u=1
 * coincide com u=0 (I-MW-01: loop sem emenda). A camera fica sempre fora do raio
 * dos mundos (I-MW-03: nunca atravessa geometria), porque orbita a
 * RING_RADIUS + distancia, com distancia > ISLAND_RADIUS.
 */

import { WORLD_COUNT, RING_RADIUS, DURATION } from './config.js';
import { clamp01, smooth } from './rng.js';

/** Duracao (s) da travessia entre dois mundos e fracao do arco percorrida na estadia. */
const TRANSIT_SECONDS = 0.75;
const DWELL_DRIFT = 0.14;
/** Distancia media da camera ate o anel e amplitude (mais perto no mundo). */
const CAMERA_DISTANCE = 12.4;
const CAMERA_DISTANCE_SWING = 1.0;
/** Distancia (em trechos) do centro do mundo ate onde ele conta inteiro / nada "em cena". */
const FOCUS_FULL = 0.4;
const FOCUS_NONE = 0.5;
/**
 * Faixa da "presenca" (v3): 1 enquanto o mundo esta em cena OU e o destino/origem da
 * travessia (d <= 0.5) e 0 quando e so vizinho de fundo (d >= 1). scene.js usa para
 * recuar as ilhas de fundo sem mexer na que entra durante a travessia.
 */
const PRESENCE_FULL = 0.5;
const PRESENCE_NONE = 0.75;

/** Angulo do mundo i no anel; usado tambem por scene.js para posiciona-lo. */
export function worldAngle(i) {
  return (i * 2 * Math.PI) / WORLD_COUNT;
}

/** Easing quintico (derivadas 1a e 2a nulas nas pontas). */
function smootherstep(x) {
  const k = clamp01(x);
  return k * k * k * (k * (6 * k - 15) + 10);
}

/**
 * Avanco dentro de um trecho, f em [0,1) -> [0,1): deriva linear + travessia curta
 * no meio. g(0)=0, g(1)=1 e g'(0)=g'(1)=DWELL_DRIFT (continuo entre trechos).
 */
function segmentProgress(f) {
  const width = clamp01((TRANSIT_SECONDS * WORLD_COUNT) / DURATION);
  return DWELL_DRIFT * f + (1 - DWELL_DRIFT) * smootherstep((f - 0.5) / width + 0.5);
}

/** Distancia circular (em trechos) entre o instante u e o centro do mundo i. */
function worldDistance(u, i) {
  const x = u * WORLD_COUNT;
  const half = WORLD_COUNT / 2;
  return Math.abs(((((x - i + half) % WORLD_COUNT) + WORLD_COUNT) % WORLD_COUNT) - half);
}

/** Quanto o mundo i esta em cena no instante u (1 = estadia, 0 = travessia/longe). */
export function worldFocus(u, i) {
  return 1 - smooth(FOCUS_FULL, FOCUS_NONE, worldDistance(u, i));
}

/** Presenca do mundo i (1 = em cena ou na travessia de/para ele, 0 = so fundo). */
export function worldPresence(u, i) {
  return 1 - smooth(PRESENCE_FULL, PRESENCE_NONE, worldDistance(u, i));
}

/** Distancia maxima da camera ate o centro de uma ilha (lado oposto do anel). */
export const MAX_ISLAND_DISTANCE = 2 * RING_RADIUS + CAMERA_DISTANCE + CAMERA_DISTANCE_SWING;

/** Posiciona e orienta a camera para o instante normalizado u. */
export function placeCamera(camera, u) {
  const x = u * WORLD_COUNT;
  const k = Math.floor(x);
  const f = x - k;
  const theta = ((k + segmentProgress(f)) * 2 * Math.PI) / WORLD_COUNT;
  const phase = 2 * Math.PI * x;
  const distance = CAMERA_DISTANCE - CAMERA_DISTANCE_SWING * Math.cos(phase); // mais perto no mundo
  const height = 3.9 + 0.9 * Math.sin(phase + 0.8);
  const radius = RING_RADIUS + distance;
  camera.position.set(Math.sin(theta) * radius, height, Math.cos(theta) * radius);
  const lead = 0.03 * Math.sin(phase);
  camera.lookAt(
    Math.sin(theta + lead) * RING_RADIUS,
    1.6 + 0.4 * Math.sin(phase + 2),
    Math.cos(theta + lead) * RING_RADIUS
  );
  camera.rotation.z += 0.025 * Math.sin(phase + 1.3); // leve balanco, periodico
}
