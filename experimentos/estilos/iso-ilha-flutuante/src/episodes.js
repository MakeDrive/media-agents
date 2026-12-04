/**
 * Linha do tempo da serie "Incident Island" (modo de episodio da Ilha Flutuante):
 * tres episodios de 24 s contados como UMA historia continua de 72 s
 * ("tempo de historia" tau). O episodio N cobre tau em [24(N-1), 24N).
 *
 * Fluxo de dados: director.js converte o tempo local do quadro (t, 0..24 s) em
 * tau com `storyTime(ep, t)` e pede `storyState(tau)`, um objeto so de numeros
 * (tempestade, chuva, flash de raio, estado do Nucleo, fluxo da cachoeira,
 * janelas, nuvem de falha, arco-iris, escudo e pose do Cuidador). Nenhum valor
 * depende de relogio real nem de three.js: e uma funcao pura de tau.
 *
 * Continuidade por construcao: o ultimo quadro do ep. N (tau = 24N - 1/30) e o
 * primeiro do ep. N+1 (tau = 24N) sao instantes vizinhos da MESMA funcao, e
 * toda trilha tem valor igual em tau = 0 e tau = 72 (o ep. 3 termina como o
 * ep. 1 comeca). O angulo das pas do moinho e a integral da velocidade,
 * normalizada para dar um numero inteiro de quartos de volta em 72 s.
 * Os limites de raio (no maximo 2 flashes por segundo, risco de
 * fotossensibilidade) sao garantidos pelo espacamento minimo de STRIKES.
 */

export const EPISODE_SECONDS = 24;
export const EPISODE_COUNT = 3;
export const STORY_SECONDS = EPISODE_SECONDS * EPISODE_COUNT;

/** Converte o tempo local do episodio em tempo de historia (limites defensivos). */
export function storyTime(ep, t) {
  const episode = Math.min(EPISODE_COUNT, Math.max(1, Math.round(ep)));
  const local = Math.min(EPISODE_SECONDS, Math.max(0, t));
  return (episode - 1) * EPISODE_SECONDS + local;
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;

/** Trilha por chaves [tau, valor] com transicao suave entre chaves; fora delas, valor da ponta. */
function track(keys) {
  return (tau) => {
    if (tau <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1] = keys[i];
      if (tau <= t1) {
        const [t0, v0] = keys[i - 1];
        return lerp(v0, v1, smooth((tau - t0) / Math.max(1e-6, t1 - t0)));
      }
    }
    return keys[keys.length - 1][1];
  };
}

/** Pulso de 0 a 1 em [a, b] com bordas suaves de `edge` s (piscadas, janelas). */
function pulse(tau, a, b, edge = 0.06) {
  return smooth((tau - a) / edge) * (1 - smooth((tau - (b - edge)) / edge));
}

// --- Ceu, chuva e nuvem de falha -------------------------------------------------
const storm = track([[0, 0], [25.5, 0], [32.5, 1], [52.8, 1], [59.5, 0], [72, 0]]);
const rain = track([[0, 0], [28.5, 0], [32, 1], [52.6, 1], [56.2, 0], [72, 0]]);
/** Nuvem de falha: aparece no horizonte no fim do ep. 1, chega no ep. 2, se desfaz no ep. 3. */
const cloudVisible = track([[0, 0], [14.8, 0], [19.5, 1], [56.2, 1], [59.2, 0], [72, 0]]);
const cloudApproach = track([[0, 0], [25, 0], [31.5, 1], [72, 1]]);
const cloudDissolve = track([[0, 0], [52.8, 0], [58.2, 1], [72, 1]]);

/**
 * Raios (tau do pico). Espacamento minimo de 1,5 s: bem abaixo do limite de
 * 2 flashes por segundo (fotossensibilidade). Cada flash sobe em 0,05 s e
 * decai em 0,3 s, sem repique.
 */
export const STRIKES = [31.3, 33.7, 35.5, 38.1, 40.7, 43.4, 45.9];
export const MIN_STRIKE_GAP_S = 1.5;
const FLASH_ATTACK = 0.05;
const FLASH_DECAY = 0.3;

/** Envelope do flash e indice do raio ativo (-1 sem raio). */
function lightning(tau) {
  for (let i = 0; i < STRIKES.length; i++) {
    const dt = tau - STRIKES[i];
    if (dt > -FLASH_ATTACK && dt < FLASH_DECAY) {
      const env = dt < 0 ? 1 + dt / FLASH_ATTACK : Math.pow(1 - dt / FLASH_DECAY, 2);
      return { flash: env, strike: i };
    }
  }
  return { flash: 0, strike: -1 };
}

// --- Maquinas da ilha ------------------------------------------------------------
/** Velocidade relativa das pas (1 = giro normal do video de laco). */
const millSpeed = track([[0, 1], [32.2, 1], [34.3, 0], [54.6, 0], [57.8, 1], [72, 1]]);
const BASE_TURNS_PER_S = 5 / EPISODE_SECONDS; // igual ao BLADE_TURNS do windmill.js
const MILL_STEP = 0.02;
const MILL_STOP_DEG = 20;
const MILL_TABLE = (() => {
  const table = [0];
  for (let i = 1; i * MILL_STEP <= STORY_SECONDS + 1e-9; i++) {
    const a = millSpeed((i - 1) * MILL_STEP);
    const b = millSpeed(i * MILL_STEP);
    table.push(table[i - 1] + 0.5 * (a + b) * MILL_STEP);
  }
  return table;
})();
// Normaliza para um numero inteiro de quartos de volta em 72 s (4 pas: laco exato).
const MILL_INTEGRAL = MILL_TABLE[MILL_TABLE.length - 1];
const MILL_RATE = Math.round(BASE_TURNS_PER_S * MILL_INTEGRAL * 4) / 4 / MILL_INTEGRAL;
/**
 * Angulo (rad) em que as pas param travadas: escolhido para nenhuma pa cobrir o
 * Nucleo nem o Cuidador na sacada (conferido nas capturas). A defasagem e
 * constante, entao nao afeta o laco.
 */
const MILL_STOP_ANGLE = (MILL_STOP_DEG * Math.PI) / 180;
const MILL_OFFSET = MILL_STOP_ANGLE + 2 * Math.PI * MILL_RATE * MILL_TABLE[Math.round(34.3 / MILL_STEP)];

/** Angulo das pas (rad) no tempo de historia, com o tranco do travamento. */
function millAngle(tau) {
  const x = Math.min(STORY_SECONDS, Math.max(0, tau)) / MILL_STEP;
  const i = Math.min(MILL_TABLE.length - 2, Math.floor(x));
  const integral = lerp(MILL_TABLE[i], MILL_TABLE[i + 1], x - i);
  const jam = tau > 34.3 && tau < 35.3 ? 0.07 * Math.sin((tau - 34.3) * 38) * (1 - (tau - 34.3)) : 0;
  return -2 * Math.PI * MILL_RATE * integral + MILL_OFFSET + jam;
}

const flowBase = track([[0, 1], [33, 1], [40.4, 0.04], [54.2, 0.04], [57.6, 1], [72, 1]]);
/** Soluços da cachoeira: cortes curtos e irregulares nas janelas de falha e de volta. */
function waterFlow(tau) {
  const inFail = tau > 33 && tau < 40.6;
  const inBack = tau > 54.2 && tau < 57.8;
  if (!inFail && !inBack) return flowBase(tau);
  const period = inFail ? 1.15 : 0.85;
  const ph = (tau % period) / period;
  const cut = pulse(ph, 0.15, 0.55, 0.08) * (0.55 + 0.45 * Math.abs(Math.sin(tau * 2.3)));
  return flowBase(tau) * (1 - 0.85 * cut);
}

/** Janelas e lampiao: piscam antes de apagar (35,4 s) e voltam quando o Nucleo volta. */
function windows(tau) {
  if (tau < 35.4) return 1;
  if (tau < 36.3) return 0.25 + 0.75 * pulse(tau, 35.62, 35.92, 0.04);
  if (tau < 55.0) return 0;
  return track([[55.0, 0], [55.6, 1]])(tau);
}

// --- Nucleo ------------------------------------------------------------------------
const FAIL_START = 25.6;
const FAIL_DYING = 38.4;
const CORE_OFF_AT = 39.4;

/** Primeiros avisos (fim do ep. 1): duas piscadas vermelhas curtas sobre o azul. */
function warningBlink(tau) {
  return tau >= 21 && tau < 23.2 ? pulse(tau, 21.0, 21.45) + pulse(tau, 22.55, 22.9) : 0;
}

/** Falha: vermelho pulsando entre forte e fraco, 1 Hz e depois 1,4 Hz (sem estrobo). */
function failBlink(tau) {
  const hz = tau < 33 ? 1.0 : 1.4;
  const ph = ((tau - FAIL_START) * hz) % 1;
  return pulse(ph, 0, 0.5, 0.1);
}

const coreLevel = track([[0, 1], [38.4, 1], [39.4, 0], [52.3, 0], [52.7, 1.9], [56.5, 1.45], [66.6, 1.45], [67.5, 1.75], [70.5, 1], [72, 1]]);

/** Estado do Nucleo: nivel (0 apagado, 1 normal, >1 forte), vermelho (0..1) e brilho extra. */
function coreState(tau) {
  let level = coreLevel(tau);
  let red = 0;
  if (tau < FAIL_START) {
    red = warningBlink(tau);
  } else if (tau < FAIL_DYING) {
    // Vermelho fixo (nunca volta ao azul na falha) e o brilho pulsa.
    const enter = smooth((tau - FAIL_START) / 0.3);
    red = enter;
    level *= lerp(1, 0.35 + 0.75 * failBlink(tau), enter);
  } else if (tau < CORE_OFF_AT) {
    // Ultimos suspiros antes de apagar.
    red = 1;
    level *= 0.35 + 0.5 * pulse(tau, 38.6, 38.95, 0.04);
  }
  // Tentativa de religar durante o conserto (azul fraco, curto).
  if (tau > 50.7 && tau < 51.2) level = 0.6 * pulse(tau, 50.75, 51.1, 0.04);
  return { level, red, burst: pulse(tau, 52.3, 53.6, 0.35) };
}

// --- Escudo, arco-iris e faiscas de conserto ---------------------------------------
const rainbow = track([[0, 0], [57.2, 0], [60.2, 1], [64.6, 1], [67.6, 0], [72, 0]]);

/** Escudo: na mao do Cuidador (carry), montado ao lado do Nucleo e absorvido por ele. */
function shieldState(tau) {
  if (tau < 55.5 || tau >= 68.6) return { mode: 'hidden', k: 0, glow: 0 };
  if (tau < 57.5) return { mode: 'carry', k: smooth((tau - 56.3) / 1.2), pop: smooth((tau - 55.5) / 0.4), glow: 0 };
  if (tau < 66.6) return { mode: 'mounted', k: 1, glow: pulse(tau, 57.5, 59.0, 0.5) };
  return { mode: 'merge', k: smooth((tau - 66.6) / 2.0), glow: 1 };
}

const workSparks = (tau) => pulse(tau, 49.3, 52.5, 0.2);

// --- Cuidador ----------------------------------------------------------------------
/**
 * Pontos de referencia do Cuidador (espaco da ilha, grama em y=0). As poses
 * no moinho (escada e sacada) sao resolvidas por director.js a partir da
 * geometria do moinho; aqui so os nomes.
 */
export const KEEPER_SPOTS = {
  home: { x: -0.3, y: 0, z: 0.1 },
  pond: { x: -0.55, y: 0, z: 1.0 },
  center: { x: 0.6, y: 0, z: -0.1 },
};
export const YAW_CAMERA = Math.PI / 4;

/**
 * Segmentos do Cuidador: cada um vai do fim do anterior ate `to` (nome de ponto)
 * no modo dado. `yaw`: angulo final quando parado (undefined = mantem; 'travel'
 * = direcao do deslocamento; 'mill' = virado para o moinho). `look`: inclinacao
 * da cabeca (+ = para cima). `act`: gesto dos bracos (reach, work, hop, wave).
 */
export const KEEPER_SEGMENTS = [
  { t1: 2.2, mode: 'idle', to: 'home', yaw: YAW_CAMERA, look: 0, scan: true },
  { t1: 6.4, mode: 'walk', to: 'pond' },
  { t1: 8.6, mode: 'idle', to: 'pond', yaw: 2.3, look: -0.25 },
  { t1: 13.6, mode: 'walk', to: 'ladderBase' },
  { t1: 16.6, mode: 'idle', to: 'ladderBase', yaw: 'mill', look: 0.55 },
  { t1: 20.6, mode: 'walk', to: 'center' },
  { t1: 21.4, mode: 'idle', to: 'center', yaw: YAW_CAMERA, look: 0 },
  { t1: 22.4, mode: 'idle', to: 'center', yaw: 1.55, look: 0.25 },
  { t1: 26.0, mode: 'idle', to: 'center', yaw: 1.55, look: 0.25 },
  { t1: 28.0, mode: 'idle', to: 'center', yaw: 1.2, look: 0.55 },
  { t1: 29.8, mode: 'idle', to: 'center', yaw: 1.55, look: 0.3, act: 'hop' },
  { t1: 32.2, mode: 'run', to: 'ladderBase' },
  { t1: 32.7, mode: 'idle', to: 'ladderBase', yaw: 'ladder', look: 0.3 },
  { t1: 39.4, mode: 'climb', to: 'ladderTop' },
  { t1: 40.6, mode: 'walk', to: 'balcony' },
  { t1: 41.4, mode: 'idle', to: 'balcony', yaw: 'core', look: 0.6 },
  { t1: 45.6, mode: 'idle', to: 'balcony', yaw: 'core', look: 0.6, act: 'reach' },
  { t1: 49.3, mode: 'idle', to: 'balcony', yaw: 'core', look: 0.6 },
  { t1: 52.5, mode: 'idle', to: 'balcony', yaw: 'core', look: 0.7, act: 'work' },
  { t1: 53.8, mode: 'idle', to: 'balcony', yaw: 'core', look: 0.6, act: 'hop' },
  { t1: 55.5, mode: 'idle', to: 'balcony', yaw: 'core', look: 0.5 },
  { t1: 57.6, mode: 'idle', to: 'balcony', yaw: 'core', look: 0.5, act: 'place' },
  { t1: 58.8, mode: 'idle', to: 'balcony', yaw: 'core', look: 0.45 },
  { t1: 59.6, mode: 'walk', to: 'ladderTop' },
  { t1: 64.4, mode: 'climbDown', to: 'ladderBase' },
  { t1: 64.9, mode: 'idle', to: 'ladderBase', yaw: 'travelNext', look: 0 },
  { t1: 70.2, mode: 'walk', to: 'home' },
  { t1: 71.0, mode: 'idle', to: 'home', yaw: YAW_CAMERA, look: 0 },
  { t1: STORY_SECONDS, mode: 'idle', to: 'home', yaw: YAW_CAMERA, look: 0 },
];

/** Estado completo da ilha no tempo de historia tau (funcao pura). */
export function storyState(tau) {
  const { flash, strike } = lightning(tau);
  return {
    tau,
    storm: storm(tau),
    rain: rain(tau),
    flash,
    strike,
    cloud: { visible: cloudVisible(tau), approach: cloudApproach(tau), dissolve: cloudDissolve(tau) },
    millAngle: millAngle(tau),
    flow: waterFlow(tau),
    windows: windows(tau),
    core: coreState(tau),
    workSparks: workSparks(tau),
    shield: shieldState(tau),
    rainbow: rainbow(tau),
  };
}

export const easing = { smooth, clamp01, lerp, pulse };
