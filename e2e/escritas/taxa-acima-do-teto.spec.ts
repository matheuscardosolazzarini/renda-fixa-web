import { expect } from '@playwright/test';
import { test } from '../support/session';
import { getAssets } from '../support/api';
import { APP_URL } from '../support/servers';

// Projeto: escritas. T-239: confere a mensagem 400 real da RN-19 junto ao campo da taxa.

test('T-239 apresenta no campo da taxa a resposta real da API para 600% do CDI', async ({ page, request }) => {
  // Arrange
  const name = `E2E-Escrita taxa acima ${String(Date.now())}`;
  await page.goto(`${APP_URL}/investimentos/novo`);
  await page.getByLabel('Como você quer chamar este investimento').fill(name);
  await page.getByText('CDB', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco E2E');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('600');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  await page.getByRole('checkbox', { name: 'Registrar também o primeiro depósito' }).uncheck();

  // Act
  await page.getByRole('button', { name: 'Cadastrar investimento' }).click();

  // Assert
  const rate = page.getByLabel('Quanto do CDI, em % do CDI');
  await expect(rate).toHaveAttribute('aria-invalid', 'true');
  // O aria-describedby lista a dica e o erro; a mensagem da API está no id do erro.
  const describedBy = (await rate.getAttribute('aria-describedby')) ?? '';
  const errorId = describedBy.split(' ').find((id) => id.endsWith('-error'));
  if (!errorId) throw new Error('O campo da taxa não apontou para a mensagem de erro.');
  await expect(page.locator(`#${errorId}`)).toHaveText('A taxa pode ser no máximo 500% do CDI.');
  expect((await getAssets(request)).some((asset) => asset.name === name)).toBe(false);
});
