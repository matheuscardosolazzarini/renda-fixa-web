import { expect } from '@playwright/test';
import { newAccountHeaders } from '../support/conta-de-teste';
import { rawGet, rawRequest } from '../support/raw-http';
import { APP_URL } from '../support/servers';
import { test } from '../support/csp';

// Projeto `imagem` (T-337, F17 da API): o Nginx só atende os nomes de `RENDE_ALLOWED_HOSTS`, em qualquer porta. O smoke
// sobe a stack sem a variável, então aqui vale o padrão.

const APP_ROOT = '<rf-root';

for (const host of ['localhost', 'localhost:8090', '127.0.0.1:9000', '[::1]', '[::1]:8090']) {
  test(`T-337 aceita o Host ${host}: entrega o app e chama a API`, async () => {
    // Arrange
    const account = await newAccountHeaders();

    // Act
    const [app, anonymous, api, health] = await Promise.all([
      rawGet('/', host),
      rawGet('/api/Assets', host),
      rawRequest({ path: '/api/Assets', headers: { Host: host, ...account } }),
      rawGet('/health', host),
    ]);

    // Assert
    expect(app.status).toBe(200);
    expect(app.body).toContain(APP_ROOT);
    expect(anonymous.status).toBe(401);
    expect(JSON.parse(anonymous.body)).toMatchObject({ statusCode: 401, success: false });
    expect(api.status).toBe(200);
    expect(JSON.parse(api.body)).toMatchObject({ statusCode: 200, success: true });
    expect(health.status).toBe(200);
    expect(health.body).toBe('Healthy');
  });
}

// `rende host` não é um nome válido: o Nginx responde 400 antes de escolher o servidor, como no percent-encoding. Se ele
// redirecionasse aqui também, o cliente ficaria indo e voltando.
for (const host of ['rende.example', 'rende.example:8090', 'localhost.rende.example', 'rende host']) {
  for (const path of ['/', '/inicio', '/favicon.svg', '/api/Assets', '/health', '/pagina-nao-encontrada']) {
    test(`T-337 recusa ${path} com o Host ${host}: 421, sem o app nem a API`, async () => {
      // Act
      const answer = await rawGet(path, host);

      // Assert
      expect(answer.status).toBe(421);
      expect(answer.headers.location).toBeUndefined();
      expect(answer.headers['content-type']).toBe('text/plain; charset=utf-8');
      expect(answer.body).toBe('Este endereço não é aceito. Abra o Rende por localhost.\n');
    });
  }
}

// O Chrome resolve qualquer `*.localhost` para a própria máquina: é um nome recusado que chega ao Nginx de verdade.
test('T-337 no navegador, um nome recusado com endereço malformado termina em 421 depois de um redirecionamento só', async ({
  page,
}) => {
  // Arrange
  const refused = `http://rende.localhost:${new URL(APP_URL).port}`;

  // Act
  const response = await page.goto(`${refused}/cdi%`);

  // Assert
  expect(response?.status()).toBe(421);
  expect(response?.url()).toBe(`${refused}/pagina-nao-encontrada`);
  const first = response?.request().redirectedFrom();
  expect(first?.url()).toBe(`${refused}/cdi%`);
  expect(first?.redirectedFrom()).toBeNull();
  await expect(page.locator('rf-root')).toHaveCount(0);
});
