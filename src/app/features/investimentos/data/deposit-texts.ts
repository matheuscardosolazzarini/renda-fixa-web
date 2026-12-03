import { PositionProjection } from '../../../core/portfolio/portfolio.models';
import { RfCurrencyPipe } from '../../../shared/format/rf-currency.pipe';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfPercentPipe } from '../../../shared/format/rf-percent.pipe';

const currency = new RfCurrencyPipe();
const dateOnly = new RfDateOnlyPipe();
const percent = new RfPercentPipe();

const MINUS = '−';
const NBSP = String.fromCodePoint(0xa0);

function aboutPrefix(approximate: boolean): string {
  return approximate ? 'cerca de ' : '';
}

/**
 * Os depósitos do mais antigo para o mais recente, pela data `aaaa-mm-dd` comparada como texto (D-07); o empate sai
 * pelo `positionId`, para a ordem não depender da que a API devolveu. Não altera a lista recebida.
 */
export function sortDeposits(positions: readonly PositionProjection[] | null): PositionProjection[] {
  return [...(positions ?? [])].sort((a, b) => {
    if (a.applicationDate !== b.applicationDate) {
      return a.applicationDate < b.applicationDate ? -1 : 1;
    }
    return a.positionId < b.positionId ? -1 : a.positionId > b.positionId ? 1 : 0;
  });
}

/** A alíquota do depósito (`17,5%`) ou "sem Imposto de Renda" quando a API manda zero (LCI e LCA). */
export function taxLabel(position: Pick<PositionProjection, 'taxRate'>): string {
  return position.taxRate === 0 ? 'sem Imposto de Renda' : percent.transform(position.taxRate, 'compact');
}

/**
 * "o imposto cai para 15% em 01/12/2026" (RN-16). Só com a alíquota **e** a data preenchidas: nulo não vira texto, pois
 * são quatro motivos que a tela não distingue (UI-09).
 */
export function nextTaxText(position: Pick<PositionProjection, 'nextTaxRate' | 'nextTaxRateDate'>): string | null {
  const { nextTaxRate, nextTaxRateDate } = position;
  if (nextTaxRate === null || nextTaxRate === undefined || nextTaxRateDate === null || nextTaxRateDate === undefined) {
    return null;
  }
  return `o imposto cai para ${percent.transform(nextTaxRate, 'compact')} em ${dateOnly.transform(nextTaxRateDate)}`;
}

/** O valor com o sinal na frente e o "R$" separado dele por espaço sem quebra: "+ R$ 103,50", "− R$ 4,20". */
export function signedAmount(amount: number): string {
  const text = currency.transform(amount, 'unsigned');
  if (amount > 0) {
    return `+${NBSP}${text}`;
  }
  return amount < 0 ? `${MINUS}${NBSP}${text}` : text;
}

/**
 * "− R$ 18,11 de Imposto de Renda", só quando o imposto é maior que zero. Com `approximate` (depósito estimado ou
 * projetado) vem "cerca de" na frente, como na legenda da barra.
 */
export function taxLine(position: Pick<PositionProjection, 'taxAmount'>, approximate = false): string | null {
  return position.taxAmount > 0
    ? `${aboutPrefix(approximate)}${MINUS}${NBSP}${currency.transform(position.taxAmount, 'unsigned')} de Imposto de Renda`
    : null;
}

/** "− R$ 2,48 de IOF (40% do rendimento)", sempre que o IOF cobrado é maior que zero (RN-17). Com `approximate`, "cerca de" na frente. */
export function iofLine(
  position: Pick<PositionProjection, 'iofAmount' | 'iofRate'>,
  approximate = false,
): string | null {
  return position.iofAmount > 0
    ? `${aboutPrefix(approximate)}${MINUS}${NBSP}${currency.transform(position.iofAmount, 'unsigned')} de IOF (${percent.transform(position.iofRate, 'compact')} do rendimento)`
    : null;
}

/**
 * "o IOF deixa de ser cobrado em 18/12/2026". Só com IOF cobrado **e** `iofFreeDate` preenchido: a data pode vir nula
 * com IOF cobrado, quando o fim cairia depois do vencimento (RN-17).
 */
export function iofFreeHint(position: Pick<PositionProjection, 'iofAmount' | 'iofFreeDate'>): string | null {
  const { iofAmount, iofFreeDate } = position;
  return iofAmount > 0 && iofFreeDate !== null && iofFreeDate !== undefined
    ? `o IOF deixa de ser cobrado em ${dateOnly.transform(iofFreeDate)}`
    : null;
}

/** O título da régua de IR, sobre o depósito mais antigo. Com a próxima faixa completa, diz quando e para quanto. */
export function firstDepositRulerTitle(oldest: Pick<PositionProjection, 'nextTaxRate' | 'nextTaxRateDate'>): string {
  const { nextTaxRate, nextTaxRateDate } = oldest;
  if (nextTaxRate === null || nextTaxRate === undefined || nextTaxRateDate === null || nextTaxRateDate === undefined) {
    return 'O imposto do seu primeiro depósito';
  }
  return `Em ${dateOnly.transform(nextTaxRateDate)} o imposto do seu primeiro depósito cai para ${percent.transform(nextTaxRate, 'compact')}`;
}
