import { expect } from '@playwright/test';
import { test } from '../support/session';
import { brDate, getSummary, money } from '../support/api';
import { CDB_NAME, FIXED_DATE, FUTURE_DATE, LCI_NAME, SEED_ASSETS, TESOURO_NAME } from '../support/e2e-data';
import { collectConsoleProblems, findAsset, tabTo } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// Início contra a API de verdade (P11): a tela mostra o que a API devolveu na mesma data, formatado em pt-BR. Nenhum
// valor de dinheiro é escrito aqui (D-13).

test.describe('Início com dados', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('T-160 mostra o consolidado da API na data fixa: o número, o que a pessoa colocou, o que ficou e um cartão por investimento', async ({
    page,
    request,
  }) => {
    // Arrange
    const problems = collectConsoleProblems(page);
    const summary = await getSummary(request, FIXED_DATE);
    const date = brDate(FIXED_DATE);

    // Act
    await page.goto(`${APP_URL}/inicio?data=${FIXED_DATE}`);

    // Assert: o número dominante e a frase de apoio
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Início');
    const total = page.locator('rf-home-summary rf-amount');
    await expect(total).toContainText(`Se você tivesse resgatado tudo em ${date}, teria recebido`);
    await expect(total.locator('.cdk-visually-hidden').first()).toHaveText(
      `${money(summary.totalNetAmount)} (veja a nota)`,
    );
    await expect(total).toContainText(
      `Você colocou ${money(summary.totalInvestedAmount)} e ficou para você ${money(summary.totalNetYield)}, já sem o imposto.`,
    );
    await expect(page.getByText(`valores de ${date}`, { exact: true })).toBeVisible();
    await expect(page.getByLabel('Ver os valores em outra data')).toHaveValue(FIXED_DATE);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('rf-notice')).toHaveCount(0);

    // Assert: um cartão por investimento, com o nome e o valor da API
    // J-01 já tem um investimento, mas seu depósito é posterior à FIXED_DATE, então o resumo só traz os ativos da W3.
    expect(summary.byAsset).toHaveLength(SEED_ASSETS.length);
    const cards = page.getByRole('list').filter({ hasText: 'recebe' }).getByRole('listitem');
    await expect(cards).toHaveCount(summary.byAsset.length);
    for (const item of summary.byAsset) {
      const name = summary.positions.find((position) => position.asset.id === item.assetId)?.asset.name ?? '';
      const card = cards.filter({ has: page.getByRole('link', { name, exact: true }) });
      await expect(card).toHaveCount(1);
      await expect(card.locator('rf-amount .cdk-visually-hidden').first()).toContainText(money(item.totalNetAmount));
      await expect(card).toContainText(money(item.totalNetYield));
      await expect(card).toContainText('ficou para você');
    }
    expect(problems).toEqual([]);
  });

  test('T-151 o Tesouro antes do vencimento leva asterisco e a nota; o CDB e a LCI, não (CA-17)', async ({ page }) => {
    // Arrange e Act
    await page.goto(`${APP_URL}/inicio?data=${FIXED_DATE}`);
    await expect(page.getByRole('link', { name: TESOURO_NAME })).toBeVisible();

    // Assert
    const card = (name: string): ReturnType<typeof page.getByRole> =>
      page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) });
    await expect(card(TESOURO_NAME).locator('rf-amount .cdk-visually-hidden').first()).toContainText('(veja a nota)');
    await expect(card(CDB_NAME).locator('rf-amount .cdk-visually-hidden').first()).not.toContainText('(veja a nota)');
    await expect(card(LCI_NAME).locator('rf-amount .cdk-visually-hidden').first()).not.toContainText('(veja a nota)');
    await expect(page.getByText('Valor pela taxa contratada', { exact: false })).toHaveCount(1);
  });

  test('T-167 sem ?data= a linha da data mostra o referenceDate que a API devolveu', async ({ page, request }) => {
    // Arrange: a importação das cotações pode mudar a data padrão entre a chamada e a tela; as duas leituras a cercam
    const before = await getSummary(request, null);

    // Act
    await page.goto(`${APP_URL}/inicio`);
    await expect(page.getByLabel('Ver os valores em outra data')).not.toHaveValue('');
    const after = await getSummary(request, null);

    // Assert
    const shown = await page.getByLabel('Ver os valores em outra data').inputValue();
    expect([before.referenceDate, after.referenceDate]).toContain(shown);
    await expect(page.getByRole('button', { name: 'Ver os valores mais recentes' })).toHaveCount(0);
    await expect(page.locator('main')).toContainText(brDate(shown));
  });

  test('uma data futura mostra "cerca de" e o aviso de projetado, e o aviso de estimado só se a API marcar um investimento', async ({
    page,
    request,
  }) => {
    // Arrange
    const summary = await getSummary(request, FUTURE_DATE);
    expect(summary.isProjected, 'a data futura precisa ser projetada pela API').toBe(true);
    const estimated = summary.positions.filter((item) => item.projection.isEstimated).map((item) => item.asset.name);

    // Act
    await page.goto(`${APP_URL}/inicio?data=${FUTURE_DATE}`);

    // Assert
    const total = page.locator('rf-home-summary rf-amount');
    await expect(total.locator('.cdk-visually-hidden').first()).toHaveText(
      `cerca de ${money(summary.totalNetAmount)} (veja a nota)`,
    );
    await expect(page.getByText(`Para ${brDate(FUTURE_DATE)}, supomos que o CDI e a inflação`)).toBeVisible();
    await expect(page.getByText('A inflação mais recente ainda não saiu')).toHaveCount(estimated.length > 0 ? 1 : 0);
    await expect(page.getByRole('button', { name: 'Ver os valores mais recentes' })).toBeVisible();
  });

  test('T-164 da Início, abrir o Detalhe só com o teclado leva o foco ao <h1> com o nome', async ({
    page,
    request,
  }) => {
    // Arrange
    const asset = await findAsset(request, CDB_NAME);
    await page.goto(`${APP_URL}/inicio?data=${FIXED_DATE}`);
    const link = page.getByRole('link', { name: CDB_NAME, exact: true });
    await expect(link).toBeVisible();

    // Act
    await tabTo(page, link);
    await page.keyboard.press('Enter');

    // Assert
    await expect(page).toHaveURL(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(CDB_NAME);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  });
});
