import { expect } from '@playwright/test';
import { test } from '../support/session';
import { createAsset, createPosition, getAssetProjection, money, type Envelope } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { W4_DEPOSIT_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';

// Projeto: escritas. T-335: o RA3 real. O vencimento passa do período que a API calcula (depois de 2050): o cartão "No
// vencimento" diz isso com texto próprio, sem pedir outra data nem oferecer repetir. O investimento fica na stack, que é
// descartada no fim: com depósito, a API não deixa excluir, e os outros testes das escritas procuram só os nomes deles.

const MATURITY_DATE = '2052-01-02';

test('T-335 diz no cartão que o investimento vence depois do período calculado e mantém o valor de hoje', async ({
  page,
  request,
}) => {
  // Arrange
  const asset = await createAsset(request, {
    name: `E2E-Escrita vence em 2052 ${String(Date.now())}`,
    issuer: 'Banco E2E',
    assetType: 'Cdb',
    indexType: 'Cdi',
    rate: 100,
    issueDate: '2025-01-02',
    maturityDate: MATURITY_DATE,
  });
  await createPosition(request, { assetId: asset.id, investedAmount: '100.00', applicationDate: W4_DEPOSIT_DATE });
  const atMaturity = await request.get(`${APP_URL}/api/Assets/${asset.id}/projection?referenceDate=${MATURITY_DATE}`);
  expect(atMaturity.status()).toBe(400);
  expect(((await atMaturity.json()) as Envelope<null> & { fields: string[] }).fields).toEqual(['referenceDate']);
  const today = await getAssetProjection(request, asset.id, null);
  const approximate = today.positions.some((position) => position.isEstimated || position.isProjected);

  // Act
  await page.goto(`${APP_URL}/investimentos/${asset.id}`);

  // Assert
  const card = page.locator('rf-detail-maturity');
  await expect(card.locator('rf-notice')).toHaveText(
    'Este investimento vence depois do período que conseguimos calcular.',
  );
  await expect(card).not.toContainText('Escolha');
  await expect(card.getByRole('button')).toHaveCount(0);
  await expect(card.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
  await expect(page.locator('rf-detail-today rf-amount .cdk-visually-hidden').first()).toHaveText(
    `${approximate ? 'cerca de ' : ''}${money(today.totalNetAmount)}`,
  );
  await expect(page.locator('rf-detail-projection-chart')).toHaveCount(0);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoViolations(page);
  }
});
