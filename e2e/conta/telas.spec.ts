import { expect, request as playwright, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { register, type TestAccount } from '../support/api';
import { expectNoViolations } from '../support/axe';
import {
  accountButton,
  hideAmountsSwitch,
  expectSignedInAs,
  pageHeading,
  passwordField,
  signInByForm,
  signOutButton,
  signOutByMenu,
} from '../support/conta-ui';
import { createEmptyAccount } from '../support/carteira';
import { useBrowserFont200 } from '../support/fonte';
import { tabTo } from '../support/navegacao';
import { expectNoHorizontalScrollAtAllWidths } from '../support/rolagem';
import { APP_URL } from '../support/servers';
import { ACCOUNT_A, newAccount, signIn } from '../support/session';
import { test } from '../support/csp';

// Projeto `conta` (W8, P7): acessibilidade, teclado, largura e o que fica no navegador, nas telas de conta e no painel
// "Conta", contra o login de verdade.

const WRONG_PASSWORD =
  'E-mail ou senha incorretos. Depois de várias tentativas seguidas, a entrada fica bloqueada por alguns minutos.';
const EMAIL_TAKEN = 'Já existe uma conta com este e-mail. Entre com a sua senha.';

/** Um e-mail que não existe: várias senhas erradas numa conta de verdade a bloqueariam. */
const UNKNOWN: TestAccount = { email: 'ninguem@example.com', password: 'uma senha que ninguem tem' };

async function checkBothWidths(page: Page): Promise<void> {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoViolations(page);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

/** `/entrar` com os dois erros de campo, e depois com o aviso do 401. */
async function showSignInErrors(page: Page, check: () => Promise<void>): Promise<void> {
  await page.goto(`${APP_URL}/entrar`);
  await expect(pageHeading(page)).toHaveText('Entre na sua conta');
  await tabTo(page, page.getByRole('button', { name: 'Entrar', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Digite o seu e-mail.')).toBeVisible();
  await expect(page.getByText('Digite a sua senha.')).toBeVisible();
  await expect(page.getByLabel('E-mail')).toBeFocused();
  await check();

  await page.keyboard.type(UNKNOWN.email);
  await page.keyboard.press('Tab');
  await expect(passwordField(page)).toBeFocused();
  await page.keyboard.type(UNKNOWN.password);
  await page.keyboard.press('Enter');
  const alert = page.getByRole('alert').filter({ hasText: WRONG_PASSWORD });
  await expect(alert).toBeVisible();
  await check();
}

/** `/criar-conta` com a senha curta, e depois com o e-mail que já tem conta. */
async function showSignUpErrors(page: Page, check: () => Promise<void>): Promise<void> {
  await page.goto(`${APP_URL}/criar-conta`);
  await expect(pageHeading(page)).toHaveText('Crie sua conta');
  await tabTo(page, page.getByLabel('E-mail'));
  await page.keyboard.type(ACCOUNT_A.email);
  await page.keyboard.press('Tab');
  await page.keyboard.type('curta');
  await page.keyboard.press('Enter');
  await expect(page.getByText('A senha precisa ter pelo menos 15 caracteres.')).toBeVisible();
  await expect(passwordField(page)).toBeFocused();
  await check();

  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('uma senha longa o bastante para passar');
  await page.keyboard.press('Enter');
  await expect(page.getByText(EMAIL_TAKEN)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Entrar com este e-mail' })).toBeVisible();
  await expect(page.getByLabel('E-mail')).toBeFocused();
  await check();
}

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe(`tema ${colorScheme}`, () => {
    test.use({ colorScheme, viewport: { width: 1280, height: 900 } });

    test(`T-417 entrar e criar conta pelo teclado, sem violação do axe com os erros à vista (${colorScheme})`, async ({
      page,
    }) => {
      // Arrange
      test.setTimeout(60_000);

      // Act e Assert
      await showSignInErrors(page, () => checkBothWidths(page));
      await showSignUpErrors(page, () => checkBothWidths(page));
    });

    test(`T-417 o painel "Conta" pelo teclado, sem violação do axe (${colorScheme})`, async ({ page }) => {
      // Arrange
      await signIn(page, await createEmptyAccount('t417'));
      await page.goto(`${APP_URL}/inicio`);
      await expect(pageHeading(page)).toHaveText('Comece pelo seu primeiro investimento');

      // Act
      await tabTo(page, accountButton(page));
      await page.keyboard.press('Enter');

      // Assert
      await expect(accountButton(page)).toHaveAttribute('aria-expanded', 'true');
      await checkBothWidths(page);
      await page.keyboard.press('Tab');
      await expect(hideAmountsSwitch(page)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(signOutButton(page)).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(accountButton(page)).toBeFocused();

      // Act: sair só com o teclado
      await page.keyboard.press('Enter');
      await expect(signOutButton(page)).toBeVisible();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(signOutButton(page)).toBeFocused();
      await page.keyboard.press('Enter');

      // Assert
      await expect(pageHeading(page)).toHaveText('Entre na sua conta');
      await expect(pageHeading(page)).toBeFocused();
      await expect(page.locator('main rf-notice')).toContainText('Você saiu da sua conta.');
      await checkBothWidths(page);
    });
  });
}

/** Um e-mail que não cabe numa linha do painel. */
async function createLongEmailAccount(): Promise<TestAccount> {
  const account = {
    email: `um-nome-muito-comprido.pessoa-${randomUUID().slice(0, 8)}@um-dominio-tambem-muito-comprido.example.com`,
    password: newAccount('t418').password,
  };
  const anonymous = await playwright.newContext();
  await register(anonymous, account);
  await anonymous.dispose();
  return account;
}

for (const font of [100, 200] as const) {
  test(`T-418 sem rolagem horizontal de 360 a 1440 px nas telas de conta e no painel, com a fonte em ${String(font)}%`, async ({
    page,
  }) => {
    // Arrange
    test.setTimeout(90_000);
    const account = await createLongEmailAccount();
    const resize = async (context: string): Promise<void> => {
      if (font === 200) await useBrowserFont200(page);
      await expectNoHorizontalScrollAtAllWidths(page, context);
      await page.setViewportSize({ width: 1280, height: 900 });
    };

    // Act e Assert: as duas telas, com os erros
    await showSignInErrors(page, () => resize('/entrar com erros'));
    await showSignUpErrors(page, () => resize('/criar-conta com erros'));

    // O painel, com um e-mail longo
    await page.goto(`${APP_URL}/entrar`);
    await signInByForm(page, account);
    await expect(pageHeading(page)).toHaveText('Comece pelo seu primeiro investimento');
    await accountButton(page).click();
    await expect(page.getByRole('banner').getByText(account.email, { exact: true })).toBeVisible();
    await resize('o painel "Conta"');
    // Nas larguras em que "Conta" desce para uma linha própria, o painel não pode sair pela esquerda.
    for (const width of [360, 340, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(async () => (await page.locator('#rf-account-panel').boundingBox())?.x, {
          message: `borda esquerda do painel "Conta" em ${String(width)} px`,
        })
        .toBeGreaterThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1280, height: 900 });

    // E a entrada com o aviso de saída
    await signOutButton(page).click();
    await expect(page.locator('main rf-notice')).toContainText('Você saiu da sua conta.');
    await resize('/entrar depois de sair');
  });
}

test('T-419 depois de entrar, os três armazenamentos ficam vazios e o script não lê o cookie', async ({
  context,
  page,
}) => {
  // Arrange
  const account = await createEmptyAccount('t419');
  await page.goto(`${APP_URL}/entrar`);
  const entered = page.waitForResponse('**/api/auth/login');

  // Act: entrar, cadastrar (a confirmação passa pelo `history.state`) e mudar de tela
  await signInByForm(page, account);
  const { data } = (await (await entered).json()) as { data: { accessToken: string } };
  await page.getByRole('link', { name: 'Cadastrar investimento', exact: true }).click();
  await page.getByLabel('Como você quer chamar este investimento').fill('Guardado em lugar nenhum');
  await page.getByText('CDB', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco E2E');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('100');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  await page.getByRole('checkbox', { name: 'Registrar também o primeiro depósito' }).uncheck();
  await page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();
  await expect(pageHeading(page)).toHaveText('Guardado em lugar nenhum');

  // Assert: nada em localStorage, sessionStorage ou IndexedDB
  const stored = await page.evaluate(async () => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
    indexed: (await indexedDB.databases()).map((database) => database.name),
  }));
  expect(stored).toEqual({ local: [], session: [], indexed: [] });

  // O token de acesso não está no histórico, no endereço nem no documento. A comparação não o escreve no relatório.
  const exposed = await page.evaluate(
    (token) =>
      [JSON.stringify(history.state), location.href, document.documentElement.outerHTML].some((text) =>
        text.includes(token),
      ),
    data.accessToken,
  );
  expect(data.accessToken.length).toBeGreaterThan(100);
  expect(exposed).toBe(false);

  // O cookie existe, e é o `HttpOnly` que o esconde: o endereço aberto abaixo está no caminho dele
  const cookies = await context.cookies();
  expect(
    cookies.map(({ name, path, httpOnly, secure, sameSite }) => ({ name, path, httpOnly, secure, sameSite })),
  ).toEqual([{ name: '__Secure-rende-refresh', path: '/api/auth', httpOnly: true, secure: true, sameSite: 'Strict' }]);
  expect(await page.evaluate(() => document.cookie)).toBe('');
  const underCookiePath = await context.newPage();
  await underCookiePath.goto(`${APP_URL}/api/auth/nada`);
  expect(await underCookiePath.evaluate(() => document.cookie)).toBe('');
  await underCookiePath.close();

  await expectSignedInAs(page, account.email);
  await signOutByMenu(page);
  expect(await context.cookies()).toEqual([]);
});
