import { RfDateOnlyPipe } from '../../shared/format/rf-date-only.pipe';

const dateOnly = new RfDateOnlyPipe();

/** Os textos que dependem da data usada (Regras de tela da spec da W3). */
export interface ReferenceDateTexts {
  /** Rótulo do número dominante da Início. */
  portfolioHeadline: string;
  /** Rótulo do número dominante do Detalhe (sem "tudo"). */
  investmentHeadline: string;
  /** Nome da coluna do valor final na tabela de depósitos. */
  column: string;
  /** Linha da data, abaixo do seletor. */
  dateLine: string;
  /** Descrição da barra de composição para o leitor de tela. */
  compositionLabel: string;
}

/**
 * Escolhe os textos pela data usada (o `referenceDate` da resposta) em relação a hoje. As duas datas são `aaaa-mm-dd`
 * e a comparação é de texto, que nesse formato segue a ordem do calendário: nenhum `Date` (D-07).
 */
export function referenceDateTexts(usedDate: string, today: string): ReferenceDateTexts {
  const date = dateOnly.transform(usedDate);
  if (usedDate === today) {
    return {
      portfolioHeadline: 'Se você resgatar tudo hoje, recebe',
      investmentHeadline: 'Se você resgatar hoje, recebe',
      column: 'Recebe hoje',
      dateLine: `valores de hoje, ${date}`,
      compositionLabel: 'Composição do valor de hoje',
    };
  }
  if (usedDate < today) {
    return {
      portfolioHeadline: `Se você tivesse resgatado tudo em ${date}, teria recebido`,
      investmentHeadline: `Se você tivesse resgatado em ${date}, teria recebido`,
      column: `Recebia em ${date}`,
      dateLine: `valores de ${date}`,
      compositionLabel: `Composição do valor em ${date}`,
    };
  }
  return {
    portfolioHeadline: `Em ${date}, se resgatar tudo, você recebe`,
    investmentHeadline: `Em ${date}, se resgatar, você recebe`,
    column: `Recebe em ${date}`,
    dateLine: `valores de ${date}`,
    compositionLabel: `Composição do valor em ${date}`,
  };
}
