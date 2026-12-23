import { expect, test, type Page } from '@playwright/test';
import { brDate, getAssetProjection, money, percent, type AssetProjection } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { CDB_NAME, FIXED_DATE, OTHER_DATE } from '../support/e2e-data';
import { collectConsoleProblems, findAsset, tabTo } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// J-02, "entender um investimento" (P11, T-162): da Início ao Detalhe do CDB, ver o valor na data e no vencimento, os
// depósitos com a data em que o imposto cai, mudar a data no Detalhe, recarregar e ver a mesma visão, e Voltar.
//
// No Chromium a jornada é feita só pelo teclado (CA-24); no Firefox, com o mouse (RNF-02). Os números esperados vêm da
// API, pedidos aqui na mesma data. O axe roda no Detalhe dentro da jornada, também no Firefox (critério "J-02 com axe").

test.use({ viewport: { width: 1280, height: 900 } });

async function expectViewOf(
  page: Page,
  projection: AssetProjection,
  maturity: AssetProjection,
  date: string,
): Promise<void> {
  await expect(page.locator('rf-detail-today rf-amount')).toContainText(brDate(date));
  await expect(page.locator('rf-detail-today rf-amount .cdk-visually-hidden').first()).toHaveText(
    money(projection.totalNetAmount),
  );
  await expect(page.locator('rf-detail-maturity rf-amount .cdk-visually-hidden').first()).toHaveText(
    `cerca de ${money(maturity.totalNetAmount)}`,
  );
  await expect(page.getByLabel('Ver os valores em outra data')).toHaveValue(date);
  for (const deposit of projection.positions) {
    await expect(page.getByRole('table', { name: 'Seus depósitos' })).toContainText(money(deposit.investedAmount));
    if (deposit.nextTaxRate !== null && deposit.nextTaxRateDate !== null) {
      await expect(page.getByRole('table', { name: 'Seus depósitos' })).toContainText(
        `o imposto cai para ${percent(deposit.nextTaxRate)} em ${brDate(deposit.nextTaxRateDate)}`,
      );
    }
  }
}

test('J-02 entender um investimento: da Início ao Detalhe, mudar a data, recarregar e voltar', async ({
  page,
  request,
}, testInfo) => {
  // A jornada tem muitos passos e roda o axe; no Firefox, com a stack sob carga, passa dos 30 s padrão.
  test.slow(testInfo.project.name === 'firefox', 'Firefox sob carga: a jornada confere cada passo contra a API');

  // Arrange
  const byKeyboard = testInfo.project.name !== 'firefox';
  const problems = collectConsoleProblems(page);
  const asset = await findAsset(request, CDB_NAME);
  const onFixed = await getAssetProjection(request, asset.id, FIXED_DATE);
  const onOther = await getAssetProjection(request, asset.id, OTHER_DATE);
  const atMaturity = await getAssetProjection(request, asset.id, asset.maturityDate);
  expect(onFixed.totalNetAmount).not.toBe(onOther.totalNetAmount);

  const activate = async (target: ReturnType<Page['getByRole']>): Promise<void> => {
    if (byKeyboard) {
      await tabTo(page, target);
      await page.keyboard.press('Enter');
    } else {
      await target.click();
    }
  };

  // Act: a Início, na data fixa, e abrir o CDB
  await page.goto(`${APP_URL}/inicio?data=${FIXED_DATE}`);
  const link = page.getByRole('link', { name: CDB_NAME, exact: true });
  await expect(link).toBeVisible();
  await activate(link);

  // Assert: o Detalhe com o foco no <h1> (pelo teclado), o valor na data e o do vencimento, os depósitos
  await expect(page).toHaveURL(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(CDB_NAME);
  if (byKeyboard) {
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  }
  await expectViewOf(page, onFixed, atMaturity, FIXED_DATE);
  await expectNoViolations(page);

  // Act: mudar a data no Detalhe
  const field = page.getByLabel('Ver os valores em outra data');
  if (byKeyboard) {
    await tabTo(page, field);
    await field.fill(OTHER_DATE);
    await page.keyboard.press('Enter');
  } else {
    await field.fill(OTHER_DATE);
    await page.getByRole('button', { name: 'Ver valores', exact: true }).click();
  }

  // Assert: a URL e os valores mudaram
  await expect(page).toHaveURL(`${APP_URL}/investimentos/${asset.id}?data=${OTHER_DATE}`);
  await expectViewOf(page, onOther, atMaturity, OTHER_DATE);

  // Act: recarregar
  await page.reload();

  // Assert: a mesma visão
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(CDB_NAME);
  await expectViewOf(page, onOther, atMaturity, OTHER_DATE);

  // Act: Voltar (a data anterior) e, depois, "← Início"
  await page.goBack();

  // Assert
  await expect(page).toHaveURL(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
  await expectViewOf(page, onFixed, atMaturity, FIXED_DATE);

  // Act
  await activate(page.getByRole('link', { name: '← Início' }));

  // Assert
  await expect(page).toHaveURL(`${APP_URL}/inicio?data=${FIXED_DATE}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Início');
  await expect(link).toBeVisible();
  expect(problems).toEqual([]);
});
