import { expect } from '@playwright/test';
import { test } from '../support/session';
import { brDate, getAssetProjection, money } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { CDB_NAME, FIXED_DATE, LCI_NAME, TESOURO_NAME } from '../support/e2e-data';
import { collectConsoleProblems, findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// O gráfico de projeção do Detalhe (decisão 1 da W5, opção A) contra a API de verdade: cada ponto da tabela equivalente é o
// `totalNetAmount` que a API devolve na data do ponto, com "cerca de" só quando a API marca algum item como projetado ou
// estimado (CA-03, CA-14, UI-09). Nenhum valor é escrito aqui (D-13): a data de cada linha vem da tela e o valor, da API.

test.use({ viewport: { width: 1280, height: 900 } });

/** `01/09/2026` vira `2026-09-01`. */
function isoOf(brazilianDate: string): string {
  const [day, month, year] = brazilianDate.split('/');
  return `${year}-${month}-${day}`;
}

for (const name of [CDB_NAME, LCI_NAME]) {
  test(`a tabela do gráfico de ${name} tem, em cada data, o valor que a API calcula nela`, async ({
    page,
    request,
  }) => {
    // Arrange
    const problems = collectConsoleProblems(page);
    const asset = await findAsset(request, name);
    const atMaturity = await getAssetProjection(request, asset.id, asset.maturityDate);
    const onFixed = await getAssetProjection(request, asset.id, FIXED_DATE);

    // Act
    await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
    await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({ timeout: 15_000 });
    await page.locator('rf-detail-projection-chart summary').click();
    const rows = page.getByRole('table', { name: 'Quanto você receberia ao longo do tempo' }).locator('tbody tr');

    // Assert: o eixo vai do primeiro depósito ao vencimento, com no máximo 16 pontos e a data de hoje da página no meio
    const total = await rows.count();
    expect(total).toBeGreaterThan(2);
    expect(total).toBeLessThanOrEqual(16);
    const firstDeposit = atMaturity.positions.map((position) => position.applicationDate).sort()[0];
    await expect(rows.first().getByRole('cell').first()).toContainText(`${brDate(firstDeposit)}, depósito de `);
    await expect(rows.last().getByRole('cell').first()).toHaveText(brDate(asset.maturityDate));
    await expect(rows.last().getByRole('cell').nth(1)).toHaveText(`cerca de ${money(atMaturity.totalNetAmount)}`);
    await expect(
      rows
        .filter({ hasText: brDate(FIXED_DATE) })
        .getByRole('cell')
        .nth(1),
    ).toHaveText(money(onFixed.totalNetAmount));

    // Assert: cada ponto é o que a API calcula naquele dia
    for (let index = 0; index < total; index += 1) {
      const cells = rows.nth(index).getByRole('cell');
      const date = isoOf((await cells.first().innerText()).slice(0, 10));
      const projection = await getAssetProjection(request, asset.id, date);
      const approximate = projection.positions.some((position) => position.isProjected || position.isEstimated);
      await expect(cells.nth(1), `valor em ${date}`).toHaveText(
        `${approximate ? 'cerca de ' : ''}${money(projection.totalNetAmount)}`,
      );
    }

    // Assert: cada depósito aparece na data dele, com o valor da API
    for (const position of atMaturity.positions) {
      await expect(
        rows.filter({ hasText: `${brDate(position.applicationDate)}, depósito de ${money(position.investedAmount)}` }),
      ).toHaveCount(1);
    }
    await expectNoViolations(page);
    expect(problems).toEqual([]);
  });
}

test('T-339 com o gráfico recusado pelo limite de leituras, diz para esperar, e "Tentar de novo" o traz', async ({
  page,
  request,
}) => {
  // Arrange: só as leituras do gráfico recebem 429. A da data da página e a do vencimento passam.
  const asset = await findAsset(request, CDB_NAME);
  let limited = true;
  await page.route('**/api/Assets/*/projection?referenceDate=*', async (route) => {
    const date = new URL(route.request().url()).searchParams.get('referenceDate');
    if (!limited || date === FIXED_DATE || date === asset.maturityDate) return route.continue();
    return route.fulfill({
      status: 429,
      headers: { 'Retry-After': '60' },
      json: {
        statusCode: 429,
        success: false,
        message: 'Foram muitas consultas em pouco tempo. Espere um minuto e tente de novo.',
        data: null,
        fields: [],
      },
    });
  });

  // Act
  await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);

  // Assert
  const chart = page.locator('rf-detail-projection-chart');
  await expect(chart.getByRole('alert')).toContainText(
    'Muitas consultas em pouco tempo. Espere um minuto e tente de novo.',
  );
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoViolations(page);
  }

  // Act
  limited = false;
  await chart.getByRole('button', { name: 'Tentar de novo' }).click();

  // Assert
  await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({ timeout: 15_000 });
});

// QA-W5-B02 (decisão do Matheus, 21/12/2026): o asterisco e a nota "Valor pela taxa contratada" são do Tesouro antes do
// vencimento (CA-17, DESIGN.md §8). Com o Tesouro já vencido na data usada o gráfico fica igual aos cartões: sem nenhum dos dois.
// O `E2E-Tesouro IPCA+ 6%` vence em 2040-05-15; `?data=` depois disso é o "Tesouro vencido".
const AFTER_TREASURY_MATURITY = '2040-06-04';

test.describe('Tesouro no gráfico de projeção (CA-17, QA-W5-B02)', () => {
  test('antes do vencimento a tabela marca o valor com asterisco e a nota aparece embaixo do gráfico', async ({
    page,
    request,
  }) => {
    // Arrange
    const asset = await findAsset(request, TESOURO_NAME);

    // Act
    await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
    await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({ timeout: 15_000 });
    await page.locator('rf-detail-projection-chart summary').click();

    // Assert
    const chart = page.locator('rf-detail-projection-chart');
    await expect(chart.getByText('* Valor pela taxa contratada', { exact: false })).toHaveCount(1);
    await expect(chart.getByRole('cell', { name: /\(veja a nota\)/ }).first()).toBeVisible();
  });

  test('já vencido, nenhuma linha tem asterisco e a nota não aparece, como nos cartões', async ({ page, request }) => {
    // Arrange
    const problems = collectConsoleProblems(page);
    const asset = await findAsset(request, TESOURO_NAME);
    expect(asset.maturityDate < AFTER_TREASURY_MATURITY, 'a data usada é depois do vencimento').toBe(true);

    // Act
    await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${AFTER_TREASURY_MATURITY}`);
    await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({ timeout: 15_000 });
    await page.locator('rf-detail-projection-chart summary').click();

    // Assert
    const chart = page.locator('rf-detail-projection-chart');
    await expect(chart.getByRole('table').locator('tbody tr').first()).toBeVisible();
    await expect(chart.getByText('Valor pela taxa contratada', { exact: false })).toHaveCount(0);
    await expect(chart.getByText('Vendendo antes do vencimento', { exact: false })).toHaveCount(0);
    await expect(chart.getByRole('cell', { name: /\(veja a nota\)/ })).toHaveCount(0);
    expect(await chart.innerText()).not.toContain('*');
    await expectNoViolations(page);
    expect(problems).toEqual([]);
  });
});
