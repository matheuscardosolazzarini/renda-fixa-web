import { expect, test } from '@playwright/test';
import { createAsset, createPosition, getAssetProjection, getAssets, getSummary } from '../support/api';
import { E2E_PREFIX, FIXED_DATE, SEED_ASSETS } from '../support/e2e-data';

// Projeto `api-dados` (P11): cadastra pela API, pelo servidor do app, os dados `E2E-` que os testes seguintes leem. Roda
// depois do `api-vazia` e uma vez por stack; a stack é descartada no fim (`down -v`), então os dados nunca se acumulam.

test.describe.configure({ mode: 'serial' });

test('cadastra um CDB, uma LCI, um Tesouro IPCA+ e um CDB de sete dígitos com os depósitos E2E-', async ({
  request,
}) => {
  // Arrange
  const before = await getAssets(request);
  expect(before, 'Já existem investimentos nesta stack: use `npm run e2e:api`, que recomeça do zero.').toEqual([]);

  // Act
  for (const seed of SEED_ASSETS) {
    const { deposits, ...asset } = seed;
    const created = await createAsset(request, asset);
    for (const deposit of deposits) {
      await createPosition(request, { assetId: created.id, ...deposit });
    }
  }

  // Assert: a API devolve todos os cadastrados, todos com o prefixo, e a carteira da data fixa tem um depósito por linha cadastrada
  const assets = await getAssets(request);
  expect(assets.map((asset) => asset.name).sort()).toEqual(SEED_ASSETS.map((seed) => seed.name).sort());
  expect(assets.every((asset) => asset.name.startsWith(E2E_PREFIX))).toBe(true);
  const summary = await getSummary(request, FIXED_DATE);
  expect(summary.positionCount).toBe(SEED_ASSETS.flatMap((seed) => seed.deposits).length);
  expect(summary.isProjected).toBe(false);
  expect(summary.positions.every((item) => !item.projection.isEstimated && !item.projection.isProjected)).toBe(true);
  for (const asset of assets) {
    const projection = await getAssetProjection(request, asset.id, FIXED_DATE);
    expect(projection.positionCount).toBe(SEED_ASSETS.find((seed) => seed.name === asset.name)?.deposits.length);
  }
});
