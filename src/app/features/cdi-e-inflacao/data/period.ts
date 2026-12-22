import { isLeapYear, parseReferenceDate } from '../../../core/portfolio/reference-date';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';

/**
 * O período da tela de CDI e inflação. `kind` diz como a pessoa o escolheu: os atalhos ("12 meses" e "Este ano") e o
 * período escolhido à mão. As datas são texto `aaaa-mm-dd` e toda conta daqui é sobre a string (D-07, sem `Date`).
 */
export type PeriodKind = 'twelve-months' | 'this-year' | 'custom';

export interface IndexPeriod {
  kind: PeriodKind;
  from: string;
  to: string;
}

/** O que a URL da tela pode trazer (D-09): `?periodo=este-ano`, ou `?de=aaaa-mm-dd&ate=aaaa-mm-dd`. */
export interface PeriodQuery {
  periodo?: string | undefined;
  de?: string | undefined;
  ate?: string | undefined;
}

/** O período lido da URL e se a página deve trocar a URL (`replaceState`) por uma sem os parâmetros inválidos. */
export interface ParsedPeriod {
  period: IndexPeriod;
  normalizeUrl: boolean;
}

/** O que a pessoa digitou em "De" e "Até" no formulário "Escolher datas" (vazio quando não preencheu). */
export interface PeriodDraft {
  from: string;
  to: string;
}

/** A mensagem de cada campo do formulário, ou `null` quando o campo está certo. */
export interface PeriodDraftErrors {
  from: string | null;
  to: string | null;
}

/** O valor do `?periodo=` do atalho "Este ano". "12 meses" é o padrão e não tem parâmetro. */
export const THIS_YEAR_QUERY_VALUE = 'este-ano';

const YEARS_LIMIT = 10;
const FEBRUARY_29 = '02-29';

const dateOnly = new RfDateOnlyPipe();

function isDate(value: string): boolean {
  return parseReferenceDate(value) !== null;
}

function year(date: string): number {
  return Number(date.slice(0, 4));
}

/** O mesmo dia daqui a `years` anos; 29/02 que não existe no ano de chegada vira 28/02 (como o `AddMonths` da API). */
function shiftYears(date: string, years: number): string {
  const target = year(date) + years;
  const monthAndDay = date.slice(5);
  const clamped = monthAndDay === FEBRUARY_29 && !isLeapYear(target) ? '02-28' : monthAndDay;
  return `${String(target).padStart(4, '0')}-${clamped}`;
}

/** O mesmo dia do ano anterior (29/02 vira 28/02). */
export function yearBefore(date: string): string {
  return shiftYears(date, -1);
}

/** O 1º de janeiro do ano da data. */
export function startOfYear(date: string): string {
  return `${date.slice(0, 4)}-01-01`;
}

/**
 * O último dia que ainda cabe em 10 anos a partir da data (120 meses, RN-20): 29/02/2016 vai até 28/02/2026. Um "Até"
 * depois dele passa do limite da API.
 */
export function tenYearsAfter(date: string): string {
  return shiftYears(date, YEARS_LIMIT);
}

/** "12 meses": de hoje menos um ano até hoje. É o período padrão da tela. */
export function twelveMonthsPeriod(today: string): IndexPeriod {
  return { kind: 'twelve-months', from: yearBefore(today), to: today };
}

/** "Este ano": de 1º de janeiro até hoje. Em 1º de janeiro, `from` e `to` são iguais. */
export function thisYearPeriod(today: string): IndexPeriod {
  return { kind: 'this-year', from: startOfYear(today), to: today };
}

/** Período escolhido à mão, com as datas como vieram (já conferidas). */
export function customPeriod(from: string, to: string): IndexPeriod {
  return { kind: 'custom', from, to };
}

/** Duas datas existentes, `to` depois de `from` e em até 10 anos. */
function isAcceptableRange(from: string, to: string): boolean {
  return isDate(from) && isDate(to) && from < to && to <= tenYearsAfter(from);
}

/**
 * Lê o período da URL. Sem parâmetros vale "12 meses". `?periodo=este-ano` vale "Este ano". `?de` e `?ate` valem como
 * período escolhido quando os dois são datas que existem, diferentes, em ordem e dentro de 10 anos (D-07: só a string).
 * Qualquer outra coisa volta para "12 meses" e pede à página para tirar os parâmetros da URL, sem chamar a API com eles.
 * Com `?periodo` junto de `?de` e `?ate` (mesmo válidos) os três saem da URL e vale "12 meses", a regra que a página já
 * aplicava depois de ler a API (QA-W5-B05: agora vale desde a primeira leitura).
 */
export function parsePeriod(query: PeriodQuery, today: string): ParsedPeriod {
  const { periodo, de, ate } = query;
  if (de !== undefined || ate !== undefined) {
    // `?periodo` junto com `?de` e `?ate` é ambíguo: a página tira os três da URL e o período vale "12 meses". Pedir já
    // os 12 meses evita ler à API o período que a URL normalizada descartaria (QA-W5-B05).
    if (de !== undefined && ate !== undefined && periodo === undefined && isAcceptableRange(de, ate)) {
      return { period: customPeriod(de, ate), normalizeUrl: false };
    }
    return { period: twelveMonthsPeriod(today), normalizeUrl: true };
  }
  if (periodo === undefined) {
    return { period: twelveMonthsPeriod(today), normalizeUrl: false };
  }
  if (periodo === THIS_YEAR_QUERY_VALUE) {
    return { period: thisYearPeriod(today), normalizeUrl: false };
  }
  return { period: twelveMonthsPeriod(today), normalizeUrl: true };
}

/** Os parâmetros da URL de um período: nenhum para "12 meses", `periodo` para "Este ano", `de` e `ate` para o escolhido. */
export function periodQuery(period: IndexPeriod): PeriodQuery {
  switch (period.kind) {
    case 'twelve-months':
      return {};
    case 'this-year':
      return { periodo: THIS_YEAR_QUERY_VALUE };
    case 'custom':
      return { de: period.from, ate: period.to };
  }
}

/**
 * Confere o formulário "Escolher datas" antes de chamar a API (D-08). Texto que não é data vale como campo vazio (o
 * campo nativo entrega `''` quando a data está incompleta). Cada mensagem fica no campo a que se refere.
 */
export function validatePeriodDraft(draft: PeriodDraft): PeriodDraftErrors {
  const hasFrom = isDate(draft.from);
  const hasTo = isDate(draft.to);
  const from = hasFrom ? null : 'Escolha a data de início.';
  if (!hasTo) {
    return { from, to: 'Escolha a data final.' };
  }
  if (!hasFrom) {
    return { from, to: null };
  }
  if (draft.to <= draft.from) {
    return { from, to: `Escolha uma data depois de ${dateOnly.transform(draft.from)}.` };
  }
  if (draft.to > tenYearsAfter(draft.from)) {
    return { from, to: 'Escolha um período de até 10 anos.' };
  }
  return { from, to: null };
}
