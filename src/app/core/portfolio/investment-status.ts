import { RfDateOnlyPipe } from '../../shared/format/rf-date-only.pipe';
import type { PortfolioInvestment } from './portfolio.models';

const dateOnly = new RfDateOnlyPipe();

/**
 * O investimento já venceu na data usada? Compara as duas datas `aaaa-mm-dd` como texto, que nesse formato segue a ordem
 * do calendário: nenhum `Date` (D-07). O vencimento no próprio dia já conta como vencido, e "vence em" é o complemento.
 */
export function isMatured(maturityDate: string, usedDate: string): boolean {
  return maturityDate <= usedDate;
}

/** "vence em dd/mm/aaaa" ou, quando já venceu na data usada, "venceu em dd/mm/aaaa". */
export function maturityText(maturityDate: string, usedDate: string): string {
  return `${isMatured(maturityDate, usedDate) ? 'venceu' : 'vence'} em ${dateOnly.transform(maturityDate)}`;
}

/**
 * Tesouro antes do vencimento (CA-17): o valor sai pela taxa contratada, não pelo preço do dia, e a tela leva o asterisco
 * e a nota.
 */
export function isTreasuryBeforeMaturity(
  asset: Pick<PortfolioInvestment, 'assetType' | 'maturityDate'>,
  usedDate: string,
): boolean {
  return asset.assetType === 'TreasuryBond' && !isMatured(asset.maturityDate, usedDate);
}
