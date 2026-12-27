import { request as playwright } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { apiAs, createAsset, createPosition, register, type Asset, type TestAccount } from './api';
import { newAccount } from './session';

// Uma conta só do teste, com uma carteira que não se confunde com nenhuma outra: o nome, o emissor e o valor do depósito
// são os dados que não podem aparecer em outra conta.

export const WALLET_AMOUNT = '7.654,32';

export interface Wallet {
  account: TestAccount;
  asset: Asset;
  /** O nome, o emissor, o valor do depósito e o e-mail. */
  secrets: string[];
}

export async function createEmptyAccount(label: string): Promise<TestAccount> {
  const account = newAccount(label);
  const anonymous = await playwright.newContext();
  await register(anonymous, account);
  await anonymous.dispose();
  return account;
}

export async function seedWallet(label: string): Promise<Wallet> {
  const account = await createEmptyAccount(label);
  const api = await apiAs(account);
  const mark = randomUUID().slice(0, 8);
  const asset = await createAsset(api, {
    name: `Segredo ${mark}`,
    issuer: `Emissor ${mark}`,
    assetType: 'Cdb',
    indexType: 'Cdi',
    rate: 100,
    issueDate: '2025-01-02',
    maturityDate: '2035-01-02',
  });
  await createPosition(api, { assetId: asset.id, investedAmount: 7654.32, applicationDate: '2025-02-03' });
  await api.dispose();
  return { account, asset, secrets: [asset.name, asset.issuer, WALLET_AMOUNT, account.email] };
}
