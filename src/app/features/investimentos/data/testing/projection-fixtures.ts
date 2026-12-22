import type { components } from '../../../../api/schema';
import { examplePositionProjection } from '../../../../core/portfolio/testing/portfolio-fixtures';

type AssetProjectionResponse = components['schemas']['AssetProjectionResponse'];

/** Projeção de um título no formato real da API (`AssetProjectionResponse`), com um depósito. */
export function exampleAssetProjection(): AssetProjectionResponse {
  return {
    assetId: '24e7dc84-5fd4-4f14-91de-7a2e4156cade',
    totalInvestedAmount: 1000,
    totalGrossAmount: 1103.5,
    totalGrossYield: 103.5,
    totalTaxAmount: 18.11,
    totalIofAmount: 0,
    totalNetAmount: 1085.39,
    positionCount: 1,
    referenceDate: '2026-11-30',
    positions: [examplePositionProjection()],
    totalNetYield: 85.39,
  };
}

const CDB_ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';

/**
 * Projeção de hoje (2026-11-30) com dois depósitos, no formato real da API. A API pode devolver a lista em qualquer
 * ordem: o depósito mais recente vem primeiro, para provar que a tela ordena. O recente tem IOF, com a data em que ele
 * deixa de ser cobrado.
 */
export function exampleAssetProjectionWithTwoDeposits(): AssetProjectionResponse {
  const older = examplePositionProjection();
  return {
    assetId: CDB_ASSET_ID,
    totalInvestedAmount: 1500,
    totalGrossAmount: 1609.7,
    totalGrossYield: 109.7,
    totalTaxAmount: 19.51,
    totalIofAmount: 2.48,
    totalNetAmount: 1587.71,
    positionCount: 2,
    referenceDate: '2026-11-30',
    totalNetYield: 87.71,
    positions: [
      {
        ...older,
        positionId: '7d2e91ab-3c58-4f06-b1a4-9e0c5a6d8f21',
        investedAmount: 500,
        grossAmount: 506.2,
        grossYield: 6.2,
        taxRate: 22.5,
        taxAmount: 1.4,
        netAmount: 502.32,
        iofRate: 40,
        iofAmount: 2.48,
        applicationDate: '2026-11-18',
        netYield: 2.32,
        nextTaxRate: 20,
        nextTaxRateDate: '2027-05-17',
        iofFreeDate: '2026-12-18',
      },
      older,
    ],
  };
}

/** A mesma carteira no vencimento (2027-06-01): valores projetados, sem próxima faixa nem fim de IOF. */
export function exampleMaturityProjection(): AssetProjectionResponse {
  const base = exampleAssetProjectionWithTwoDeposits();
  const [recent, oldest] = base.positions ?? [];
  return {
    ...base,
    totalGrossAmount: 1713.4,
    totalGrossYield: 213.4,
    totalTaxAmount: 40,
    totalIofAmount: 0,
    totalNetAmount: 1673.4,
    totalNetYield: 173.4,
    referenceDate: '2027-06-01',
    positions: [
      {
        ...oldest,
        referenceDate: '2027-06-01',
        grossYield: 140,
        taxRate: 15,
        taxAmount: 21,
        netAmount: 1119,
        netYield: 119,
        isProjected: true,
        nextTaxRate: null,
        nextTaxRateDate: null,
      },
      {
        ...recent,
        referenceDate: '2027-06-01',
        grossYield: 73.4,
        taxRate: 17.5,
        taxAmount: 19,
        netAmount: 554.4,
        netYield: 54.4,
        iofRate: 0,
        iofAmount: 0,
        isProjected: true,
        nextTaxRate: null,
        nextTaxRateDate: null,
        iofFreeDate: null,
      },
    ],
  };
}

/**
 * A projeção do título numa data do gráfico: só o que o gráfico lê, o `totalNetAmount` e as flags dos depósitos. Os dois
 * depósitos são os da carteira de exemplo; `projected` e `estimated` valem para os dois, como a API faz.
 */
export function exampleChartProjection(
  referenceDate: string,
  totalNetAmount: number,
  flags: { projected?: boolean; estimated?: boolean } = {},
): AssetProjectionResponse {
  const base = exampleAssetProjectionWithTwoDeposits();
  return {
    ...base,
    referenceDate,
    totalNetAmount,
    positions: (base.positions ?? []).map((position) => ({
      ...position,
      referenceDate,
      isProjected: flags.projected ?? false,
      isEstimated: flags.estimated ?? false,
    })),
  };
}
