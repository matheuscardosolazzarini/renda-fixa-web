import { RfPercentPipe } from '../../shared/format/rf-percent.pipe';
import type { InvestmentAsset } from '../assets/asset.models';
import type { PortfolioInvestment } from './portfolio.models';

const percent = new RfPercentPipe();

const TYPE_LABELS: Readonly<Record<string, string>> = {
  Cdb: 'CDB',
  Lci: 'LCI',
  Lca: 'LCA',
  TreasuryBond: 'Tesouro',
};

/** Rótulo do tipo do título conforme UI-03, sem interpolar informação de taxa. */
export function investmentTypeLabel(assetType: string | null): string {
  return assetType === null ? '' : (TYPE_LABELS[assetType] ?? '');
}

/** LCI e LCA são isentas de Imposto de Renda (RN-04). */
const TAX_EXEMPT_TYPES: ReadonlySet<string> = new Set(['Lci', 'Lca']);

export function isTaxExempt(assetType: string | null): boolean {
  return assetType !== null && TAX_EXEMPT_TYPES.has(assetType);
}

/** UI-03: o indexador na linguagem do glossário (7.1), com a taxa já formatada. */
function describeRate(indexType: string | null, rate: number): string | null {
  const compact = percent.transform(rate, 'compact');
  switch (indexType) {
    case 'Cdi':
      return `${compact} do CDI`;
    case 'PreFixed':
      return `${compact} ao ano`;
    case 'Ipca':
      return `inflação + ${compact} ao ano`;
    default:
      return null;
  }
}

/**
 * A linha de descrição do investimento (UI-03): "CDB · 100% do CDI", "CDB · 12,5% ao ano", "Tesouro · inflação + 6% ao
 * ano", "LCI · 92% do CDI · sem Imposto de Renda". Só traduz o que a API mandou: tipo ou indexador que não conhece
 * ficam de fora, sem texto inventado (UI-09). A "sem Imposto de Renda" vem do tipo (LCI e LCA, RN-04), não de conta.
 */
export function describeInvestment(
  asset: Pick<PortfolioInvestment | InvestmentAsset, 'assetType' | 'indexType' | 'rate'>,
): string {
  const type = investmentTypeLabel(asset.assetType) || undefined;
  const exempt = isTaxExempt(asset.assetType);
  return [type, describeRate(asset.indexType, asset.rate), exempt ? 'sem Imposto de Renda' : null]
    .filter((part): part is string => part !== undefined && part !== null)
    .join(' · ');
}
