/**
 * Captura dos recortes de fonte primária para os "cartões de fonte" do S1
 * (D-20261210-2105-e; exceção de comentário da RN-MID-05).
 *
 * O que faz: para cada cartão de cartoes.json, gera SÓ o recorte do trecho citado
 * (um parágrafo ou pouco mais, nunca a página inteira) e os retângulos do destaque.
 *
 * Fluxo de dados:
 *   cartoes.json --(tipo "pdf")--> pdftotext -bbox-layout (palavras com caixa, em pt)
 *       -> acha a página que tem o início e o fim do recorte e as frases destacadas
 *       -> pdftoppm -r DPI -x -y -W -H (rasteriza só a caixa do recorte)
 *   cartoes.json --(tipo "web")--> Playwright/Chromium abre a URL em largura de celular
 *       -> acha a frase por Range no DOM -> screenshot só do parágrafo que a contém
 *   -> capturas/<id>.png + capturas/<id>.json
 *      { id, origem, largura, altura, destaques: [{ trecho, narracao, linhas: [[x0,y0,x1,y1], ...] }] }
 *      (coordenadas em pixels do PNG; uma caixa por linha do texto, na ordem de leitura)
 *   renderiza.py lê capturas/ e monta os vídeos.
 *
 * Uso:
 *   node captura.mjs --pdf ms=/caminho/PIR.pdf --pdf oa=/caminho/relatorio.pdf [--so 02b-source-report]
 * O conteúdo do PDF/página é tratado só como dado (texto procurado, nunca executado).
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'capturas');
const DPI = 300; // 300 dpi = 4,17 px/pt: texto de 11 pt continua nítido no zoom do 9:16
const PAD_PT = 10; // folga do recorte em volta do texto (pt)
const WEB_VIEWPORT = { width: 430, height: 1200 }; // largura de celular: linhas curtas, letra grande no 9:16
const WEB_SCALE = 3;
const WEB_PAD_CSS = 14;

function parseArgs(argv) {
  const a = { pdf: {}, so: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--pdf') {
      const [k, v] = String(argv[++i] ?? '').split('=');
      if (!k || !v) throw new Error('--pdf espera chave=caminho');
      a.pdf[k] = v;
    } else if (argv[i] === '--so') a.so = argv[++i];
    else throw new Error(`opção desconhecida: ${argv[i]}`);
  }
  return a;
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${cmd} falhou: ${r.stderr}`);
  return r.stdout;
}

// Normaliza para comparar palavras: aspas curvas, travessões, caixa e pontuação final
// (vírgula, ponto, dois-pontos) não importam ("conditions" casa com "conditions.").
function norm(w) {
  return w.toLowerCase().replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/[.,;:]+$/, '');
}

function decodeEntities(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

/** Palavras de cada página do PDF, na ordem de leitura do pdftotext, com caixa em pt. */
function pdfWords(pdf) {
  const html = run('pdftotext', ['-bbox-layout', pdf, '-']);
  const pages = [];
  for (const pm of html.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)) {
    const words = [];
    let line = 0;
    for (const lm of pm[3].matchAll(/<line[^>]*>([\s\S]*?)<\/line>/g)) {
      line += 1;
      for (const wm of lm[1].matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)) {
        const text = decodeEntities(wm[5]);
        words.push({ x0: +wm[1], y0: +wm[2], x1: +wm[3], y1: +wm[4], text, n: norm(text), line });
      }
    }
    pages.push({ width: +pm[1], height: +pm[2], words });
  }
  return pages;
}

/** Índice da primeira ocorrência da frase (sequência de palavras) a partir de `from`, ou -1. */
function findPhrase(words, phrase, from = 0) {
  const toks = phrase.split(/\s+/).filter(Boolean).map(norm);
  for (let i = from; i + toks.length <= words.length; i += 1) {
    let ok = true;
    for (let j = 0; j < toks.length && ok; j += 1) ok = words[i + j].n === toks[j];
    if (ok) return i;
  }
  return -1;
}

/** Uma caixa por linha do PDF para as palavras [i, i+n). */
function lineBoxes(words, i, n) {
  const boxes = [];
  let cur = null;
  for (const w of words.slice(i, i + n)) {
    if (!cur || cur.line !== w.line) {
      cur = { line: w.line, b: [w.x0, w.y0, w.x1, w.y1] };
      boxes.push(cur);
    } else {
      cur.b = [Math.min(cur.b[0], w.x0), Math.min(cur.b[1], w.y0), Math.max(cur.b[2], w.x1), Math.max(cur.b[3], w.y1)];
    }
  }
  return boxes.map((c) => c.b);
}

function capturePdf(card, pdfPath) {
  if (!pdfPath || !fs.existsSync(pdfPath)) throw new Error(`${card.id}: PDF "${card.pdf}" não informado (--pdf ${card.pdf}=...)`);
  const pages = pdfWords(pdfPath);
  for (let p = 0; p < pages.length; p += 1) {
    const { words } = pages[p];
    const a = findPhrase(words, card.recorte[0]);
    if (a < 0) continue;
    const b = findPhrase(words, card.recorte[1], a);
    if (b < 0) continue;
    const bEnd = b + card.recorte[1].split(/\s+/).filter(Boolean).length - 1;
    // Folga sem invadir a linha vizinha: o recorte para 1 pt antes da linha de cima/baixo.
    const prevBottom = Math.max(-Infinity, ...words.filter((w) => w.y1 <= words[a].y0 + 0.5).map((w) => w.y1));
    const nextTop = Math.min(Infinity, ...words.filter((w) => w.y0 >= words[bEnd].y1 - 0.5).map((w) => w.y0));
    const yTop = Math.max(words[a].y0 - PAD_PT, prevBottom + 1);
    const yBot = Math.min(words[bEnd].y1 + PAD_PT, nextTop - 1);
    // Largura = todas as palavras que caem na faixa vertical do recorte (coluna de texto).
    const inBand = words.filter((w) => w.y0 >= yTop && w.y1 <= yBot);
    const xL = Math.min(...inBand.map((w) => w.x0)) - PAD_PT;
    const xR = Math.max(...inBand.map((w) => w.x1)) + PAD_PT;
    const k = DPI / 72;
    const crop = { x: Math.round(xL * k), y: Math.round(yTop * k), w: Math.round((xR - xL) * k), h: Math.round((yBot - yTop) * k) };
    const destaques = card.destaques.map((d) => {
      const i = findPhrase(words, d.trecho, a);
      if (i < 0 || i > bEnd) throw new Error(`${card.id}: trecho não achado no recorte: ${d.trecho}`);
      const n = d.trecho.split(/\s+/).filter(Boolean).length;
      const linhas = lineBoxes(words, i, n).map(([x0, y0, x1, y1]) => [
        +(x0 * k - crop.x).toFixed(1), +(y0 * k - crop.y).toFixed(1), +(x1 * k - crop.x).toFixed(1), +(y1 * k - crop.y).toFixed(1),
      ]);
      return { trecho: d.trecho, narracao: d.narracao, linhas };
    });
    const base = path.join(OUT, card.id);
    run('pdftoppm', ['-png', '-singlefile', '-r', String(DPI), '-f', String(p + 1), '-l', String(p + 1),
      '-x', String(crop.x), '-y', String(crop.y), '-W', String(crop.w), '-H', String(crop.h), pdfPath, base]);
    return { id: card.id, origem: card.origem, pagina: p + 1, largura: crop.w, altura: crop.h, destaques };
  }
  throw new Error(`${card.id}: recorte não achado em nenhuma página`);
}

async function captureWeb(card) {
  const require = createRequire(import.meta.url);
  let pw;
  try { pw = require('playwright'); } catch { pw = require(path.join(run('npm', ['root', '-g']).trim(), 'playwright')); }
  const browser = await pw.chromium.launch();
  try {
    const page = await browser.newPage({ viewport: WEB_VIEWPORT, deviceScaleFactor: WEB_SCALE });
    await page.goto(card.url, { waitUntil: 'networkidle', timeout: 90000 });
    const info = await page.evaluate(({ trechos, pad }) => {
      // Acha cada frase num nó de texto; o recorte é o bloco (<p>, <li>...) da primeira.
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const found = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        for (const t of trechos) {
          const i = n.textContent.indexOf(t);
          if (i >= 0 && !found.some((f) => f.t === t)) found.push({ t, n, i });
        }
      }
      if (found.length !== trechos.length) return null;
      const block = found[0].n.parentElement.closest('p, li, blockquote') || found[0].n.parentElement;
      block.scrollIntoView({ block: 'center' });
      const br = block.getBoundingClientRect();
      const clip = { x: Math.max(0, br.left - pad), y: br.top - pad + window.scrollY, width: Math.min(window.innerWidth, br.width + 2 * pad), height: br.height + 2 * pad };
      const rects = trechos.map((t) => {
        const f = found.find((x) => x.t === t);
        const r = document.createRange();
        r.setStart(f.n, f.i);
        r.setEnd(f.n, f.i + t.length);
        return [...r.getClientRects()].map((c) => [c.left - clip.x, c.top + window.scrollY - clip.y, c.right - clip.x, c.bottom + window.scrollY - clip.y]);
      });
      return { clip, rects };
    }, { trechos: card.destaques.map((d) => d.trecho), pad: WEB_PAD_CSS });
    if (!info) throw new Error(`${card.id}: frase não achada na página`);
    await page.screenshot({ path: path.join(OUT, `${card.id}.png`), clip: info.clip, fullPage: true });
    const s = WEB_SCALE;
    const destaques = card.destaques.map((d, j) => ({
      trecho: d.trecho, narracao: d.narracao,
      linhas: mergeRects(info.rects[j]).map((r) => r.map((v) => +(v * s).toFixed(1))),
    }));
    return { id: card.id, origem: card.origem, url: card.url, largura: Math.round(info.clip.width * s), altura: Math.round(info.clip.height * s), destaques };
  } finally {
    await browser.close();
  }
}

// getClientRects pode devolver vários retângulos por linha (um por nó inline): junta por linha.
function mergeRects(rects) {
  const lines = [];
  for (const r of rects) {
    const l = lines.find((x) => Math.abs(x[1] - r[1]) < 4);
    if (l) { l[0] = Math.min(l[0], r[0]); l[2] = Math.max(l[2], r[2]); l[3] = Math.max(l[3], r[3]); } else lines.push([...r]);
  }
  return lines.sort((p, q) => p[1] - q[1]);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { cartoes } = JSON.parse(fs.readFileSync(path.join(ROOT, 'cartoes.json'), 'utf8'));
  fs.mkdirSync(OUT, { recursive: true });
  let falhas = 0;
  for (const card of cartoes) {
    if (args.so && card.id !== args.so) continue;
    try {
      const meta = card.tipo === 'pdf' ? capturePdf(card, args.pdf[card.pdf]) : await captureWeb(card);
      fs.writeFileSync(path.join(OUT, `${card.id}.json`), `${JSON.stringify(meta, null, 2)}\n`);
      console.log(`ok ${card.id}: ${meta.largura}x${meta.altura}, ${meta.destaques.map((d) => d.linhas.length).join('+')} linha(s) destacada(s)`);
    } catch (e) {
      falhas += 1; // falha explícita por cartão; os demais seguem
      console.error(`FALHA ${card.id}: ${e.message}`);
    }
  }
  process.exit(falhas ? 1 : 0);
}

main();
