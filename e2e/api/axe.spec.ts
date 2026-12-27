import { expect, type Page } from '@playwright/test';
import { test } from '../support/session';
import { expectNoViolations } from '../support/axe';
import { BEFORE_DEPOSITS_DATE, CDB_NAME, FIXED_DATE, FUTURE_DATE } from '../support/e2e-data';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// T-163: o axe (WCAG 2.2 A e AA) em cada tela da W3 com dados da API de verdade, nos dois temas. A Início vazia está em
// `api-vazia` (T-161) e a com erro, em `erro-de-conexao.spec.ts` (T-166).

const DESKTOP = { width: 1280, height: 900 };
const MOBILE = { width: 390, height: 844 };

async function visit(
  page: Page,
  path: string,
  heading: string,
  size: { width: number; height: number },
): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(`${APP_URL}${path}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
}

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe(`axe, tema ${colorScheme}`, () => {
    test.use({ colorScheme });

    test(`T-163 Início com dados em 1280 px (${colorScheme})`, async ({ page }) => {
      // Arrange e Act
      await visit(page, `/inicio?data=${FIXED_DATE}`, 'Início', DESKTOP);
      await expect(page.getByRole('link', { name: CDB_NAME })).toBeVisible();

      // Assert
      await expectNoViolations(page);
    });

    test(`T-163 Início com dados em 390 px (${colorScheme})`, async ({ page }) => {
      // Arrange e Act
      await visit(page, `/inicio?data=${FIXED_DATE}`, 'Início', MOBILE);
      await expect(page.getByRole('link', { name: CDB_NAME })).toBeVisible();

      // Assert
      await expectNoViolations(page);
    });

    test(`T-163 Início com o aviso de projetado, de data futura (${colorScheme})`, async ({ page }) => {
      // Arrange e Act
      await visit(page, `/inicio?data=${FUTURE_DATE}`, 'Início', DESKTOP);
      await expect(page.getByText('supomos que o CDI e a inflação')).toBeVisible();

      // Assert
      await expectNoViolations(page);
    });

    test(`T-163 Detalhe com dados em 1280 px (${colorScheme})`, async ({ page, request }) => {
      // Arrange
      const asset = await findAsset(request, CDB_NAME);

      // Act
      await visit(page, `/investimentos/${asset.id}?data=${FIXED_DATE}`, CDB_NAME, DESKTOP);
      await expect(page.getByRole('table', { name: 'Seus depósitos' })).toBeVisible();
      await expect(page.locator('rf-detail-maturity rf-amount')).toBeVisible();

      // Assert
      await expectNoViolations(page);
    });

    test(`T-163 Detalhe com dados em 390 px (${colorScheme})`, async ({ page, request }) => {
      // Arrange
      const asset = await findAsset(request, CDB_NAME);

      // Act
      await visit(page, `/investimentos/${asset.id}?data=${FIXED_DATE}`, CDB_NAME, MOBILE);
      await expect(page.getByRole('table', { name: 'Seus depósitos' })).toBeVisible();
      await expect(page.locator('rf-detail-maturity rf-amount')).toBeVisible();

      // Assert
      await expectNoViolations(page);
    });

    test(`T-163 Detalhe sem depósito na data (${colorScheme})`, async ({ page, request }) => {
      // Arrange
      const asset = await findAsset(request, CDB_NAME);

      // Act
      await visit(page, `/investimentos/${asset.id}?data=${BEFORE_DEPOSITS_DATE}`, CDB_NAME, DESKTOP);
      await expect(page.getByText('Nenhum depósito deste investimento até')).toBeVisible();

      // Assert
      await expectNoViolations(page);
    });

    test(`T-163 Detalhe de investimento inexistente, o 404 (${colorScheme})`, async ({ page }) => {
      // Arrange e Act
      await visit(page, '/investimentos/00000000-0000-4000-8000-000000000000', 'Investimento não encontrado', DESKTOP);

      // Assert
      await expectNoViolations(page);
    });

    test(`T-163 página não encontrada (${colorScheme})`, async ({ page }) => {
      // Arrange e Act
      await visit(page, '/esta-rota-nao-existe', 'Página não encontrada', DESKTOP);

      // Assert
      await expectNoViolations(page);
    });
  });
}
