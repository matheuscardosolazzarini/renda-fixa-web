import { expect, test } from '@playwright/test';
import { APP_URL } from './support/servers';

// T-309 (R-09 da W3): o index.html servido traz uma única meta description, com a frase de abertura da Apresentação.
const DESCRICAO =
  'Junte seus CDBs, LCIs, LCAs e títulos do Tesouro em um lugar só e veja quanto fica para você depois do Imposto de Renda e do IOF.';

test('o index.html servido tem exatamente uma meta description com a frase de abertura', async ({ request }) => {
  // Arrange
  const esperado = `content="${DESCRICAO}"`;

  // Act
  const response = await request.get(`${APP_URL}/`);
  const html = await response.text();
  const metas = html.match(/<meta\s[^>]*name="description"[^>]*>/gi) ?? [];

  // Assert
  expect(response.status()).toBe(200);
  expect(metas).toHaveLength(1);
  expect(metas[0]).toContain(esperado);
});
