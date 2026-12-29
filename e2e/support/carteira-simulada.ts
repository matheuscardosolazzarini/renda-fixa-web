import type { Page } from '@playwright/test';
import { isAuthRequest } from './sessao-simulada';

// Uma carteira de mentira, respondida no navegador (`page.route`): os testes de carregamento não dependem da stack da API.

const ASSET_COUNT = 5;

const assets = Array.from({ length: ASSET_COUNT }, (_, index) => ({
  id: `00000000-0000-4000-8000-00000000000${String(index)}`,
  name: `Investimento ${String(index + 1)}`,
  issuer: 'Banco XYZ',
  assetType: 'Cdb',
  indexType: 'Cdi',
  rate: 100,
  issueDate: '2025-02-03',
  maturityDate: '2035-02-03',
}));

const summary = {
  totalInvestedAmount: 5000,
  totalGrossAmount: 5400,
  totalGrossYield: 400,
  totalTaxAmount: 60,
  totalIofAmount: 0,
  totalNetAmount: 5340,
  totalNetYield: 340,
  positionCount: ASSET_COUNT,
  byAssetType: [{ assetType: 'Cdb', positionCount: ASSET_COUNT, totalInvestedAmount: 5000, totalNetAmount: 5340 }],
  referenceDate: '2026-11-30',
  isProjected: false,
  positions: assets.map((asset, index) => ({
    asset,
    projection: {
      positionId: `10000000-0000-4000-8000-00000000000${String(index)}`,
      assetId: asset.id,
      investedAmount: 1000,
      grossAmount: 1080,
      grossYield: 80,
      taxRate: 15,
      taxAmount: 12,
      netAmount: 1068,
      elapsedDays: 100,
      businessDays: 70,
      iofRate: 0,
      iofAmount: 0,
      isEstimated: false,
      referenceDate: '2026-11-30',
      applicationDate: '2026-06-01',
      isProjected: false,
      netYield: 68,
      nextTaxRate: 15,
      nextTaxRateDate: '2026-12-01',
      iofFreeDate: null,
    },
  })),
  byAsset: assets.map((asset) => ({
    assetId: asset.id,
    positionCount: 1,
    totalInvestedAmount: 1000,
    totalGrossAmount: 1080,
    totalGrossYield: 80,
    totalTaxAmount: 12,
    totalIofAmount: 0,
    totalNetAmount: 1068,
    totalNetYield: 68,
  })),
};

const positions = assets.map((asset, index) => ({
  id: `10000000-0000-4000-8000-00000000000${String(index)}`,
  assetId: asset.id,
  investedAmount: 1000,
  applicationDate: '2026-06-01',
}));

function envelope(data: unknown): string {
  return JSON.stringify({ statusCode: 200, success: true, message: null, data });
}

/** O investimento que o Detalhe abre. */
export const MOCK_ASSET_ID = assets[0].id;

/** A projeção de um investimento na data pedida, com o depósito que a carteira tem. */
function projectionOf(assetId: string, referenceDate: string | null): unknown {
  const totals = summary.byAsset.find((item) => item.assetId === assetId);
  const held = summary.positions.filter((position) => position.asset.id === assetId);
  return {
    ...totals,
    referenceDate: referenceDate ?? summary.referenceDate,
    positions: held.map(({ projection }) => ({
      ...projection,
      referenceDate: referenceDate ?? projection.referenceDate,
      isProjected: referenceDate !== null,
    })),
  };
}

function answer(url: URL): unknown {
  const { pathname } = url;
  const asset = /\/assets\/([^/]+)(\/projection)?$/i.exec(pathname);
  if (asset) {
    const [, id, projection] = asset;
    return projection
      ? projectionOf(id, url.searchParams.get('referenceDate'))
      : (assets.find((item) => item.id === id) ?? null);
  }
  if (/portfolio\/summary$/i.test(pathname)) return summary;
  if (/\/assets$/i.test(pathname)) return assets;
  if (/\/positions$/i.test(pathname)) return positions;
  return null;
}

/** Responde `/api` com dados fixos, cada resposta depois de `delayMs` e, se houver, de `release`. `name` é o do primeiro. */
export async function mockWallet(
  page: Page,
  delayMs = 0,
  release: Promise<void> = Promise.resolve(),
  name = assets[0].name,
): Promise<void> {
  await page.route('**/api/**', async (route) => {
    if (isAuthRequest(route)) return route.fallback();
    await Promise.all([release, new Promise((resolve) => setTimeout(resolve, delayMs))]);
    const body = envelope(answer(new URL(route.request().url()))).replaceAll(
      `"${assets[0].name}"`,
      JSON.stringify(name),
    );
    await route.fulfill({ contentType: 'application/json', body });
  });
}
