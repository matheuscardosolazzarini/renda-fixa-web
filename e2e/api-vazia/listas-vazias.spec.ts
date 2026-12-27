import { expect } from '@playwright/test';
import { test } from '../support/session';
import { expectNoViolations } from '../support/axe';
import { APP_URL } from '../support/servers';

// T-261 (P11): acessibilidade de Meus investimentos e Depósitos vazios. O projeto `api-vazia` roda esses estados antes
// do J-01 cadastrar o primeiro ativo.

test('Meus investimentos e Depósitos vazios têm o texto esperado e axe sem violações em 1280 e 390 px', async ({
  page,
}) => {
  // Arrange
  const viewports = [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);

    // Act: lista vazia de investimentos
    await page.goto(`${APP_URL}/investimentos`);

    // Assert
    await expect(page.getByText('Comece pelo seu primeiro investimento', { exact: true })).toBeVisible();
    await expectNoViolations(page);

    // Act: lista vazia de depósitos sem investimentos cadastrados
    await page.goto(`${APP_URL}/depositos`);

    // Assert
    await expect(
      page.getByText('Cadastre um investimento antes de registrar um depósito.', { exact: true }),
    ).toBeVisible();
    await expectNoViolations(page);
  }
});
