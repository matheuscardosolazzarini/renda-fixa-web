export type EditField = 'name' | 'issuer' | 'rate' | 'issueDate' | 'maturityDate';

export interface InvestmentDates {
  readonly issueDate: string;
  readonly maturityDate: string;
}

/**
 * Os campos da edição que recebem o erro. Quando `fields` é exatamente o par de datas (RN-06: com depósitos, elas não
 * mudam), só o que a pessoa alterou em relação ao que foi carregado: um, os dois ou nenhum (aí a mensagem vai para o
 * aviso do topo). Nos outros casos, os campos como vieram.
 */
export function editErrorFields(
  fields: readonly EditField[],
  loaded: InvestmentDates,
  submitted: Partial<InvestmentDates>,
): EditField[] {
  const lockedDates = fields.length === 2 && fields.includes('issueDate') && fields.includes('maturityDate');
  if (!lockedDates) return [...fields];
  return fields.filter(
    (field) =>
      (field === 'issueDate' || field === 'maturityDate') &&
      submitted[field] !== undefined &&
      submitted[field] !== loaded[field],
  );
}
