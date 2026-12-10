import type { components } from '../../api/schema';
import { ApiError, GENERIC_ERROR_MESSAGE } from '../http/api-error';
import { requireFields } from '../http/require-fields';

type ApiPortfolioSummary = components['schemas']['PortfolioSummaryResponse'];
type ApiPortfolioPosition = components['schemas']['PortfolioPositionResponse'];
type ApiPositionProjection = components['schemas']['PositionProjectionResponse'];
type ApiAsset = components['schemas']['AssetResponse'];

/** Torna obrigatórios os campos listados em `K` (o contrato marca tudo como opcional). */
export type WithRequired<T, K extends keyof T> = Omit<T, K> & Required<Pick<T, K>>;

/** Campos do consolidado que a Início e o Detalhe leem. Sem eles a resposta é recusada (D-06). */
export const PORTFOLIO_SUMMARY_REQUIRED_FIELDS = [
  'totalInvestedAmount',
  'totalGrossAmount',
  'totalTaxAmount',
  'totalIofAmount',
  'totalNetAmount',
  'totalNetYield',
  'referenceDate',
  'isProjected',
  'positions',
  'byAsset',
] as const;

/** Campos de um depósito (projeção) lidos pela Início e pelo Detalhe. */
export const POSITION_PROJECTION_REQUIRED_FIELDS = [
  'positionId',
  'investedAmount',
  'grossYield',
  'taxRate',
  'taxAmount',
  'iofRate',
  'iofAmount',
  'netAmount',
  'applicationDate',
  'isEstimated',
  'isProjected',
] as const;

/** Campos do título lidos pela Início e pelo Detalhe (descrição e vencimento). */
export const PORTFOLIO_INVESTMENT_REQUIRED_FIELDS = [
  'id',
  'name',
  'assetType',
  'indexType',
  'rate',
  'maturityDate',
] as const;

export type PositionProjection = WithRequired<
  ApiPositionProjection,
  (typeof POSITION_PROJECTION_REQUIRED_FIELDS)[number]
>;

export type PortfolioInvestment = WithRequired<ApiAsset, (typeof PORTFOLIO_INVESTMENT_REQUIRED_FIELDS)[number]>;

export type PortfolioPosition = Omit<ApiPortfolioPosition, 'projection' | 'asset'> & {
  projection: PositionProjection;
  asset: PortfolioInvestment;
};

export type PortfolioSummary = Omit<
  WithRequired<ApiPortfolioSummary, (typeof PORTFOLIO_SUMMARY_REQUIRED_FIELDS)[number]>,
  'positions'
> & {
  positions: PortfolioPosition[] | null;
};

/** Confere cada depósito (`positions`) de uma projeção por título: os campos que a tela lê (D-06). */
export function requirePositionProjections(positions: readonly unknown[] | null): void {
  for (const position of positions ?? []) {
    requireFields<PositionProjection>(position, POSITION_PROJECTION_REQUIRED_FIELDS);
  }
}

/**
 * Lê o consolidado já desembrulhado do envelope. Falta de campo obrigatório vira `ApiError` genérico, no primeiro
 * nível e em cada item de `positions` (a projeção do depósito e o título dele): a tela nunca lê um campo que a API não
 * mandou.
 */
export function readPortfolioSummary(value: unknown): PortfolioSummary {
  const summary = requireFields<PortfolioSummary>(value, PORTFOLIO_SUMMARY_REQUIRED_FIELDS);
  const positions = (summary.positions ?? []).map((position) =>
    requireFields<PortfolioPosition>(position, ['projection', 'asset']),
  );
  requirePositionProjections(positions.map((position) => position.projection));
  for (const position of positions) {
    requireFields<PortfolioInvestment>(position.asset, PORTFOLIO_INVESTMENT_REQUIRED_FIELDS);
  }
  return summary;
}

/** Campos de cada item de `byAsset` lidos pela Início. */
export const ASSET_SUMMARY_REQUIRED_FIELDS = [
  'assetId',
  'positionCount',
  'totalInvestedAmount',
  'totalGrossAmount',
  'totalGrossYield',
  'totalTaxAmount',
  'totalIofAmount',
  'totalNetAmount',
  'totalNetYield',
] as const;

type ApiAssetSummary = components['schemas']['AssetSummaryResponse'];

/** Um investimento da carteira: os totais do `byAsset` com o título cruzado de `positions` pelo `assetId`. */
export type InvestmentSummary = WithRequired<ApiAssetSummary, (typeof ASSET_SUMMARY_REQUIRED_FIELDS)[number]> & {
  asset: PortfolioInvestment;
  /** Algum depósito deste investimento tem valor estimado (`isEstimated`). */
  isEstimated: boolean;
  /** Algum depósito deste investimento tem valor projetado (`isProjected`). */
  isProjected: boolean;
};

/**
 * Monta a lista de investimentos: um item por `byAsset`, na ordem dele, com o título certo de `positions`. É busca,
 * não conta (D-07). Falta de título ou de campo vira `ApiError` genérico (contrato violado). `positions` e `byAsset`
 * nulos contam como vazios.
 */
export function buildInvestments(summary: PortfolioSummary): InvestmentSummary[] {
  const positions = summary.positions ?? [];
  return (summary.byAsset ?? []).map((raw) => {
    const totals = requireFields<WithRequired<ApiAssetSummary, (typeof ASSET_SUMMARY_REQUIRED_FIELDS)[number]>>(
      raw,
      ASSET_SUMMARY_REQUIRED_FIELDS,
    );
    const own = positions.filter((position) => position.asset.id === totals.assetId);
    const asset = own.length > 0 ? own[0].asset : undefined;
    if (asset === undefined) {
      throw new ApiError(0, GENERIC_ERROR_MESSAGE);
    }
    return {
      ...totals,
      asset,
      isEstimated: own.some((position) => position.projection.isEstimated),
      isProjected: own.some((position) => position.projection.isProjected),
    };
  });
}
