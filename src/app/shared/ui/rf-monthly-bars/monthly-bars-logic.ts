import { RfDateOnlyPipe } from '../../format/rf-date-only.pipe';
import { formatMonth } from '../../format/rf-month';

/** Até este número de meses o gráfico mostra rótulo de valor (em colunas ou em barras horizontais). */
export const MAX_LABELED_MONTHS = 24;

/**
 * `columns`: colunas com valor, mês curto e ano. `rows`: um mês por linha, o mês à esquerda, a barra no meio e o valor à
 * direita. `stacked`: um mês em duas linhas, o mês e o valor na de cima e a barra, na largura toda, na de baixo (quando
 * a barra ao lado do mês e do valor ficaria estreita demais). `dense`: colunas sem rótulo de valor, só com o ano no eixo.
 */
export type MonthlyLayoutKind = 'columns' | 'rows' | 'stacked' | 'dense';

export interface LayoutInput {
  /** Largura do componente, em px. Zero (ainda sem medida) cai para a contagem de meses. */
  width: number;
  /** Quantos meses a lista tem. */
  count: number;
  /** Largura do rótulo de valor mais largo, na fonte atual. */
  valueWidth: number;
  /** Largura do rótulo do mês curto ("dez"), na fonte atual. */
  monthWidth: number;
  /** Largura do rótulo do ano ("2026"), na fonte atual. */
  yearWidth: number;
  /** Espaço mínimo entre rótulos vizinhos. */
  gap: number;
  /** Posição (índice do mês) do primeiro mês de cada ano da lista. */
  yearStarts: readonly number[];
}

export interface MonthlyLayout {
  kind: MonthlyLayoutKind;
  /** De quantos em quantos anos o eixo mostra o rótulo (1 mostra todos). Só importa em `dense`. */
  yearStep: number;
}

/**
 * A barra das linhas fica ao lado do mês e do valor só se tiver pelo menos esta quantidade de rótulos de valor de largura:
 * menos que isso quase não se enxerga (QA-W5-B08, com a fonte em 200% sobravam 41 px). Em múltiplos do valor, para crescer
 * com a fonte.
 */
const MIN_ROW_BAR_IN_VALUES = 2;

/** Só medidas de tela. Nenhuma conta de dinheiro (D-07). */
function labelRoom(input: LayoutInput): number {
  return Math.max(input.valueWidth, input.monthWidth, input.yearWidth) + input.gap;
}

/** Os anos de passo `step`, a partir do primeiro, cujo rótulo cabe antes da borda direita. */
export function visibleYearStarts(input: LayoutInput, step: number): number[] {
  const column = input.count > 0 ? input.width / input.count : 0;
  const kept = input.yearStarts.filter((_start, index) => index % step === 0);
  if (input.width <= 0) {
    return kept;
  }
  return kept.filter((start) => start * column + input.yearWidth <= input.width);
}

function yearStepFor(input: LayoutInput): number {
  if (input.width <= 0 || input.yearStarts.length < 2) {
    return 1;
  }
  const column = input.width / input.count;
  const needed = input.yearWidth + input.gap;
  for (let step = 1; step < input.yearStarts.length; step += 1) {
    const shown = visibleYearStarts(input, step);
    const spaced = shown.every((start, index) => index === 0 || (start - shown[index - 1]) * column >= needed);
    if (spaced) {
      return step;
    }
  }
  return input.yearStarts.length;
}

/**
 * Escolhe o leiaute pela largura que o gráfico tem e pela largura do rótulo mais largo na fonte atual, nunca pela
 * contagem de meses sozinha (a contagem só decide acima de {@link MAX_LABELED_MONTHS} e quando ainda não há medida).
 * Colunas com rótulos quando cada coluna comporta o rótulo mais largo e o espaço entre vizinhos; senão, barras
 * horizontais, empilhadas quando a barra ao lado do mês e do valor ficaria estreita (QA-W5-B08); acima de 24 meses,
 * colunas sem rótulo de valor, e o passo dos anos é o menor em que os rótulos do eixo não se tocam.
 */
export function chooseLayout(input: LayoutInput): MonthlyLayout {
  if (input.count > MAX_LABELED_MONTHS) {
    return { kind: 'dense', yearStep: yearStepFor(input) };
  }
  if (input.width <= 0 || input.count === 0) {
    return { kind: 'columns', yearStep: 1 };
  }
  const column = input.width / input.count;
  if (column >= labelRoom(input)) {
    return { kind: 'columns', yearStep: 1 };
  }
  return { kind: rowBarWidth(input) >= MIN_ROW_BAR_IN_VALUES * input.valueWidth ? 'rows' : 'stacked', yearStep: 1 };
}

/** A largura que sobra para a barra numa linha: a do gráfico menos o mês com ano, o valor e as três folgas. */
function rowBarWidth(input: LayoutInput): number {
  return input.width - (input.monthWidth + input.yearWidth) - input.valueWidth - 3 * input.gap;
}

/** O índice do primeiro mês de cada ano, lendo o ano da string do mês (`aaaa-mm-dd` ou `aaaa-mm`). */
export function yearStartsOf(months: readonly string[]): number[] {
  const starts: number[] = [];
  let previous = '';
  months.forEach((month, index) => {
    const year = formatMonth(month, 'year');
    if (year !== previous) {
      starts.push(index);
      previous = year;
    }
  });
  return starts;
}

export interface BarScale {
  /** Amplitude do eixo em múltiplos da altura útil: 1 sem valor negativo, até 2. Zero quando todos são zero. */
  span: number;
  /**
   * Onde fica a linha de base, em % do eixo medido de cima para baixo (colunas): 100 sem valor negativo, 0 só com negativos.
   * Nas barras horizontais a linha fica a `100 - base` da esquerda.
   */
  base: number;
  /** O tamanho de cada barra, em % do eixo. */
  sizes: readonly number[];
}

const PRECISION = 1e4;

/** Arredonda para o desenho (4 casas): evita `50.00000000000001%` nos atributos. */
export function round(value: number): number {
  return Math.round(value * PRECISION) / PRECISION;
}

/**
 * Geometria do gráfico (decisão 9, exceção de geometria da D-07): o tamanho de cada barra é o valor sobre a amplitude que
 * os valores ocupam, e o maior valor absoluto ocupa a altura útil inteira. A barra negativa desce da linha de base. Só
 * posiciona retângulos e nunca vira texto nem `aria-label`. Valor que não é número finito conta como zero.
 *
 * Com todos os valores zero o total é zero: nenhuma divisão acontece, as barras têm tamanho zero e `span` é zero.
 */
export function scaleBars(values: readonly number[]): BarScale {
  const finite = values.map((value) => (Number.isFinite(value) ? value : 0));
  const up = Math.max(0, ...finite);
  const down = Math.max(0, ...finite.map((value) => -value));
  const total = up + down;
  const largest = Math.max(up, down);
  if (total === 0) {
    return { span: 0, base: 100, sizes: finite.map(() => 0) };
  }
  return {
    span: total / largest,
    base: (up / total) * 100,
    sizes: finite.map((value) => (Math.abs(value) / total) * 100),
  };
}

export interface PartialInput {
  month: string;
  from: string;
  to: string;
}

const dateOnly = new RfDateOnlyPipe();

/** Primeiro dia do mês seguinte, por texto: dezembro de 2026 vira `2027-01-01`. */
function nextMonthStart(month: string): string {
  const match = /^(\d{4})-(\d{2})/.exec(month);
  if (match === null) {
    return '';
  }
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  const nextYear = monthNumber === 12 ? year + 1 : year;
  const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;
  return `${String(nextYear)}-${String(nextMonth).padStart(2, '0')}-01`;
}

/**
 * O pedaço do mês que a API contou, só comparando strings `aaaa-mm-dd`: "a partir de 15/12/2025" (começa depois do dia 1
 * e vai até o fim do mês), "até 15/12/2026" (começa no dia 1 e termina antes do mês seguinte) ou "de 14/12/2026 a
 * 15/12/2026" (os dois). Sem corte nenhum devolve texto vazio. O `to` é o fim exclusivo da API.
 */
export function describePartialMonth(bar: PartialInput): string {
  const monthStart = `${bar.month.slice(0, 7)}-01`;
  const cutStart = bar.from > monthStart;
  const cutEnd = bar.to < nextMonthStart(bar.month);
  if (cutStart && cutEnd) {
    return `de ${dateOnly.transform(bar.from)} a ${dateOnly.transform(bar.to)}`;
  }
  if (cutStart) {
    return `a partir de ${dateOnly.transform(bar.from)}`;
  }
  if (cutEnd) {
    return `até ${dateOnly.transform(bar.to)}`;
  }
  return '';
}
