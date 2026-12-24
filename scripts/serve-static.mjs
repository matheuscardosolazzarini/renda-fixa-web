// Servidor estático mínimo para os testes no navegador (D-13).
// Uso: node scripts/serve-static.mjs <pasta> <porta> [--spa] [--proxy <url>]
// Com --spa, rota sem arquivo volta para o index.html (rotas do Angular).
// Com --proxy, `/api` e `/health` vão para a API em <url> (D-15: o front fala com a API pelo mesmo endereço, sem CORS),
// e o resto continua estático. Só atende os nomes desta máquina, em qualquer porta, como o Nginx da imagem.
// Só módulos nativos do Node.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const USAGE = 'Uso: node scripts/serve-static.mjs <pasta> <porta> [--spa] [--proxy <url>]';
const [directory, portText, ...flags] = process.argv.slice(2);
const port = Number(portText);
if (!directory || !Number.isInteger(port)) {
  console.error(USAGE);
  process.exit(1);
}
const spa = flags.includes('--spa');

let proxyTarget = null;
const proxyFlag = flags.indexOf('--proxy');
if (proxyFlag !== -1) {
  try {
    proxyTarget = new URL(flags[proxyFlag + 1] ?? '');
  } catch {
    proxyTarget = null;
  }
  if (proxyTarget === null || proxyTarget.protocol !== 'http:') {
    console.error(`--proxy pede uma URL http, como http://127.0.0.1:8080. ${USAGE}`);
    process.exit(1);
  }
}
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

/** Os nomes aceitos no `Host`, com ou sem porta: os mesmos do padrão de `RENDE_ALLOWED_HOSTS`. */
const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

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

function isApiPath(pathname) {
  return pathname === '/api' || pathname.startsWith('/api/') || pathname === '/health';
}

/** Repassa o pedido para a API (método, caminho com consulta, cabeçalhos e corpo) e devolve a resposta dela. */
function forwardToApi(request, response, target) {
  const upstream = httpRequest(
    {
      hostname: target.hostname,
      port: target.port || 80,
      path: request.url,
      method: request.method,
      headers: { ...request.headers, host: target.host },
    },
    (upstreamResponse) => {
      response.writeHead(upstreamResponse.statusCode ?? 502, upstreamResponse.headers);
      upstreamResponse.pipe(response);
    },
  );
  upstream.on('error', () => {
    if (!response.headersSent) {
      response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    response.end(`Não foi possível falar com a API em ${target.origin}`);
  });
  response.on('close', () => upstream.destroy());
  request.pipe(upstream);
}

/**
 * O caminho do pedido, sem a consulta. Devolve `null` para o que não é um caminho: `//` e `//host/x` o `URL` leria como
 * endereço de outro host (e `//` sozinho ele recusa com `TypeError`, o que derrubava o servidor, QA-W5-B10).
 */
function readPathname(rawUrl) {
  if (rawUrl.startsWith('//')) {
    return null;
  }
  try {
    return new URL(rawUrl, 'http://localhost').pathname;
  } catch {
    return null;
  }
}

createServer((request, response) => {
  if (!LOCAL_HOST.test(request.headers.host ?? '')) {
    response.writeHead(421, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Este endereço não é aceito. Use localhost.');
    return;
  }
  const pathname = readPathname(request.url ?? '/');
  if (pathname === null) {
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Pedido inválido');
    return;
  }
  if (proxyTarget && isApiPath(pathname)) {
    forwardToApi(request, response, proxyTarget);
    return;
  }
  const file = resolveFile(pathname);
  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Não encontrado');
    return;
  }
  response.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => {
  console.log(
    `Servindo ${root} em http://127.0.0.1:${port}${spa ? ' (modo SPA)' : ''}${proxyTarget ? ` (/api e /health para ${proxyTarget.origin})` : ''}`,
  );
});
