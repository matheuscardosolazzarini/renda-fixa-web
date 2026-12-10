import type { components } from '../../../api/schema';

type PortfolioSummaryResponse = components['schemas']['PortfolioSummaryResponse'];
type PositionProjectionResponse = components['schemas']['PositionProjectionResponse'];

/** Projeção de um depósito no formato real da API (`PositionProjectionResponse`). */
export function examplePositionProjection(): PositionProjectionResponse {
  return {
    positionId: '5b0f3c1e-8a7d-4c2b-9e61-0d4f2a7b9c10',
    assetId: '24e7dc84-5fd4-4f14-91de-7a2e4156cade',
    investedAmount: 1000,
    grossAmount: 1103.5,
    grossYield: 103.5,
    taxRate: 17.5,
    taxAmount: 18.11,
    netAmount: 1085.39,
    elapsedDays: 182,
    businessDays: 127,
    iofRate: 0,
    iofAmount: 0,
    isEstimated: false,
    referenceDate: '2026-11-30',
    applicationDate: '2026-06-01',
    isProjected: false,
    netYield: 85.39,
    nextTaxRate: 15,
    nextTaxRateDate: '2026-12-01',
    iofFreeDate: null,
  };
}

/** Consolidado da carteira no formato real da API (`PortfolioSummaryResponse`), com um depósito de CDB. */
export function examplePortfolioSummary(): PortfolioSummaryResponse {
  const assetId = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
  return {
    totalInvestedAmount: 1000,
    totalGrossAmount: 1103.5,
    totalGrossYield: 103.5,
    totalTaxAmount: 18.11,
    totalIofAmount: 0,
    totalNetAmount: 1085.39,
    positionCount: 1,
    byAssetType: [
      { assetType: 'Cdb', positionCount: 1, totalInvestedAmount: 1000, totalNetAmount: 1085.39, percentage: 100 },
    ],
    referenceDate: '2026-11-30',
    positions: [
      {
        projection: examplePositionProjection(),
        asset: {
          id: assetId,
          name: 'QA-01 CDB XYZ 100% CDI',
          issuer: 'Banco XYZ',
          assetType: 'Cdb',
          indexType: 'Cdi',
          rate: 100,
          issueDate: '2026-06-01',
          maturityDate: '2027-06-01',
        },
      },
    ],
    isProjected: false,
    totalNetYield: 85.39,
    byAsset: [
      {
        assetId,
        positionCount: 1,
        totalInvestedAmount: 1000,
        totalGrossAmount: 1103.5,
        totalGrossYield: 103.5,
        totalTaxAmount: 18.11,
        totalIofAmount: 0,
        totalNetAmount: 1085.39,
        totalNetYield: 85.39,
      },
    ],
  };
}

const CDB_ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const TREASURY_ASSET_ID = '9c1d7a52-3b64-4e08-a1f5-6d2b8e0c4f37';

/**
 * Consolidado com dois investimentos (CDB e Tesouro IPCA). `positions` lista o CDB primeiro e `byAsset` lista o Tesouro
 * primeiro, para provar que a ordem da lista vem de `byAsset`. O Tesouro é o único estimado.
 */
export function examplePortfolioSummaryWithTwoAssets(): PortfolioSummaryResponse {
  const base = examplePortfolioSummary();
  const cdbPosition = base.positions?.[0];
  if (cdbPosition === undefined) {
    throw new Error('fixture sem posição');
  }
  const cdbSummary = base.byAsset?.[0];
  if (cdbSummary === undefined) {
    throw new Error('fixture sem byAsset');
  }
  return {
    ...base,
    totalInvestedAmount: 3000,
    totalGrossAmount: 3250,
    totalTaxAmount: 40,
    totalNetAmount: 3210,
    totalNetYield: 210,
    positionCount: 2,
    positions: [
      cdbPosition,
      {
        projection: {
          ...examplePositionProjection(),
          positionId: '0a8f6e21-5d3c-4b79-8c14-2e9d7f1a6b35',
          assetId: TREASURY_ASSET_ID,
          investedAmount: 2000,
          grossYield: 146.5,
          taxAmount: 21.89,
          netAmount: 2124.61,
          netYield: 124.61,
          isEstimated: true,
        },
        asset: {
          id: TREASURY_ASSET_ID,
          name: 'Tesouro IPCA+ 2035',
          issuer: 'Tesouro Nacional',
          assetType: 'TreasuryBond',
          indexType: 'Ipca',
          rate: 6,
          issueDate: '2026-06-01',
          maturityDate: '2035-05-15',
        },
      },
    ],
    byAsset: [
      {
        assetId: TREASURY_ASSET_ID,
        positionCount: 1,
        totalInvestedAmount: 2000,
        totalGrossAmount: 2146.5,
        totalGrossYield: 146.5,
        totalTaxAmount: 21.89,
        totalIofAmount: 0,
        totalNetAmount: 2124.61,
        totalNetYield: 124.61,
      },
      { ...cdbSummary, assetId: CDB_ASSET_ID },
    ],
  };
}
