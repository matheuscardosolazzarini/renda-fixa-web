import { expect } from '@playwright/test';
import { rawGet } from '../support/raw-http';
import { APP_URL } from '../support/servers';
import { test } from '../support/csp';

// Projeto `imagem` (W6, R-05 da W3): o Nginx recusa um percent-encoding inválido antes de ler o `Host`, então quem
// responde é o servidor padrão, que não serve o app. Ele manda para um endereço que o app não conhece, e o app mostra a
// "Página não encontrada".

const PATHS = ['/cdi%', '/cdi%/x'];
const NOT_FOUND_PATH = '/pagina-nao-encontrada';

for (const path of PATHS) {
  // O contêiner escuta na 8080 e quem usa está em outra porta: um `Location` com host ou porta levaria ao lugar errado.
  test(`T-315 ${path} responde 302 com o Location relativo, sem host nem porta`, async () => {
    // Act
    const answer = await rawGet(path);

    // Assert
    expect(answer.status).toBe(302);
    expect(answer.headers.location).toBe(NOT_FOUND_PATH);
    expect(answer.body).not.toContain('<rf-root');
  });

  test(`T-315 no navegador, ${path} mostra "Página não encontrada" na mesma origem`, async ({ page }) => {
    // Act
    const response = await page.goto(`${APP_URL}${path}`);

    // Assert: o pedido saiu com o `%` cru, e não como `%25`, e houve um redirecionamento só.
    const first = response?.request().redirectedFrom();
    expect(first?.url()).toBe(`${APP_URL}${path}`);
    expect(first?.redirectedFrom()).toBeNull();
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Página não encontrada');
    expect(page.url()).toBe(`${APP_URL}${NOT_FOUND_PATH}`);
  });
}
