import { expect } from '@playwright/test';
import { test } from '../support/session';
import { createAsset, createPosition, getAssets } from '../support/api';
import { W4_DEPOSIT_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';

// Projeto: escritas. T-334: a RN-06 real. Com depósito, a API recusa a mudança de data e aponta as duas em `fields`; a
// tela marca só a que a pessoa mudou.

test('T-334 marca só o vencimento quando ele muda num investimento com depósito', async ({ page, request }) => {
  // Arrange
  const name = `E2E-Escrita datas travadas ${String(Date.now())}`;
  const asset = await createAsset(request, {
    name,
    issuer: 'Banco E2E',
    assetType: 'Cdb',
    indexType: 'Cdi',
    rate: 100,
    issueDate: '2025-01-02',
    maturityDate: '2035-01-02',
  });
  await createPosition(request, { assetId: asset.id, investedAmount: '100.00', applicationDate: W4_DEPOSIT_DATE });
  await page.goto(`${APP_URL}/investimentos/${asset.id}/editar`);
  const maturity = page.getByLabel('Data do vencimento');
  await maturity.fill('2036-01-02');

  // Act
  await page.getByRole('button', { name: 'Salvar alterações' }).click();

  // Assert
  await expect(maturity).toHaveAttribute('aria-invalid', 'true');
  await expect(maturity).toBeFocused();
  await expect(maturity).toHaveAccessibleDescription(
    'Este investimento tem depósitos, então a emissão e o vencimento não podem mudar.',
  );
  await expect(page.getByLabel('Data da emissão')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect((await getAssets(request)).find((saved) => saved.id === asset.id)?.maturityDate).toBe('2035-01-02');
});
