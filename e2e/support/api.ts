import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { APP_URL } from './servers';

// Apoio dos testes contra a API de verdade (P11, D-13). Tudo passa pelo servidor do app (`APP_URL`), que repassa `/api` e
// `/health` para a API do `e2e/compose.yml`: é o mesmo caminho que o navegador usa. Os tipos abaixo só têm os campos que
// os testes leem (as pastas de testes não importam de `src/app`, D-03); o contrato completo é o `schema.ts`.

export interface Envelope<T> {
  statusCode: number;
  success: boolean;
  message: string | null;
  data: T;
}

export interface Asset {
  id: string;
  name: string;
  issuer: string;
  assetType: string;
  indexType: string;
  rate: number;
  issueDate: string;
  maturityDate: string;
}

export interface PositionProjection {
  positionId: string;
  assetId: string;
  investedAmount: number;
  grossYield: number;
  taxRate: number;
  taxAmount: number;
  netAmount: number;
  iofRate: number;
  iofAmount: number;
  isEstimated: boolean;
  isProjected: boolean;
  referenceDate: string;
  applicationDate: string;
  netYield: number;
  nextTaxRate: number | null;
  nextTaxRateDate: string | null;
  iofFreeDate: string | null;
}

export interface AssetProjection {
  assetId: string;
  totalInvestedAmount: number;
  totalNetAmount: number;
  totalNetYield: number;
  positionCount: number;
  referenceDate: string;
  positions: PositionProjection[];
}

export interface AssetSummary {
  assetId: string;
  positionCount: number;
  totalInvestedAmount: number;
  totalNetAmount: number;
  totalNetYield: number;
}

export interface PortfolioSummary {
  totalInvestedAmount: number;
  totalNetAmount: number;
  totalNetYield: number;
  positionCount: number;
  referenceDate: string;
  isProjected: boolean;
  positions: { projection: PositionProjection; asset: Asset }[];
  byAsset: AssetSummary[];
}

export interface IndexRate {
  indexType: string;
  referenceDate: string;
  value: number;
}

/** Lê o envelope da API e confere que veio com sucesso; o texto da falha diz qual pedido deu errado. */
export async function readData<T>(response: APIResponse): Promise<T> {
  const body = (await response.json()) as Envelope<T>;
  expect(response.status(), `${response.url()} → ${JSON.stringify(body)}`).toBeLessThan(300);
  return body.data;
}

function withDate(path: string, date: string | null): string {
  return date === null ? path : `${path}?referenceDate=${date}`;
}

export async function getAssets(request: APIRequestContext): Promise<Asset[]> {
  return readData<Asset[]>(await request.get(`${APP_URL}/api/Assets`));
}

export async function getSummary(request: APIRequestContext, date: string | null): Promise<PortfolioSummary> {
  return readData<PortfolioSummary>(await request.get(`${APP_URL}${withDate('/api/Portfolio/summary', date)}`));
}

export async function getAssetProjection(
  request: APIRequestContext,
  assetId: string,
  date: string | null,
): Promise<AssetProjection> {
  return readData<AssetProjection>(
    await request.get(`${APP_URL}${withDate(`/api/Assets/${assetId}/projection`, date)}`),
  );
}

export async function getRates(
  request: APIRequestContext,
  indexType: 'Cdi' | 'Ipca',
  from: string,
  to: string,
): Promise<IndexRate[]> {
  return readData<IndexRate[]>(await request.get(`${APP_URL}/api/Indexes/${indexType}?from=${from}&to=${to}`));
}

export async function createAsset(request: APIRequestContext, body: Record<string, unknown>): Promise<Asset> {
  return readData<Asset>(await request.post(`${APP_URL}/api/Assets`, { data: body }));
}

export async function createPosition(request: APIRequestContext, body: Record<string, unknown>): Promise<void> {
  await readData<unknown>(await request.post(`${APP_URL}/api/Positions`, { data: body }));
}

const NBSP = String.fromCodePoint(0xa0);
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const PERCENT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

/** Um valor em reais como a tela mostra (`R$ 1.234,56`), com o espaço sem quebra trocado por espaço comum. */
export function money(amount: number): string {
  return BRL.format(amount).replaceAll(NBSP, ' ');
}

/** Uma alíquota como a tela mostra no modo compacto (`17,5%`, `15%`). */
export function percent(rate: number): string {
  return `${PERCENT.format(rate)}%`;
}

/** `2026-09-01` vira `01/09/2026`, só por texto (sem `Date`). */
export function brDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}
