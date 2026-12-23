import { expect, test } from '@playwright/test';
import { APP_URL } from '../support/servers';

// Projeto `imagem` (W6): o proxy do Nginx para a API. Os textos esperados são os da renda-fixa-api no SHA fixado nos
// Composes (`Program.cs`). Nada aqui grava: o único `POST` é recusado.

test('T-313 /health vem da API', async ({ request }) => {
  // Act
  const response = await request.get(`${APP_URL}/health`);

  // Assert
  expect(response.status()).toBe(200);
  expect(await response.text()).toBe('Healthy');
});

test('T-313 /api/Assets traz o envelope da API', async ({ request }) => {
  // Act
  const response = await request.get(`${APP_URL}/api/Assets`);

  // Assert
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ statusCode: 200, success: true });
});

test('T-313 /apiary não é da API: abre o app', async ({ request }) => {
  // Act
  const response = await request.get(`${APP_URL}/apiary`);

  // Assert
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('<rf-root');
});

for (const path of ['/api', '/api/x.json']) {
  test(`T-313 ${path} vai para a API, que responde o 404 dela`, async ({ request }) => {
    // Act
    const response = await request.get(`${APP_URL}${path}`);

    // Assert
    expect(response.status()).toBe(404);
    expect(await response.json()).toMatchObject({
      statusCode: 404,
      success: false,
      message: 'Não encontramos o que você procura.',
    });
  });
}

test('T-314 a consulta chega à API como foi', async ({ request }) => {
  // Act
  const response = await request.get(`${APP_URL}/api/Portfolio/summary?referenceDate=2026-09-01`);

  // Assert
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ success: true, data: { referenceDate: '2026-09-01' } });
});

test('T-314 o corpo de um POST chega à API, e o 400 dela volta com o envelope', async ({ request }) => {
  // Act: `Buffer` manda o texto como está; um `string` seria transformado em JSON válido pelo Playwright.
  const response = await request.post(`${APP_URL}/api/Assets`, {
    headers: { 'Content-Type': 'application/json' },
    data: Buffer.from('{'),
  });

  // Assert
  expect(response.status()).toBe(400);
  expect(await response.json()).toMatchObject({
    statusCode: 400,
    success: false,
    message: 'Não conseguimos ler os dados enviados. Confira e tente de novo.',
  });
});

test('T-314 o 400 de uma consulta inválida passa intacto', async ({ request }) => {
  // Act
  const response = await request.get(`${APP_URL}/api/Portfolio/summary?referenceDate=abc`);

  // Assert
  expect(response.status()).toBe(400);
  expect(await response.json()).toMatchObject({
    statusCode: 400,
    success: false,
    message: 'Confira a data: o valor enviado não é válido.',
    fields: ['referenceDate'],
  });
});
