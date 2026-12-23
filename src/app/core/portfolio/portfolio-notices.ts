import { RfDateOnlyPipe } from '../../shared/format/rf-date-only.pipe';

const dateOnly = new RfDateOnlyPipe();
const names = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' });

/** Nota do Tesouro antes do vencimento (CA-17). Aparece uma vez por tela, depois da lista ou do valor. */
export const TREASURY_NOTE =
  '* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor.';

/** Aviso de valor estimado (`isEstimated`): diz quais investimentos foram estimados. */
export function estimatedNotice(estimatedNames: readonly string[]): string {
  return `A inflação mais recente ainda não saiu. Usamos a última publicada para estimar ${names.format(estimatedNames)}.`;
}

/** Aviso de valor projetado (`isProjected`) na Início e no "hoje" do Detalhe. */
export function projectedNotice(usedDate: string): string {
  return `Para ${dateOnly.transform(usedDate)}, supomos que o CDI e a inflação mais recentes se mantêm até lá. É uma estimativa, não uma garantia.`;
}

/** Aviso de valor projetado no cartão do vencimento do Detalhe: sem data, porque a data é a do vencimento. */
export const MATURITY_PROJECTED_NOTICE =
  'Supomos que o CDI e a inflação mais recentes se mantêm até o vencimento. É uma estimativa, não uma garantia.';

/**
 * Falha só da leitura do cartão "No vencimento" (R-04, CA-14). O cartão não repete a mensagem da API, que pede para
 * escolher uma data onde não há campo de data.
 */
export const MATURITY_ERROR_MESSAGE = 'Não conseguimos calcular o valor no vencimento.';

/** O vencimento passa do período que a API calcula: informação do cartão, sem "Tentar de novo" (CA-14). */
export const MATURITY_OUT_OF_RANGE_NOTICE = 'Este investimento vence depois do período que conseguimos calcular.';

/** Investimento que venceu na data usada (RN-02): a API devolve os valores do vencimento. */
export function maturedNotice(maturityDate: string): string {
  return `Venceu em ${dateOnly.transform(maturityDate)}. Os valores acima são os do vencimento.`;
}

/** O que o leitor de tela ouve depois que uma troca de data termina: a data e, se houver, o texto dos avisos. */
export function valuesAnnouncement(usedDate: string, notices: readonly string[]): string {
  const base = `Valores de ${dateOnly.transform(usedDate)}`;
  return notices.length === 0 ? base : `${base}. ${notices.join(' ')}`;
}
