/**
 * Renderizacao deterministica dos clipes do "esquema-tecnico-002" (B-roll do
 * video 002): abre index.html?capture=1 no Chromium (canvas 2D),
 * pede cada quadro com window.renderFrame(t) (tempo por codigo), grava PNGs em
 * frames/<clipe>-<proporcao>-<paleta>/ e monta o MP4 com ffmpeg.
 *
 * Fluxo de dados: serve.mjs serve experimentos/estilos/ -> Playwright carrega
 * /esquema-tecnico-002/index.html?clip=..&aspect=..&duration=.. -> renderFrame(t) devolve
 * PNG base64 -> frames/... -> ffmpeg (H.264 yuv420p, faststart, sem audio)
 * -> out/<clipe>-<9x16|16x9>.mp4. Retomavel: quadros existentes sao pulados.
 *
 * Uso:
 *   node render.mjs --clip 01-hook --aspect 9x16       # um clipe
 *   node render.mjs --all [--aspect 16x9]              # todos (uma ou as duas proporcoes)
 *   node render.mjs --clip 04-domino --stills 2,6,10 --stills-dir /tmp/x   # so quadros soltos
 * Opcoes: --scale 0.5 (rascunho), --limit N, --clean, --crf N, --guides,
 *   --paleta <papel|grafite|planta|kraft> (vai para a pagina como ?paleta=; padrao = campo
 *   `paleta` de roteiros/narracao/002.json, D-20261210-2215-g), --out-dir DIR (padrao out/),
 *   --duration S (so com --clip; padrao = duracao da narracao em src/config.js),
 *   --durations-file tempos.json (le batidas[].id/duracao; vale para --all).
 * Quadros = ceil(duracao * 30): o clipe nunca fica mais curto que a narracao.
 * Harness copiado/adaptado de iso-ilha-flutuante/render.mjs (divida DRY no README).
 * Sem WebGL: o Chromium so precisa do canvas 2D.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PAGE, startServer } from './serve.mjs';
import { CLIPS } from './src/config.js'; // fonte unica das duracoes nominais

const ASPECTS = { '9x16': [1080, 1920], '16x9': [1920, 1080] };
const FPS = 30;
const DEFAULT_CRF = 20;
const MAX_BYTES = 12e6; // limite do pedido; se passar, re-encoda com crf maior
const MAX_CRF = 30;

const require = createRequire(import.meta.url);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = parseArgs(process.argv.slice(2));
/** JSON de narracao do video 002: guarda a paleta escolhida para o video (D-20261210-2215-g). */
const NARRACAO_JSON = path.resolve(ROOT, '../../../roteiros/narracao/002.json');
const PALETA = paletaPedida();
const OUT_DIR = path.resolve(String(args['out-dir'] || path.join(ROOT, 'out')));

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

function loadPlaywright() {
  try { return require('playwright'); } catch { /* tenta o global */ }
  try { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } catch {
    throw new Error('Pacote "playwright" nao encontrado (instale-o ou exporte NODE_PATH).');
  }
}

/**
 * Paleta do render: --paleta, senao o campo `paleta` do JSON de narracao, senao 'papel'.
 * Nome invalido falha explicito (a pagina cairia em 'papel' sem avisar).
 */
function paletaPedida() {
  let nome = args.paleta;
  if (nome === undefined) {
    try { nome = JSON.parse(fs.readFileSync(NARRACAO_JSON, 'utf8')).paleta; } catch { nome = undefined; }
  }
  nome = String(nome || 'papel');
  const fonte = fs.readFileSync(path.resolve(ROOT, '../s1-paleta/paleta.js'), 'utf8');
  if (!new RegExp(`^\\s{2}${nome}: \\{`, 'm').test(fonte)) throw new Error(`--paleta desconhecida: ${nome}`);
  return nome;
}

/** Duracao de cada clipe: --duration (um clipe), --durations-file, ou a nominal de config.js. */
function durationOf(clip) {
  if (args.duration !== undefined && !args.all) return Number(args.duration);
  if (args['durations-file']) {
    const data = JSON.parse(fs.readFileSync(String(args['durations-file']), 'utf8'));
    const hit = (data.batidas || []).find((b) => b.id === clip);
    if (hit && Number.isFinite(Number(hit.duracao))) return Number(hit.duracao);
  }
  return CLIPS[clip];
}

/** Quadros inteiros que cobrem a duracao (teto; folga numerica de 1e-6). */
const frameCount = (dur) => Math.ceil(dur * FPS - 1e-6);

async function openPage(browser, port, clip, aspect, scale) {
  const [w, h] = ASPECTS[aspect];
  const page = await browser.newPage({ viewport: { width: Math.round(w * scale), height: Math.round(h * scale) } });
  page.on('pageerror', (e) => console.error('pageerror:', e.message));
  const guides = args.guides ? '&guides=1' : '';
  await page.goto(`http://127.0.0.1:${port}${PAGE}?capture=1&clip=${clip}&aspect=${aspect}&scale=${scale}&fps=${FPS}&duration=${durationOf(clip)}&paleta=${PALETA}${guides}`);
  await page.waitForFunction(() => window.experimentReady === true, null, { timeout: 60000 });
  return page;
}

async function grab(page, t) {
  const dataUrl = await page.evaluate((x) => window.renderFrame(x), t);
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

async function renderClip(browser, port, clip, aspect, scale) {
  const page = await openPage(browser, port, clip, aspect, scale);
  if (args.stills) {
    const dir = path.resolve(String(args['stills-dir'] || path.join(ROOT, 'frames', 'stills')));
    fs.mkdirSync(dir, { recursive: true });
    for (const t of String(args.stills).split(',').map(Number)) {
      fs.writeFileSync(path.join(dir, `${clip}-${aspect}-${PALETA}-${t.toFixed(1)}.png`), await grab(page, t));
    }
    await page.close();
    return;
  }
  // Quadros por paleta: a retomada nunca mistura quadros de paletas diferentes.
  const framesDir = path.join(ROOT, 'frames', `${clip}-${aspect}-${PALETA}`);
  if (args.clean) fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });
  const total = frameCount(durationOf(clip));
  const limit = Math.min(total, Number(args.limit) || total);
  const started = Date.now();
  for (let i = 0; i < limit; i++) {
    const file = path.join(framesDir, `${String(i).padStart(4, '0')}.png`);
    if (fs.existsSync(file)) continue;
    fs.writeFileSync(file, await grab(page, i / FPS));
    if ((i + 1) % 60 === 0) console.log(`${clip}-${aspect}: quadro ${i + 1}/${total} (${((Date.now() - started) / 1000).toFixed(0)}s)`);
  }
  await page.close();
  if (limit < total) { console.log('Parcial (--limit): video nao montado.'); return; }
  encode(framesDir, clip, aspect, total);
}

/** H.264 yuv420p faststart sem audio; sobe o crf ate caber em MAX_BYTES. */
function encode(framesDir, clip, aspect, total) {
  const [w, h] = ASPECTS[aspect];
  const out = path.join(OUT_DIR, `${clip}-${aspect}.mp4`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  for (let crf = Number(args.crf) || DEFAULT_CRF; crf <= MAX_CRF; crf += 2) {
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(framesDir, '%04d.png'),
      '-frames:v', String(total), '-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow',
      '-crf', String(crf), '-r', String(FPS), '-movflags', '+faststart', '-an', out], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error('ffmpeg falhou');
    const size = fs.statSync(out).size;
    console.log(`Video: ${out} (${(size / 1e6).toFixed(2)} MB, crf ${crf})`);
    if (size < MAX_BYTES) return;
  }
  throw new Error(`${out} passou de ${MAX_BYTES / 1e6} MB mesmo com crf ${MAX_CRF}`);
}

async function main() {
  const aspects = args.aspect ? [String(args.aspect)] : (args.all ? Object.keys(ASPECTS) : ['9x16']);
  const clips = args.all ? Object.keys(CLIPS) : [String(args.clip || '01-hook')];
  for (const a of aspects) if (!ASPECTS[a]) throw new Error(`--aspect deve ser ${Object.keys(ASPECTS).join(' ou ')}`);
  for (const c of clips) if (!CLIPS[c]) throw new Error(`--clip deve ser um de: ${Object.keys(CLIPS).join(', ')}`);
  const scale = Math.min(1, Math.max(0.25, Number(args.scale) || 1));
  console.log(`Paleta: ${PALETA}`);
  const { chromium } = loadPlaywright();
  const { server, port } = await startServer(0);
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    for (const c of clips) for (const a of aspects) await renderClip(browser, port, c, a, scale);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
