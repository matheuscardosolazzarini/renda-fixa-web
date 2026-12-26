import { expect, type Page } from '@playwright/test';
import { test } from '../support/session';
import {
  brDate,
  getAssetProjection,
  money,
  percent,
  type Asset,
  type AssetProjection,
  type PositionProjection,
} from '../support/api';
import {
  BEFORE_DEPOSITS_DATE,
  CDB_NAME,
  FIXED_DATE,
  FUTURE_DATE,
  LCI_NAME,
  OTHER_DATE,
  TESOURO_NAME,
} from '../support/e2e-data';
import { collectConsoleProblems, findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// Detalhe do investimento contra a API de verdade (P9, P11): a tela mostra a projeção que a API devolveu na mesma data
// e no vencimento, formatada em pt-BR. Nenhum valor de dinheiro é escrito aqui (D-13).

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

function detailUrl(asset: Asset, date: string | null): string {
  return `${APP_URL}/investimentos/${asset.id}${date === null ? '' : `?data=${date}`}`;
}

/** Os depósitos do mais antigo para o mais recente, como a tabela mostra (empate pelo `positionId`). */
function inTableOrder(projection: AssetProjection): PositionProjection[] {
  return [...projection.positions].sort((a, b) =>
    a.applicationDate === b.applicationDate
      ? a.positionId.localeCompare(b.positionId)
      : a.applicationDate.localeCompare(b.applicationDate),
  );
}

function depositRows(page: Page): ReturnType<Page['getByRole']> {
  return page.getByRole('table', { name: 'Seus depósitos' }).getByRole('row');
}

test.describe('Detalhe com dados (1280 px)', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('T-165 o CDB mostra a projeção da API na data fixa e no vencimento, os depósitos e a régua', async ({
    page,
    request,
  }) => {
    // Arrange
    const problems = collectConsoleProblems(page);
    const asset = await findAsset(request, CDB_NAME);
    const onDate = await getAssetProjection(request, asset.id, FIXED_DATE);
    const atMaturity = await getAssetProjection(request, asset.id, asset.maturityDate);
    expect(
      atMaturity.positions.every((position) => position.isProjected || position.isEstimated),
      'o vencimento do CDB E2E é no futuro: a API projeta',
    ).toBe(true);

    // Act
    await page.goto(detailUrl(asset, FIXED_DATE));

    // Assert: nome, título da aba e o número da data
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(CDB_NAME);
    await expect(page).toHaveTitle(`${CDB_NAME} — Rende`);
    const today = page.locator('rf-detail-today rf-amount');
    await expect(today).toContainText(`Se você tivesse resgatado em ${brDate(FIXED_DATE)}, teria recebido`);
    await expect(today.locator('.cdk-visually-hidden').first()).toHaveText(money(onDate.totalNetAmount));
    await expect(page.getByLabel('Ver os valores em outra data')).toHaveValue(FIXED_DATE);

    // Assert: o vencimento, com "cerca de" porque a API projetou
    const maturity = page.locator('rf-detail-maturity');
    await expect(maturity.getByRole('heading', { name: 'No vencimento' })).toBeVisible();
    await expect(maturity.locator('rf-amount .cdk-visually-hidden').first()).toHaveText(
      `cerca de ${money(atMaturity.totalNetAmount)}`,
    );
    await expect(maturity).toContainText(`em ${brDate(asset.maturityDate)}`);

    // Assert: um depósito por linha, do mais antigo ao mais recente, com tudo que a API devolveu
    const deposits = inTableOrder(onDate);
    expect(deposits).toHaveLength(2);
    await expect(page.getByRole('table', { name: 'Seus depósitos' }).getByRole('columnheader')).toHaveCount(4);
    await expect(depositRows(page)).toHaveCount(deposits.length + 1);
    for (const [index, deposit] of deposits.entries()) {
      const cells = depositRows(page)
        .nth(index + 1)
        .getByRole('cell');
      await expect(cells.nth(0)).toContainText(
        `${money(deposit.investedAmount)} em ${brDate(deposit.applicationDate)}`,
      );
      await expect(cells.nth(1)).toContainText(percent(deposit.taxRate));
      await expect(cells.nth(3)).toContainText(money(deposit.netAmount));
      if (deposit.nextTaxRate !== null && deposit.nextTaxRateDate !== null) {
        await expect(cells.nth(1)).toContainText(
          `o imposto cai para ${percent(deposit.nextTaxRate)} em ${brDate(deposit.nextTaxRateDate)}`,
        );
      }
      if (deposit.iofAmount > 0) {
        await expect(cells.nth(2)).toContainText(
          `${money(deposit.iofAmount)} de IOF (${percent(deposit.iofRate)} do rendimento)`,
        );
        if (deposit.iofFreeDate !== null) {
          await expect(cells.nth(2)).toContainText(`o IOF deixa de ser cobrado em ${brDate(deposit.iofFreeDate)}`);
        }
      }
    }
    expect(
      deposits.some((deposit) => deposit.iofAmount > 0),
      'a data fixa pega um depósito com IOF',
    ).toBe(true);

    // Assert: a régua parte do depósito mais antigo
    const oldest = deposits[0];
    expect(oldest.nextTaxRate).not.toBeNull();
    await expect(
      page.getByRole('heading', {
        name: `Em ${brDate(oldest.nextTaxRateDate ?? '')} o imposto do seu primeiro depósito cai para ${percent(oldest.nextTaxRate ?? 0)}`,
      }),
    ).toBeVisible();
    await expect(page.getByText('você está aqui')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('T-151 e T-154 a LCI não tem Imposto de Renda nem régua, e a data fixa não pede asterisco', async ({
    page,
    request,
  }) => {
    // Arrange
    const asset = await findAsset(request, LCI_NAME);
    const onDate = await getAssetProjection(request, asset.id, FIXED_DATE);

    // Act
    await page.goto(detailUrl(asset, FIXED_DATE));

    // Assert
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(LCI_NAME);
    await expect(page.locator('rf-detail-today rf-amount .cdk-visually-hidden').first()).toHaveText(
      money(onDate.totalNetAmount),
    );
    await expect(depositRows(page).nth(1).getByRole('cell').nth(1)).toContainText('sem Imposto de Renda');
    await expect(page.getByText('você está aqui')).toHaveCount(0);
    await expect(page.getByText('Valor pela taxa contratada')).toHaveCount(0);
  });

  test('T-151 o Tesouro antes do vencimento leva o asterisco, "(veja a nota)" e a nota', async ({ page, request }) => {
    // Arrange
    const asset = await findAsset(request, TESOURO_NAME);
    const onDate = await getAssetProjection(request, asset.id, FIXED_DATE);

    // Act
    await page.goto(detailUrl(asset, FIXED_DATE));

    // Assert
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TESOURO_NAME);
    await expect(page.locator('rf-detail-projection-chart svg[role="img"]')).toBeVisible();
    await expect(page.locator('rf-detail-today rf-amount .cdk-visually-hidden').first()).toHaveText(
      `${money(onDate.totalNetAmount)} (veja a nota)`,
    );
    await expect(page.locator('rf-detail-today').getByText('* Valor pela taxa contratada')).toHaveCount(1);
    await expect(page.locator('rf-detail-projection-chart').getByText('* Valor pela taxa contratada')).toHaveCount(1);
    await expect(depositRows(page).nth(1).getByRole('cell').nth(3)).toContainText('(veja a nota)');
  });

  test('uma data futura mostra "cerca de" no número e nos depósitos e o aviso de projetado', async ({
    page,
    request,
  }) => {
    // Arrange
    const asset = await findAsset(request, CDB_NAME);
    const projection = await getAssetProjection(request, asset.id, FUTURE_DATE);
    expect(projection.positions.every((position) => position.isProjected)).toBe(true);

    // Act
    await page.goto(detailUrl(asset, FUTURE_DATE));

    // Assert
    await expect(page.locator('rf-detail-today rf-amount .cdk-visually-hidden').first()).toHaveText(
      `cerca de ${money(projection.totalNetAmount)}`,
    );
    await expect(page.getByText(`Para ${brDate(FUTURE_DATE)}, supomos que o CDI e a inflação`)).toBeVisible();
    await expect(depositRows(page).nth(1).getByRole('cell').nth(3)).toContainText('cerca de');
  });

  test('sem depósito na data: a frase com a data, o seletor e o gráfico, sem os cartões nem os depósitos', async ({
    page,
    request,
  }) => {
    // Arrange
    const asset = await findAsset(request, CDB_NAME);
    const projection = await getAssetProjection(request, asset.id, BEFORE_DEPOSITS_DATE);
    expect(projection.positions).toEqual([]);

    // Act
    await page.goto(detailUrl(asset, BEFORE_DEPOSITS_DATE));

    // Assert
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(CDB_NAME);
    await expect(
      page.getByText(`Nenhum depósito deste investimento até ${brDate(BEFORE_DEPOSITS_DATE)}.`),
    ).toBeVisible();
    await expect(page.getByLabel('Ver os valores em outra data')).toHaveValue(BEFORE_DEPOSITS_DATE);
    await expect(page.locator('rf-detail-projection-chart svg[role="img"]')).toBeVisible();
    await expect(page.locator('rf-detail-today')).toHaveCount(0);
    await expect(page.locator('rf-detail-maturity')).toHaveCount(0);
    await expect(page.locator('rf-detail-deposits')).toHaveCount(0);
  });

  test('trocar a data pelo teclado muda a URL, mantém o foco no campo e mostra os valores da API na data nova', async ({
    page,
    request,
  }) => {
    // Arrange
    const asset = await findAsset(request, CDB_NAME);
    const other = await getAssetProjection(request, asset.id, OTHER_DATE);
    await page.goto(detailUrl(asset, FIXED_DATE));
    const field = page.getByLabel('Ver os valores em outra data');
    await expect(page.locator('rf-detail-today rf-amount')).toContainText(brDate(FIXED_DATE));

    // Act
    await field.focus();
    await field.fill(OTHER_DATE);
    await page.keyboard.press('Enter');

    // Assert
    await expect(page).toHaveURL(detailUrl(asset, OTHER_DATE));
    await expect(field).toBeFocused();
    await expect(page.locator('rf-detail-today rf-amount')).toContainText(brDate(OTHER_DATE));
    await expect(page.locator('rf-detail-today rf-amount .cdk-visually-hidden').first()).toHaveText(
      money(other.totalNetAmount),
    );
    await expect(page.getByRole('link', { name: '← Início' })).toHaveAttribute('href', `/inicio?data=${OTHER_DATE}`);
  });
});

test.describe('Detalhe em 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('não há rolagem horizontal e cada depósito vira um cartão com rótulos', async ({ page, request }) => {
    // Arrange
    const asset = await findAsset(request, CDB_NAME);
    const onDate = await getAssetProjection(request, asset.id, FIXED_DATE);

    // Act
    await page.goto(detailUrl(asset, FIXED_DATE));
    await expect(page.getByRole('heading', { name: 'Seus depósitos' })).toBeVisible();

    // Assert
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    await expect(page.getByRole('table')).toHaveCount(1);
    await expect(depositRows(page)).toHaveCount(onDate.positions.length + 1);
    await expect(depositRows(page).nth(1).getByRole('cell').first()).toBeVisible();
  });
});

test('investimento inexistente (404 da API): o <h1>, a frase, o título da aba e o link para a Início', async ({
  page,
}) => {
  // Act
  await page.goto(`${APP_URL}/investimentos/${UNKNOWN_ID}`);

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Investimento não encontrado');
  await expect(page.getByText('Não encontramos este investimento.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ir para o início' })).toHaveAttribute('href', '/inicio');
  await expect(page).toHaveTitle('Investimento não encontrado — Rende');
});

// QA-W3-01: um id que não é GUID é "não encontrado" sem perguntar à API (que responderia 400 com texto técnico).
for (const [name, id] of [
  ['abc', 'abc'],
  ['0', '0'],
  ['-1', '-1'],
  ['espaço', '%20'],
  ['500 caracteres', 'a'.repeat(500)],
  ['byte nulo', '%00'],
] as const) {
  test(`um id que não é GUID (${name}) mostra "Investimento não encontrado", sem Tentar de novo e sem chamar a API`, async ({
    page,
  }) => {
    // Arrange
    const apiCalls: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      // A retomada da sessão acontece em toda tela; o que se prova é que nada é pedido à carteira.
      if (path.startsWith('/api/') && !path.startsWith('/api/auth/')) {
        apiCalls.push(request.url());
      }
    });

    // Act: o byte nulo não chega ao app numa carga inteira, porque o Nginx o recusa e manda para a "Página não
    // encontrada" (`imagem/percent-encoding.spec.ts`). Ele entra por dentro do app, numa navegação do histórico.
    if (id === '%00') {
      await page.goto(`${APP_URL}/sobre-o-projeto`);
      await expect(page.getByRole('button', { name: 'Conta', exact: true })).toBeVisible();
      await page.evaluate((path) => {
        history.pushState({}, '', path);
        dispatchEvent(new PopStateEvent('popstate', { state: history.state as unknown }));
      }, `/investimentos/${id}?data=${FIXED_DATE}`);
    } else {
      await page.goto(`${APP_URL}/investimentos/${id}?data=${FIXED_DATE}`);
    }

    // Assert
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Investimento não encontrado');
    await expect(page.getByText('Não encontramos este investimento.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ir para o início' })).toHaveAttribute(
      'href',
      `/inicio?data=${FIXED_DATE}`,
    );
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page).toHaveTitle('Investimento não encontrado — Rende');
    expect(apiCalls).toEqual([]);
  });
}
