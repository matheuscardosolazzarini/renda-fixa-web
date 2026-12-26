import { expect, type Page } from '@playwright/test';
import { ACCOUNT_A, signInContext, test } from '../support/session';
import { expectNoViolations } from '../support/axe';
import { CDB_NAME, FIXED_DATE, TESOURO_NAME } from '../support/e2e-data';
import { todayInSaoPaulo, yearOf } from '../support/indices';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';
import { isAuthRequest } from '../support/sessao-simulada';

// T-307: o axe (WCAG 2.2 A e AA) em cada tela da W5, nos dois temas e em 1280 e 390 px, com a API de verdade: a tela de CDI
// e inflação (dados, tabelas abertas, formulário com erro, vazio, erro 400 e sem resposta), o Detalhe com o gráfico de
// projeção (tabela aberta) e a Apresentação e a Sobre o projeto. As duas últimas também rodam sem a API em `e2e/axe.spec.ts`.
// Nenhuma resposta é inventada: o vazio e o 400 vêm de períodos que a própria API recusa; o "sem resposta" corta a rede
// com `route.abort()` (T-166).

const DESKTOP = { width: 1280, height: 900 };
const MOBILE = { width: 390, height: 844 };
const SIZES = [
  ['1280 px', DESKTOP],
  ['390 px', MOBILE],
] as const;

/** Abre os dois "Ver em tabela" do gráfico mensal, para o axe ver também as tabelas. */
async function openMonthlyTables(page: Page): Promise<void> {
  const summaries = page.locator('rf-monthly-bars summary');
  await expect(summaries).toHaveCount(2);
  for (const summary of await summaries.all()) {
    await summary.click();
  }
  await expect(page.getByRole('table')).toHaveCount(2);
}

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe(`axe da W5, tema ${colorScheme}`, () => {
    test.use({ colorScheme });

    for (const [label, size] of SIZES) {
      test(`T-307 CDI e inflação com dados e as duas tabelas abertas em ${label} (${colorScheme})`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize(size);

        // Act
        await page.goto(`${APP_URL}/cdi-e-inflacao`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('CDI e inflação');
        await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });
        await expect(page.getByRole('img', { name: /^Gráfico de barras da inflação/ })).toBeVisible({
          timeout: 15_000,
        });
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
        await openMonthlyTables(page);

        // Assert
        await expectNoViolations(page);
      });

      test(`T-307 CDI e inflação com "Escolher datas" aberto e a mensagem de erro de um campo em ${label} (${colorScheme})`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize(size);
        await page.goto(`${APP_URL}/cdi-e-inflacao`);
        await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });

        // Act: "Até" no mesmo dia de "De"
        await page.getByRole('button', { name: 'Escolher datas' }).click();
        await page.getByLabel('Até', { exact: true }).fill(await page.getByLabel('De', { exact: true }).inputValue());
        await page.getByRole('button', { name: 'Ver o período' }).click();
        await expect(page.getByText(/^Escolha uma data depois de/)).toBeVisible();

        // Assert
        await expectNoViolations(page);
      });

      test(`T-307 CDI e inflação sem cotação no período, o estado vazio, em ${label} (${colorScheme})`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize(size);
        const year = yearOf(todayInSaoPaulo()) + 1;

        // Act
        await page.goto(`${APP_URL}/cdi-e-inflacao?de=${String(year)}-03-02&ate=${String(year)}-06-30`);
        await expect(page.getByText('Sem barras para este período.')).toHaveCount(2);

        // Assert
        await expectNoViolations(page);
      });

      test(`T-307 CDI e inflação com o 400 da API, o erro do período, em ${label} (${colorScheme})`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize(size);

        // Act
        await page.goto(`${APP_URL}/cdi-e-inflacao?de=2019-06-01&ate=2019-12-31`);
        await expect(page.getByRole('alert')).toHaveCount(2);

        // Assert
        await expectNoViolations(page);
      });

      test(`T-307 CDI e inflação sem resposta da API em ${label} (${colorScheme})`, async ({ browser }) => {
        // Arrange
        test.setTimeout(60_000);
        const context = await browser.newContext({ colorScheme, viewport: size });
        await signInContext(context, ACCOUNT_A);
        const page = await context.newPage();
        await page.route('**/api/**', (route) =>
          isAuthRequest(route) ? route.fallback() : route.abort('connectionrefused'),
        );

        try {
          // Act: o interceptor repete duas vezes antes de desistir (cerca de 2 s)
          await page.goto(`${APP_URL}/cdi-e-inflacao`);

          // Assert
          await expect(page.getByRole('alert')).toContainText(
            'Não conseguimos carregar o CDI e a inflação agora. Tente de novo em alguns instantes.',
            { timeout: 15_000 },
          );
          await expect(page.getByRole('alert')).toHaveCount(1);
          await expectNoViolations(page);
        } finally {
          await context.close();
        }
      });

      test(`T-307 Detalhe do CDB com o gráfico de projeção e a tabela aberta em ${label} (${colorScheme})`, async ({
        page,
        request,
      }) => {
        // Arrange
        await page.setViewportSize(size);
        const asset = await findAsset(request, CDB_NAME);

        // Act
        await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
        await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({
          timeout: 15_000,
        });
        await page.locator('rf-detail-projection-chart summary').click();
        await expect(page.getByRole('table', { name: 'Quanto você receberia ao longo do tempo' })).toBeVisible();

        // Assert
        await expectNoViolations(page);
      });

      test(`T-307 Detalhe do Tesouro IPCA+ com o gráfico e a nota do asterisco em ${label} (${colorScheme})`, async ({
        page,
        request,
      }) => {
        // Arrange
        await page.setViewportSize(size);
        const asset = await findAsset(request, TESOURO_NAME);

        // Act
        await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
        await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({
          timeout: 15_000,
        });
        await page.locator('rf-detail-projection-chart summary').click();

        // Assert
        await expectNoViolations(page);
      });

      test(`T-307 a Apresentação em ${label} (${colorScheme})`, async ({ page }) => {
        // Arrange
        await page.setViewportSize(size);

        // Act
        await page.goto(`${APP_URL}/`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        // Assert
        await expectNoViolations(page);
      });

      test(`T-307 a Sobre o projeto em ${label} (${colorScheme})`, async ({ page }) => {
        // Arrange
        await page.setViewportSize(size);

        // Act
        await page.goto(`${APP_URL}/sobre-o-projeto`);
        await expect(page.getByRole('heading', { level: 1, name: 'Como o Rende foi feito' })).toBeVisible();

        // Assert
        await expectNoViolations(page);
      });
    }
  });
}
