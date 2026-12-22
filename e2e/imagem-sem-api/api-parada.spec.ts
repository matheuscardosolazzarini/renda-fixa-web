import { expect, test } from '@playwright/test';
import { APP_URL } from '../support/servers';

// Projeto `imagem-sem-api` (W6, T-317): roda com o contêiner da API parado (`scripts/smoke.mjs`).

// O texto é o do DESIGN §7.2 ("Erro de rede"), como no T-166.
const CONNECTION_MESSAGE = 'Não conseguimos carregar seus investimentos. Seus dados continuam salvos.';

test('T-317 com a API parada, a Apresentação abre', async ({ page }) => {
  // Act
  const response = await page.goto(`${APP_URL}/`);

  // Assert
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Saiba quanto o seu dinheiro rende de verdade.');
});

// 504 enquanto o Nginx ainda guarda o endereço da API (a conexão não responde), 502 depois. Para o front é o mesmo caso (D-06).
test('T-317 com a API parada, /api/Assets responde 502 ou 504 em poucos segundos', async ({ request }) => {
  // Act
  const response = await request.get(`${APP_URL}/api/Assets`, { timeout: 10_000 });

  // Assert
  expect([502, 504]).toContain(response.status());
});

test('T-317 com a API parada, a Início mostra a mensagem de conexão', async ({ page }) => {
  // Act
  await page.goto(`${APP_URL}/inicio`);

  // Assert: o front repete o pedido e espera até 15 s antes de desistir.
  await expect(page.getByRole('alert')).toContainText(CONNECTION_MESSAGE, { timeout: 20_000 });
});
