import { isLeapYear } from '../../../core/portfolio/reference-date';
import type { AssetProjection } from './investment.models';

/**
 * Quantas datas o Detalhe pede à API para o gráfico da projeção (sem contar o vencimento, que a página já lê). Com o
 * vencimento e a data de hoje (que também a página já lê) o gráfico chega a 16 pontos.
 */
export const MAX_POINT_SLOTS = 14;

/** Depósitos depois do mais antigo que ganham véspera e dia no gráfico; os outros ficam só na tabela de depósitos. */
export const MAX_FOLLOWING_DEPOSITS = 5;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = 12;
const PERCENT = 100;

/** Um depósito como o gráfico o lê: a data em que entrou e o valor depositado, como a API devolveu. */
export interface DepositInput {
  date: string;
  amount: number;
}

/** Os depósitos de um mesmo dia (cada valor como veio da API, sem somar). */
export interface DepositDay {
  date: string;
  amounts: number[];
}

/**
 * O que o gráfico vai pedir: as datas a ler (`slots`, da mais antiga à mais nova, sem repetição e sem o vencimento) e a
 * lista dos dias de depósito, para marcá-los e para a tabela. O eixo vai de `first` a `maturity`.
 */
export interface ChartPlan {
  first: string;
  maturity: string;
  slots: string[];
  deposits: DepositDay[];
}

/** Um ponto do gráfico: o `totalNetAmount` da API na data, e se a API o chamou de projetado ou de estimado. */
export interface ProjectionPoint {
  date: string;
  netAmount: number;
  projected: boolean;
  estimated: boolean;
}

/** Um ponto com a posição de desenho: `x` e `y` em porcentagem da área do gráfico, `y` crescendo para baixo. */
export interface PlacedPoint extends ProjectionPoint {
  x: number;
  y: number;
}

function parse(date: string): readonly [number, number, number] | null {
  const match = DATE_ONLY.exec(date);
  return match === null ? null : [Number(match[1]), Number(match[2]), Number(match[3])];
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function format(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** O dia anterior, pela string: troca de mês, de ano e 29/02 sem `Date` (D-07). Texto fora do formato volta como veio. */
export function dayBefore(date: string): string {
  const parts = parse(date);
  if (parts === null) {
    return date;
  }
  const [year, month, day] = parts;
  if (day > 1) {
    return format(year, month, day - 1);
  }
  if (month > 1) {
    return format(year, month - 1, daysInMonth(year, month - 1));
  }
  return format(year - 1, MONTHS, daysInMonth(year - 1, MONTHS));
}

/** Os dias desde 1970-01-01 de uma data do calendário gregoriano, só com inteiros (algoritmo de dias civis). */
function civilDays(year: number, month: number, day: number): number {
  const shifted = month <= 2 ? year - 1 : year;
  const era = Math.floor(shifted / 400);
  const yearOfEra = shifted - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

/**
 * Os dias civis de `from` até `to`, em aritmética inteira sobre os números das strings: nenhum `Date`, nenhum fuso,
 * nenhum horário de verão (D-07). Só serve para posicionar pontos no desenho (decisão 9 da W5). Texto fora do formato
 * conta como zero.
 */
export function daysBetween(from: string, to: string): number {
  const start = parse(from);
  const end = parse(to);
  if (start === null || end === null) {
    return 0;
  }
  return civilDays(...end) - civilDays(...start);
}

/** Os depósitos agrupados por dia, do mais antigo ao mais novo, mantendo a ordem de chegada dentro do dia. */
function groupByDay(deposits: readonly DepositInput[]): DepositDay[] {
  const days = new Map<string, number[]>();
  for (const deposit of deposits) {
    days.set(deposit.date, [...(days.get(deposit.date) ?? []), deposit.amount]);
  }
  return [...days.keys()].sort().map((date) => ({ date, amounts: days.get(date) ?? [] }));
}

/** Até `count` itens a intervalos iguais por índice, sempre com o último. */
function pickWithLast<T>(items: readonly T[], count: number): T[] {
  if (items.length <= count) {
    return [...items];
  }
  return Array.from({ length: count }, (_, index) => items[Math.floor(((index + 1) * items.length) / count) - 1]);
}

/** Até `count` itens a intervalos iguais por índice, no meio da lista (nem o primeiro nem o último, quando sobram). */
function pickInner<T>(items: readonly T[], count: number): T[] {
  if (items.length <= count) {
    return [...items];
  }
  return Array.from({ length: count }, (_, index) => items[Math.floor(((index + 1) * items.length) / (count + 1))]);
}

/** O dia 1 de cada mês depois de `first` e antes de `maturity`, em ordem. */
function monthStarts(first: string, maturity: string): string[] {
  const parts = parse(first);
  if (parts === null) {
    return [];
  }
  let [year, month] = parts;
  const starts: string[] = [];
  for (;;) {
    month += 1;
    if (month > MONTHS) {
      month = 1;
      year += 1;
    }
    const start = format(year, month, 1);
    if (start >= maturity) {
      return starts;
    }
    starts.push(start);
  }
}

/**
 * As datas do gráfico, a partir dos depósitos que a projeção do vencimento mostra (D-04: as datas não dependem do `?data=`):
 *
 * - o depósito mais antigo;
 * - até 5 depósitos seguintes, escolhidos por índice a intervalos iguais e sempre com o mais recente, cada um com a
 *   véspera e o dia, para a subida do depósito ficar vertical e não parecer rendimento;
 * - o que sobra até 14 datas vai para o dia 1 de meses entre o primeiro depósito e o vencimento, por índice a
 *   intervalos iguais;
 * - datas repetidas contam uma vez, e o vencimento não entra (a página já o lê).
 *
 * `null` quando não há depósito até o vencimento, ou quando o primeiro já é do dia do vencimento (o eixo não teria
 * extensão). Nenhum valor financeiro sai daqui: só datas.
 */
export function planChartDates(maturityDate: string, deposits: readonly DepositInput[]): ChartPlan | null {
  const days = groupByDay(deposits.filter((deposit) => deposit.date <= maturityDate));
  if (days.length === 0 || days[0].date >= maturityDate) {
    return null;
  }
  const first = days[0].date;
  const dates = new Set<string>([first]);
  for (const date of pickWithLast(
    days.slice(1).map((day) => day.date),
    MAX_FOLLOWING_DEPOSITS,
  )) {
    dates.add(dayBefore(date));
    dates.add(date);
  }
  dates.delete(maturityDate);
  const room = MAX_POINT_SLOTS - dates.size;
  if (room > 0) {
    const months = monthStarts(first, maturityDate).filter((start) => !dates.has(start));
    for (const start of pickInner(months, room)) {
      dates.add(start);
    }
  }
  return { first, maturity: maturityDate, slots: [...dates].sort(), deposits: days };
}

/** O ponto de uma projeção lida na data: o valor líquido da API e as flags da API (nunca a data decide). */
export function pointOf(date: string, projection: AssetProjection): ProjectionPoint {
  const positions = projection.positions ?? [];
  return {
    date,
    netAmount: projection.totalNetAmount,
    projected: positions.some((position) => position.isProjected),
    estimated: positions.some((position) => position.isEstimated),
  };
}

/**
 * Põe o ponto de "hoje" (a data usada pela projeção da página) entre os pontos, quando ele cai dentro do eixo: do
 * primeiro depósito até antes do vencimento. Data que já é um ponto conta uma vez, com o valor de hoje.
 */
export function withToday(points: readonly ProjectionPoint[], today: ProjectionPoint | null): ProjectionPoint[] {
  const first = points.at(0);
  const last = points.at(-1);
  if (
    today === null ||
    first === undefined ||
    last === undefined ||
    today.date < first.date ||
    today.date >= last.date
  ) {
    return [...points];
  }
  const without = points.filter((point) => point.date !== today.date);
  return [...without, today].sort((a, b) => (a.date < b.date ? -1 : 1));
}

function round(value: number): number {
  return Math.round(value * PERCENT) / PERCENT;
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Onde desenhar cada ponto (decisão 9 da W5, só geometria): `x` é a distância em dias civis até o primeiro depósito
 * sobre a distância total; `y` vai do maior valor (0, em cima) ao menor (100, embaixo), e com todos iguais fica no meio.
 * O resultado só posiciona marcadores e segmentos: nunca vira texto nem `aria-label`.
 *
 * Com `coarseHeights` (valores escondidos, UI-19) a altura sai com uma casa: até 16 alturas na mesma escala, com duas casas
 * cada, denunciariam a diferença entre o maior e o menor valor. A posição horizontal vem das datas e não muda.
 */
export function placePoints(
  points: readonly ProjectionPoint[],
  first: string,
  last: string,
  coarseHeights = false,
): PlacedPoint[] {
  const total = daysBetween(first, last);
  const amounts = points.map((point) => point.netAmount);
  const low = Math.min(...amounts);
  const high = Math.max(...amounts);
  const height = coarseHeights ? roundToTenth : round;
  return points.map((point) => ({
    ...point,
    x: total === 0 ? 0 : round((daysBetween(first, point.date) * PERCENT) / total),
    y: high === low ? PERCENT / 2 : height(PERCENT - ((point.netAmount - low) * PERCENT) / (high - low)),
  }));
}
