import { expect } from '@playwright/test';
import { test } from '../support/session';
import { SEED_ASSETS } from '../support/e2e-data';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// Projeto: chromium-api. T-237: leituras da lista, filtros sem novas chamadas e edição com a taxa da semente.

test('T-237 lista os investimentos da semente, filtra sem nova chamada e mantém tipo, indexador e taxa na edição', async ({
  page,
  request,
}) => {
  // Arrange
  const lciSeed = SEED_ASSETS.find((asset) => asset.assetType === 'Lci');
  if (!lciSeed) throw new Error('A semente precisa conter um LCI.');
  const lci = await findAsset(request, lciSeed.name);
  const apiRequests: string[] = [];
  await page.goto(`${APP_URL}/investimentos`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meus investimentos');
  for (const asset of SEED_ASSETS) {
    await expect(page.getByRole('link', { name: asset.name, exact: true })).toBeVisible();
  }
  page.on('request', (requestEvent) => {
    if (new URL(requestEvent.url()).pathname.toLowerCase().startsWith('/api/')) {
      apiRequests.push(`${requestEvent.method()} ${new URL(requestEvent.url()).pathname}`);
    }
  });

  // Act: filtro por tipo e depois troca para o filtro por indexador.
  await page.getByRole('button', { name: 'Sem Imposto de Renda' }).click();

  // Assert
  const lciName = SEED_ASSETS.find((asset) => asset.assetType === 'Lci')?.name;
  const cdbName = SEED_ASSETS.find((asset) => asset.assetType === 'Cdb')?.name;
  const treasuryName = SEED_ASSETS.find((asset) => asset.indexType === 'Ipca')?.name;
  if (!lciName || !cdbName || !treasuryName) throw new Error('A semente precisa conter LCI, CDB e Tesouro IPCA+.');
  await expect(page.getByRole('link', { name: lciName, exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: cdbName, exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sem Imposto de Renda' }).click();
  await page.getByRole('button', { name: 'Protege da inflação' }).click();
  await expect(page.getByRole('link', { name: treasuryName, exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: lciName, exact: true })).toHaveCount(0);
  expect(apiRequests).toEqual([]);

  // Act: abre a edição do LCI diretamente.
  await page.goto(`${APP_URL}/investimentos/${lci.id}/editar`);

  // Assert
  // O tipo e o indexador aparecem como texto fixo ("Tipo: LCI"), não como opções.
  await expect(page.locator('p', { hasText: 'Tipo:' })).toHaveText(/Tipo:\s*LCI/);
  await expect(page.locator('p', { hasText: 'Como ele rende:' })).toContainText(/porcentagem do CDI/i);
  await expect(page.getByRole('radio')).toHaveCount(0);
  // Literal da semente (LCI a 90% do CDI). O "sem arredondar" com casas decimais está no T-258 (Vitest).
  await expect(page.getByLabel('Quanto do CDI, em % do CDI')).toHaveValue('90');
});
