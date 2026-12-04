/**
 * Camera de travelling: percorre o anel de mundos em movimento continuo.
 *
 * Fluxo de dados: scene.js chama `placeCamera(camera, u)` com u em [0,1). A
 * camera orbita o anel por fora e sempre olha para o ponto do anel logo a sua
 * frente. O avanco angular desacelera perto de cada mundo (ele "respira" em
 * cena) e acelera na passagem entre dois mundos, mas nunca para (derivada
 * minima > 0). A distancia e a altura variam periodicamente, e u=1 coincide com
 * u=0 (I-MW-01: loop sem emenda). A camera fica sempre fora do raio dos mundos
 * (I-MW-03: nunca atravessa geometria), porque orbita a RING_RADIUS + distancia.
 */

import { WORLD_COUNT, RING_RADIUS } from './config.js';

/** Angulo do mundo i no anel; usado tambem por scene.js para posiciona-lo. */
export function worldAngle(i) {
  return (i * 2 * Math.PI) / WORLD_COUNT;
}

/** Posiciona e orienta a camera para o instante normalizado u. */
export function placeCamera(camera, u) {
  const x = u * WORLD_COUNT;
  const k = Math.floor(x);
  const f = x - k;
  // Avanco com atraso perto de f=0: derivada = 1 - 0.65*cos(2*pi*f) >= 0.35.
  const eased = f - (0.65 * Math.sin(2 * Math.PI * f)) / (2 * Math.PI);
  const theta = ((k + eased) * 2 * Math.PI) / WORLD_COUNT;
  const phase = 2 * Math.PI * x;
  const distance = 12.4 - 1.0 * Math.cos(phase); // mais perto no mundo, mais longe na passagem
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
