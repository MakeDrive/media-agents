/**
 * Renderizacao deterministica quadro a quadro da "Ilha Flutuante" (estilo E2): abre
 * index.html?capture=1 no Chromium (WebGL por software, SwiftShader), pede
 * cada quadro com window.renderFrame(t) (tempo controlado por codigo, nunca
 * relogio real), grava PNGs em frames/ e monta o MP4 com ffmpeg.
 *
 * Fluxo de dados: serve.mjs serve a pasta -> Playwright carrega a pagina ->
 * page.evaluate(renderFrame) devolve o PNG em base64 -> frames/NNNN.png ->
 * ffmpeg (RENDER nativo 1080x1920; o scale so atua se RENDER mudar; H.264 yuv420p, faststart) -> out/iso-ilha-flutuante.mp4.
 * Retomavel: quadros ja existentes sao pulados (use --clean para recomecar).
 *
 * Uso: node render.mjs [--duration=24] [--seed=11] [--fps=30] [--limit=N] [--clean]
 * Modo de episodio ("Incident Island"): node render.mjs --ep N [--out caminho.mp4]
 * (N = 1..3; duracao fixa de 24 s, quadros em frames-epN/, video padrao
 * out/incident-island-N.mp4). Sem --ep, o video de laco e o mesmo de sempre.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

// --- Constantes do estilo (o resto do arquivo e o harness comum) ---
const VIDEO_NAME = 'iso-ilha-flutuante';
const RENDER_W = 1080; // resolucao em que a pagina desenha (9:16, nativa); igual a src/config.js
const RENDER_H = 1920;
const SCALE_FLAGS = 'lanczos'; // so atua se RENDER for menor que a saida
const CRF = 19; // degrades suaves comprimem bem: 19 fica perto de 9 MB em 24 s (limite 12 MB)
// Episodios: chuva e raios custam bits; 21 deixa o ep. 2 (o mais pesado) perto de 10 MB (19 dava 13 MB).
const EPISODE_CRF = 21;
const DEFAULT_DURATION = 24;
const DEFAULT_SEED = 11;
const DEFAULT_FPS = 30;
const MIN_DURATION = 20;
const MAX_DURATION = 28; // o video nunca passa de 30 s
const OUT_W = 1080;
const OUT_H = 1920;

const require = createRequire(import.meta.url);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const EPISODE_COUNT = 3;
const EPISODE_DURATION = 24; // igual a EPISODE_SECONDS de src/episodes.js

const args = parseArgs(process.argv.slice(2));
const ep = Math.round(Number(args.ep) || 0);
if (args.ep !== undefined && !(ep >= 1 && ep <= EPISODE_COUNT)) throw new Error(`--ep deve ser 1..${EPISODE_COUNT}`);
const FRAMES_DIR = path.join(ROOT, ep ? `frames-ep${ep}` : 'frames');
const OUT_FILE = typeof args.out === 'string' ? path.resolve(args.out) : path.join(ROOT, 'out', ep ? `incident-island-${ep}.mp4` : `${VIDEO_NAME}.mp4`);
const duration = ep ? EPISODE_DURATION : Math.min(MAX_DURATION, Math.max(MIN_DURATION, Number(args.duration) || DEFAULT_DURATION));
const fps = Number(args.fps) || DEFAULT_FPS;
const seed = Number(args.seed) || DEFAULT_SEED;
const total = Math.round(duration * fps);
const limit = Number(args.limit) || total;

/** Le `--chave=valor`, `--chave valor` e `--flag` (valor true). */
function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const [k, v] = argv[i].slice(2).split('=');
    if (v !== undefined) out[k] = v;
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) out[k] = argv[++i];
    else out[k] = true;
  }
  return out;
}

/** Carrega o Playwright local ou, na falta, o instalado globalmente (npm root -g). */
function loadPlaywright() {
  try { return require('playwright'); } catch { /* tenta o global */ }
  try { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } catch {
    throw new Error('Pacote "playwright" nao encontrado (instale-o ou exporte NODE_PATH).');
  }
}

async function main() {
  if (args.clean) fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  const { chromium } = loadPlaywright();
  const { server, port } = await startServer(0);
  const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: RENDER_W, height: RENDER_H } });
  page.on('pageerror', (e) => console.error('pageerror:', e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html?capture=1&duration=${duration}&seed=${seed}&fps=${fps}&ep=${ep}`);
  await page.waitForFunction(() => window.experimentReady === true, null, { timeout: 60000 });
  const started = Date.now();
  let done = 0;
  for (let i = 0; i < Math.min(total, limit); i++) {
    const file = path.join(FRAMES_DIR, `${String(i).padStart(4, '0')}.png`);
    if (fs.existsSync(file)) continue;
    const dataUrl = await page.evaluate((t) => window.renderFrame(t), i / fps);
    fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    if (++done % 50 === 0) console.log(`quadro ${i + 1}/${total} (${((Date.now() - started) / 1000).toFixed(0)}s)`);
  }
  await browser.close();
  server.close();
  if (limit < total) { console.log('Parcial (--limit): video nao montado.'); return; }
  encode();
}

/** Monta o MP4 H.264 yuv420p com faststart, ampliando para 1080x1920. */
function encode() {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(FRAMES_DIR, '%04d.png'),
    '-frames:v', String(total), '-vf', `scale=${OUT_W}:${OUT_H}:flags=${SCALE_FLAGS},format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(ep ? EPISODE_CRF : CRF), '-r', String(fps),
    '-movflags', '+faststart', '-an', OUT_FILE], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg falhou');
  console.log(`Video: ${OUT_FILE} (${(fs.statSync(OUT_FILE).size / 1e6).toFixed(1)} MB)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
