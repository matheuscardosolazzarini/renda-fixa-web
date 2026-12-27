import { expect, type Page } from '@playwright/test';
import {
  accountButton,
  expectArrived,
  expectSignedInAs,
  pageHeading,
  signInByForm,
  signOutByMenu,
  signUpByForm,
} from '../support/conta-ui';
import { seedWallet } from '../support/carteira';
import { refuseTokenOnce } from '../support/falhas';
import { APP_URL } from '../support/servers';
import { newAccount } from '../support/session';
import { test } from '../support/csp';

// Projetos `conta` e `conta-firefox` (W8, P7): criar conta, entrar, recarregar, sair e renovar, nos dois endereços em que o
// login funciona sem HTTPS (RNF-07).

declare global {
  interface Window {
    rendeSawEntry?: boolean;
  }
}

/** Marca, em cada documento carregado, se a tela de entrar ou de criar conta chegou a ser desenhada. */
async function watchForEntryScreen(page: Page): Promise<() => Promise<boolean>> {
  await page.addInitScript(() => {
    window.rendeSawEntry = false;
    new MutationObserver(() => {
      const title = document.querySelector('main h1')?.textContent ?? '';
      if (/Entre na sua conta|Crie sua conta/.test(title) || document.querySelector('input[type="password"]')) {
        window.rendeSawEntry = true;
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  return () => page.evaluate(() => window.rendeSawEntry === true);
}

test('T-405 criar conta, recarregar, sair e entrar de novo, sem a tela de entrada aparecer numa recarga', async ({
  page,
}) => {
  // Arrange
  const account = newAccount('t405');
  const sawEntry = await watchForEntryScreen(page);

  // Act: criar a conta
  await page.goto(`${APP_URL}/criar-conta`);
  await signUpByForm(page, account);

  // Assert: entra direto e vê a Início vazia (CA-27)
  await expect(page).toHaveURL(`${APP_URL}/inicio`);
  await expect(pageHeading(page)).toHaveText('Comece pelo seu primeiro investimento');
  await expectSignedInAs(page, account.email);

  // Act: recarregar
  await page.reload();

  // Assert: continua dentro, e a tela de entrada não apareceu em nenhum momento (CA-33)
  await expect(pageHeading(page)).toHaveText('Comece pelo seu primeiro investimento');
  await expect(accountButton(page)).toBeVisible();
  expect(await sawEntry()).toBe(false);

  // Act: sair
  await signOutByMenu(page);

  // Assert: a entrada diz que saiu, e a mesma vigia enxerga a tela quando ela existe
  await expect(page).toHaveURL(`${APP_URL}/entrar`);
  await expect(page.locator('main rf-notice')).toContainText('Você saiu da sua conta.');
  expect(await sawEntry()).toBe(true);

  // Act: recarregar fora e pedir a Início
  await page.reload();
  await expect(pageHeading(page)).toHaveText('Entre na sua conta');

  // Assert: a saída apagou o cookie, e o aviso não sobrevive à recarga
  await expect(page.locator('main rf-notice')).toHaveCount(0);
  await page.goto(`${APP_URL}/inicio`);
  await expect(page).toHaveURL(`${APP_URL}/entrar?voltar=%2Finicio`);

  // Act: entrar
  await signInByForm(page, account);
  await expect(page).toHaveURL(`${APP_URL}/inicio`);
  await page.reload();

  // Assert
  await expect(pageHeading(page)).toHaveText('Comece pelo seu primeiro investimento');
  await expectSignedInAs(page, account.email);
  expect(await sawEntry()).toBe(false);
});

for (const host of ['localhost', '127.0.0.1']) {
  test(`T-420 entrar e renovar em http://${host}`, async ({ page }) => {
    // Arrange
    const url = new URL(APP_URL);
    url.hostname = host;
    const origin = url.origin;
    const { account, asset } = await seedWallet('t420');
    const renewals: number[] = [];
    page.on('response', (response) => {
      if (new URL(response.url()).pathname === '/api/auth/refresh') renewals.push(response.status());
    });
    await page.goto(`${origin}/entrar`);
    await signInByForm(page, account);
    await expect(page).toHaveURL(`${origin}/inicio`);
    renewals.length = 0;

    // Act: a renovação do cookie, na recarga
    await page.reload();

    // Assert: o navegador guardou o cookie `Secure` neste endereço e o mandou de volta
    const link = page.getByRole('link', { name: asset.name, exact: true });
    await expect(link).toBeVisible();
    await expect(accountButton(page)).toBeVisible();
    expect(renewals).toEqual([200]);
    const cookies = await page.context().cookies(`${origin}/api/auth/refresh`);
    expect(cookies.map(({ name, domain }) => ({ name, domain }))).toEqual([
      { name: '__Secure-rende-refresh', domain: host },
    ]);

    // Act: a renovação que um 401 da API pede, com o app já aberto
    await refuseTokenOnce(page, '**/api/Assets/*/projection*');
    await link.click();

    // Assert: o Detalhe aparece, depois de renovar
    await expect(page.getByRole('table', { name: 'Seus depósitos' })).toBeVisible();
    await expectArrived(page);
    await expectSignedInAs(page, account.email);
    expect(renewals).toEqual([200, 200]);
  });
}
