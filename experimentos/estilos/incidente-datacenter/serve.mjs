/**
 * Servidor estatico minimo do "incidente-datacenter" (node serve.mjs [porta])
 * e usado pelo render.mjs para servir a pagina ao Chromium.
 *
 * Fluxo de dados: `startServer(porta)` serve a pasta PAI (experimentos/estilos/)
 * para que a pagina importe modulos do harness isometrico
 * (../iso-ilha-flutuante/src/loop.js e materials.js) sem copia-los. Pastas
 * out/ e frames/ (videos e quadros) e node_modules alheios nao sao servidos.
 * Devolve { server, port }; a pagina fica em /incidente-datacenter/index.html.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
export const PAGE = `/${path.basename(HERE)}/index.html`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };

/** So arquivos de codigo do proprio estilo, do harness reusado e do three local. */
function allowed(file) {
  if (!file.startsWith(ROOT + path.sep)) return false;
  if (/[\\/](out|frames)[\\/]/.test(file)) return false;
  if (file.includes(`${path.sep}node_modules${path.sep}`) && !file.startsWith(path.join(HERE, 'node_modules'))) return false;
  return fs.existsSync(file) && fs.statSync(file).isFile();
}

export function startServer(port = 0) {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.normalize(path.join(ROOT, rel === '/' ? PAGE : rel));
    if (!allowed(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = await startServer(Number(process.argv[2]) || 8080);
  console.log(`Ao vivo em http://127.0.0.1:${port}${PAGE}?clip=01-hook&aspect=9x16`);
}
