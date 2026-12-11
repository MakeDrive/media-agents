/**
 * Fio condutor do video: o ceu percorre amanhecer -> dia -> por do sol -> noite
 * -> madrugada e volta ao amanhecer (I-MW-01: primeiro e ultimo quadro iguais).
 *
 * Fluxo de dados: scene.js chama `skyAt(u)` com u = t/DURATION em [0,1) e recebe
 * as cores do ceu/neblina/luzes e o fator de noite (0..1) que os mundos usam
 * para acender janelas, cristais e lava. `createSky` monta a cupula do ceu
 * (gradiente por vertice, com poucas faixas de proposito), as estrelas (parte
 * delas piscando), o sol e a lua, e os reposiciona junto da camera a cada quadro.
 *
 * Astros (v2): a elevacao de cada um e funcao de u com periodo exato 1 (janela
 * [nascer, por] dentro de [0,1]); fora da janela o disco fica abaixo do horizonte
 * e se funde na cor da nevoa. Em u=0 e u=1 o sol esta escondido na nevoa e a lua
 * ja se pos, entao o ultimo quadro fecha com o primeiro. A lua so aparece depois
 * que o sol tocou a nevoa (nunca os dois inteiros juntos), e os dois ficam sempre
 * dentro da area segura do quadro (SAFE_MARGIN das bordas).
 */

import * as THREE from 'three';
import { clamp01, smooth } from './rng.js';
import { DURATION } from './config.js';

const KEYS = [
  { u: 0.0, top: 0x7a5aa8, hor: 0xf4a27c, sun: 0xffb48a, sunI: 1.0, amb: 0x9a82b0, ambI: 0.75, night: 0.15 },
  { u: 0.17, top: 0x6aa8e8, hor: 0xf8dcb0, sun: 0xfff0d0, sunI: 1.3, amb: 0xb0c0e0, ambI: 0.85, night: 0 },
  { u: 0.33, top: 0x3d86e0, hor: 0xc4e4f6, sun: 0xffffff, sunI: 1.5, amb: 0xc4d4ec, ambI: 0.9, night: 0 },
  { u: 0.5, top: 0x6a3c94, hor: 0xff8458, sun: 0xff9a60, sunI: 1.25, amb: 0x9a72a4, ambI: 0.8, night: 0.4 },
  // Noite (v2): zenite mais escuro, horizonte mantido; luz ambiente azulada mais forte e
  // luz direcional fria da lua, para caverna e vulcao nao virarem silhueta preta.
  { u: 0.67, top: 0x1c1f45, hor: 0x4a3f7a, sun: 0x9ab4ff, sunI: 1.0, amb: 0x5a6aa0, ambI: 1.35, night: 1 },
  { u: 0.83, top: 0x1f1d4c, hor: 0x5a3e86, sun: 0xa0b4ff, sunI: 1.0, amb: 0x5e6aa4, ambI: 1.3, night: 0.9 },
  { u: 1.0, top: 0x7a5aa8, hor: 0xf4a27c, sun: 0xffb48a, sunI: 1.0, amb: 0x9a82b0, ambI: 0.75, night: 0.15 },
];

/** Raio da cupula e distancia em que os astros sao desenhados. */
const DOME_RADIUS = 120;
const ASTRO_DISTANCE = 95;
/** Raios dos discos (v2: ~22% menores que na v1, que usava 5 e 3.6). */
const SUN_RADIUS = 3.9;
const MOON_RADIUS = 2.8;
/** Cores do sol: alto (amarelo claro) e baixo (laranja do entardecer/amanhecer). */
const SUN_HIGH_COLOR = 0xfff2a0;
const SUN_LOW_COLOR = 0xff9a4a;
const MOON_COLOR = 0xdfe8ff;
/**
 * Janelas (em u) e elevacoes (rad) dos astros: [abaixo do horizonte, logo acima da
 * nevoa, pico]. v3: nas duas pontas da janela o astro sobe/desce da nevoa com
 * smoothstep de EMERGE_SECONDS (a v2 usava sqrt(sin) e o sol surgia em ~0,5 s).
 */
const SUN_WINDOW = [0.0, 0.53];
const MOON_WINDOW = [0.55, 0.94];
const SUN_ELEV = [-0.05, 0.06, 0.19];
const MOON_ELEV = [-0.04, 0.05, 0.16];
const EMERGE_SECONDS = 3.2;
/** Deslocamento lateral (unidades a ASTRO_DISTANCE): sol a direita, lua a esquerda. */
const SUN_SIDE = 16;
const MOON_SIDE = -16;
/** Area segura: fracao da largura/altura que o disco inteiro deixa livre em cada borda. */
const SAFE_MARGIN = 0.08;
/** Estrelas: quantidade, fracao que pisca, tamanho em px da resolucao interna. */
const STAR_COUNT = 100;
const TWINKLE_FRACTION = 0.1;
const STAR_SIZE_PX = 1;
/** Ciclos de piscar por loop (inteiros, I-MW-01) de cada grupo de estrelas piscantes. */
const TWINKLE_CYCLES = [11, 17];

const scratch = { top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), amb: new THREE.Color(), sunI: 0, ambI: 0, night: 0 };
const cA = new THREE.Color();
const cB = new THREE.Color();

/** Interpola os keyframes em u (reaproveita o mesmo objeto para nao gerar lixo). */
export function skyAt(u) {
  let i = 0;
  while (i < KEYS.length - 2 && u >= KEYS[i + 1].u) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const k = smooth(0, 1, clamp01((u - a.u) / (b.u - a.u)));
  for (const name of ['top', 'hor', 'sun', 'amb']) scratch[name].copy(cA.set(a[name])).lerp(cB.set(b[name]), k);
  scratch.sunI = a.sunI + (b.sunI - a.sunI) * k;
  scratch.ambI = a.ambI + (b.ambI - a.ambI) * k;
  scratch.night = a.night + (b.night - a.night) * k;
  scratch.u = u;
  return scratch;
}

/**
 * Elevacao (rad) de um astro em u: borda em smoothstep (EMERGE_SECONDS) do horizonte
 * ate logo acima da nevoa nas duas pontas da janela, mais um arco seno ate o pico.
 * I-MW-01: depende so de u em [0,1); as janelas ficam dentro de [0,1], entao o valor
 * em u=1 (fim) e igual ao de u=0 (inicio).
 */
function astroElevation(u, [u0, u1], [eLow, eClear, ePeak]) {
  if (u <= u0 || u >= u1) return eLow;
  const emerge = EMERGE_SECONDS / DURATION;
  const edge = smooth(u0, u0 + emerge, u) * (1 - smooth(u1 - emerge, u1, u));
  const arc = Math.sin((Math.PI * (u - u0)) / (u1 - u0));
  return eLow + (eClear - eLow) * edge + (ePeak - eClear) * arc * edge;
}

/** Disco chapado (sol/lua) sem iluminacao nem neblina. */
function disc(color, radius) {
  return new THREE.Mesh(new THREE.CircleGeometry(radius, 8), new THREE.MeshBasicMaterial({ color, fog: false }));
}

/** Nuvem de pontos de estrelas (posicoes ja sorteadas), tamanho fixo em pixels. */
function starPoints(positions) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: STAR_SIZE_PX, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
  return new THREE.Points(geo, mat);
}

/** Sorteia as estrelas e separa a fracao que pisca em grupos de fase distinta. */
function createStars(rng) {
  const groups = [[], ...TWINKLE_CYCLES.map(() => [])];
  for (let i = 0; i < STAR_COUNT; i++) {
    const az = rng.range(0, Math.PI * 2);
    const el = rng.range(0.06, 1.2);
    const p = [Math.cos(az) * Math.cos(el) * 110, Math.sin(el) * 110, Math.sin(az) * Math.cos(el) * 110];
    const twinkle = rng() < TWINKLE_FRACTION;
    groups[twinkle ? 1 + (i % TWINKLE_CYCLES.length) : 0].push(...p);
  }
  return groups.map(starPoints);
}

export function createSky(rng) {
  const domeGeo = new THREE.SphereGeometry(DOME_RADIUS, 14, 10);
  const colors = new Float32Array(domeGeo.attributes.position.count * 3);
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -10;

  const stars = createStars(rng);
  const sun = disc(SUN_HIGH_COLOR, SUN_RADIUS);
  const moon = disc(MOON_COLOR, MOON_RADIUS);
  const group = new THREE.Group();
  group.add(dome, ...stars, sun, moon);

  const top = new THREE.Color();
  const tmp = new THREE.Color();
  const sunHigh = new THREE.Color(SUN_HIGH_COLOR);
  const sunLow = new THREE.Color(SUN_LOW_COLOR);
  const moonColor = new THREE.Color(MOON_COLOR);
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const ndc = new THREE.Vector3();

  /**
   * Posiciona o disco preso ao enquadramento (I-MW-02) e o puxa para dentro da area
   * segura: projeta em NDC, limita x/y descontando o raio do disco e desprojeta.
   */
  function place(mesh, elev, side, radius, camera) {
    mesh.position.copy(forward).multiplyScalar(Math.cos(elev) * ASTRO_DISTANCE).addScaledVector(right, side).setY(Math.sin(elev) * ASTRO_DISTANCE);
    mesh.quaternion.copy(camera.quaternion); // billboard: o disco sempre encara a camera
    const rY = radius / ASTRO_DISTANCE / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const rX = rY / camera.aspect;
    const limX = 1 - 2 * SAFE_MARGIN - rX;
    const limY = 1 - 2 * SAFE_MARGIN - rY;
    ndc.copy(mesh.position).add(group.position).project(camera);
    if (Math.abs(ndc.x) > limX || ndc.y > limY) {
      ndc.x = THREE.MathUtils.clamp(ndc.x, -limX, limX);
      ndc.y = Math.min(ndc.y, limY);
      mesh.position.copy(ndc.unproject(camera)).sub(group.position);
    }
  }

  /**
   * Quanto do disco esta acima do horizonte (0 = inteiro dentro da nevoa, 1 = livre).
   * Abaixo disso a cor do disco se funde na cor do horizonte (nasce/se poe na nevoa).
   */
  const aboveHaze = (elev, radius) => smooth(-radius / ASTRO_DISTANCE, radius / ASTRO_DISTANCE, elev);

  return {
    group,
    /** Atualiza cores e posicoes do ceu para o estado `s` e a camera atual. */
    update(s, camera) {
      const pos = domeGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const h = clamp01(pos.getY(i) / DOME_RADIUS);
        top.copy(s.hor).lerp(tmp.copy(s.top), Math.pow(h, 0.7));
        colors.set([top.r, top.g, top.b], i * 3);
      }
      domeGeo.attributes.color.needsUpdate = true;
      group.position.copy(camera.position);
      group.updateMatrixWorld();
      const starAlpha = clamp01((s.night - 0.5) * 2);
      stars[0].material.opacity = starAlpha;
      TWINKLE_CYCLES.forEach((n, k) => {
        // I-MW-01: numero inteiro de piscadas no loop.
        stars[k + 1].material.opacity = starAlpha * (0.55 + 0.45 * Math.sin(2 * Math.PI * n * s.u + k * 2.1));
      });
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      right.set(-forward.z, 0, forward.x);

      const sunE = astroElevation(s.u, SUN_WINDOW, SUN_ELEV);
      const sunUp = aboveHaze(sunE, SUN_RADIUS);
      place(sun, sunE, SUN_SIDE, SUN_RADIUS, camera);
      // Cor do sol: laranja perto do horizonte, amarelo claro no alto; funde na nevoa.
      sun.material.color.copy(sunLow).lerp(sunHigh, smooth(0.02, SUN_ELEV[2], sunE)).lerp(s.hor, 1 - sunUp);
      sun.visible = sunUp > 0;

      const moonE = astroElevation(s.u, MOON_WINDOW, MOON_ELEV);
      const moonUp = aboveHaze(moonE, MOON_RADIUS);
      place(moon, moonE, MOON_SIDE, MOON_RADIUS, camera);
      moon.material.color.copy(moonColor).lerp(s.hor, 1 - moonUp);
      moon.visible = moonUp > 0;
    },
  };
}
