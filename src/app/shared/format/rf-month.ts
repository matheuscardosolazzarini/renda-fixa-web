import { Pipe, PipeTransform } from '@angular/core';

export type MonthForm = 'short' | 'shortWithYear' | 'long' | 'year';

// `aaaa-mm-dd` (data da API) ou `aaaa-mm` (mês de competência). O dia não entra na conta.
const YEAR_MONTH = /^(\d{4})-(\d{2})(?:-\d{2})?$/;

const SHORT_NAMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;
const LONG_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

/**
 * Formata o mês de uma data `aaaa-mm-dd` ou `aaaa-mm` só por texto, sem `Date` nem fuso (D-07), com a tabela fixa dos 12
 * meses em pt-BR. Formas: `short` ("dez"), `shortWithYear` ("dez/2025"), `long` ("dezembro de 2025") e `year`
 * ("2025"). Entrada fora do formato, ou com mês 00 ou 13, devolve texto vazio.
 */
export function formatMonth(value: string | null | undefined, form: MonthForm): string {
  if (value === null || value === undefined) {
    return '';
  }
  const match = YEAR_MONTH.exec(value);
  if (match === null) {
    return '';
  }
  const [, year, monthText] = match;
  const index = Number(monthText) - 1;
  if (index < 0 || index > 11) {
    return '';
  }

  switch (form) {
    case 'short':
      return SHORT_NAMES[index];
    case 'shortWithYear':
      return `${SHORT_NAMES[index]}/${year}`;
    case 'long':
      return `${LONG_NAMES[index]} de ${year}`;
    case 'year':
      return year;
  }
}

/** Pipe `rfMonth` sobre {@link formatMonth}. */
@Pipe({ name: 'rfMonth' })
export class RfMonthPipe implements PipeTransform {
  transform(value: string | null | undefined, form: MonthForm): string {
    return formatMonth(value, form);
  }
}
