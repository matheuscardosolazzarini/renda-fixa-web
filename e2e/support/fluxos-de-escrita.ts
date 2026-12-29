import type { APIRequestContext, Page, Response } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { createAsset, getAssetProjection, getAssets, type Asset } from './api';
import { W4_DEPOSIT_DATE } from './e2e-data';
import { investmentData, investmentsListData } from './proxima-tela';
import { APP_URL } from './servers';

// Os cinco fluxos que gravam, pela tela: registro de depósito, cadastro com e sem depósito, edição e exclusão. Cada teste
// usa um investimento só dele.

export const NEW_ASSET = {
  issuer: 'Banco E2E',
  assetType: 'Cdb',
  indexType: 'Cdi',
  rate: 100,
  issueDate: '2025-01-02',
  maturityDate: '2035-01-02',
};

export const uniqueName = (label: string): string => `E2E-Gravado ${label} ${randomUUID().slice(0, 8)}`;

export async function assetsNamed(request: APIRequestContext, name: string): Promise<Asset[]> {
  return (await getAssets(request)).filter((asset) => asset.name === name);
}

export async function depositsOf(request: APIRequestContext, asset: Asset): Promise<number> {
  return (await getAssetProjection(request, asset.id, null)).positionCount;
}

export async function fillDeposit(page: Page, asset: Asset): Promise<void> {
  await page.goto(`${APP_URL}/depositos/novo?investimento=${asset.id}`);
  await fillDepositHere(page);
}

/** O formulário já está aberto; com `assetId`, também escolhe o investimento. */
export async function fillDepositHere(page: Page, assetId?: string): Promise<void> {
  if (assetId !== undefined) await page.getByLabel('Investimento', { exact: true }).selectOption(assetId);
  await page.getByLabel('Valor, em reais').fill('10,00');
  await page.getByLabel('Data do depósito').fill(W4_DEPOSIT_DATE);
}

export async function sendDeposit(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Registrar depósito' }).click();
}

export interface Flow {
  name: string;
  /** Deixa a tela pronta para o último clique e devolve o nome do investimento. */
  prepare: (page: Page, request: APIRequestContext) => Promise<string>;
  send: (page: Page) => Promise<void>;
  arrived: (page: Page) => Promise<Response>;
  writes: string[];
  /** Quantos investimentos com esse nome a API tem no fim, e com quantos depósitos cada um. */
  deposits: number[];
  arrival: (name: string) => { title: string; confirmation: string };
  notice: { title: string; message: string };
}

export async function fillInvestment(page: Page, withDeposit: boolean): Promise<string> {
  await page.goto(`${APP_URL}/investimentos/novo`);
  return fillInvestmentHere(page, withDeposit);
}

/** O formulário já está aberto. */
export async function fillInvestmentHere(page: Page, withDeposit: boolean): Promise<string> {
  const name = uniqueName('cadastro');
  await page.getByLabel('Como você quer chamar este investimento').fill(name);
  await page.getByText('CDB', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco E2E');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('100');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  if (withDeposit) {
    await page.getByLabel('Valor, em reais').fill('10,00');
    await page.getByLabel('Data do depósito').fill(W4_DEPOSIT_DATE);
  } else {
    await page.getByRole('checkbox').uncheck();
  }
  return name;
}

export const sendInvestment = (page: Page): Promise<void> =>
  page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();

const INVESTMENT_SAVED = {
  title: 'Investimento salvo',
  message: 'O investimento foi salvo, mas não conseguimos abrir a próxima tela.',
};

export const FLOWS: Flow[] = [
  {
    name: 'cadastro sem depósito',
    prepare: (page) => fillInvestment(page, false),
    send: sendInvestment,
    arrived: investmentData,
    writes: ['POST Assets'],
    deposits: [0],
    arrival: (name) => ({ title: name, confirmation: 'Investimento cadastrado.' }),
    notice: INVESTMENT_SAVED,
  },
  {
    name: 'cadastro com depósito',
    prepare: (page) => fillInvestment(page, true),
    send: sendInvestment,
    arrived: investmentData,
    writes: ['POST Assets', 'POST Positions'],
    deposits: [1],
    arrival: (name) => ({ title: name, confirmation: 'Investimento cadastrado com o primeiro depósito.' }),
    notice: INVESTMENT_SAVED,
  },
  {
    name: 'edição',
    prepare: async (page, request) => {
      const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('edição') });
      const name = `${asset.name} mudado`;
      await page.goto(`${APP_URL}/investimentos/${asset.id}/editar`);
      await page.getByLabel('Como você quer chamar este investimento').fill(name);
      return name;
    },
    send: (page) => page.getByRole('button', { name: 'Salvar alterações' }).click(),
    arrived: investmentData,
    writes: ['PUT Assets'],
    deposits: [0],
    arrival: (name) => ({ title: name, confirmation: 'Alterações salvas.' }),
    notice: INVESTMENT_SAVED,
  },
  {
    name: 'exclusão',
    prepare: async (page, request) => {
      const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('exclusão') });
      await page.goto(`${APP_URL}/investimentos/${asset.id}/editar`);
      await page.getByRole('button', { name: 'Excluir investimento' }).click();
      return asset.name;
    },
    send: (page) => page.getByRole('alertdialog').getByRole('button', { name: 'Excluir investimento' }).click(),
    arrived: investmentsListData,
    writes: ['DELETE Assets'],
    deposits: [],
    arrival: (name) => ({ title: 'Meus investimentos', confirmation: `O investimento ${name} foi excluído.` }),
    notice: {
      title: 'Investimento excluído',
      message: 'O investimento foi excluído, mas não conseguimos abrir a próxima tela.',
    },
  },
];
