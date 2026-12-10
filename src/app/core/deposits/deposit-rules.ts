import { parseMoney } from '../../shared/format/decimal-input';
import { RfDateOnlyPipe } from '../../shared/format/rf-date-only.pipe';

const dateOnly = new RfDateOnlyPipe();

/** Valida vigência por comparação lexical das datas ISO DateOnly. */
export function depositDateError(
  applicationDate: string,
  issueDate: string,
  maturityDate: string,
  investmentName: string,
): string | null {
  const name = investmentName.trim() || 'investimento';
  const applicationText = dateOnly.transform(applicationDate);
  if (applicationDate < issueDate) {
    return `A data do depósito (${applicationText}) é anterior à emissão do ${name} (${dateOnly.transform(issueDate)}). Confira a data no extrato e tente de novo.`;
  }
  if (applicationDate > maturityDate) {
    return `A data do depósito (${applicationText}) é posterior ao vencimento do ${name} (${dateOnly.transform(maturityDate)}). Confira a data no extrato e tente de novo.`;
  }
  return null;
}

/** Valida o dinheiro em texto, sem conversão para number. */
export function depositAmountError(text: string): string | null {
  const parsed = parseMoney(text);
  if (parsed === null) {
    return 'Digite o valor, como 1.234,56.';
  }
  return /[1-9]/.test(parsed) ? null : 'O valor precisa ser maior que zero.';
}
