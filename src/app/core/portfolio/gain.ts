import { RfCurrencyPipe } from '../../shared/format/rf-currency.pipe';

const currency = new RfCurrencyPipe();
const NO_BREAK_SPACE = String.fromCodePoint(0xa0);

export interface GainDescription {
  sign: '+' | '−' | '';
  tone: 'positive' | 'negative' | 'neutral';
  text: string;
}

/** Formata o ganho líquido já calculado pela API, sem calcular valores financeiros. */
export function describeGain(amount: number): GainDescription {
  const tone = amount > 0 ? 'positive' : amount < 0 ? 'negative' : 'neutral';
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  const formatted = currency.transform(amount, 'unsigned');
  return { sign, tone, text: sign ? NO_BREAK_SPACE + formatted : formatted };
}
