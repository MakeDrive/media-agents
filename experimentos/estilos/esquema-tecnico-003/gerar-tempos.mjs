/**
 * Gera src/tempos.js a partir do tempos.json da narracao (scripts/narrar.py),
 * para que cada clipe tenha EXATAMENTE a duracao da fala da sua batida e a
 * acao siga os tempos de cada frase.
 *
 * Fluxo de dados: <narracao>/tempos.json (batidas[].id, duracao, frases[].inicio/fim)
 * -> src/tempos.js (modulo ES puro, sem o texto) -> importado por src/config.js
 * (pagina) e por render.mjs (numero de quadros = ceil(duracao * 30)).
 *
 * Uso: node gerar-tempos.mjs <caminho/para/tempos.json> [--ids 01-hook,02-test,...]
 * `--ids` limita as batidas deste estilo (ex.: as de cartao de fonte sao de outro agente).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
if (!src || !fs.existsSync(src)) {
  console.error('Uso: node gerar-tempos.mjs <caminho/para/tempos.json>');
  process.exit(1);
}
const data = JSON.parse(fs.readFileSync(src, 'utf8'));
if (!Array.isArray(data.batidas) || data.batidas.length === 0) throw new Error('tempos.json sem batidas');
const r3 = (x) => Math.round(Number(x) * 1000) / 1000;
const idsArg = process.argv.indexOf('--ids');
const only = idsArg > 0 ? new Set(String(process.argv[idsArg + 1] || '').split(',').filter(Boolean)) : null;
const beats = data.batidas.filter((b) => !only || only.has(String(b.id))).map((b) => {
  const duracao = r3(b.duracao);
  if (!(duracao > 0)) throw new Error(`duracao invalida em ${b.id}`);
  return { id: String(b.id), duracao, frases: (b.frases || []).map((f) => ({ inicio: r3(f.inicio), fim: r3(f.fim) })) };
});
const header = `/**
 * Tempos da narracao do video ${data.video ?? '?'} (GERADO por gerar-tempos.mjs; nao editar a mao).
 * Cada batida: id do clipe, duracao exata da fala (s) e inicio/fim de cada frase (s).
 * Fluxo de dados: tempos.json da narracao -> este modulo -> config.js (pagina) e render.mjs.
 */
`;
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'src', 'tempos.js');
fs.writeFileSync(out, `${header}\nexport const TEMPOS = ${JSON.stringify(beats, null, 2)};\n`);
console.log(`Gerado ${out} (${beats.length} batidas)`);
