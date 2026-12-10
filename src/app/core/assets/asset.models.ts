import type { components } from '../../api/schema';
import { ApiError, GENERIC_ERROR_MESSAGE } from '../http/api-error';
import { requireFields } from '../http/require-fields';
import type { WithRequired } from '../portfolio/portfolio.models';

type ApiAsset = components['schemas']['AssetResponse'];

export const ASSET_REQUIRED_FIELDS = [
  'id',
  'name',
  'issuer',
  'assetType',
  'indexType',
  'rate',
  'issueDate',
  'maturityDate',
] as const;

/** Campos de um título usados pelas telas de investimentos. */
export type InvestmentAsset = WithRequired<ApiAsset, (typeof ASSET_REQUIRED_FIELDS)[number]>;

/** Lê um investimento da API; campo obrigatório ausente vira ApiError genérico. */
export function readInvestmentAsset(value: unknown): InvestmentAsset {
  return requireFields<InvestmentAsset>(value, ASSET_REQUIRED_FIELDS);
}

/** Lê a lista desembrulhada e ordena por nome conforme a localidade brasileira. */
export function readInvestmentAssets(value: unknown): InvestmentAsset[] {
  if (!Array.isArray(value)) {
    throw new ApiError(0, GENERIC_ERROR_MESSAGE);
  }
  return value
    .map(readInvestmentAsset)
    .sort((left, right) => (left.name ?? '').localeCompare(right.name ?? '', 'pt-BR'));
}
