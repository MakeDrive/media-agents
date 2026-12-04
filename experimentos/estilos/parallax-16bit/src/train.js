/**
 * Trem a vapor do "Parallax 16-bit": locomotiva e dois vagoes em pixel art
 * desenhados por retangulos, rodas com raio girando em 8 passos, biela,
 * sacolejo de 1 px nas juntas do trilho, janelas que acendem nos biomas
 * escuros, farol com facho pontilhado e fumaca em baforadas.
 *
 * Fluxo de dados: scene.js chama `drawTrain(frame, t)` depois de drawTrack e
 * antes de drawFront. O trem nao anda na tela (o mundo passa por ele); tudo
 * que se move nele usa `ramp`/`cycles` com ciclos inteiros no laco (rodas,
 * sacolejo, fumaca). A cor das janelas segue o bioma da camada do trilho no
 * pixel (`biomeAt`), entao acendem quando a frente de troca passa pelo vagao.
 */

import { PERIOD, RAIL_Y, SPEED, cycles, ramp } from './config.js';
import { biomeAt } from './biomes.js';
import { bayer, rgb } from './pixel.js';

const C = {
  body: rgb('#b83236'), bodyLight: rgb('#e05a4e'), dark: rgb('#1c1a24'), metal: rgb('#5a5a6a'),
  gold: rgb('#f0c050'), cream: rgb('#eadcae'), creamShade: rgb('#c2b088'), roof: rgb('#4a3a46'),
  glass: rgb('#a8d8f0'), lit: rgb('#ffd860'), lamp: rgb('#fff4b0'), smoke: rgb('#e8e8f0'), smokeShade: rgb('#a8a8bc'),
};
const LOCO_X = 108;
const CAR_XS = [70, 32];
const CAR_W = 34;
const WHEEL_R = 4;
/** Voltas inteiras das rodas no laco (rolam sem patinar na velocidade do trilho). */
const WHEEL_CYCLES = Math.round(PERIOD.track / (2 * Math.PI * WHEEL_R));
const SMOKE_PUFFS = 7;
const SMOKE_CYCLES = 16;
const JOINT_CYCLES = Math.round(PERIOD.track / 48); // uma junta de trilho a cada 48 px
const DARK_BIOMES = new Set(['snow', 'neon']);

function rect(frame, x, y, w, h, color) {
  frame.rect(Math.round(x), Math.round(y), w, h, color);
}

function disc(frame, cx, cy, r, color) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) frame.set(cx + x, cy + y, color);
}

/** Roda com aro, cubo e um raio que gira em 8 passos (pixel art). */
function wheel(frame, cx, cy, r, step) {
  disc(frame, cx, cy, r, C.dark);
  disc(frame, cx, cy, r - 1, C.metal);
  const a = (step / 8) * Math.PI * 2;
  for (let k = -r + 1; k <= r - 1; k++) frame.set(cx + Math.round(Math.cos(a) * k), cy + Math.round(Math.sin(a) * k), C.dark);
  frame.set(cx, cy, C.gold);
}

/** Janela: vidro de dia, acesa nos biomas escuros (por pixel, acompanha a frente de troca). */
function windowRect(frame, x, y, w, h, t) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const dark = DARK_BIOMES.has(biomeAt(x + i, y + j, t, SPEED.track));
      frame.set(x + i, y + j, dark ? C.lit : j === 0 ? C.cream : C.glass);
    }
  }
}

function drawCar(frame, x0, t, bob) {
  const y0 = RAIL_Y - 22 + bob;
  rect(frame, x0 + 1, y0, CAR_W - 2, 2, C.roof);
  rect(frame, x0, y0 + 2, CAR_W, 13, C.cream);
  rect(frame, x0, y0 + 13, CAR_W, 2, C.creamShade);
  rect(frame, x0, y0 + 10, CAR_W, 1, C.body);
  for (let k = 0; k < 4; k++) windowRect(frame, x0 + 3 + k * 8, y0 + 4, 5, 4, t);
  rect(frame, x0 - 2, y0 + 13, 2, 1, C.dark); // engate
  const step = Math.floor(ramp(t, WHEEL_CYCLES) * 8);
  for (const wx of [5, 10, 24, 29]) wheel(frame, x0 + wx, RAIL_Y - 3, 2, step);
}

function drawLoco(frame, t, bob) {
  const x0 = LOCO_X;
  const y = RAIL_Y + bob;
  rect(frame, x0 - 1, y - 26, 15, 2, C.dark); // teto da cabine
  rect(frame, x0, y - 24, 13, 18, C.body);
  rect(frame, x0, y - 24, 13, 1, C.bodyLight);
  windowRect(frame, x0 + 4, y - 21, 5, 5, t);
  rect(frame, x0 + 13, y - 17, 26, 11, C.body); // caldeira
  rect(frame, x0 + 13, y - 17, 26, 2, C.bodyLight);
  for (const bx of [19, 27, 35]) rect(frame, x0 + bx, y - 17, 1, 11, C.gold);
  rect(frame, x0 + 39, y - 18, 4, 12, C.dark); // caixa de fumaca
  rect(frame, x0 + 31, y - 25, 4, 8, C.dark); // chamine
  rect(frame, x0 + 30, y - 26, 6, 2, C.dark);
  rect(frame, x0 + 22, y - 20, 4, 3, C.gold); // domo
  rect(frame, x0 + 43, y - 15, 2, 3, C.lamp); // farol
  rect(frame, x0, y - 6, 45, 2, C.dark); // estrado
  for (let k = 0; k < 4; k++) rect(frame, x0 + 45 + k, y - 5 + k, 1, 4 - k, C.dark); // limpa-trilhos
  const step = Math.floor(ramp(t, WHEEL_CYCLES) * 8);
  wheel(frame, x0 + 6, RAIL_Y - 3, 3, step);
  for (const wx of [17, 26, 35]) wheel(frame, x0 + wx, RAIL_Y - 4, WHEEL_R, step);
  const a = (step / 8) * Math.PI * 2;
  rect(frame, x0 + 17 + Math.round(Math.cos(a) * 2), RAIL_Y - 4 + Math.round(Math.sin(a) * 2), 19, 1, C.gold); // biela
}

/** Facho do farol nos biomas escuros: cone pontilhado a frente da locomotiva. */
function drawBeam(frame, t) {
  const fx = LOCO_X + 45;
  const fy = RAIL_Y - 14;
  for (let dx = 1; dx < 40; dx++) {
    const spread = Math.floor(dx * 0.3);
    for (let dy = -spread; dy <= spread; dy++) {
      const x = fx + dx;
      const y = fy + dy;
      if (!DARK_BIOMES.has(biomeAt(x, y, t, SPEED.track))) continue;
      if (bayer(x, y) < 0.32 * (1 - dx / 40)) frame.set(x, y, C.lamp);
    }
  }
}

/** Baforadas: nascem na chamine, sobem e ficam para tras, somem por pontilhado. */
function drawSmoke(frame, t, bob) {
  const sx = LOCO_X + 33;
  const sy = RAIL_Y - 28 + bob;
  for (let i = 0; i < SMOKE_PUFFS; i++) {
    const age = ramp(t, SMOKE_CYCLES, i / SMOKE_PUFFS);
    const cx = Math.round(sx - age * 64);
    const cy = Math.round(sy - age * 24 - Math.sin(age * Math.PI) * 4 + 2 * Math.sin(cycles(t, 5) + i));
    const r = Math.round(2 + age * 6);
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y > r * r || bayer(cx + x, cy + y) > 1.25 * (1 - age)) continue;
        frame.set(cx + x, cy + y, y > r * 0.3 ? C.smokeShade : C.smoke);
      }
    }
  }
}

/** Trem completo para o instante t. */
export function drawTrain(frame, t) {
  const bobAt = (phase) => (ramp(t, JOINT_CYCLES, phase) < 0.08 ? -1 : 0);
  drawSmoke(frame, t, bobAt(0));
  CAR_XS.forEach((x, i) => drawCar(frame, x, t, bobAt(0.2 + i * 0.25)));
  drawLoco(frame, t, bobAt(0));
  drawBeam(frame, t);
}
