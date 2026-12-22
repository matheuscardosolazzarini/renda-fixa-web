import { expect, type APIRequestContext } from '@playwright/test';
import type { Envelope } from './api';
import { APP_URL } from './servers';

// Apoio da W5 (CDI e inflação), contra a API de verdade. Os valores esperados dos testes vêm daqui, pedidos à API no
// mesmo período que a tela usa; nada é escrito à mão (D-13). Só os campos que os testes leem (`e2e/` não importa de
// `src/app`, D-03). As funções de texto abaixo são independentes das do app: se o app errar um nome de mês, o teste vê.

export type IndexType = 'Cdi' | 'Ipca';

export interface IndexAccumulated {
  indexType: string;
  from: string;
  to: string;
  effectiveTo: string;
  accumulatedPercentage: number;
}

export interface IndexMonth {
  month: string;
  from: string;
  effectiveTo: string;
  variationPercentage: number;
  isPartial: boolean;
}

export interface IndexMonthly {
  indexType: string;
  from: string;
  to: string;
  effectiveTo: string | null;
  months: IndexMonth[];
}

export interface IndexReading<T> {
  status: number;
  message: string | null;
  data: T | null;
}

async function read<T>(request: APIRequestContext, path: string): Promise<IndexReading<T>> {
  const response = await request.get(`${APP_URL}${path}`);
  const body = (await response.json()) as Envelope<T | null>;
  return { status: response.status(), message: body.message, data: body.data };
}

/** `/accumulated` do período, com o status (o 400 de "sem cotação" é parte do contrato, não uma falha do teste). */
export function readAccumulated(
  request: APIRequestContext,
  type: IndexType,
  from: string,
  to: string,
): Promise<IndexReading<IndexAccumulated>> {
  return read<IndexAccumulated>(request, `/api/Indexes/${type}/accumulated?from=${from}&to=${to}`);
}

/** `/monthly` do período. */
export function readMonthly(
  request: APIRequestContext,
  type: IndexType,
  from: string,
  to: string,
): Promise<IndexReading<IndexMonthly>> {
  return read<IndexMonthly>(request, `/api/Indexes/${type}/monthly?from=${from}&to=${to}`);
}

/** O acumulado de um período que tem cotação; falha dizendo o pedido se a API não devolver 200. */
export async function getAccumulated(
  request: APIRequestContext,
  type: IndexType,
  from: string,
  to: string,
): Promise<IndexAccumulated> {
  const { status, message, data } = await readAccumulated(request, type, from, to);
  expect(status, `${type} /accumulated ${from} a ${to}: ${String(message)}`).toBe(200);
  if (data === null) {
    throw new Error(`${type} /accumulated ${from} a ${to} veio sem dados.`);
  }
  return data;
}

/** O mês a mês de um período que tem cotação; falha dizendo o pedido se a API não devolver 200. */
export async function getMonthly(
  request: APIRequestContext,
  type: IndexType,
  from: string,
  to: string,
): Promise<IndexMonthly> {
  const { status, message, data } = await readMonthly(request, type, from, to);
  expect(status, `${type} /monthly ${from} a ${to}: ${String(message)}`).toBe(200);
  if (data === null) {
    throw new Error(`${type} /monthly ${from} a ${to} veio sem dados.`);
  }
  return data;
}

/** Hoje em São Paulo, `aaaa-mm-dd`, como a tela conta (o `timezoneId` do Playwright é o mesmo). */
export function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

/** O mesmo dia do ano anterior; 29/02 vira 28/02. Só texto. */
export function yearBefore(date: string): string {
  const year = Number(date.slice(0, 4)) - 1;
  const monthAndDay = date.slice(5);
  return `${String(year)}-${monthAndDay === '02-29' ? '02-28' : monthAndDay}`;
}

/** O 1º de janeiro do ano da data. */
export function startOfYear(date: string): string {
  return `${date.slice(0, 4)}-01-01`;
}

/** O ano da data, como número. */
export function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}

const NBSP = String.fromCodePoint(0xa0);
const TWO_DECIMALS = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Um percentual da API como a tela mostra (duas casas, pt-BR): `14.095084` vira `14,10%`. */
export function percentTwo(value: number): string {
  return `${TWO_DECIMALS.format(value).replaceAll(NBSP, ' ')}%`;
}

const SHORT_MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const LONG_MONTHS = [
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
];

/** `2025-12-01` vira `dez/2025`. */
export function monthShort(date: string): string {
  return `${SHORT_MONTHS[Number(date.slice(5, 7)) - 1]}/${date.slice(0, 4)}`;
}

/** `2025-12-01` vira `dezembro de 2025`. */
export function monthLong(date: string): string {
  return `${LONG_MONTHS[Number(date.slice(5, 7)) - 1]} de ${date.slice(0, 4)}`;
}
