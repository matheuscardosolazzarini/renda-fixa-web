import { expect } from '@playwright/test';
import { test } from '../support/session';
import { CDB_NAME } from '../support/e2e-data';
import { overflow, useBrowserFont200 } from '../support/fonte';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// RNF-03 e WCAG 1.4.10: em 360 px e com a fonte do navegador em 200%, as cinco telas da W4 (Meus investimentos,
// cadastro, edição, Depósitos e Registrar depósito), com os dados `E2E-` da API, não têm rolagem horizontal. Só leitura:
// nada é gravado. É o T-81 da W3, estendido às telas novas.

test.use({ viewport: { width: 360, height: 640 } });

test('T-81 em 360 px, com a fonte em 200%, as telas da W4 não têm rolagem horizontal', async ({ page, request }) => {
  // Arrange
  const asset = await findAsset(request, CDB_NAME);
  const screens = [
    { path: '/investimentos', ready: 'Meus investimentos' },
    { path: '/investimentos/novo', ready: 'Cadastrar investimento' },
    { path: `/investimentos/${asset.id}/editar`, ready: 'Editar investimento' },
    { path: '/depositos', ready: 'Depósitos' },
    { path: `/depositos/novo?investimento=${asset.id}`, ready: 'Registrar depósito' },
  ];

  for (const { path, ready } of screens) {
    await page.goto(`${APP_URL}${path}`);
    await expect(page.getByRole('heading', { level: 1, name: ready })).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

    // Act
    await useBrowserFont200(page);

    // Assert
    const { scrollWidth, clientWidth } = await overflow(page);
    expect(scrollWidth, `rolagem horizontal em ${path}`).toBeLessThanOrEqual(clientWidth);
  }
});
