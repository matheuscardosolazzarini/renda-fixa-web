import { expect } from '@playwright/test';
import { test } from '../support/session';
import { CDB_NAME, FIXED_DATE } from '../support/e2e-data';
import { overflow, useBrowserFont200 } from '../support/fonte';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// T-81 (R1): em 360 px e com a fonte do navegador em 200%, a Início e o Detalhe de verdade, com os dados `E2E-` da API,
// não têm rolagem horizontal. Os valores de sete dígitos (o pior caso do número dominante) são provados nas histórias do
// `rf-amount` (`e2e/fonte-em-rem.spec.ts`), inclusive a história "Dentro de um cartão" (o número do Detalhe, com sete
// dígitos e a nota, em 390 e 360 px, com a fonte padrão e em 200%: `e2e/componentes/valor-nota.spec.ts`): a API de verdade
// não devolve esses valores e nenhuma resposta é inventada aqui.

test.use({ viewport: { width: 360, height: 640 } });

test('T-81 em 360 px, com a fonte em 200%, a Início e o Detalhe não têm rolagem horizontal', async ({
  page,
  request,
}) => {
  // Arrange
  const asset = await findAsset(request, CDB_NAME);
  const screens = [
    { path: `/inicio?data=${FIXED_DATE}`, section: 'Seus investimentos' },
    { path: `/investimentos/${asset.id}?data=${FIXED_DATE}`, section: 'Seus depósitos' },
  ];

  for (const { path, section } of screens) {
    await page.goto(`${APP_URL}${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: section })).toBeVisible();

    // Act
    await useBrowserFont200(page);

    // Assert
    const { scrollWidth, clientWidth } = await overflow(page);
    expect(scrollWidth, `rolagem horizontal em ${path}`).toBeLessThanOrEqual(clientWidth);
  }
});
