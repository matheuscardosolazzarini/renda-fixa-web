import { expect, type BrowserContext, type Page, type Route } from '@playwright/test';
import {
  accountButton,
  expectArrived,
  expectSignedInAs,
  pageHeading,
  settled,
  signInByForm,
  signOutByMenu,
  trackApiRequests,
} from '../support/conta-ui';
import { seedWallet, WALLET_AMOUNT, type Wallet } from '../support/carteira';
import { expectNothingOf, expectShows, watchFor } from '../support/dom-inteiro';
import { APP_URL } from '../support/servers';
import { ACCOUNT_B, signIn } from '../support/session';
import { test } from '../support/csp';

// Projeto `conta` (W8, P7; CA-37, CA-39, D-18): a mesma conta, ou contas diferentes, em mais de uma aba. As abas são
// páginas do mesmo contexto: dividem o cookie, a trava do navegador e o canal.

const EMPTY_DEPOSITS = 'Cadastre um investimento antes de registrar um depósito.';
const WELCOME = 'Comece pelo seu primeiro investimento';

/** Outra aba do mesmo navegador, já no endereço pedido. */
async function openTabAt(context: BrowserContext, path: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`${APP_URL}${path}`);
  return page;
}

/** As respostas da renovação desta aba. */
function renewalsOf(page: Page): number[] {
  const statuses: number[] = [];
  page.on('response', (response) => {
    if (new URL(response.url()).pathname === '/api/auth/refresh') statuses.push(response.status());
  });
  return statuses;
}

/**
 * Troca de conta: sem o cookie, uma aba nova abre a entrada e entra como B. A aba que estava em A fica com o token dela
 * na memória, até receber o aviso. Sair por ela seria "saiu", e não troca.
 */
async function signInAsBInNewTab(context: BrowserContext): Promise<Page> {
  await context.clearCookies();
  const tab = await openTabAt(context, '/entrar');
  await signInByForm(tab, ACCOUNT_B);
  await expect(pageHeading(tab)).toHaveText(WELCOME);
  return tab;
}

test('T-409 duas abas renovam ao mesmo tempo, e as duas continuam dentro', async ({ context, page }) => {
  // Arrange
  const wallet = await seedWallet('t409');
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/sobre-o-projeto`);
  const other = await openTabAt(context, '/sobre-o-projeto');
  const tabs = [page, other];
  const held: Route[] = [];
  const statuses: number[][] = [];
  for (const tab of tabs) {
    await expect(accountButton(tab)).toBeVisible();
    statuses.push(renewalsOf(tab));
    let first = true;
    await tab.route('**/api/Portfolio/summary*', async (route) => {
      if (!first) return route.fallback();
      first = false;
      held.push(route);
    });
    await tab
      .getByRole('banner')
      .getByRole('link', { name: /^Início$/ })
      .click();
  }
  await expect.poll(() => held.length, 'as duas abas pediram a carteira').toBe(2);

  // Act: a API recusa os dois pedidos no mesmo instante, e as duas abas vão renovar juntas
  await Promise.all(
    held.map((route) =>
      route.continue({ headers: { ...route.request().headers(), authorization: 'Bearer token-invalido' } }),
    ),
  );

  // Assert: cada uma renovou uma vez, na sua vez, e mostra a carteira
  for (const tab of tabs) {
    await expect(tab.getByRole('link', { name: wallet.asset.name, exact: true })).toBeVisible();
    await expect(accountButton(tab)).toBeVisible();
  }
  expect(statuses).toEqual([[200], [200]]);

  // Act: e as duas recarregam ao mesmo tempo, três vezes
  for (let round = 0; round < 3; round += 1) {
    await Promise.all(tabs.map((tab) => tab.reload()));
    for (const tab of tabs) {
      await expect(tab.getByRole('link', { name: wallet.asset.name, exact: true })).toBeVisible();
    }
  }

  // Assert: ninguém recebeu 401; o 409 de quem chegou junto é seguido de um 200
  for (const [index, tab] of tabs.entries()) {
    expect(statuses[index]?.filter((status) => status !== 200 && status !== 409)).toEqual([]);
    expect(statuses[index]?.at(-1)).toBe(200);
    await expect(tab).toHaveURL(`${APP_URL}/inicio`);
    await expectSignedInAs(tab, wallet.account.email);
  }
});

test('T-410 sair numa aba tira as outras e esvazia o conteúdo', async ({ context, page }) => {
  // Arrange: três abas na conta, com o dado à vista, e uma numa tela pública
  const wallet = await seedWallet('t410');
  const { id, name } = wallet.asset;
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/inicio`);
  const detail = await openTabAt(context, `/investimentos/${id}`);
  const deposits = await openTabAt(context, '/depositos');
  const about = await openTabAt(context, '/sobre-o-projeto');
  await expectShows(page, name, WALLET_AMOUNT);
  await expect(pageHeading(detail)).toHaveText(name);
  await expectShows(detail, name, WALLET_AMOUNT);
  await expect(deposits.getByRole('row').filter({ hasText: name })).toBeVisible();
  await expectShows(deposits, name, WALLET_AMOUNT);
  await expect(accountButton(about)).toBeVisible();
  const others = [detail, deposits];
  const pending = [trackApiRequests(detail), trackApiRequests(deposits)];

  // Act
  await signOutByMenu(page);

  // Assert: as telas da conta vão para a entrada, sem nada dela
  for (const [index, tab] of others.entries()) {
    await expect(pageHeading(tab)).toHaveText('Entre na sua conta');
    await expect(tab.locator('main rf-notice')).toContainText('Você saiu da sua conta.');
    await settled(tab, pending[index] ?? (() => 0));
    await expectNothingOf(tab, wallet.secrets, `a aba ${String(index + 2)} depois da saída`);
  }
  // A pública fica onde está, agora para quem está fora
  await expect(about).toHaveURL(`${APP_URL}/sobre-o-projeto`);
  await expect(about.getByRole('banner').getByRole('link', { name: 'Entrar', exact: true })).toBeVisible();
  await expect(accountButton(about)).toHaveCount(0);
  await expectNothingOf(about, wallet.secrets, 'a tela pública');
});

/** A aba que mostra o investimento de A, com o nome no conteúdo e no título. */
async function openDetailOfA(page: Page, wallet: Wallet): Promise<void> {
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/investimentos/${wallet.asset.id}`);
  await expect(pageHeading(page)).toHaveText(wallet.asset.name);
  await expectShows(page, wallet.asset.name, WALLET_AMOUNT);
  await expect(page).toHaveTitle(new RegExp(wallet.asset.name));
}

test('T-411 entrar com B numa aba troca a outra, que mostrava A, e a primeira continua em B', async ({
  context,
  page,
}) => {
  // Arrange
  const wallet = await seedWallet('t411');
  await openDetailOfA(page, wallet);
  const pending = trackApiRequests(page);

  // Act
  const tabB = await signInAsBInNewTab(context);

  // Assert: a aba de A passa a B, na Início, e diz
  await expect(page).toHaveURL(`${APP_URL}/inicio`);
  await expect(page.locator('main rf-notice')).toContainText(
    `Você entrou com outra conta em outra aba. Esta aba agora mostra a conta ${ACCOUNT_B.email}.`,
  );
  await expect(pageHeading(page)).toHaveText(WELCOME);
  await expect(pageHeading(page)).toBeFocused();
  await settled(page, pending);
  await expectNothingOf(page, wallet.secrets, 'a aba que mostrava A');
  await expectSignedInAs(page, ACCOUNT_B.email);

  // E a aba em que B entrou não é derrubada pela troca na outra
  await tabB
    .getByRole('banner')
    .getByRole('link', { name: /^Depósitos$/ })
    .click();
  await expectArrived(tabB);
  await expect(tabB.getByText(EMPTY_DEPOSITS, { exact: true })).toBeVisible();
  await expectSignedInAs(tabB, ACCOUNT_B.email);
  await tabB.reload();
  await expect(tabB.getByText(EMPTY_DEPOSITS, { exact: true })).toBeVisible();
  await expectSignedInAs(tabB, ACCOUNT_B.email);
  await expectNothingOf(tabB, wallet.secrets, 'a aba de B');
});

test('T-411 com a renovação da outra aba em 429, nada de A fica à vista', async ({ context, page }) => {
  // Arrange
  const wallet = await seedWallet('t411r');
  await openDetailOfA(page, wallet);
  let refused = 0;
  await page.route('**/api/auth/refresh', (route) => {
    refused += 1;
    return route.fulfill({
      status: 429,
      headers: { 'Retry-After': '60' },
      json: { statusCode: 429, success: false, message: 'Muitas tentativas.', data: null, fields: [] },
    });
  });
  const pending = trackApiRequests(page);

  // Act
  const tabB = await signInAsBInNewTab(context);

  // Assert: a aba não sabe de quem é a sessão, e não mostra nada
  await expect(pageHeading(page)).toHaveText('Não deu para abrir agora');
  const seen = await watchFor(page, wallet.secrets);
  await settled(page, pending);
  await expectNothingOf(page, wallet.secrets, 'a aba que mostrava A, com a renovação recusada');
  await expect(page).not.toHaveTitle(new RegExp(wallet.asset.name));
  await expect(accountButton(page)).toHaveCount(0);
  expect(refused).toBe(1);
  expect(await seen()).toEqual([]);

  // E B continua na aba dela
  await tabB
    .getByRole('banner')
    .getByRole('link', { name: /^Depósitos$/ })
    .click();
  await expectArrived(tabB);
  await expect(tabB.getByText(EMPTY_DEPOSITS, { exact: true })).toBeVisible();
  await expectSignedInAs(tabB, ACCOUNT_B.email);
});

test('T-412 recarregar no meio da renovação, 6 vezes, mantém a sessão', async ({ context, page }) => {
  // Arrange
  const wallet = await seedWallet('t412');
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/inicio`);
  await expect(page.getByRole('link', { name: wallet.asset.name, exact: true })).toBeVisible();
  const statuses = renewalsOf(page);
  const before = (await context.cookies())[0]?.value;
  const answered = new Set<unknown>();
  page.on('response', (response) => answered.add(response.request()));
  const isRenewal = (url: string): boolean => new URL(url).pathname === '/api/auth/refresh';

  // Act: cada recarga interrompe a renovação que a anterior começou
  let interrupted = 0;
  let inFlight: unknown;
  for (let round = 0; round <= 6; round += 1) {
    const renewal = page.waitForRequest((request) => isRenewal(request.url()));
    if (inFlight !== undefined && !answered.has(inFlight)) interrupted += 1;
    await page.reload({ waitUntil: 'commit' });
    inFlight = await renewal;
  }

  // Assert
  await expect(page.getByRole('link', { name: wallet.asset.name, exact: true })).toBeVisible();
  await expect(page).toHaveURL(`${APP_URL}/inicio`);
  await expectSignedInAs(page, wallet.account.email);
  expect(interrupted, 'recargas feitas com a renovação sem resposta').toBeGreaterThan(0);
  expect(statuses.filter((status) => status === 401)).toEqual([]);
  // O cookie foi trocado no caminho, sem se perder. Comparado sem ir para o relatório.
  expect((await context.cookies())[0]?.value !== before).toBe(true);
  test
    .info()
    .annotations.push({ type: 'T-412', description: `recargas com a renovação no ar: ${String(interrupted)}` });
});
