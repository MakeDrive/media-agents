/**
 * Gera o PNG da folha de referencia da biblioteca s1-icones (todo icone x todo estado) numa
 * ou mais paletas S1: node folha.mjs --saida /caminho/icones.png [--paletas grafite,planta] [--t 0.4]
 *
 * Fluxo: reaproveita o servidor estatico do esquema-tecnico-002 (serve.mjs serve
 * experimentos/estilos/, sem copia) -> Playwright abre /s1-icones/folha.html?paleta=P ->
 * screenshot do canvas por paleta -> ffmpeg empilha as paletas lado a lado num PNG unico.
 * So gera imagem de aprovacao; nao entra em video.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execSync, spawnSync } from 'node:child_process';
import { startServer } from '../esquema-tecnico-002/serve.mjs';

const require = createRequire(import.meta.url);
const arg = (k, padrao) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : padrao; };
const saida = arg('saida');
if (!saida) throw new Error('--saida obrigatorio');
const paletas = String(arg('paletas', 'grafite,planta')).split(',').filter(Boolean);
const t = Number(arg('t', '0.4'));

const playwright = (() => {
  try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
})();

const { server, port } = await startServer(0);
const browser = await playwright.chromium.launch();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'folha-'));
const pngs = [];
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 2000 } });
  for (const p of paletas) {
    await page.goto(`http://127.0.0.1:${port}/s1-icones/folha.html?paleta=${p}&t=${t}`);
    await page.waitForFunction(() => window.folhaPronta === true);
    const f = path.join(tmp, `${p}.png`);
    await page.locator('#c').screenshot({ path: f });
    pngs.push(f);
  }
} finally {
  await browser.close();
  server.close();
}
const entradas = pngs.flatMap((f) => ['-i', f]);
const filtro = pngs.length > 1 ? ['-filter_complex', `hstack=inputs=${pngs.length}`] : [];
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...entradas, ...filtro, '-frames:v', '1', saida], { stdio: 'inherit' });
if (r.status !== 0) throw new Error('ffmpeg falhou ao montar a folha');
console.log(`folha: ${saida} (${paletas.join(', ')})`);
