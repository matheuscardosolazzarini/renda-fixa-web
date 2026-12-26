import { expect } from '@playwright/test';
import { test } from '../support/session';
import { createAsset, createPosition, getAssetProjection, getAssets, getSummary } from '../support/api';
import { E2E_PREFIX, FIXED_DATE, J01_SEED, SEED_ASSETS } from '../support/e2e-data';

// Projeto `api-dados` (P11): cadastra pela API, pelo servidor do app, os dados `E2E-` da W3 que os testes seguintes leem.
// Roda depois do J-01 e uma vez por stack; a stack é descartada no fim (`down -v`), então os dados nunca se acumulam.
// Desde a W8 eles são da conta A. O J-01 passou a criar a própria conta, então o investimento dele também é cadastrado aqui,
// igual: a carteira que os testes seguintes leem não mudou, e o depósito posterior à data fixa continua de fora dela.

test.describe.configure({ mode: 'serial' });

test('cadastra um CDB, uma LCI, um Tesouro IPCA+ e um CDB de sete dígitos com os depósitos E2E-', async ({
  request,
}) => {
  // Arrange
  const before = await getAssets(request);
  const beforeNames = new Set(before.map((asset) => asset.name));
  expect(
    SEED_ASSETS.filter((seed) => beforeNames.has(seed.name)).map((seed) => seed.name),
    'Já existem investimentos E2E- da W3 nesta stack: use `npm run e2e:api`, que recomeça do zero.',
  ).toEqual([]);

  // Act
  for (const seed of [J01_SEED, ...SEED_ASSETS]) {
    const { deposits, ...asset } = seed;
    const created = await createAsset(request, asset);
    for (const deposit of deposits) {
      await createPosition(request, { assetId: created.id, ...deposit });
    }
  }

  // Assert: há outro E2E-, o do J-01. Comparamos só os itens da W3 e os depósitos deles na data fixa.
  const assets = await getAssets(request);
  const seedNames = new Set(SEED_ASSETS.map((seed) => seed.name));
  const seedAssets = assets.filter((asset) => seedNames.has(asset.name));
  expect(seedAssets.map((asset) => asset.name).sort()).toEqual(SEED_ASSETS.map((seed) => seed.name).sort());
  expect(seedAssets.every((asset) => asset.name.startsWith(E2E_PREFIX))).toBe(true);
  const summary = await getSummary(request, FIXED_DATE);
  const seedAssetIds = new Set(seedAssets.map((asset) => asset.id));
  expect(summary.positions.filter((item) => seedAssetIds.has(item.asset.id))).toHaveLength(
    SEED_ASSETS.flatMap((seed) => seed.deposits).length,
  );
  expect(summary.isProjected).toBe(false);
  expect(summary.positions.every((item) => !item.projection.isEstimated && !item.projection.isProjected)).toBe(true);
  for (const asset of seedAssets) {
    const projection = await getAssetProjection(request, asset.id, FIXED_DATE);
    expect(projection.positionCount).toBe(SEED_ASSETS.find((seed) => seed.name === asset.name)?.deposits.length);
  }
});
