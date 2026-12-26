// Testes da configuração do Nginx da imagem (W6, T-322). Rodam com `node --test` (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE = join(ROOT, 'nginx', 'default.conf.template');
const INTERCEPTOR = join(ROOT, 'src', 'app', 'core', 'http', 'network-retry.interceptor.ts');
/** O prazo que o smoke dá para a API recriada voltar (T-318). */
const VOLTA_DA_API_S = 60;

/** O prazo de cada chamada no front, em segundos. */
function esperaDoFront() {
  const match = /REQUEST_TIMEOUT_MS = ([\d_]+)/.exec(readFileSync(INTERCEPTOR, 'utf8'));
  assert.ok(match, 'Não achei o REQUEST_TIMEOUT_MS no network-retry.interceptor.ts.');
  return Number(match[1].replaceAll('_', '')) / 1000;
}

/** O template sem os comentários, para um comentário não satisfazer o teste. */
const config = () => readFileSync(TEMPLATE, 'utf8').replace(/^\s*#.*$/gm, '');

describe('nginx/default.conf.template (T-322)', () => {
  // Sem `valid=`, valeria o TTL de 10 minutos do DNS do Docker e uma API recriada ficaria inalcançável.
  it('o resolver limita com valid= o tempo em que guarda o endereço da API', () => {
    const match = /^\s*resolver\s+[^;]*\bvalid=(\d+)s\b[^;]*;/m.exec(config());

    assert.ok(match, 'Falta `valid=<n>s` no resolver.');
    assert.ok(Number(match[1]) < VOLTA_DA_API_S, `valid=${match[1]}s não é menor que ${VOLTA_DA_API_S} s.`);
  });

  it('o resolver desiste antes de o front parar de esperar', () => {
    const match = /^\s*resolver_timeout\s+(\d+)s\s*;/m.exec(config());

    assert.ok(match, 'Falta `resolver_timeout <n>s;`.');
    assert.ok(Number(match[1]) < esperaDoFront(), `resolver_timeout ${match[1]}s não é menor que a espera do front.`);
  });

  // Com o endereço de uma API parada ainda guardado, o padrão de 60 s seguraria cada pedido muito além da espera do front.
  it('a conexão com a API desiste a tempo das três tentativas do front', () => {
    const match = /^\s*proxy_connect_timeout\s+(\d+)s\s*;/m.exec(config());

    assert.ok(match, 'Falta `proxy_connect_timeout <n>s;`.');
    assert.ok(
      Number(match[1]) * 3 < esperaDoFront(),
      `proxy_connect_timeout ${match[1]}s não cabe três vezes na espera.`,
    );
  });

  // Um `proxy_set_header` dentro de um `location` anularia o do `server`, e a API deixaria de ver o endereço real.
  it('o X-Forwarded-For é definido uma vez, no server, e nenhum location o anula', () => {
    const linhas = config()
      .split('\n')
      .filter((linha) => linha.includes('proxy_set_header'));

    assert.deepEqual(linhas, ['    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;']);
  });
});

/** Os blocos do template, na ordem. Um "server" começa e termina na coluna zero. */
const servers = () => [...config().matchAll(/^server \{\r?\n([\s\S]*?)^\}/gm)].map((match) => match[1]);

describe('nomes aceitos pelo Nginx (T-340)', () => {
  it('o servidor padrão recusa com 421, sem arquivo do app nem proxy', () => {
    const padrao = servers().filter((server) => /^\s*listen 8080 default_server;/m.test(server));

    assert.equal(padrao.length, 1);
    assert.match(padrao[0], /return 421 /);
    assert.doesNotMatch(padrao[0], /\b(root|alias|try_files|proxy_pass)\b/);
  });

  it('o servidor do app só atende os nomes de RENDE_ALLOWED_HOSTS', () => {
    const app = servers().filter((server) => server.includes('proxy_pass'));

    assert.equal(app.length, 1);
    assert.deepEqual(app[0].match(/server_name .*/g), ['server_name ${RENDE_ALLOWED_HOSTS};']);
    assert.doesNotMatch(app[0], /default_server/);
  });

  it('o padrão da imagem e o do Compose são só os nomes locais', () => {
    const dockerfile = readFileSync(join(ROOT, 'Dockerfile'), 'utf8');
    const compose = readFileSync(join(ROOT, 'docker-compose.yml'), 'utf8');

    assert.match(dockerfile, /RENDE_ALLOWED_HOSTS='localhost 127\.0\.0\.1 \[::1\]'/);
    assert.match(dockerfile, /NGINX_ENVSUBST_FILTER='\^\(.*\bRENDE_ALLOWED_HOSTS\b.*\)\$'/);
    // Com "-", e não ":-", a lista vazia chega vazia ao contêiner, que não sobe, em vez de virar o padrão em silêncio.
    assert.match(compose, /RENDE_ALLOWED_HOSTS: '\$\{RENDE_ALLOWED_HOSTS-localhost 127\.0\.0\.1 \[::1\]\}'/);
  });
});

/** O que fica fora dos blocos `server` e `map`: vale para todos os servidores. */
const topo = () => config().replace(/^(?:server|map) [\s\S]*?^\}/gm, '');

/** Os `location` de todos os servidores, na ordem: o cabeçalho e o corpo de cada um. */
const locations = () =>
  [...config().matchAll(/^ {4}location (.*) \{\r?\n([\s\S]*?)^ {4}\}/gm)].map(([, path, body]) => ({ path, body }));

// A política exata da W8 (P8), com o nonce no lugar do `<N>`. O nonce é o `$request_id`: um por resposta.
const POLITICA = [
  "default-src 'none'",
  "script-src 'self' 'nonce-$request_id'",
  "style-src 'self' 'nonce-$request_id'",
  "font-src 'self'",
  "img-src 'self'",
  "connect-src 'self'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "require-trusted-types-for 'script'",
  'trusted-types angular angular#bundler angular#components',
].join('; ');

const CABECALHOS_DE_SEGURANCA = [
  `Content-Security-Policy "${POLITICA}"`,
  'X-Frame-Options DENY',
  'X-Content-Type-Options nosniff',
  'Referrer-Policy same-origin',
];

describe('cabeçalhos de segurança do Nginx (T-342)', () => {
  it('são declarados uma vez, fora dos servidores, e valem também para os erros', () => {
    for (const cabecalho of CABECALHOS_DE_SEGURANCA) {
      const linha = `add_header ${cabecalho} always;`;

      assert.ok(topo().includes(linha), `Falta \`${linha}\` no topo do template.`);
      assert.equal(config().split(`add_header ${cabecalho.split(' ')[0]} `).length - 1, 1, cabecalho);
    }
  });

  // Sem o `merge`, um `location` com `add_header` próprio perderia os de cima. Um valor diferente mais embaixo também.
  it('o add_header_inherit é merge, no topo, e nada o muda depois', () => {
    assert.match(topo(), /^add_header_inherit merge;/m);
    assert.equal(config().match(/add_header_inherit/g).length, 1);
  });
});

describe('pedidos de outro site para a API e o login (T-343)', () => {
  it('só cross-site e same-site são recusados; sem o cabeçalho, o pedido passa', () => {
    const map = /^map \$http_sec_fetch_site \$rende_outro_site \{\r?\n([\s\S]*?)^\}/m.exec(config());

    assert.ok(map, 'Falta o map do Sec-Fetch-Site.');
    assert.deepEqual(
      map[1]
        .split('\n')
        .map((linha) => linha.trim())
        .filter(Boolean),
      ['default 0;', '"cross-site" 1;', '"same-site" 1;'],
    );
  });

  it('todo location que repassa recusa outro site e caminho disfarçado antes do proxy_pass', () => {
    const comProxy = locations().filter(({ body }) => body.includes('proxy_pass'));

    assert.deepEqual(
      comProxy.map(({ path }) => path),
      ['= /api/auth', '^~ /api/auth/', '= /api', '^~ /api/', '= /health'],
    );
    for (const { path, body } of comProxy) {
      assert.match(
        body,
        /^\s*if \(\$rende_outro_site\) \{\s*return 403;\s*\}\s*if \(\$rende_caminho_disfarcado\) \{\s*return 400;\s*\}\s*proxy_pass /,
        path,
      );
    }
  });
});

// W8, P8: o `index.html` leva um marcador, e o Nginx põe nele o mesmo nonce do cabeçalho daquela resposta.
describe('nonce da Content-Security-Policy no index.html (T-421, T-422)', () => {
  const app = () => locations().find(({ path }) => path === '/' && config().includes('try_files $uri /index.html'));
  const rotas = () => locations().filter(({ body }) => body.includes('try_files $uri /index.html'));

  it('o src/index.html leva o marcador no elemento raiz', () => {
    const html = readFileSync(join(ROOT, 'src', 'index.html'), 'utf8');

    assert.match(html, /<rf-root ngCspNonce="__CSP_NONCE__"><\/rf-root>/);
  });

  it('o location das rotas troca todas as ocorrências do marcador pelo $request_id', () => {
    assert.ok(app());
    assert.equal(rotas().length, 1);
    const [{ body }] = rotas();

    assert.match(body, /^\s*sub_filter '?__CSP_NONCE__'? \$request_id;/m);
    assert.match(body, /^\s*sub_filter_once off;/m);
  });

  // Um 304 entregaria o cabeçalho novo para o HTML antigo, guardado no navegador com o nonce da visita anterior.
  it('o HTML não responde 304: sem ETag e sem comparar o If-Modified-Since', () => {
    const [{ body }] = rotas();

    assert.match(body, /^\s*etag off;/m);
    assert.match(body, /^\s*if_modified_since off;/m);
    assert.doesNotMatch(body, /sub_filter_last_modified/);
  });

  // O `sub_filter` não troca nada numa resposta que já venha comprimida do disco.
  it('nada entrega HTML comprimido do disco', () => {
    assert.doesNotMatch(config(), /gzip_static/);
    assert.doesNotMatch(readFileSync(join(ROOT, 'nginx', 'nginx.conf'), 'utf8'), /^\s*gzip_static/m);
  });
});
