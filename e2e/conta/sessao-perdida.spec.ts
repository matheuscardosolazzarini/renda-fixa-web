import { expect, type Page } from '@playwright/test';
import { apiAs, getAssetProjection, getAssets, type TestAccount } from '../support/api';
import { expectArrived, expectSignedInAs, pageHeading, passwordField, signInByForm } from '../support/conta-ui';
import { createEmptyAccount, seedWallet, type Wallet } from '../support/carteira';
import { loseSessionOnNext } from '../support/falhas';
import { FIXED_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';
import { signIn } from '../support/session';
import { test } from '../support/csp';

// Projeto `conta` (W8, P7; CA-31, CA-40, decisão 3): a sessão se perde de verdade no meio de um envio (a API recusa o
// token, e o login não tem mais o cookie), a pessoa entra pelo formulário, na mesma aba, e o preenchido volta. Nada é
// enviado sozinho.

const RECOVERED = 'Recuperamos o que você tinha preenchido. Confira e salve.';

function lostNotice(screen: string): string {
  return (
    'Sua sessão terminou. Entre de novo para continuar. ' +
    `O que você preencheu em ${screen} ainda não foi salvo. ` +
    'Entre com a mesma conta em até 30 minutos, sem recarregar a página, para continuar de onde parou.'
  );
}

/** Espera a entrada, confere o aviso e entra pelo formulário: sem `goto`, que apagaria o que ficou na memória. */
async function signInAgain(page: Page, account: TestAccount, screen: string): Promise<void> {
  await expect(page).toHaveURL(/\/entrar\?voltar=/);
  await expect(page.locator('main rf-notice')).toContainText(lostNotice(screen));
  await signInByForm(page, account);
}

async function positionsOf(wallet: Wallet): Promise<number> {
  const api = await apiAs(wallet.account);
  const { positionCount } = await getAssetProjection(api, wallet.asset.id, null);
  await api.dispose();
  return positionCount;
}

async function assetNamesOf(account: TestAccount): Promise<string[]> {
  const api = await apiAs(account);
  const names = (await getAssets(api)).map((asset) => asset.name);
  await api.dispose();
  return names;
}

test('T-413 cadastro: a sessão se perde no envio, e o preenchido volta para a mesma conta', async ({ page }) => {
  // Arrange
  const account = await createEmptyAccount('t413c');
  const name = `Interrompido ${account.email.slice(-20, -12)}`;
  await signIn(page, account);
  await page.goto(`${APP_URL}/investimentos/novo`);
  await page.getByLabel('Como você quer chamar este investimento').fill(name);
  await page.getByText('LCA', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco do rascunho');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('97');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  await page.getByLabel('Valor, em reais').fill('321,09');
  await page.getByLabel('Data do depósito').fill('2025-02-03');
  await loseSessionOnNext(page, '**/api/Assets', 'POST');

  // Act
  await page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();
  await signInAgain(page, account, 'Cadastrar investimento');

  // Assert: a mesma tela, com tudo o que foi digitado, e nada gravado ainda
  await expect(page).toHaveURL(`${APP_URL}/investimentos/novo`);
  await expect(page.locator('main rf-notice').getByText(RECOVERED)).toBeVisible();
  await expect(page.getByLabel('Como você quer chamar este investimento')).toHaveValue(name);
  await expect(page.getByRole('radio', { name: 'LCA', exact: true })).toBeChecked();
  await expect(page.getByLabel('Banco ou emissor')).toHaveValue('Banco do rascunho');
  await expect(page.getByRole('radio', { name: 'Uma porcentagem do CDI', exact: true })).toBeChecked();
  await expect(page.getByLabel('Quanto do CDI, em % do CDI')).toHaveValue('97');
  await expect(page.getByLabel('Data da emissão')).toHaveValue('2025-01-02');
  await expect(page.getByLabel('Data do vencimento')).toHaveValue('2035-01-02');
  await expect(page.getByLabel('Valor, em reais')).toHaveValue('321,09');
  await expect(page.getByLabel('Data do depósito')).toHaveValue('2025-02-03');
  expect(await assetNamesOf(account)).toEqual([]);

  // Act e Assert: salvar grava uma vez só
  await page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();
  await expect(pageHeading(page)).toHaveText(name);
  await expect(
    page.locator('main rf-notice').filter({ hasText: 'Investimento cadastrado com o primeiro depósito.' }),
  ).toBeVisible();
  expect(await assetNamesOf(account)).toEqual([name]);
  await expectArrived(page);
  await expectSignedInAs(page, account.email);
});

test('T-413 edição: a sessão se perde no envio, e o alterado volta para a mesma conta', async ({ page }) => {
  // Arrange
  const wallet = await seedWallet('t413e');
  const { id, name } = wallet.asset;
  const renamed = `${name} renomeado`;
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/investimentos/${id}/editar`);
  await page.getByLabel('Como você quer chamar este investimento').fill(renamed);
  await loseSessionOnNext(page, '**/api/Assets/*', 'PUT');

  // Act
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await signInAgain(page, wallet.account, 'Editar investimento');

  // Assert
  await expect(page).toHaveURL(`${APP_URL}/investimentos/${id}/editar`);
  await expect(page.locator('main rf-notice').getByText(RECOVERED)).toBeVisible();
  await expect(page.getByLabel('Como você quer chamar este investimento')).toHaveValue(renamed);
  await expect(page.getByLabel('Banco ou emissor')).toHaveValue(wallet.asset.issuer);
  expect(await assetNamesOf(wallet.account)).toEqual([name]);

  // Act e Assert
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.locator('main rf-notice').filter({ hasText: 'Alterações salvas.' })).toBeVisible();
  expect(await assetNamesOf(wallet.account)).toEqual([renamed]);
});

/** Preenche o depósito e perde a sessão no envio; para em `/entrar`. */
async function loseSessionOnDeposit(page: Page, wallet: Wallet): Promise<void> {
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/depositos/novo?investimento=${wallet.asset.id}`);
  await page.getByLabel('Valor, em reais').fill('123,45');
  await page.getByLabel('Data do depósito').fill('2025-03-03');
  await loseSessionOnNext(page, '**/api/Positions', 'POST');
  await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();
  await expect(page.locator('main rf-notice')).toContainText(lostNotice('Registrar depósito'));
}

test('T-413 depósito: a sessão se perde no envio, e o preenchido volta para a mesma conta', async ({ page }) => {
  // Arrange
  const wallet = await seedWallet('t413d');
  await loseSessionOnDeposit(page, wallet);

  // Act
  await signInByForm(page, wallet.account);

  // Assert
  await expect(page).toHaveURL(`${APP_URL}/depositos/novo?investimento=${wallet.asset.id}`);
  await expect(page.locator('main rf-notice').getByText(RECOVERED)).toBeVisible();
  await expect(page.getByLabel('Investimento', { exact: true })).toHaveValue(wallet.asset.id);
  await expect(page.getByLabel('Valor, em reais')).toHaveValue('123,45');
  await expect(page.getByLabel('Data do depósito')).toHaveValue('2025-03-03');
  expect(await positionsOf(wallet)).toBe(1);

  // Act e Assert
  await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();
  await expect(page.locator('main rf-notice').filter({ hasText: 'Depósito registrado.' })).toBeVisible();
  expect(await positionsOf(wallet)).toBe(2);
});

test('T-413 recarregar a entrada descarta o que estava preenchido (T-398)', async ({ page }) => {
  // Arrange: a sessão se perdeu e a entrada promete guardar o preenchido
  const wallet = await seedWallet('t413r');
  await loseSessionOnDeposit(page, wallet);

  // Act
  await page.reload();

  // Assert: o aviso saiu junto com a memória, e a aba nunca esteve dentro
  await expect(pageHeading(page)).toHaveText('Entre na sua conta');
  await expect(passwordField(page)).toBeVisible();
  await expect(page.locator('main rf-notice')).toHaveCount(0);

  // Act
  await signInByForm(page, wallet.account);

  // Assert: a tela pedida abre vazia
  await expect(page).toHaveURL(`${APP_URL}/depositos/novo?investimento=${wallet.asset.id}`);
  await expect(page.getByLabel('Investimento', { exact: true })).toHaveValue(wallet.asset.id);
  await expect(page.getByLabel('Valor, em reais')).toHaveValue('');
  await expect(page.getByLabel('Data do depósito')).toHaveValue('');
  await expect(page.locator('main rf-notice')).toHaveCount(0);
  expect(await positionsOf(wallet)).toBe(1);
});

test('T-414 a tela protegida pedida sem sessão abre depois de entrar, com o ?data=', async ({ page }) => {
  // Arrange
  const wallet = await seedWallet('t414');
  const path = `/investimentos/${wallet.asset.id}?data=${FIXED_DATE}`;

  // Act
  await page.goto(`${APP_URL}${path}`);

  // Assert
  await expect(page).toHaveURL(`${APP_URL}/entrar?voltar=${encodeURIComponent(path)}`);
  await expect(page.locator('main rf-notice')).toHaveCount(0);

  // Act
  await signInByForm(page, wallet.account);

  // Assert
  await expect(page).toHaveURL(`${APP_URL}${path}`);
  await expect(pageHeading(page)).toHaveText(wallet.asset.name);
  await expect(page.getByLabel('Ver os valores em outra data')).toHaveValue(FIXED_DATE);
});

const MINUTE_MS = 60_000;

/** O computador dormiu: o relógio pula sem disparar temporizador nenhum, e a pessoa começa a preencher a entrada. */
async function sleepAndStartTyping(page: Page, minutes: number): Promise<void> {
  await page.clock.setSystemTime(Date.now() + minutes * MINUTE_MS);
  await page.getByLabel('E-mail').fill('quem.voltou');
}

test('QA-W8-04 vencido o prazo sem temporizador, preencher a entrada mostra o aviso, sem perder o digitado', async ({
  page,
}) => {
  // Arrange
  await page.clock.install();
  const wallet = await seedWallet('qa04v');
  await loseSessionOnDeposit(page, wallet);

  // Act
  await sleepAndStartTyping(page, 31);

  // Assert
  await expect(page.locator('main rf-notice')).toHaveText(
    'O que você tinha preenchido em Registrar depósito foi descartado depois de 30 minutos.',
  );
  await expect(page.getByLabel('E-mail')).toHaveValue('quem.voltou');
  await expect(page.getByLabel('E-mail')).toBeFocused();

  // Act e Assert: a tela pedida abre vazia
  await signInByForm(page, wallet.account);
  await expect(page).toHaveURL(`${APP_URL}/depositos/novo?investimento=${wallet.asset.id}`);
  await expect(page.getByLabel('Valor, em reais')).toHaveValue('');
  await expect(page.getByLabel('Data do depósito')).toHaveValue('');
});

test('QA-W8-04 dentro do prazo, o mesmo salto de relógio mantém o formulário', async ({ page }) => {
  // Arrange
  await page.clock.install();
  const wallet = await seedWallet('qa04d');
  await loseSessionOnDeposit(page, wallet);

  // Act
  await sleepAndStartTyping(page, 29);
  await expect(page.locator('main rf-notice')).toContainText(lostNotice('Registrar depósito'));
  await signInByForm(page, wallet.account);

  // Assert
  await expect(page.locator('main rf-notice').getByText(RECOVERED)).toBeVisible();
  await expect(page.getByLabel('Valor, em reais')).toHaveValue('123,45');
  await expect(page.getByLabel('Data do depósito')).toHaveValue('2025-03-03');
});
