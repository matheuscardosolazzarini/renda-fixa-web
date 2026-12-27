import { expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { rawRequest } from './raw-http';

// Uma conta nova para os testes da imagem (W8, P2): a API só entrega a carteira com token. A stack é descartável, o banco
// do login começa vazio e a senha é sorteada a cada conta.

/** E-mail novo e senha sorteada, a cada chamada. */
function newAccount(): { email: string; password: string } {
  return { email: `imagem-${randomUUID()}@example.com`, password: `rende-${randomUUID()}` };
}

/** Cria a conta pelo Nginx e devolve o cabeçalho com o token dela. */
export async function newAccountHeaders(): Promise<{ Authorization: string }> {
  const response = await rawRequest({
    method: 'POST',
    path: '/api/auth/register',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newAccount()),
  });
  expect(response.status, `criar a conta de teste → ${String(response.status)}`).toBe(201);
  const { data } = JSON.parse(response.body) as { data: { accessToken: string } };
  return { Authorization: `Bearer ${data.accessToken}` };
}

/** Cria a conta por um pedido da própria página: o cookie da sessão fica no navegador dela, que já está no app. */
export async function createAccountInPage(page: Page): Promise<void> {
  const status = await page.evaluate(async (account) => {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(account),
    });
    return response.status;
  }, newAccount());
  expect(status, `criar a conta de teste → ${String(status)}`).toBe(201);
}
