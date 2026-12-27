import { expect, request as playwright } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { accountButton, pageHeading, passwordField, signOutButton } from '../support/conta-ui';
import { seedWallet } from '../support/carteira';
import { refuseTokenOnce } from '../support/falhas';
import { APP_URL } from '../support/servers';
import { signIn } from '../support/session';
import { test } from '../support/csp';

// Projeto `conta-login-parado` (W8, P7; CA-34, CA-35, CA-38): o contêiner do login é parado e religado. Roda sozinho e
// por último, e só mexe no projeto do Compose do ponta a ponta, que o `scripts/e2e-api.mjs` informa.

const TEST_PROJECT = /^rende-e2e(-rnf05)?$/;
const UNCONFIRMED = 'Não conseguimos conferir a sua entrada agora. Se você já tem conta, seus dados continuam salvos.';

/** `stop` ou `start` do serviço `auth`, sem recriar o contêiner: a chave de assinatura continua a mesma. */
function auth(action: 'stop' | 'start'): void {
  const project = process.env['RENDE_COMPOSE_PROJECT'] ?? '';
  if (!TEST_PROJECT.test(project)) {
    throw new Error(
      `T-415 precisa de RENDE_COMPOSE_PROJECT do ponta a ponta (veio "${project}"): rode npm run e2e:api.`,
    );
  }
  const root = dirname(test.info().config.configFile ?? '');
  const files = ['compose.yml', 'compose.sgs.yml'].flatMap((file) => ['-f', join(root, 'e2e', file)]);
  execFileSync('docker', ['compose', '--project-directory', root, ...files, '-p', project, action, 'auth'], {
    cwd: root,
    stdio: 'pipe',
  });
}

/** O login responde de novo: um `logout` sem cookie, que não mexe na sessão de ninguém. */
async function waitForAuth(): Promise<void> {
  const anonymous = await playwright.newContext();
  await expect
    .poll(
      () =>
        anonymous.post(`${APP_URL}/api/auth/logout`).then(
          (response) => response.status(),
          () => 0,
        ),
      { timeout: 60_000, message: 'o login não voltou' },
    )
    .toBe(204);
  await anonymous.dispose();
}

test('T-415 com o login parado, quem está dentro continua com o token que tem; quem abre vê "Tentar de novo"', async ({
  context,
  page,
}) => {
  // Arrange
  test.setTimeout(150_000);
  const wallet = await seedWallet('t415');
  const { name } = wallet.asset;
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/inicio`);
  await expect(page.getByRole('link', { name, exact: true })).toBeVisible();

  try {
    auth('stop');

    // Act e Assert: a API continua aceitando o token que a aba já tem
    await page
      .getByRole('banner')
      .getByRole('link', { name: /^Depósitos$/ })
      .click();
    await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible();
    await expect(accountButton(page)).toBeVisible();

    // Um pedido que precisa renovar mostra o erro, e a pessoa continua dentro (CA-35)
    await refuseTokenOnce(page, '**/api/Assets/*/projection*');
    await page
      .getByRole('banner')
      .getByRole('link', { name: /^Início$/ })
      .click();
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('alert')).toContainText(
      'Não conseguimos confirmar o seu acesso agora. Espere um pouco e tente de novo.',
      { timeout: 25_000 },
    );
    await expect(page).toHaveURL(`${APP_URL}/investimentos/${wallet.asset.id}`);
    await expect(accountButton(page)).toBeVisible();

    // Sair sem o login não diz que saiu (CA-38)
    await accountButton(page).click();
    await signOutButton(page).click();
    await expect(page.getByRole('banner').getByRole('alert')).toContainText(
      'Não conseguimos confirmar a saída. Considere que a sua conta continua aberta neste navegador e tente de novo.',
      { timeout: 25_000 },
    );
    await page.keyboard.press('Escape');

    // Act: abrir uma tela protegida e a entrada, sem o login (CA-34)
    const protectedTab = await context.newPage();
    await protectedTab.goto(`${APP_URL}/investimentos`);
    const entryTab = await context.newPage();
    await entryTab.goto(`${APP_URL}/entrar`);

    // Assert: o endereço fica, e o formulário não aparece
    for (const [tab, path] of [
      [protectedTab, '/investimentos'],
      [entryTab, '/entrar'],
    ] as const) {
      await expect(pageHeading(tab)).toHaveText('Não deu para abrir agora', { timeout: 25_000 });
      await expect(tab.getByRole('alert')).toContainText(UNCONFIRMED);
      await expect(tab.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
      await expect(tab).toHaveURL(`${APP_URL}${path}`);
      await expect(passwordField(tab)).toHaveCount(0);
    }

    // Act: o login volta
    auth('start');
    await waitForAuth();
    await protectedTab.getByRole('button', { name: 'Tentar de novo' }).click();

    // Assert: a tela pedida, com o foco no título
    await expect(pageHeading(protectedTab)).toHaveText('Meus investimentos');
    await expect(pageHeading(protectedTab)).toBeFocused();
    await expect(protectedTab.getByRole('link', { name, exact: true })).toBeVisible();

    // Quem tinha aberto a entrada já está dentro, e vai para o app
    await entryTab.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(entryTab).toHaveURL(`${APP_URL}/inicio`);

    // E a primeira aba nunca saiu
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(pageHeading(page)).toHaveText(name);
  } finally {
    auth('start');
    await waitForAuth();
  }
});
