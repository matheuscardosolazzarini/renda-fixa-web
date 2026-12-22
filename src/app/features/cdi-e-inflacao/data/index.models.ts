import type { components } from '../../../api/schema';
import { requireFields } from '../../../core/http/require-fields';
import type { WithRequired } from '../../../core/portfolio/portfolio.models';

type ApiAccumulation = components['schemas']['IndexAccumulationResponse'];
type ApiMonthly = components['schemas']['IndexMonthlyVariationResponse'];
type ApiMonthlyItem = components['schemas']['IndexMonthlyItemResponse'];

/** Os indicadores da tela: o CDI e a inflação (IPCA). O pré-fixado não tem série na API. */
export type IndexKind = Exclude<components['schemas']['IndexType'], 'PreFixed'>;

/** Campos do acumulado que a tela lê. Sem eles a resposta é recusada (D-06). */
export const INDEX_ACCUMULATION_REQUIRED_FIELDS = [
  'indexType',
  'from',
  'to',
  'effectiveTo',
  'accumulatedPercentage',
] as const;

/** Campos de cada mês do mês a mês que a tela lê. */
export const INDEX_MONTHLY_ITEM_REQUIRED_FIELDS = [
  'month',
  'from',
  'effectiveTo',
  'variationPercentage',
  'isPartial',
] as const;

/** Campos do mês a mês que a tela lê. `effectiveTo` é nulo no período sem cotação (CA-23), mas o campo vem sempre. */
export const INDEX_MONTHLY_REQUIRED_FIELDS = ['indexType', 'from', 'to', 'effectiveTo', 'months'] as const;

/**
 * O acumulado de um período (`GET /api/Indexes/{indexType}/accumulated`). O percentual vem em pontos percentuais; as
 * datas ficam texto `aaaa-mm-dd` (D-07).
 */
export type IndexAccumulation = WithRequired<ApiAccumulation, (typeof INDEX_ACCUMULATION_REQUIRED_FIELDS)[number]>;

export type IndexMonthlyItem = WithRequired<ApiMonthlyItem, (typeof INDEX_MONTHLY_ITEM_REQUIRED_FIELDS)[number]>;

/**
 * O mês a mês de um período (`GET /api/Indexes/{indexType}/monthly`). Período sem cotação vem com `months` vazio e
 * `effectiveTo` nulo.
 */
export type IndexMonthly = WithRequired<Omit<ApiMonthly, 'effectiveTo' | 'months'>, 'indexType' | 'from' | 'to'> & {
  effectiveTo: string | null;
  months: IndexMonthlyItem[];
};

/** Lê o acumulado já desembrulhado do envelope. Falta de campo obrigatório vira `ApiError` genérico. */
export function readIndexAccumulation(value: unknown): IndexAccumulation {
  return requireFields<IndexAccumulation>(value, INDEX_ACCUMULATION_REQUIRED_FIELDS);
}

/**
 * Lê o mês a mês já desembrulhado do envelope. Falta de campo obrigatório, no primeiro nível ou em algum mês, vira
 * `ApiError` genérico. `months` nulo vale como lista vazia.
 */
export function readIndexMonthly(value: unknown): IndexMonthly {
  const monthly = requireFields<ApiMonthly>(value, INDEX_MONTHLY_REQUIRED_FIELDS);
  const months = (monthly.months ?? []).map((item) =>
    requireFields<IndexMonthlyItem>(item, INDEX_MONTHLY_ITEM_REQUIRED_FIELDS),
  );
  return { ...monthly, effectiveTo: monthly.effectiveTo ?? null, months } as IndexMonthly;
}
