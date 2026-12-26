import { expect, type Page } from '@playwright/test';
import { test } from '../support/session';
import { expectNoViolations } from '../support/axe';
import { SEED_ASSETS } from '../support/e2e-data';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// Projeto: chromium-api. T-244: axe em cada tela e estado de escrita, em 1280 e 390 px.

async function checkBothWidths(page: Page): Promise<void> {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoViolations(page);
  }
}

test('T-244 axe nas telas e estados de escrita da W4 em 1280 e 390 px', async ({ page, request }) => {
  // Arrange
  test.setTimeout(120_000);
  const lciSeed = SEED_ASSETS.find((asset) => asset.assetType === 'Lci');
  const cdbSeed = SEED_ASSETS.find((asset) => asset.assetType === 'Cdb');
  if (!lciSeed || !cdbSeed) throw new Error('As sementes da W4 precisam conter LCI e CDB.');
  const lci = await findAsset(request, lciSeed.name);
  const cdb = await findAsset(request, cdbSeed.name);

  // Act e Assert: Meus investimentos com dados.
  await page.goto(`${APP_URL}/investimentos`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meus investimentos');
  await checkBothWidths(page);

  // Act e Assert: erro exclusivo do resumo; /Assets continua respondendo normalmente.
  await page.unrouteAll();
  await page.route('**/api/Portfolio/summary*', async (route) =>
    route.fulfill({ status: 500, json: { statusCode: 500, success: false, message: 'Falha de leitura', data: null } }),
  );
  await page.goto(`${APP_URL}/investimentos`);
  // Um 500 mostra a mensagem genérica do app (DESIGN §7.2), não a da API.
  await expect(page.getByRole('alert')).toContainText('Ocorreu um erro inesperado. Tente de novo.');
  await checkBothWidths(page);
  await page.unrouteAll();

  // Act e Assert: cadastro limpo e cadastro com erros de campo.
  await page.goto(`${APP_URL}/investimentos/novo`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cadastrar investimento');
  await checkBothWidths(page);
  await page.getByRole('button', { name: 'Cadastrar investimento' }).click();
  await expect(page.getByText('Preencha este campo.').first()).toBeVisible();
  await checkBothWidths(page);

  // Act e Assert: edição e diálogo de exclusão aberto, cancelado sem gravar.
  await page.goto(`${APP_URL}/investimentos/${lci.id}/editar`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Editar investimento');
  await checkBothWidths(page);
  await page.getByRole('button', { name: 'Excluir investimento' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await checkBothWidths(page);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();

  // Act e Assert: Depósitos com dados e registro limpo.
  await page.goto(`${APP_URL}/depositos`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Depósitos');
  await expect(page.getByRole('row').filter({ hasText: cdb.name }).first()).toBeVisible();
  await checkBothWidths(page);
  await page.goto(`${APP_URL}/depositos/novo`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Registrar depósito');
  await checkBothWidths(page);

  // Act e Assert: erro da RN-05 antes de enviar o depósito.
  await page.goto(`${APP_URL}/depositos/novo?investimento=${cdb.id}`);
  await page.getByLabel('Valor, em reais').fill('10,00');
  await page.getByLabel('Data do depósito').fill('2024-12-31');
  // O erro do campo aparece depois da tentativa de envio (ou de sair do campo); a API não é chamada.
  await page.getByRole('button', { name: 'Registrar depósito' }).click();
  await expect(page.getByText(/é anterior à emissão/)).toBeVisible();
  await checkBothWidths(page);
});
