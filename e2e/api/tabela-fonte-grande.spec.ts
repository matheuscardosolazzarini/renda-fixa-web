import { expect } from '@playwright/test';
import { CDB_NAME, FIXED_DATE, SEVEN_DIGITS_NAME } from '../support/e2e-data';
import { apiTest as test } from '../support/fonte-do-navegador';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';
import { test as baseTest } from '../support/session';
import { DEPOSITS_TABLE, expectIntact, measure } from '../support/tabela';

// QA-W3-04 na tela de verdade, com os dados `E2E-` da API: a fonte do navegador em 200% (preferência real, 32 px) não
// corta a última coluna ("Recebe hoje") da tabela "Seus depósitos" nem cria rolagem horizontal da página. O CDB de sete
// dígitos (R$ 1.234.567,89) é o pior caso de largura que a tela comporta.
const WIDTHS = [641, 700, 768, 900, 1000, 1100, 1280];

test.describe('Detalhe com a fonte do navegador em 200%', () => {
  test('em 900 px o CDB mostra a tabela de depósitos inteira (QA-W3-04)', async ({ bigFontPage: page, request }) => {
    // Arrange
    const asset = await findAsset(request, CDB_NAME);
    await page.setViewportSize({ width: 900, height: 900 });

    // Act
    await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
    await expect(page.getByRole('heading', { name: 'Seus depósitos' })).toBeVisible();
    await expect(page.locator('rf-detail-projection-chart svg[role="img"]')).toBeVisible();
    await expect(page.getByRole('table', { name: 'Seus depósitos' }).getByRole('cell').first()).toBeAttached();
    const layout = await measure(page, DEPOSITS_TABLE);

    // Assert
    expectIntact(layout, 'Detalhe do CDB, 900 px');
  });

  test('em 1280 px, com um depósito de sete dígitos, nenhuma coluna é cortada (QA-W3-04)', async ({
    bigFontPage: page,
    request,
  }) => {
    // Arrange
    const asset = await findAsset(request, SEVEN_DIGITS_NAME);
    await page.setViewportSize({ width: 1280, height: 900 });

    // Act
    await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
    await expect(page.getByRole('heading', { name: 'Seus depósitos' })).toBeVisible();
    await expect(page.locator('rf-detail-projection-chart svg[role="img"]')).toBeVisible();
    await expect(page.getByRole('table', { name: 'Seus depósitos' }).getByRole('cell').first()).toBeAttached();
    const layout = await measure(page, DEPOSITS_TABLE);

    // Assert
    expectIntact(layout, 'Detalhe do CDB de sete dígitos, 1280 px');
  });

  for (const [name, assetName] of [
    ['CDB', CDB_NAME],
    ['CDB de sete dígitos', SEVEN_DIGITS_NAME],
  ] as const) {
    test(`de 641 a 1280 px (${name}) nenhuma coluna é cortada e os papéis acompanham o layout (QA-W3-04)`, async ({
      bigFontPage: page,
      request,
    }) => {
      // Arrange
      const asset = await findAsset(request, assetName);
      await page.setViewportSize({ width: WIDTHS[0], height: 900 });
      await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
      await expect(page.getByRole('heading', { name: 'Seus depósitos' })).toBeVisible();
      await expect(page.locator('rf-detail-projection-chart svg[role="img"]')).toBeVisible();
      await expect(page.getByRole('table', { name: 'Seus depósitos' }).getByRole('cell').first()).toBeAttached();

      for (const width of WIDTHS) {
        // Act
        await page.setViewportSize({ width, height: 900 });
        await expect
          .poll(async () => {
            const current = await measure(page, DEPOSITS_TABLE);
            return current.roles.every((role) => (role !== null) === current.cards);
          })
          .toBe(true);
        const layout = await measure(page, DEPOSITS_TABLE);

        // Assert
        expectIntact(layout, `${String(width)} px (${name})`);
      }
    });
  }
});

baseTest.describe('Detalhe com a fonte padrão (16 px)', () => {
  baseTest(
    'o CDB de sete dígitos mostra a tabela inteira em 1280 px e vira cartões em 641 px, sem cortar nada',
    async ({ page, request }) => {
      // Arrange
      const asset = await findAsset(request, SEVEN_DIGITS_NAME);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
      await expect(page.getByRole('heading', { name: 'Seus depósitos' })).toBeVisible();
      await expect(page.locator('rf-detail-projection-chart svg[role="img"]')).toBeVisible();
      await expect(page.getByRole('table', { name: 'Seus depósitos' }).getByRole('cell').first()).toBeAttached();

      // Act
      const wide = await measure(page, DEPOSITS_TABLE);
      await page.setViewportSize({ width: 641, height: 900 });
      await expect
        .poll(async () => {
          const current = await measure(page, DEPOSITS_TABLE);
          return current.cards && current.roles.every((role) => role !== null);
        })
        .toBe(true);
      const narrow = await measure(page, DEPOSITS_TABLE);

      // Assert
      expectIntact(wide, 'Detalhe, 1280 px, fonte padrão', 16);
      expect(wide.cards).toBe(false);
      expectIntact(narrow, 'Detalhe, 641 px, fonte padrão', 16);
      expect(narrow.cards).toBe(true);
    },
  );
});
