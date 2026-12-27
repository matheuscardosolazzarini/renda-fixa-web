import type { BrowserContext, Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { apiAs, logIn, type TestAccount } from './api';
import { test as base } from './csp';

// Entrada dos testes contra a API de verdade (W8, P7; D-13). Cada teste entra por conta própria: um `storageState`
// compartilhado quebraria, porque o token de renovação muda a cada uso. As senhas daqui são públicas e só valem numa stack
// descartável.

/** A conta dos dados do ponta a ponta (`api-dados`). Criada no `api-pronta`. */
export const ACCOUNT_A: TestAccount = { email: 'e2e-conta-a@example.com', password: 'rende-e2e-senha-da-conta-a' };
/** A segunda pessoa do mesmo navegador. Criada no `api-pronta`, e nenhum teste grava nela. */
export const ACCOUNT_B: TestAccount = { email: 'e2e-conta-b@example.com', password: 'rende-e2e-senha-da-conta-b' };

/** E-mail e senha novos, para o teste que precisa de uma conta só dele. Não cria nada. */
export function newAccount(label: string): TestAccount {
  return { email: `e2e-${label}-${randomUUID()}@example.com`, password: `rende-${randomUUID()}` };
}

/** Deixa o contexto do navegador dentro da conta: o app retoma a sessão pelo cookie, como numa visita seguinte. */
export async function signInContext(context: BrowserContext, account: TestAccount): Promise<void> {
  await logIn(context.request, account);
}

export async function signIn(page: Page, account: TestAccount): Promise<void> {
  await signInContext(page.context(), account);
}

/**
 * O `test` do Playwright já dentro de uma conta (a A, ou a de `test.use({ account })`): a página entra pelo cookie e o
 * `request` leva o token, cada um com a própria entrada. Com `test.use({ browserSignedIn: false })`, o navegador começa
 * fora, para o teste que entra pelo formulário, e o `request` continua com o token.
 */
export const test = base.extend<{ account: TestAccount; browserSignedIn: boolean }>({
  account: [ACCOUNT_A, { option: true }],
  browserSignedIn: [true, { option: true }],
  context: async ({ context, account, browserSignedIn }, use) => {
    if (browserSignedIn) await signInContext(context, account);
    await use(context);
  },
  request: async ({ account }, use) => {
    const api = await apiAs(account);
    await use(api);
    await api.dispose();
  },
});
