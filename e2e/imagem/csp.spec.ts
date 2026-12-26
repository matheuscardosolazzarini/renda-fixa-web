import { expectSecurityHeaders, contentSecurityPolicy, cspNonce } from '../support/cabecalhos';
import { expect, test } from '../support/csp';
import { rawGet, rawRequest, type RawAnswer } from '../support/raw-http';
import { APP_URL } from '../support/servers';

// Projeto `imagem` (W8, P8; D-15): a Content-Security-Policy completa, com um nonce por resposta, igual no cabeçalho e no
// HTML. O marcador do `src/index.html` é trocado pelo Nginx.

const MARKER = '__CSP_NONCE__';
const APP_PAGES = [
  '/',
  '/index.html',
  '/inicio',
  '/investimentos',
  '/investimentos/novo',
  '/investimentos/x/editar',
  '/depositos/novo?investimento=x',
  '/cdi-e-inflacao',
  '/sobre-o-projeto',
  '/entrar?voltar=%2Fdepositos',
  '/criar-conta',
  '/pagina-que-nao-existe',
];
const GZIP = { 'Accept-Encoding': 'gzip' };

/** O HTML do app, com a política exata e o mesmo nonce no cabeçalho, no elemento raiz, no estilo e no script embutidos. */
function expectAppPage(answer: RawAnswer, path: string): string {
  const nonce = cspNonce(answer.headers);
  expect(answer.status, path).toBe(200);
  expectSecurityHeaders(answer.headers, path);
  expect(answer.body, path).toContain(`<rf-root ngcspnonce="${nonce}">`);
  expect(answer.body, path).toContain(`<style nonce="${nonce}">`);
  expect(answer.body, path).toContain(`<script nonce="${nonce}">`);
  const written = [...answer.body.matchAll(/\bnonce="([^"]*)"/gi)].map((match) => match[1]);
  expect(new Set(written), path).toEqual(new Set([nonce]));
  expect(answer.body, path).not.toContain(MARKER);
  return nonce;
}

test('T-421 cada resposta leva a política exata, com um nonce novo, igual no HTML', async () => {
  const seen = new Set<string>();

  for (const path of APP_PAGES) {
    for (const headers of [{}, GZIP]) {
      // Act
      const answer = await rawRequest({ path, headers });

      // Assert
      expect(answer.headers['content-encoding'], path).toBe('Accept-Encoding' in headers ? 'gzip' : undefined);
      seen.add(expectAppPage(answer, path));
    }
  }

  expect(seen.size).toBe(APP_PAGES.length * 2);
});

// O 404 de um arquivo e o 400 são páginas HTML do próprio Nginx: levam a política, sem nada a liberar.
test('T-421 as recusas em HTML e as respostas sem corpo levam a política, cada uma com o seu nonce', async () => {
  // Act
  const answers = [
    await rawGet('/chunk-inexistente.js'),
    await rawGet('/chunk-inexistente.js'),
    await rawRequest({ path: '/', headers: { 'Content-Length': 'abc' } }),
    await rawRequest({ method: 'HEAD', path: '/inicio' }),
    await rawGet('/cdi%'),
    await rawGet('/', 'rende.example'),
  ];

  // Assert
  expect(answers.map((answer) => answer.status)).toEqual([404, 404, 400, 200, 302, 421]);
  for (const answer of answers) {
    expectSecurityHeaders(answer.headers, String(answer.status));
    expect(answer.body).not.toContain(MARKER);
  }
  expect(answers[0].headers['content-type']).toContain('text/html');
  expect(new Set(answers.map((answer) => cspNonce(answer.headers))).size).toBe(answers.length);
});

/** A data de modificação de um arquivo da imagem e as dos segundos em volta: a do `index.html` está entre elas. */
function datesAround(lastModified: string): string[] {
  const middle = Date.parse(lastModified);
  return Array.from({ length: 241 }, (_, index) => new Date(middle + (index - 120) * 1000).toUTCString());
}

// Um 304 traria o cabeçalho novo para o HTML guardado, com o nonce velho: o app abriria sem estilo nenhum.
test('T-421 o HTML não é guardado com validador e nunca responde 304', async () => {
  // Arrange
  const html = (await rawGet('/')).body;
  const main = /src="(main-[^"]+\.js)"/.exec(html)?.[1] ?? '';
  const built = (await rawGet(`/${main}`)).headers['last-modified'] ?? '';
  expect(built).not.toBe('');

  for (const path of ['/', '/index.html', '/inicio']) {
    // Act
    const answer = await rawGet(path);

    // Assert
    expect(answer.headers['cache-control'], path).toBe('no-cache');
    expect(answer.headers['etag'], path).toBeUndefined();
    expect(answer.headers['last-modified'], path).toBeUndefined();
  }

  // Act: o navegador que guardou o HTML de uma versão com validador pergunta por ele
  const statuses = new Set<number>();
  for (const since of datesAround(built)) {
    const answer = await rawRequest({
      path: '/index.html',
      headers: { 'If-Modified-Since': since, 'If-None-Match': '"6500aaaa-123"' },
    });
    statuses.add(answer.status);
    const onlySince = await rawRequest({ path: '/inicio', headers: { 'If-Modified-Since': since } });
    statuses.add(onlySince.status);
  }
  const partial = await rawRequest({ path: '/', headers: { Range: 'bytes=0-99' } });

  // Assert: sempre a página inteira
  expect([...statuses]).toEqual([200]);
  expectAppPage(partial, 'um pedido de um pedaço');
});

test('T-422 nenhum marcador sai do Nginx, em rota, no index.html ou nos arquivos que ele cita', async () => {
  // Arrange
  const html = (await rawGet('/')).body;
  const main = /src="(main-[^"]+\.js)"/.exec(html)?.[1] ?? '';
  const styles = /href="(styles-[^"]+\.css)"/.exec(html)?.[1] ?? '';
  const chunks = [...new Set((await rawGet(`/${main}`)).body.match(/chunk-[\w-]+\.js/g))];
  expect(chunks.length).toBeGreaterThan(0);
  const files = [main, styles, ...chunks, 'favicon.svg'].map((name) => `/${name}`);
  const unusual = ['//inicio', '/./index.html', '/inicio/', '/%69ndex.html', '/index.html?x=__', '/cdi%', '/api/auth'];

  for (const path of [...APP_PAGES, ...files, ...unusual]) {
    for (const headers of [{}, GZIP]) {
      // Act
      const answer = await rawRequest({ path, headers });

      // Assert
      expect(answer.body, path).not.toContain(MARKER);
      expect(JSON.stringify(answer.headers), path).not.toContain(MARKER);
    }
  }
});

test('T-423 as telas sem conta abrem na imagem sem violar a política, também ao recarregar e voltar', async ({
  page,
  cspViolations,
}) => {
  for (const path of [
    '/',
    '/sobre-o-projeto',
    '/cdi-e-inflacao',
    '/entrar',
    '/criar-conta',
    '/nao-existe',
    '/inicio',
  ]) {
    for (const visit of ['primeira', 'recarga']) {
      // Act
      const response = visit === 'recarga' ? await page.reload() : await page.goto(`${APP_URL}${path}`);
      await expect(page.locator('main h1')).toBeVisible();

      // Assert: o nonce da página é o do cabeçalho daquela resposta
      const nonce = cspNonce(response?.headers() ?? {});
      expect(await response?.headerValue('content-security-policy'), path).toBe(contentSecurityPolicy(nonce));
      await expect(page.locator('rf-root')).toHaveAttribute('ngcspnonce', nonce);
      expect(cspViolations.take(), path).toEqual([]);
    }
  }

  // Act: sair do app e voltar pelo histórico, que pode servir o que ficou guardado, com o cabeçalho junto
  await page.goto(`${APP_URL}/sobre-o-projeto`);
  await page.goto('about:blank');
  await page.goBack();

  // Assert
  await expect(page.locator('main h1')).toBeVisible();
  expect(cspViolations.take()).toEqual([]);
});
