/**
 * Renderizacao deterministica quadro a quadro: abre index.html?capture=1 no
 * Chromium (WebGL por software), pede cada quadro com renderFrame(t) (tempo
 * controlado por codigo, nunca relogio real), grava PNGs 270x480 em frames/ e
 * monta o MP4 com ffmpeg (nearest-neighbor 270x480 -> 1080x1920, H.264 com
 * `-tune grain`, para o ponteado de 4x4 px sobreviver a compressao).
 *
 * Fluxo de dados: serve.mjs serve a pasta -> Playwright carrega a pagina ->
 * page.evaluate(renderFrame) devolve o PNG em base64 -> frames/NNNN.png ->
 * ffmpeg -> out/mini-worlds.mp4. Retomavel: quadros ja existentes sao pulados.
 *
 * Uso: node render.mjs [--duration=28] [--seed=7] [--fps=30] [--limit=N] [--clean]
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const FRAMES_DIR = path.join(ROOT, 'frames');
const OUT_FILE = path.join(ROOT, 'out', 'mini-worlds.mp4');
const MAX_SECONDS = 30; // I-MW-04: o video nunca passa de 30 s
const OUT_W = 1080;
const OUT_H = 1920;
/** Resolucao interna (igual a src/config.js INTERNAL_W/H) usada no viewport da captura. */
const INTERNAL_W = 270;
const INTERNAL_H = 480;
/** Qualidade H.264: crf mais baixo + tune grain preservam o ponteado (I-MW-04: mp4 < 15 MB). */
const CRF = Number(process.env.MW_CRF) || 32;
const MAX_MB = 15;

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const duration = Math.min(MAX_SECONDS - 0.5, Math.max(6, Number(args.duration) || 28));
const fps = Number(args.fps) || 30;
const seed = Number(args.seed) || 7;
const total = Math.round(duration * fps);
const limit = Number(args.limit) || total;

function loadPlaywright() {
  try { return require('playwright'); } catch { throw new Error('Pacote "playwright" nao encontrado (instale-o ou exporte NODE_PATH).'); }
}

async function main() {
  if (args.clean) fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  const { chromium } = loadPlaywright();
  const { server, port } = await startServer(0);
  const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: INTERNAL_W, height: INTERNAL_H } });
  page.on('pageerror', (e) => console.error('pageerror:', e.message));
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

/** Monta o MP4 H.264 yuv420p com faststart, ampliando com nearest-neighbor. */
function encode() {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(FRAMES_DIR, '%04d.png'),
    '-vf', `scale=${OUT_W}:${OUT_H}:flags=neighbor,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-tune', 'grain', '-crf', String(CRF),
    '-t', String(MAX_SECONDS - 0.5), '-movflags', '+faststart', '-an', OUT_FILE], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg falhou');
  const mb = fs.statSync(OUT_FILE).size / 1e6;
  console.log(`Video: ${OUT_FILE} (${mb.toFixed(1)} MB, crf ${CRF})`);
  if (mb >= MAX_MB) throw new Error(`mp4 com ${mb.toFixed(1)} MB passa do limite de ${MAX_MB} MB: suba MW_CRF.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
