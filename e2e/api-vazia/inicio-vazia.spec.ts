import { expect } from '@playwright/test';
import { test } from '../support/session';
import { brDate, getAssets, getSummary } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { FIXED_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';

// Projeto `api-vazia` (P11): a Início de quem ainda não cadastrou nada. Roda antes do `api-dados`, enquanto o banco da
// stack está vazio (a base do Matheus nunca está). T-161 (CA-02, UI-07).

test.describe.configure({ mode: 'serial' });

test('a stack está vazia (senão rode `npm run e2e:api`, que recomeça do zero)', async ({ request }) => {
  // Act
  const assets = await getAssets(request);
  const summary = await getSummary(request, null);

  // Assert
  expect(assets, 'A stack já tem investimentos: use `npm run e2e:api`, que faz `down -v` antes de subir.').toEqual([]);
  expect(summary.positions).toEqual([]);
});

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe(`tema ${colorScheme}`, () => {
    test.use({ colorScheme });

    test(`T-161 primeira visita: o convite, nenhum valor em R$, nenhum seletor de data e axe sem violação (${colorScheme})`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 720 });

      // Act
      await page.goto(`${APP_URL}/inicio`);

      // Assert
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Comece pelo seu primeiro investimento');
      await expect(page.getByRole('link', { name: 'Cadastrar investimento' })).toBeVisible();
      await expect(page.getByLabel('Ver os valores em outra data')).toHaveCount(0);
      await expect(page.locator('main')).not.toContainText('R$');
      await expectNoViolations(page);
    });

    test(`T-161 primeira visita em 390 px: axe sem violação (${colorScheme})`, async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: 390, height: 844 });

      // Act
      await page.goto(`${APP_URL}/inicio`);

      // Assert
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Comece pelo seu primeiro investimento');
      await expectNoViolations(page);
    });

    test(`carteira vazia com data escolhida não é primeira visita: a frase, o seletor e axe sem violação (${colorScheme})`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 720 });

      // Act
      await page.goto(`${APP_URL}/inicio?data=${FIXED_DATE}`);

      // Assert
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Início');
      await expect(page.getByText(`Nenhum investimento seu tinha depósito até ${brDate(FIXED_DATE)}.`)).toBeVisible();
      await expect(page.getByLabel('Ver os valores em outra data')).toHaveValue(FIXED_DATE);
      await expectNoViolations(page);
    });
  });
}
