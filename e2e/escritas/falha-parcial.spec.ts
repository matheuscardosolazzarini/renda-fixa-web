import { expect, type Page } from '@playwright/test';
import { test } from '../support/session';
import { getAssets } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { W4_DEPOSIT_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';

// Projeto: escritas. T-240 e T-260: falha do primeiro depósito após salvar, com 400 real e sem resposta.

test.describe.configure({ mode: 'serial' });

async function fillNewInvestment(page: Page, name: string): Promise<void> {
  await page.goto(`${APP_URL}/investimentos/novo`);
  await page.getByLabel('Como você quer chamar este investimento').fill(name);
  await page.getByText('CDB', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco E2E');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('100');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  await page.getByLabel('Valor, em reais').fill('10,00');
  await page.getByLabel('Data do depósito').fill(W4_DEPOSIT_DATE);
}

test('T-240 mostra a falha parcial do 400 real e mantém o investimento salvo', async ({ page, request }) => {
  // Arrange
  const name = `E2E-Escrita falha parcial 400 ${String(Date.now())}`;
  await page.route('**/api/Positions', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const body = JSON.parse(route.request().postData() ?? '{}') as Record<string, unknown>;
    body['applicationDate'] = '2024-12-31';
    return route.continue({ postData: JSON.stringify(body) });
  });
  await fillNewInvestment(page, name);

  // Act
  await page.getByRole('button', { name: 'Cadastrar investimento' }).click();

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Investimento salvo');
  // A causa (a mensagem que a API devolveu para a data fora da vigência) vem antes da instrução (DESIGN §8).
  await expect(page.getByRole('alert')).toContainText(
    'O investimento foi salvo, mas o depósito não. A data do depósito precisa estar entre a emissão (02/01/2025) e o vencimento (02/01/2035) do investimento. Registre o depósito de novo.',
  );
  await expect(page.locator('main rf-notice').getByRole('link', { name: 'Registrar o depósito' })).toBeVisible();
  await expect(page.locator('main rf-notice').getByRole('link', { name: 'Ver o investimento' })).toBeVisible();
  const saved = (await getAssets(request)).find((asset) => asset.name === name);
  expect(saved).toBeDefined();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoViolations(page);
  }
});

test('T-344 depois da falha parcial, o depósito abre preenchido, sem valor nem data na URL, e registra', async ({
  page,
  request,
}) => {
  // Arrange: só o primeiro POST do depósito falha.
  const name = `E2E-Escrita rascunho do depósito ${String(Date.now())}`;
  let failed = false;
  await page.route('**/api/Positions', async (route) => {
    if (route.request().method() !== 'POST' || failed) return route.continue();
    failed = true;
    return route.fulfill({
      status: 500,
      json: { statusCode: 500, success: false, message: 'Falha', data: null, fields: [] },
    });
  });
  await fillNewInvestment(page, name);
  await page.getByRole('button', { name: 'Cadastrar investimento' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Investimento salvo');
  const saved = (await getAssets(request)).find((asset) => asset.name === name);
  const depositUrl = `${APP_URL}/depositos/novo?investimento=${saved?.id ?? ''}`;

  // Act
  await page.locator('main rf-notice').getByRole('link', { name: 'Registrar o depósito' }).click();

  // Assert
  await expect(page.getByLabel('Investimento', { exact: true })).toHaveValue(saved?.id ?? '');
  await expect(page.getByLabel('Valor, em reais')).toHaveValue('10,00');
  await expect(page.getByLabel('Data do depósito')).toHaveValue(W4_DEPOSIT_DATE);
  expect(page.url()).toBe(depositUrl);

  // Act: o rascunho só vale na sessão que o criou, e recarregar o perde, como nos outros formulários (QA-W8-02)
  await page.reload();

  // Assert: o investimento continua escolhido pelo endereço, e o resto volta em branco
  await expect(page.getByLabel('Investimento', { exact: true })).toHaveValue(saved?.id ?? '');
  await expect(page.getByLabel('Valor, em reais')).toHaveValue('');
  await expect(page.getByLabel('Data do depósito')).toHaveValue('');

  // Act e Assert: preenchido de novo, registra
  await page.getByLabel('Valor, em reais').fill('10,00');
  await page.getByLabel('Data do depósito').fill(W4_DEPOSIT_DATE);
  await page.getByRole('button', { name: 'Registrar depósito' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.locator('main').getByText('Depósito registrado.')).toBeVisible();
});

test('T-338 com a carteira cheia, mostra só o motivo e leva ao investimento salvo', async ({ page }) => {
  // Arrange: a API só chega ao teto com mil depósitos, então a resposta dela é simulada, como ela a manda (sem campo).
  const reason = 'Sua carteira chegou ao limite de 1.000 depósitos e não aceita novos.';
  await page.route('**/api/Positions', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill({
      status: 400,
      json: { statusCode: 400, success: false, message: reason, data: null, fields: [] },
    });
  });
  await fillNewInvestment(page, `E2E-Escrita carteira cheia ${String(Date.now())}`);

  // Act
  await page.getByRole('button', { name: 'Cadastrar investimento' }).click();

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Investimento salvo');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText(`O investimento foi salvo, mas o depósito não. ${reason}`);
  await expect(alert).not.toContainText('Registre o depósito de novo');
  await expect(page.locator('main rf-notice').getByRole('link')).toHaveText(['Ver o investimento']);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoViolations(page);
  }
});

test('T-260 mostra a falha parcial sem resposta e mantém o investimento salvo', async ({ page, request }) => {
  // Arrange
  const name = `E2E-Escrita falha parcial rede ${String(Date.now())}`;
  await page.route('**/api/Positions', async (route) => {
    if (route.request().method() === 'POST') return route.abort('connectionrefused');
    return route.continue();
  });
  await fillNewInvestment(page, name);

  // Act
  await page.getByRole('button', { name: 'Cadastrar investimento' }).click();

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Investimento salvo');
  await expect(page.getByRole('alert')).toContainText(
    'O investimento foi salvo. Não tivemos resposta sobre o depósito: confira no investimento se ele já aparece antes de registrar de novo.',
  );
  await expect(page.locator('main rf-notice').getByRole('link', { name: 'Ver o investimento' })).toBeVisible();
  await expect(page.locator('main rf-notice').getByRole('link', { name: 'Registrar o depósito' })).toBeVisible();
  const saved = (await getAssets(request)).find((asset) => asset.name === name);
  expect(saved).toBeDefined();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoViolations(page);
  }
});

test('T-246 duplo clique no cadastro envia um único POST e cria um investimento', async ({ page, request }) => {
  // Arrange
  const name = `E2E-Escrita envio único ${String(Date.now())}`;
  let assetPosts = 0;
  await page.route('**/api/Assets', async (route) => {
    if (route.request().method() === 'POST') {
      assetPosts += 1;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    await route.continue();
  });
  await fillNewInvestment(page, name);
  await page.getByRole('checkbox', { name: 'Registrar também o primeiro depósito' }).uncheck();

  // Act
  const submit = page.getByRole('button', { name: 'Cadastrar investimento' });
  await submit.dblclick();

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  expect(assetPosts).toBe(1);
  expect((await getAssets(request)).filter((asset) => asset.name === name)).toHaveLength(1);
});
