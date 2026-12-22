import { expect, test } from '@playwright/test';
import { request as httpRequest } from 'node:http';
import { APP_URL } from '../support/servers';

// Projeto `imagem` (W6, R-05 da W3): o Nginx recusa um percent-encoding inválido antes de escolher o `location`; o
// `error_page 400` entrega o app, que mostra a "Página não encontrada". O status continua 400.

const PATHS = ['/cdi%', '/cdi%/x'];

/** Pede o caminho exatamente como veio: um cliente que normaliza a URL mandaria outra coisa. */
function rawGet(path: string): Promise<{ status: number; body: string }> {
  const { hostname, port } = new URL(APP_URL);
  return new Promise((resolve, reject) => {
    const pending = httpRequest({ hostname, port, path }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => {
        resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') });
      });
    });
    pending.on('error', reject);
    pending.end();
  });
}

for (const path of PATHS) {
  test(`T-315 ${path} responde 400 com o app`, async () => {
    // Act
    const answer = await rawGet(path);

    // Assert
    expect(answer.status).toBe(400);
    expect(answer.body).toContain('<rf-root');
  });

  test(`T-315 no navegador, ${path} mostra "Página não encontrada"`, async ({ page }) => {
    // Act
    const response = await page.goto(`${APP_URL}${path}`);

    // Assert: o pedido saiu com o `%` cru, e não como `%25`.
    expect(response?.request().url()).toBe(`${APP_URL}${path}`);
    expect(response?.status()).toBe(400);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Página não encontrada');
  });
}
