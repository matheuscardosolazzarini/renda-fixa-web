import { expect, request as playwright, type Page, type Request, type Route } from '@playwright/test';
import { apiAs, getAssetProjection, getAssets } from '../support/api';
import {
  expectArrived,
  expectSignedInAs,
  pageHeading,
  settled,
  signInByForm,
  signOutByMenu,
  signUpByForm,
  trackApiRequests,
} from '../support/conta-ui';
import { createEmptyAccount, seedWallet, WALLET_AMOUNT } from '../support/carteira';
import { expectNothingOf, expectShows, watchFor } from '../support/dom-inteiro';
import { APP_URL } from '../support/servers';
import { ACCOUNT_B, newAccount, signIn } from '../support/session';
import { test } from '../support/csp';

// Projeto `conta` (W8, P7; J-04, CA-39, UI-16): duas pessoas no mesmo navegador. Cada conferência de ausência olha o
// documento inteiro, e antes dela o mesmo dado precisa ter aparecido para quem é dono dele.

const EMPTY_DEPOSITS = 'Cadastre um investimento antes de registrar um depósito.';
const WELCOME = 'Comece pelo seu primeiro investimento';

/** Há uma entrada anterior do próprio app no histórico (a primeira do teste, em branco, não conta). */
async function canGoBack(page: Page): Promise<boolean> {
  return page.evaluate(() => (window as unknown as { navigation: { canGoBack: boolean } }).navigation.canGoBack);
}

async function openTab(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('banner').getByRole('link', { name }).click();
  await expectArrived(page);
}

/** Segura o primeiro pedido que casar. `ended` diz quando o navegador o deu por encerrado, respondido ou cancelado. */
async function holdFirst(
  page: Page,
  url: string,
  method = 'GET',
): Promise<{ held: () => Route | undefined; ended: () => 'finished' | 'failed' | undefined }> {
  let held: Route | undefined;
  let outcome: 'finished' | 'failed' | undefined;
  const note = (result: 'finished' | 'failed') => (request: Request) => {
    if (request === held?.request()) outcome = result;
  };
  page.on('requestfinished', note('finished'));
  page.on('requestfailed', note('failed'));
  await page.route(url, async (route) => {
    if (held !== undefined || route.request().method() !== method) return route.fallback();
    held = route;
  });
  return { held: () => held, ended: () => outcome };
}

test('T-406 o que a conta A cadastra não aparece para a conta B, nem pelo "Voltar" nem pelo endereço', async ({
  page,
}) => {
  // Arrange
  test.setTimeout(90_000);
  const accountA = await createEmptyAccount('t406a');
  const accountB = newAccount('t406b');
  const mark = accountA.email.slice(-20, -12);
  const name = `Segredo ${mark}`;
  const issuer = `Emissor ${mark}`;
  const secrets = [name, issuer, WALLET_AMOUNT, accountA.email];
  const pending = trackApiRequests(page);

  // Act: A entra e cadastra um investimento com o primeiro depósito
  await page.goto(`${APP_URL}/entrar`);
  await signInByForm(page, accountA);
  await page.getByRole('link', { name: 'Cadastrar investimento', exact: true }).click();
  await page.getByLabel('Como você quer chamar este investimento').fill(name);
  await page.getByText('CDB', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill(issuer);
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('100');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  await page.getByLabel('Valor, em reais').fill(WALLET_AMOUNT);
  await page.getByLabel('Data do depósito').fill('2025-02-03');
  await page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();

  // Assert: A vê o dado em cada tela em que B vai procurar
  await expect(pageHeading(page)).toHaveText(name);
  const assetId = new URL(page.url()).pathname.split('/').at(-1) ?? '';
  await settled(page, pending);
  await expectShows(page, name, WALLET_AMOUNT);
  // O emissor só aparece no formulário de edição, dentro de um campo.
  await page.getByRole('link', { name: 'Editar', exact: true }).click();
  await expect(pageHeading(page)).toHaveText('Editar investimento');
  await expectShows(page, name, issuer);
  await openTab(page, /^Início$/);
  await expect(pageHeading(page)).toHaveText('Início');
  await expectShows(page, name, WALLET_AMOUNT);
  await openTab(page, /investimentos/i);
  await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
  await expectShows(page, name);
  await openTab(page, /^Depósitos$/);
  await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible();
  await expectShows(page, name, WALLET_AMOUNT);

  // Act: A sai, e B cria a conta no mesmo navegador, sem recarregar
  await signOutByMenu(page);
  await page.getByRole('banner').getByRole('link', { name: 'Criar conta', exact: true }).click();
  const seen = await watchFor(page, secrets);
  await signUpByForm(page, accountB);

  // Assert: a Início de B convida para o primeiro investimento
  await expect(pageHeading(page)).toHaveText(WELCOME);
  await settled(page, pending);
  await expectNothingOf(page, secrets, 'Início de B');

  await openTab(page, /investimentos/i);
  await expect(page.getByText(WELCOME, { exact: true })).toBeVisible();
  await settled(page, pending);
  await expectNothingOf(page, secrets, 'Meus investimentos de B');

  await openTab(page, /^Depósitos$/);
  await expect(page.getByText(EMPTY_DEPOSITS, { exact: true })).toBeVisible();
  await settled(page, pending);
  await expectNothingOf(page, secrets, 'Depósitos de B');

  // Act e Assert: "Voltar" por todo o histórico, que passa pelas telas de A
  let visited = 0;
  while (visited < 20 && (await canGoBack(page))) {
    await page.goBack();
    visited += 1;
    await settled(page, pending);
    await expectNothingOf(page, secrets, `"Voltar" número ${String(visited)}, em ${new URL(page.url()).pathname}`);
  }
  expect(visited, 'o histórico tinha as telas de A para voltar').toBeGreaterThan(3);
  expect(await seen(), 'o que apareceu em algum momento desde a troca').toEqual([]);

  // Act e Assert: pelo endereço do investimento de A, a API responde o mesmo 404 de um que não existe
  for (const [path, title] of [
    [`/investimentos/${assetId}`, 'Investimento não encontrado'],
    [`/investimentos/${assetId}/editar`, 'Investimento não encontrado'],
    [`/depositos/novo?investimento=${assetId}`, 'Registrar depósito'],
  ] as const) {
    await page.goto(`${APP_URL}${path}`);
    await expect(pageHeading(page)).toHaveText(title);
    await settled(page, pending);
    await expectNothingOf(page, secrets, path);
  }
  await expectSignedInAs(page, accountB.email);
});

for (const screen of ['Início', 'Detalhe'] as const) {
  test(`T-407 a resposta atrasada da conta A não aparece depois de B entrar (${screen})`, async ({ page }) => {
    // Arrange: a leitura de A fica no ar
    const wallet = await seedWallet('t407');
    const { id, name } = wallet.asset;
    await signIn(page, wallet.account);
    const [path, url] =
      screen === 'Início'
        ? ['/inicio', '**/api/Portfolio/summary*']
        : [`/investimentos/${id}`, `**/api/Assets/${id}/projection*`];
    const slow = await holdFirst(page, url);
    const pending = trackApiRequests(page);
    await page.goto(`${APP_URL}${path}`);
    await expect.poll(() => slow.held() !== undefined, 'a leitura de A saiu').toBe(true);
    const request = slow.held()?.request();
    if (screen === 'Detalhe') await expectShows(page, name);

    // Act: A sai, B entra na mesma aba, e só então a resposta de A é liberada
    await signOutByMenu(page);
    await signInByForm(page, ACCOUNT_B);
    await expect(pageHeading(page)).toHaveText(WELCOME);
    const seen = await watchFor(page, wallet.secrets);
    // Aqui o pedido já foi cancelado pelo app; liberar não devolve nada a ninguém, e o erro disso é esperado.
    await slow
      .held()
      ?.continue()
      .catch(() => undefined);
    await expect.poll(slow.ended, 'o navegador deu o pedido por encerrado').toBeDefined();
    await settled(page, pending);

    // Assert
    await expect(page).toHaveURL(`${APP_URL}/inicio`);
    await expect(pageHeading(page)).toHaveText(WELCOME);
    await expectNothingOf(page, wallet.secrets, 'Início de B depois da resposta atrasada');
    expect(await seen()).toEqual([]);
    await expectSignedInAs(page, ACCOUNT_B.email);
    expect(slow.ended(), 'o pedido da conta que saiu é cancelado').toBe('failed');

    // A prova de que havia o que mostrar: o mesmo pedido, com o token que ele levou, ainda devolve o dado de A.
    const stale = await playwright.newContext();
    const late = await stale.get(request?.url() ?? '', {
      headers: { authorization: request?.headers()['authorization'] ?? '' },
    });
    expect(late.status()).toBe(200);
    expect(await late.text()).toContain('7654.32');
    await stale.dispose();
  });
}

test('T-408 o depósito da conta A no ar durante a saída não navega nem confirma na conta B', async ({ page }) => {
  // Arrange
  const wallet = await seedWallet('t408');
  const secrets = [...wallet.secrets, '1.111,11'];
  await signIn(page, wallet.account);
  const slow = await holdFirst(page, '**/api/Positions', 'POST');
  const pending = trackApiRequests(page);
  await page.goto(`${APP_URL}/depositos/novo?investimento=${wallet.asset.id}`);
  await page.getByLabel('Valor, em reais').fill('1.111,11');
  await page.getByLabel('Data do depósito').fill('2025-03-03');
  await expectShows(page, wallet.asset.name, '1.111,11');
  await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();
  await expect.poll(() => slow.held() !== undefined, 'o depósito saiu').toBe(true);

  // Act: A sai com o envio no ar, B entra, e a resposta é liberada
  await signOutByMenu(page);
  await expect(page.locator('main rf-notice')).toContainText(
    'Não sabemos se o que você enviou em Registrar depósito foi salvo. Confira em Depósitos antes de registrar de novo.',
  );
  await signInByForm(page, ACCOUNT_B);
  await expect(pageHeading(page)).toHaveText(WELCOME);
  const seen = await watchFor(page, [...secrets, 'Depósito registrado.']);
  await slow
    .held()
    ?.continue()
    .catch(() => undefined);
  await expect.poll(slow.ended, 'o navegador deu o pedido por encerrado').toBeDefined();
  await settled(page, pending);

  // Assert: B continua onde estava, sem confirmação e sem dado de A
  await expect(page).toHaveURL(`${APP_URL}/inicio`);
  await expect(pageHeading(page)).toHaveText(WELCOME);
  await expectNothingOf(page, [...secrets, 'Depósito registrado.'], 'Início de B');
  expect(await seen()).toEqual([]);
  await openTab(page, /^Depósitos$/);
  await expect(page.getByText(EMPTY_DEPOSITS, { exact: true })).toBeVisible();
  await settled(page, pending);
  await expectNothingOf(page, secrets, 'Depósitos de B');
});

test('T-408 o cadastro da conta A no ar durante a saída não manda o depósito nem navega na conta B', async ({
  page,
}) => {
  // Arrange
  const accountA = await createEmptyAccount('t408c');
  const name = `Segredo ${accountA.email.slice(-20, -12)}`;
  await signIn(page, accountA);
  const slow = await holdFirst(page, '**/api/Assets', 'POST');
  let deposits = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/Positions') deposits += 1;
  });
  const pending = trackApiRequests(page);
  await page.goto(`${APP_URL}/investimentos/novo`);
  await page.getByLabel('Como você quer chamar este investimento').fill(name);
  await page.getByText('CDB', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco E2E');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('100');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  await page.getByLabel('Valor, em reais').fill(WALLET_AMOUNT);
  await page.getByLabel('Data do depósito').fill('2025-02-03');
  await expectShows(page, name, WALLET_AMOUNT);
  await page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();
  await expect.poll(() => slow.held() !== undefined, 'o cadastro saiu').toBe(true);

  // Act
  await signOutByMenu(page);
  await signInByForm(page, ACCOUNT_B);
  await expect(pageHeading(page)).toHaveText(WELCOME);
  const secrets = [name, WALLET_AMOUNT, accountA.email, 'Investimento cadastrado'];
  const seen = await watchFor(page, secrets);
  await slow
    .held()
    ?.continue()
    .catch(() => undefined);
  await expect.poll(slow.ended, 'o navegador deu o pedido por encerrado').toBeDefined();
  await settled(page, pending);

  // Assert
  await expect(page).toHaveURL(`${APP_URL}/inicio`);
  await expectNothingOf(page, secrets, 'Início de B');
  expect(await seen()).toEqual([]);
  expect(deposits, 'o depósito de A não sai depois da troca').toBe(0);
  const apiB = await apiAs(ACCOUNT_B);
  expect(await getAssets(apiB), 'nada foi gravado na conta B').toEqual([]);
  await apiB.dispose();
});

test('T-416 "Voltar" e "Avançar" depois de sair não mostram dado nenhum', async ({ page }) => {
  // Arrange: A passa por todas as telas da conta, e em cada uma o dado aparece
  const wallet = await seedWallet('t416');
  const { id, name, issuer } = wallet.asset;
  const api = await apiAs(wallet.account);
  expect((await getAssetProjection(api, id, null)).positionCount).toBe(1);
  await api.dispose();
  await signIn(page, wallet.account);
  const pending = trackApiRequests(page);
  await page.goto(`${APP_URL}/inicio`);
  await expectShows(page, name, WALLET_AMOUNT);
  await page.getByRole('link', { name, exact: true }).click();
  await expect(pageHeading(page)).toHaveText(name);
  await expectShows(page, name, WALLET_AMOUNT);
  await page.getByRole('link', { name: 'Editar', exact: true }).click();
  await expect(pageHeading(page)).toHaveText('Editar investimento');
  await expectShows(page, name, issuer);
  await openTab(page, /^Depósitos$/);
  await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible();
  await openTab(page, /investimentos/i);
  await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
  await settled(page, pending);

  // Act
  await signOutByMenu(page);
  await settled(page, pending);
  await expectNothingOf(page, wallet.secrets, 'a entrada depois da saída');
  const seen = await watchFor(page, wallet.secrets);

  // Assert: cada entrada do histórico, para trás
  let visited = 0;
  while (visited < 20 && (await canGoBack(page))) {
    await page.goBack();
    visited += 1;
    await expect(pageHeading(page)).toHaveText('Entre na sua conta');
    await settled(page, pending);
    await expectNothingOf(page, wallet.secrets, `"Voltar" número ${String(visited)}`);
  }
  expect(visited, 'o histórico tinha as telas de A para voltar').toBeGreaterThan(2);

  // E para a frente
  for (let step = 1; step <= visited; step += 1) {
    await page.goForward();
    await expect(pageHeading(page)).toHaveText('Entre na sua conta');
    await settled(page, pending);
    await expectNothingOf(page, wallet.secrets, `"Avançar" número ${String(step)}`);
  }
  expect(await seen()).toEqual([]);

  // E de um documento novo, voltando para o anterior
  await page.goto(`${APP_URL}/sobre-o-projeto`);
  await page.goBack();
  await expect(pageHeading(page)).toHaveText('Entre na sua conta');
  await settled(page, pending);
  await expectNothingOf(page, wallet.secrets, '"Voltar" de um documento novo');
});
