export type InvestmentField =
  'name' | 'issuer' | 'rate' | 'issueDate' | 'maturityDate' | 'investedAmount' | 'applicationDate';

/** RN-06: com aportes, nem a emissão nem o vencimento podem mudar; a mensagem cobre os dois campos. */
const LOCKED_DATES_PREFIX = 'Não é possível alterar IssueDate';

const FIELD_PREFIXES: readonly (readonly [string, InvestmentField])[] = [
  ['Rate ', 'rate'],
  ["O valor do campo 'rate'", 'rate'],
  ["O campo 'rate'", 'rate'],
  ['Name ', 'name'],
  ["O campo 'name'", 'name'],
  ['Issuer ', 'issuer'],
  ["O campo 'issuer'", 'issuer'],
  ['IssueDate ', 'issueDate'],
  ["O valor do campo 'issueDate'", 'issueDate'],
  ['MaturityDate ', 'maturityDate'],
  ["O valor do campo 'maturityDate'", 'maturityDate'],
  [LOCKED_DATES_PREFIX, 'maturityDate'],
  ['InvestedAmount ', 'investedAmount'],
  ["O valor do campo 'investedAmount'", 'investedAmount'],
  ['ApplicationDate ', 'applicationDate'],
  ["O valor do campo 'applicationDate'", 'applicationDate'],
  ['Data de aporte ', 'applicationDate'],
];

/** Mapeia mensagens conhecidas da API pelo começo do texto. */
export function fieldForApiMessage(message: string): InvestmentField | null {
  return FIELD_PREFIXES.find(([prefix]) => message.startsWith(prefix))?.[1] ?? null;
}

export interface InvestmentDates {
  readonly issueDate: string;
  readonly maturityDate: string;
}

/**
 * Os campos que a mensagem da API aponta. A RN-06 cobre a emissão e o vencimento: o erro vai para o que a pessoa
 * alterou em relação ao que foi carregado (um, outro ou os dois) e, se nenhum difere, para o vencimento.
 */
export function fieldsForApiMessage(
  message: string,
  loaded: InvestmentDates,
  submitted: Partial<InvestmentDates>,
): InvestmentField[] {
  const field = fieldForApiMessage(message);
  if (field === null) return [];
  if (!message.startsWith(LOCKED_DATES_PREFIX)) return [field];
  const changed: InvestmentField[] = [];
  if (submitted.issueDate !== undefined && submitted.issueDate !== loaded.issueDate) changed.push('issueDate');
  if (submitted.maturityDate !== undefined && submitted.maturityDate !== loaded.maturityDate) {
    changed.push('maturityDate');
  }
  return changed.length > 0 ? changed : [field];
}
