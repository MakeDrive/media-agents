/**
 * Renderizacao deterministica quadro a quadro da "Ponte Sakura" (diorama
 * isometrico em miniatura): abre index.html?capture=1 no Chromium (WebGL por
 * software, SwiftShader), pede cada quadro com window.renderFrame(t) (tempo
 * controlado por codigo, nunca relogio real), grava PNGs em frames/ e monta o
 * MP4 com ffmpeg.
 *
 * Fluxo de dados: serve.mjs serve a pasta -> Playwright carrega a pagina ->
 * page.evaluate(renderFrame) devolve o PNG em base64 -> frames/NNNN.png ->
 * ffmpeg (H.264 yuv420p 1080x1920, faststart, sem audio) -> out/iso-ponte-sakura.mp4.
 * Retomavel: quadros ja existentes sao pulados (use --clean para recomecar).
 *
 * Uso: node render.mjs [--duration=24] [--seed=11] [--fps=30] [--limit=N] [--clean]
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

// --- Constantes do estilo (o resto do arquivo e o harness comum) ---
const VIDEO_NAME = 'iso-ponte-sakura';
const RENDER_W = 1080; // a pagina ja desenha na resolucao final (arestas nitidas do brinquedo)
const RENDER_H = 1920;
const SCALE_FLAGS = 'lanczos';
const CRF = 22; // cena pastel lisa comprime bem; 22 mantem as petalas nitidas abaixo de 12 MB
const DEFAULT_DURATION = 24;
const DEFAULT_SEED = 11;
const DEFAULT_FPS = 30;
const MIN_DURATION = 20;
const MAX_DURATION = 28; // o video nunca passa de 30 s
const OUT_W = 1080;
const OUT_H = 1920;

const require = createRequire(import.meta.url);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const FRAMES_DIR = path.join(ROOT, 'frames');
const OUT_FILE = path.join(ROOT, 'out', `${VIDEO_NAME}.mp4`);

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const duration = Math.min(MAX_DURATION, Math.max(MIN_DURATION, Number(args.duration) || DEFAULT_DURATION));
const fps = Number(args.fps) || DEFAULT_FPS;
const seed = Number(args.seed) || DEFAULT_SEED;
const total = Math.round(duration * fps);
const limit = Number(args.limit) || total;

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
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.goto(`http://127.0.0.1:${port}/index.html?capture=1&duration=${duration}&seed=${seed}&fps=${fps}`);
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

/** Monta o MP4 H.264 yuv420p com faststart em 1080x1920, sem trilha de audio. */
function encode() {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(FRAMES_DIR, '%04d.png'),
    '-frames:v', String(total), '-vf', `scale=${OUT_W}:${OUT_H}:flags=${SCALE_FLAGS},format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(CRF), '-r', String(fps),
    '-movflags', '+faststart', '-an', OUT_FILE], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg falhou');
  console.log(`Video: ${OUT_FILE} (${(fs.statSync(OUT_FILE).size / 1e6).toFixed(1)} MB)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
