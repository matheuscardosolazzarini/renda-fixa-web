import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { APP_URL } from '../support/servers';
import { test } from '../support/csp';

// Projeto `imagem` (W6): o que o Nginx da imagem entrega sozinho. Roda contra a stack do `docker-compose.yml`
// (`npm run smoke`), com `RENDE_APP_URL`; não vale para o servidor estático dos outros testes.

const APP_ROOT = '<rf-root';
const IMMUTABLE = 'public, max-age=31536000, immutable';

async function get(request: APIRequestContext, path: string): Promise<APIResponse> {
  return request.get(`${APP_URL}${path}`);
}

/** O primeiro grupo do padrão no texto; falha dizendo o que procurava. */
function find(text: string, pattern: RegExp): string {
  const found = pattern.exec(text)?.[1];
  if (found === undefined) {
    throw new Error(`Não achei ${String(pattern)} no que o servidor entregou.`);
  }
  return found;
}

for (const path of ['/', '/inicio', '/investimentos/x']) {
  test(`T-310 ${path} responde 200 com o app e sem cache guardado`, async ({ request }) => {
    // Act
    const response = await get(request, path);

    // Assert
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
    expect(await response.text()).toContain(APP_ROOT);
    expect(response.headers()['cache-control']).toBe('no-cache');
  });
}

test('T-311 o main, os chunks e a fonte têm cache imutável, e JS e CSS vêm com gzip', async ({ request }) => {
  // Arrange
  const html = await (await get(request, '/')).text();
  const main = find(html, /src="(main-[^"]+\.js)"/);
  const styles = find(html, /href="(styles-[^"]+\.css)"/);

  // Act
  const script = await get(request, `/${main}`);
  const stylesheet = await get(request, `/${styles}`);
  const font = await get(request, `/${find(await stylesheet.text(), /url\(["']?\.\/(media\/[^"')]+\.woff2)/)}`);
  // Os nomes dos chunks têm `-` e `_` no hash: todos os que o `main` cita precisam cair na regra.
  const chunks = [...new Set((await script.text()).match(/chunk-[\w-]+\.js/g))];
  const favicon = await get(request, '/favicon.svg');

  // Assert
  for (const response of [script, stylesheet]) {
    expect(response.headers()['cache-control'], response.url()).toBe(IMMUTABLE);
    expect(response.headers()['content-encoding'], response.url()).toBe('gzip');
  }
  expect(font.status()).toBe(200);
  expect(font.headers()['cache-control']).toBe(IMMUTABLE);
  expect(chunks.length).toBeGreaterThan(0);
  for (const chunk of chunks) {
    const response = await get(request, `/${chunk}`);
    expect(response.headers()['cache-control'], chunk).toBe(IMMUTABLE);
  }
  // Sem hash no nome, o arquivo é conferido a cada visita.
  expect(favicon.headers()['cache-control']).toBe('no-cache');
});

// O `chunk-AAAAAAAA.js` tem a forma de um nome com hash: o 404 dele não pode sair como imutável, senão o navegador
// guardaria a falta do arquivo por um ano.
for (const path of ['/chunk-inexistente.js', '/chunk-AAAAAAAA.js', '/robots.txt']) {
  test(`T-312 ${path} responde 404, sem o app e sem cache imutável`, async ({ request }) => {
    // Act
    const response = await get(request, path);

    // Assert
    expect(response.status()).toBe(404);
    expect(await response.text()).not.toContain(APP_ROOT);
    expect(response.headers()['cache-control'] ?? '').not.toContain('immutable');
  });
}

test('T-316 o cabeçalho Server não traz a versão do Nginx', async ({ request }) => {
  // Act
  const responses = [await get(request, '/'), await get(request, '/chunk-inexistente.js')];

  // Assert
  for (const response of responses) {
    expect(response.headers()['server'], response.url()).toBe('nginx');
  }
});
