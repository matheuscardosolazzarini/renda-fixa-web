import { formatMonth } from '../../../shared/format/rf-month';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import type { MonthlyBar } from '../../../shared/ui/rf-monthly-bars/rf-monthly-bars';
import type { IndexAccumulation, IndexKind, IndexMonthly, IndexMonthlyItem } from './index.models';
import type { IndexPeriod } from './period';

const dateOnly = new RfDateOnlyPipe();

/** O nome do indicador na frase de erro e no esqueleto ("o CDI", "a inflação"). */
export const INDEX_NAMES: Record<IndexKind, { article: 'o' | 'a'; name: string; label: string }> = {
  Cdi: { article: 'o', name: 'CDI', label: 'O CDI rendeu' },
  Ipca: { article: 'a', name: 'inflação', label: 'A inflação foi de' },
};

/** O texto de "O que é o CDI?" (spec "A tela de CDI e inflação"). */
export const CDI_EXPLANATION =
  'É a taxa que os bancos usam para emprestar dinheiro entre si por um dia. Quase toda a renda fixa é comparada a ela: "110% do CDI" quer dizer que o investimento rende 1,1 vez essa taxa.';

/** O texto de "O que é o IPCA?" (spec "A tela de CDI e inflação"). */
export const IPCA_EXPLANATION =
  'É o índice oficial de inflação do Brasil. Os investimentos de inflação mais uma taxa (o IPCA+ do extrato) pagam a inflação do período mais uma taxa fixa, por isso protegem o poder de compra. A inflação é medida por mês inteiro, e o IBGE divulga cada mês no mês seguinte: por isso o período vai do primeiro ao último mês já divulgado.';

/**
 * Mapeia os meses do contrato para as barras do `rf-monthly-bars`. É só renomear campos: o valor e as datas passam como
 * vieram, sem conta (D-07). O `shared/ui` não conhece o contrato da API (D-03), então o mapeamento fica na feature.
 */
export function toMonthlyBars(months: readonly IndexMonthlyItem[]): MonthlyBar[] {
  return months.map((item) => ({
    month: item.month,
    value: item.variationPercentage,
    partial: item.isPartial,
    from: item.from,
    to: item.effectiveTo,
  }));
}

/**
 * O período que a API usou, nunca o pedido (decisão 4). CDI: "De dd/mm/aaaa a dd/mm/aaaa.", com `from` e `effectiveTo`.
 * Inflação: "De <mês> a <mês>." por extenso, com o mês do primeiro item do mês a mês e o de `effectiveTo`; quando os dois são
 * o mesmo mês, "Em <mês>.".
 */
export function periodText(kind: IndexKind, accumulation: IndexAccumulation, monthly: IndexMonthly): string {
  if (kind === 'Cdi') {
    return `De ${dateOnly.transform(accumulation.from)} a ${dateOnly.transform(accumulation.effectiveTo)}.`;
  }
  const first = monthly.months.length > 0 ? monthly.months[0].month : accumulation.from;
  const start = formatMonth(first, 'long');
  const end = formatMonth(accumulation.effectiveTo, 'long');
  return start === end ? `Em ${end}.` : `De ${start} a ${end}.`;
}

/**
 * O que o número quer dizer (`DESIGN.md` §2, princípio 2). A inflação negativa troca "subiram" por "caíram": comparação
 * de sinal, não conta.
 */
export function meaningText(kind: IndexKind, accumulation: IndexAccumulation): string {
  if (kind === 'Cdi') {
    return 'Um investimento de 100% do CDI aplicado no início e resgatado no fim do período rendeu isso, antes do imposto.';
  }
  return accumulation.accumulatedPercentage < 0
    ? 'É quanto, em média, os preços caíram.'
    : 'É quanto, em média, os preços subiram.';
}

/**
 * A frase do corte (CA-22, texto neutro desde 17/12/2026: não acusa a pessoa, porque nos atalhos quem escolheu a data foi
 * o app), só quando a API usou menos do que foi pedido (`effectiveTo` antes do `to`, comparação da
 * string ISO). Sem corte não há frase (UI-09). Não diz qual dia tem taxa, porque a API não diz.
 */
export function cutText(kind: IndexKind, accumulation: IndexAccumulation): string | null {
  if (accumulation.effectiveTo >= accumulation.to) {
    return null;
  }
  return kind === 'Cdi'
    ? `O Banco Central ainda não publicou o CDI de todos os dias até ${dateOnly.transform(accumulation.to)}.`
    : `A inflação mais recente divulgada pelo IBGE é a de ${formatMonth(accumulation.effectiveTo, 'long')}.`;
}

/** A frase do estado vazio de cada indicador (CA-23). */
export function emptyText(kind: IndexKind): string {
  return kind === 'Cdi'
    ? 'Não há CDI publicado neste período. O CDI só existe em dias úteis e sai no dia útil seguinte.'
    : 'A inflação deste período ainda não saiu. O IBGE divulga a de cada mês no mês seguinte.';
}

/** O anúncio depois de uma troca de período, com o período pedido. */
export function periodAnnouncement(period: IndexPeriod): string {
  return `Valores de ${dateOnly.transform(period.from)} a ${dateOnly.transform(period.to)}.`;
}
