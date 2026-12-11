/**
 * Particulas de pixel do "Parallax 16-bit": passaros batendo asas na
 * floresta, poeira no deserto, neve caindo e chuva na cidade neon.
 *
 * Fluxo de dados: scene.js chama `drawWeather(frame, t)` por ultimo. Cada
 * particula tem posicao em funcao de `ramp(t, n)` com n INTEIRO (atravessa a
 * tela um numero inteiro de vezes no laco) e so e desenhada onde o bioma do
 * pixel (frente de troca na velocidade do trilho) for o seu.
 */

import { H, SEED, SPEED, W, cycles, makeRng, ramp } from './config.js';
import { biomeAt } from './biomes.js';
import { mod, rgb } from './pixel.js';

const BIRD = rgb('#26263a');
const DUST = rgb('#f6dca0');
const SNOW = rgb('#ffffff');
const SNOW_SHADE = rgb('#c8d4ec');
const RAIN = rgb('#8a9ae0');
const WRAP = 24; // margem fora da tela para a particula reaparecer sem estalo

const rng = makeRng(SEED + 101);
const flakes = Array.from({ length: 120 }, () => ({ x0: rng() * W, y0: rng() * H, nx: 6 + Math.floor(rng() * 6), ny: 5 + Math.floor(rng() * 5), big: rng() < 0.2, ph: rng() * 6.28 }));
const drops = Array.from({ length: 90 }, () => ({ x0: rng() * W, y0: rng() * H, nx: 10 + Math.floor(rng() * 6), ny: 22 + Math.floor(rng() * 10) }));
const motes = Array.from({ length: 36 }, () => ({ x0: rng() * W, y: 190 + Math.floor(rng() * 100), nx: 14 + Math.floor(rng() * 10), ph: rng() * 6.28 }));
const birds = Array.from({ length: 5 }, (_, i) => ({ dx: i * 9 - (i % 2) * 4, dy: Math.abs(i - 2) * 4, ph: i * 1.7 }));

function put(frame, x, y, color, biome, t) {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= W || yi >= H) return;
  if (biomeAt(xi, yi, t, SPEED.track) === biome) frame.set(xi, yi, color);
}

/** Posicao que atravessa a largura (W + 2*WRAP) n vezes no laco, da direita para a esquerda. */
function wrapX(x0, t, n) {
  return mod(x0 - ramp(t, n) * (W + 2 * WRAP), W + 2 * WRAP) - WRAP;
}

function drawBirds(frame, t) {
  const bx = wrapX(W, t, 2);
  const by = 92 + 6 * Math.sin(cycles(t, 3));
  for (const b of birds) {
    const up = Math.sin(cycles(t, 120) + b.ph) > 0;
    const x = bx + b.dx;
    const y = by + b.dy;
    put(frame, x, y, BIRD, 'forest', t);
    put(frame, x - 1, y + (up ? -1 : 0), BIRD, 'forest', t);
    put(frame, x + 1, y + (up ? -1 : 0), BIRD, 'forest', t);
    put(frame, x - 2, y + (up ? -2 : 1), BIRD, 'forest', t);
    put(frame, x + 2, y + (up ? -2 : 1), BIRD, 'forest', t);
  }
}

export function drawWeather(frame, t) {
  drawBirds(frame, t);
  for (const m of motes) put(frame, wrapX(m.x0, t, m.nx), m.y + Math.sin(cycles(t, 4) + m.ph), DUST, 'desert', t);
  for (const f of flakes) {
    const x = wrapX(f.x0, t, f.nx) + 2 * Math.sin(cycles(t, 6) + f.ph);
    const y = mod(f.y0 + ramp(t, f.ny) * (H + 2 * WRAP), H + 2 * WRAP) - WRAP;
    put(frame, x, y, SNOW, 'snow', t);
    if (f.big) { put(frame, x + 1, y, SNOW_SHADE, 'snow', t); put(frame, x, y + 1, SNOW_SHADE, 'snow', t); }
  }
  for (const d of drops) {
    const x = wrapX(d.x0, t, d.nx);
    const y = mod(d.y0 + ramp(t, d.ny) * (H + 2 * WRAP), H + 2 * WRAP) - WRAP;
    for (let k = 0; k < 4; k++) put(frame, x - Math.floor(k / 2), y + k, RAIN, 'neon', t);
  }
}
