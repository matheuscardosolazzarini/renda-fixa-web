import { expect, request as playwright, type APIRequestContext, type APIResponse } from '@playwright/test';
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

/** Uma conta de teste, sempre de uma stack descartável. */
export interface TestAccount {
  email: string;
  password: string;
}

/** Cria a conta pelo servidor do app. A mensagem da falha não leva o corpo, que pode ter token. */
export async function register(request: APIRequestContext, account: TestAccount): Promise<void> {
  const response = await request.post(`${APP_URL}/api/auth/register`, { data: account });
  expect(response.status(), 'criar a conta de teste').toBe(201);
}

/**
 * Entra pela API e devolve o token de acesso. O cookie de renovação fica no contexto do pedido: com o `request` de um
 * contexto do navegador, é o navegador que passa a estar dentro.
 */
export async function logIn(request: APIRequestContext, account: TestAccount): Promise<string> {
  const response = await request.post(`${APP_URL}/api/auth/login`, { data: account });
  expect(response.status(), 'entrar com a conta de teste').toBe(200);
  const { data } = (await response.json()) as Envelope<{ accessToken: string }>;
  return data.accessToken;
}

/**
 * Um cliente da API já com o token da conta. Faz a própria entrada, separada da do navegador: o token de renovação muda a
 * cada uso, e dividir o cookie derrubaria a sessão de um dos dois. Quem chama encerra com `dispose()`.
 */
export async function apiAs(account: TestAccount): Promise<APIRequestContext> {
  const anonymous = await playwright.newContext();
  const token = await logIn(anonymous, account);
  await anonymous.dispose();
  return playwright.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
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
