import { expect } from '@playwright/test';
import { test } from '../support/session';
import { createAsset, createPosition, getAssets } from '../support/api';
import { W4_DEPOSIT_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';

// Projeto: escritas. T-238: confirma exclusão sem depósitos e confere a recusa real quando há depósito.

test.describe.configure({ mode: 'serial' });

test('T-238 exclui um investimento sem depósito e mantém o investimento com depósito', async ({ page, request }) => {
  // Arrange
  const suffix = String(Date.now());
  const deletableName = `E2E-Escrita excluir ${suffix}`;
  const retainedName = `E2E-Escrita manter ${suffix}`;
  const baseAsset = {
    issuer: 'Banco E2E',
    assetType: 'Cdb',
    indexType: 'Cdi',
    rate: 100,
    issueDate: '2025-01-02',
    maturityDate: '2035-01-02',
  };
  const deletable = await createAsset(request, { ...baseAsset, name: deletableName });
  const retained = await createAsset(request, { ...baseAsset, name: retainedName });
  await createPosition(request, { assetId: retained.id, investedAmount: '100.00', applicationDate: W4_DEPOSIT_DATE });

  // Act: exclui o investimento vazio após confirmar o diálogo.
  await page.goto(`${APP_URL}/investimentos/${deletable.id}/editar`);
  await page.getByRole('button', { name: 'Excluir investimento' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir investimento' }).click();

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meus investimentos');
  await expect(page.getByRole('link', { name: deletableName, exact: true })).toHaveCount(0);
  expect((await getAssets(request)).some((asset) => asset.id === deletable.id)).toBe(false);

  // Act: a exclusão do investimento com depósito é recusada pela API real.
  await page.goto(`${APP_URL}/investimentos/${retained.id}/editar`);
  await page.getByRole('button', { name: 'Excluir investimento' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir investimento' }).click();

  // Assert
  await expect(
    page.getByText('Este investimento tem depósitos e não pode ser excluído.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Editar investimento');
  expect((await getAssets(request)).some((asset) => asset.id === retained.id)).toBe(true);
});
