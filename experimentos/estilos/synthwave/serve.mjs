/**
 * Servidor estatico minimo para ver o estilo ao vivo (node serve.mjs [porta])
 * e usado pelo render.mjs para servir a pagina ao Chromium.
 *
 * Fluxo de dados: `startServer(porta)` serve os arquivos desta pasta por HTTP
 * (modulos ES e importmap nao funcionam por file://) e devolve { server, port }.
 * A pasta out/ (videos) e os frames temporarios nao sao servidos.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };

export function startServer(port = 0) {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.normalize(path.join(ROOT, rel === '/' ? 'index.html' : rel));
    const blocked = file.includes(`${path.sep}out${path.sep}`) || file.includes(`${path.sep}frames${path.sep}`);
    if (!file.startsWith(ROOT) || blocked || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = await startServer(Number(process.argv[2]) || 8080);
  console.log(`Ao vivo em http://127.0.0.1:${port}/`);
}
