import { expect, type Locator, type Page, type Request } from '@playwright/test';
import type { TestAccount } from './api';

// O que os testes de conta fazem na tela (W8, P7), sempre por papel e nome acessível.

export function pageHeading(page: Page): Locator {
  return page.getByRole('heading', { level: 1 });
}

/** O botão "Conta" do cabeçalho: só existe para quem está dentro. */
export function accountButton(page: Page): Locator {
  return page.getByRole('banner').getByRole('button', { name: 'Conta', exact: true });
}

export function signOutButton(page: Page): Locator {
  return page.getByRole('banner').getByRole('button', { name: 'Sair', exact: true });
}

/** O interruptor "Esconder valores", com o painel "Conta" aberto. */
export function hideAmountsSwitch(page: Page): Locator {
  return page.getByRole('banner').getByRole('switch', { name: 'Esconder valores' });
}

/** Abre o painel, troca "Esconder valores" e o fecha, com o foco de volta em "Conta". */
export async function setAmountsHidden(page: Page, hidden: boolean): Promise<void> {
  await accountButton(page).click();
  await hideAmountsSwitch(page).setChecked(hidden);
  await page.keyboard.press('Escape');
  await expect(accountButton(page)).toHaveAttribute('aria-expanded', 'false');
}

/**
 * A tela nova recebeu o foco no título (R2). Antes disso, abrir o painel "Conta" não vale: o foco que chega ao título o
 * fecha.
 */
export async function expectArrived(page: Page): Promise<void> {
  await expect(pageHeading(page)).toBeFocused();
}

export function passwordField(page: Page): Locator {
  return page.getByLabel('Senha', { exact: true });
}

/** Preenche e envia o formulário de `/entrar`, onde a página já está, e espera a tela de destino. */
export async function signInByForm(page: Page, account: TestAccount): Promise<void> {
  await expect(pageHeading(page)).toHaveText('Entre na sua conta');
  await page.getByLabel('E-mail').fill(account.email);
  await passwordField(page).fill(account.password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).not.toHaveURL(/\/entrar(\?|$)/);
  await expectArrived(page);
}

/** Preenche e envia o formulário de `/criar-conta`, onde a página já está, e espera a tela de destino. */
export async function signUpByForm(page: Page, account: TestAccount): Promise<void> {
  await expect(pageHeading(page)).toHaveText('Crie sua conta');
  await page.getByLabel('E-mail').fill(account.email);
  await passwordField(page).fill(account.password);
  await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
  await expect(page).not.toHaveURL(/\/criar-conta(\?|$)/);
  await expectArrived(page);
}

/** "Conta" e "Sair": termina em `/entrar`. */
export async function signOutByMenu(page: Page): Promise<void> {
  await accountButton(page).click();
  await signOutButton(page).click();
  await expect(pageHeading(page)).toHaveText('Entre na sua conta');
}

/** A aba está dentro, e na conta deste e-mail: o painel "Conta" o mostra, e o teste o fecha. */
export async function expectSignedInAs(page: Page, email: string): Promise<void> {
  await accountButton(page).click();
  await expect(page.getByRole('banner').getByText(email, { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(accountButton(page)).toHaveAttribute('aria-expanded', 'false');
}

/**
 * Os pedidos ao app (`/api`) ainda no ar. Precisa ser chamado antes de a página carregar o que se quer esperar.
 */
export function trackApiRequests(page: Page): () => number {
  const pending = new Set<Request>();
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) pending.add(request);
  });
  page.on('requestfinished', (request) => pending.delete(request));
  page.on('requestfailed', (request) => pending.delete(request));
  return () => pending.size;
}

/** A tela assentou: nenhum pedido no ar, nenhum esqueleto e o quadro seguinte já desenhado. */
export async function settled(page: Page, pendingRequests: () => number): Promise<void> {
  await expect(page.locator('main h1')).toBeVisible();
  await expect.poll(pendingRequests, 'pedidos ainda no ar').toBe(0);
  await expect(page.locator('rf-skeleton')).toHaveCount(0);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            resolve();
          }),
        ),
      ),
  );
}
