import { expect } from '@playwright/test';
import { test } from '../support/session';
import { SEED_ASSETS, W4_DEPOSIT_DATE } from '../support/e2e-data';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// Projeto: chromium-api. T-241 a T-243: conflitos e limite simulados, falha sem resposta e validações locais.

const ENVELOPE = (statusCode: number, message: string) => ({ statusCode, success: false, message, data: null });

test('T-241 mantém os campos da edição quando a API responde 409', async ({ page, request }) => {
  // Arrange
  const lciSeed = SEED_ASSETS.find((asset) => asset.assetType === 'Lci');
  if (!lciSeed) throw new Error('A semente precisa conter um LCI.');
  const lci = await findAsset(request, lciSeed.name);
  let writes = 0;
  await page.route('**/api/Assets/*', async (route) => {
    if (route.request().method() === 'PUT') {
      writes += 1;
      await route.fulfill({ status: 409, json: ENVELOPE(409, 'disputa') });
    } else {
      await route.continue();
    }
  });

  // Act
  await page.goto(`${APP_URL}/investimentos/${lci.id}/editar`);
  await page.getByRole('button', { name: 'Salvar alterações' }).click();

  // Assert
  await expect(page.getByRole('alert')).toContainText(
    'Outra alteração neste investimento chegou ao mesmo tempo. O que você digitou continua aqui: tente de novo.',
  );
  await expect(page.getByLabel('Como você quer chamar este investimento')).toHaveValue(lci.name);
  await expect(page.getByLabel('Banco ou emissor')).toHaveValue(lci.issuer);
  await expect(page.getByLabel('Quanto do CDI, em % do CDI')).toHaveValue('90');
  expect(writes).toBe(1);
});

test('T-242 mantém o depósito preenchido quando a API responde 429', async ({ page, request }) => {
  // Arrange
  const cdbSeed = SEED_ASSETS.find((asset) => asset.assetType === 'Cdb');
  if (!cdbSeed) throw new Error('A semente precisa conter um CDB.');
  const cdb = await findAsset(request, cdbSeed.name);
  await page.route('**/api/Positions', async (route) => {
    await route.fulfill({ status: 429, headers: { 'Retry-After': '30' }, json: ENVELOPE(429, 'limite') });
  });

  // Act
  await page.goto(`${APP_URL}/depositos/novo?investimento=${cdb.id}`);
  await page.getByLabel('Valor, em reais').fill('10,00');
  await page.getByLabel('Data do depósito').fill(W4_DEPOSIT_DATE);
  await page.getByRole('button', { name: 'Registrar depósito' }).click();

  // Assert
  await expect(page.getByRole('alert')).toContainText(
    'Muitas alterações em pouco tempo. Aguarde alguns instantes e tente de novo. O que você digitou continua aqui.',
  );
  await expect(page.getByLabel('Investimento')).toHaveValue(cdb.id);
  await expect(page.getByLabel('Valor, em reais')).toHaveValue('10,00');
  await expect(page.getByLabel('Data do depósito')).toHaveValue(W4_DEPOSIT_DATE);
});

test('T-243 mostra a mensagem de cadastro sem resposta e mantém os dados digitados', async ({ page }) => {
  // Arrange
  await page.route('**/api/Assets', async (route) => {
    if (route.request().method() === 'POST') await route.abort('connectionrefused');
    else await route.continue();
  });

  // Act
  await page.goto(`${APP_URL}/investimentos/novo`);
  await page.getByLabel('Como você quer chamar este investimento').fill('E2E-Sem resposta');
  await page.getByText('CDB', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco E2E');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('100');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  await page.getByRole('checkbox', { name: 'Registrar também o primeiro depósito' }).uncheck();
  await page.getByRole('button', { name: 'Cadastrar investimento' }).click();

  // Assert
  await expect(page.getByRole('alert')).toContainText(
    'Não tivemos resposta ao salvar o investimento. Confira em Meus investimentos se ele já aparece antes de tentar de novo.',
    { timeout: 15_000 },
  );
  await expect(page.getByLabel('Como você quer chamar este investimento')).toHaveValue('E2E-Sem resposta');
});

test('valida o cadastro vazio e a data do depósito antes de chamar a API', async ({ page, request }) => {
  // Arrange
  const cdbSeed = SEED_ASSETS.find((asset) => asset.assetType === 'Cdb');
  if (!cdbSeed) throw new Error('A semente precisa conter um CDB.');
  const cdb = await findAsset(request, cdbSeed.name);
  const writes: string[] = [];
  page.on('request', (event) => {
    const path = new URL(event.url()).pathname.toLowerCase();
    // Os pedidos da sessão (retomar) não gravam nada na carteira.
    if (event.method() === 'POST' && path.startsWith('/api/') && !path.startsWith('/api/auth/')) {
      writes.push(new URL(event.url()).pathname);
    }
  });

  // Act: cadastro completamente vazio.
  await page.goto(`${APP_URL}/investimentos/novo`);
  await page.getByRole('button', { name: 'Cadastrar investimento' }).click();

  // Assert
  await expect(page.getByText('Preencha este campo.').first()).toBeVisible();
  await expect(page.getByText('Escolha uma opção.').first()).toBeVisible();
  expect(writes).toEqual([]);

  // Act: depósito anterior à emissão.
  await page.goto(`${APP_URL}/depositos/novo?investimento=${cdb.id}`);
  await page.getByLabel('Valor, em reais').fill('10,00');
  await page.getByLabel('Data do depósito').fill('2024-12-31');

  await page.getByRole('button', { name: 'Registrar depósito' }).click();

  // Assert
  await expect(page.getByText(/é anterior à emissão/)).toBeVisible();
  expect(writes).toEqual([]);
});
