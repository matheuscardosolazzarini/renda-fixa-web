// Servidor estático mínimo para os testes no navegador (D-13).
// Uso: node scripts/serve-static.mjs <pasta> <porta> [--spa]
// Com --spa, rota sem arquivo volta para o index.html (rotas do Angular). Só módulos nativos do Node.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const [directory, portText, ...flags] = process.argv.slice(2);
const port = Number(portText);
if (!directory || !Number.isInteger(port)) {
  console.error('Uso: node scripts/serve-static.mjs <pasta> <porta> [--spa]');
  process.exit(1);
}
const spa = flags.includes('--spa');
const root = resolve(directory);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function isFile(path) {
  return existsSync(path) && statSync(path).isFile();
}

function resolveFile(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const candidate = normalize(join(root, decoded));
  if (candidate !== root && !candidate.startsWith(root + sep)) {
    return null;
  }
  if (isFile(candidate)) {
    return candidate;
  }
  const index = join(candidate, 'index.html');
  if (isFile(index)) {
    return index;
  }
  if (spa && extname(decoded) === '') {
    const fallback = join(root, 'index.html');
    return isFile(fallback) ? fallback : null;
  }
  return null;
}

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const file = resolveFile(pathname);
  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Não encontrado');
    return;
  }
  response.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => {
  console.log(`Servindo ${root} em http://127.0.0.1:${port}${spa ? ' (modo SPA)' : ''}`);
});
