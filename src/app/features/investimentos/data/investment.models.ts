import { components } from '../../../api/schema';
import { requireFields } from '../../../core/http/require-fields';
import {
  PORTFOLIO_INVESTMENT_REQUIRED_FIELDS,
  PortfolioInvestment,
  PositionProjection,
  requirePositionProjections,
  WithRequired,
} from '../../../core/portfolio/portfolio.models';

type ApiAssetProjection = components['schemas']['AssetProjectionResponse'];

/** Campos da projeção por título lidos pelo Detalhe. */
export const ASSET_PROJECTION_REQUIRED_FIELDS = [
  'totalInvestedAmount',
  'totalGrossAmount',
  'totalGrossYield',
  'totalTaxAmount',
  'totalIofAmount',
  'totalNetAmount',
  'totalNetYield',
  'referenceDate',
  'positions',
] as const;

export type AssetProjection = Omit<
  WithRequired<ApiAssetProjection, (typeof ASSET_PROJECTION_REQUIRED_FIELDS)[number]>,
  'positions'
> & {
  positions: PositionProjection[] | null;
};

/**
 * Lê a projeção por título já desembrulhada do envelope. Falta de campo obrigatório vira `ApiError` genérico, no
 * primeiro nível e em cada depósito de `positions`, como em `readPortfolioSummary`.
 */
export function readAssetProjection(value: unknown): AssetProjection {
  const projection = requireFields<AssetProjection>(value, ASSET_PROJECTION_REQUIRED_FIELDS);
  requirePositionProjections(projection.positions);
  return projection;
}

/**
 * Lê o investimento (`GET /api/Assets/{id}`) já desembrulhado do envelope. Falta de campo obrigatório vira
 * `ApiError` genérico. Os campos são os mesmos que a Início lê do título.
 */
export function readInvestmentAsset(value: unknown): PortfolioInvestment {
  return requireFields<PortfolioInvestment>(value, PORTFOLIO_INVESTMENT_REQUIRED_FIELDS);
}
