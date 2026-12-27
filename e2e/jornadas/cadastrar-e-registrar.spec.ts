import { expect } from '@playwright/test';
import { test } from '../support/session';
import { brDate, money } from '../support/api';
import { FIREFOX_ASSET_NAME, W4_DEPOSIT_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';

// Jornada de escrita no Firefox (P11, T-245), com mouse: cadastra uma LCA sem depósito, registra pelo Detalhe e confere
// a lista de Depósitos. Este spec só roda no projeto `firefox`.

test.use({ viewport: { width: 1280, height: 900 } });

test('cadastrar sem depósito e registrar a partir do Detalhe no Firefox', async ({ page }, testInfo) => {
  // A jornada grava duas vezes e passa por quatro telas; no Firefox, com a stack sob carga, passa dos 30 s padrão.
  test.slow(testInfo.project.name === 'firefox', 'Firefox sob carga: a jornada grava e confere em quatro telas');

  // Act: cadastrar uma LCA sem primeiro depósito
  await page.goto(`${APP_URL}/investimentos/novo`);
  await page.getByLabel('Como você quer chamar este investimento').fill(FIREFOX_ASSET_NAME);
  // O rádio do rf-choice fica visualmente escondido: quem usa o mouse clica no rótulo do cartão.
  await page.getByText('LCA', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'LCA', exact: true })).toBeChecked();
  await page.getByLabel('Banco ou emissor').fill('Banco E2E');
  // O rádio do rf-choice fica visualmente escondido: quem usa o mouse clica no rótulo do cartão.
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Uma porcentagem do CDI', exact: true })).toBeChecked();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('95');
  await page.getByLabel('Data da emissão').fill('2026-10-01');
  await page.getByLabel('Data do vencimento').fill('2030-10-01');
  await page.getByRole('checkbox', { name: 'Registrar também o primeiro depósito' }).uncheck();
  await page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();

  // Assert: Detalhe e confirmação do cadastro
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(FIREFOX_ASSET_NAME);
  await expect(page.locator('main rf-notice').getByText('Investimento cadastrado.', { exact: true })).toBeVisible();
  const assetId = new URL(page.url()).pathname.split('/').at(-1);
  if (assetId === undefined) {
    throw new Error('O Detalhe não mostrou o id do investimento na URL.');
  }

  // Act: abrir o registro a partir do Detalhe e salvar o depósito
  // Sem depósito, o Detalhe tem o botão no topo e outro no vazio, com o mesmo destino: usa o do topo.
  await page.getByRole('link', { name: 'Registrar depósito', exact: true }).first().click();

  // Assert: o investimento veio selecionado e aparece no painel de apoio
  const assetSelect = page.getByRole('combobox', { name: 'Investimento', exact: true });
  await expect(assetSelect).toHaveValue(assetId);
  await expect(page.getByRole('complementary').getByText(FIREFOX_ASSET_NAME, { exact: true })).toBeVisible();
  await page.getByLabel('Valor, em reais').fill('2.500,00');
  await page.getByLabel('Data do depósito').fill(W4_DEPOSIT_DATE);
  await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();

  // Assert: Detalhe confirma o depósito
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(FIREFOX_ASSET_NAME);
  await expect(page.locator('main rf-notice').getByText('Depósito registrado.', { exact: true })).toBeVisible();

  // Act: abrir a lista de Depósitos pelo shell
  await page.getByRole('link', { name: 'Depósitos', exact: true }).click();

  // Assert: a linha mostra a data, o investimento e o valor registrados
  const depositRow = page.getByRole('row').filter({ hasText: FIREFOX_ASSET_NAME });
  await expect(depositRow).toContainText(brDate(W4_DEPOSIT_DATE));
  await expect(depositRow).toContainText(FIREFOX_ASSET_NAME);
  await expect(depositRow).toContainText(money(2500));
});
