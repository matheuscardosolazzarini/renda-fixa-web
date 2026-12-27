import { expect, type BrowserContext, type Page } from '@playwright/test';
import { apiAs, getAssetProjection, getAssets, type TestAccount } from '../support/api';
import { createEmptyAccount, seedWallet } from '../support/carteira';
import { accountButton, expectSignedInAs, pageHeading, signInByForm } from '../support/conta-ui';
import { loseSessionOnNext, refuseTokenOnce } from '../support/falhas';
import { APP_URL } from '../support/servers';
import { signIn } from '../support/session';
import { test } from '../support/csp';

// Projeto `conta` (W8, T-432, decisão 13): um envio grava e fica sem resposta, a sessão se perde, e o formulário
// recuperado oferece conferir a lista certa em outra aba. A aba nova entra pelo cookie, que gira entre as abas; a
// primeira continua com o que foi digitado e ainda envia.

const RECOVERED = 'Recuperamos o que você tinha preenchido. O envio anterior ficou sem resposta: ';

/** O próximo envio chega ao servidor e é gravado, mas a resposta não chega ao app. */
async function saveWithoutAnswer(page: Page, url: string, method: string): Promise<void> {
  let done = false;
  await page.route(url, async (route) => {
    if (done || route.request().method() !== method) return route.fallback();
    done = true;
    await route.fetch();
    await route.abort('connectionfailed');
  });
}

interface Interrupted {
  /** O envio do formulário: a URL, o método e o nome do botão. */
  url: string;
  method: string;
  submit: string;
}

/** Envia sem resposta, envia de novo já sem sessão e entra outra vez pelo formulário, na mesma aba. */
async function interrupt(page: Page, account: TestAccount, { url, method, submit }: Interrupted): Promise<void> {
  await saveWithoutAnswer(page, url, method);
  const failed = page.waitForEvent('requestfailed');
  await page.getByRole('button', { name: submit, exact: true }).click();
  await failed;
  await expect(page.locator('main rf-notice [role="alert"]')).toBeVisible();
  await loseSessionOnNext(page, url, method);
  await page.getByRole('button', { name: submit, exact: true }).click();
  await expect(page).toHaveURL(/\/entrar\?voltar=/);
  await signInByForm(page, account);
}

/** Clica no link do aviso e devolve a aba que ele abriu, já dentro da conta. */
async function openFromNotice(
  context: BrowserContext,
  page: Page,
  account: TestAccount,
  { label, message, path }: { label: string; message: string; path: string },
): Promise<Page> {
  const notice = page.locator('main rf-notice').filter({ hasText: RECOVERED + message });
  await expect(notice).toBeVisible();
  const link = notice.getByRole('link', { name: label, exact: true });
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener');

  const opening = context.waitForEvent('page');
  await link.click();
  const tab = await opening;

  await expect(tab).toHaveURL(`${APP_URL}${path}`);
  await expect(accountButton(tab)).toBeVisible();
  await expectSignedInAs(tab, account.email);
  expect(await tab.evaluate(() => window.opener === null)).toBe(true);
  return tab;
}

async function assetNamesOf(account: TestAccount): Promise<string[]> {
  const api = await apiAs(account);
  const names = (await getAssets(api)).map((asset) => asset.name).sort();
  await api.dispose();
  return names;
}

test('T-432 cadastro: o link abre Meus investimentos em outra aba, e o formulário continua e envia', async ({
  context,
  page,
}) => {
  // Arrange
  const account = await createEmptyAccount('t432c');
  const name = `Sem resposta ${account.email.slice(-20, -12)}`;
  const nameField = page.getByLabel('Como você quer chamar este investimento');
  await signIn(page, account);
  await page.goto(`${APP_URL}/investimentos/novo`);
  await nameField.fill(name);
  await page.getByText('LCA', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco do rascunho');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('97');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  await page.getByText('Registrar também o primeiro depósito', { exact: true }).click();
  await interrupt(page, account, { url: '**/api/Assets', method: 'POST', submit: 'Cadastrar investimento' });

  // Act
  const tab = await openFromNotice(context, page, account, {
    label: 'Abrir Meus investimentos em outra aba',
    message: 'confira em Meus investimentos se ele já aparece antes de salvar de novo.',
    path: '/investimentos',
  });

  // Assert: a aba nova mostra o que o envio sem resposta gravou
  await expect(pageHeading(tab)).toHaveText('Meus investimentos');
  await expect(tab.getByRole('link', { name, exact: true })).toBeVisible();

  // Assert: a primeira continua como estava
  await expect(nameField).toHaveValue(name);
  await expect(page.getByLabel('Banco ou emissor')).toHaveValue('Banco do rascunho');
  await expect(page.getByLabel('Quanto do CDI, em % do CDI')).toHaveValue('97');
  await expect(page.getByLabel('Data da emissão')).toHaveValue('2025-01-02');
  await expect(page.getByLabel('Data do vencimento')).toHaveValue('2035-01-02');
  await expect(page.getByRole('link', { name: 'Abrir Meus investimentos em outra aba' })).toBeVisible();

  // Act: a API recusa o token desta aba, que renova com o cookie que a outra já girou, e envia
  await nameField.fill(`${name} 2`);
  await refuseTokenOnce(page, '**/api/Assets', 'POST');
  await page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();

  // Assert
  await expect(pageHeading(page)).toHaveText(`${name} 2`);
  expect(await assetNamesOf(account)).toEqual([name, `${name} 2`]);
});

test('T-432 depósito: o link abre Depósitos em outra aba, e o formulário continua e envia', async ({
  context,
  page,
}) => {
  // Arrange
  const wallet = await seedWallet('t432d');
  const amount = page.getByLabel('Valor, em reais');
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/depositos/novo?investimento=${wallet.asset.id}`);
  await amount.fill('123,45');
  await page.getByLabel('Data do depósito').fill('2025-03-03');
  await interrupt(page, wallet.account, { url: '**/api/Positions', method: 'POST', submit: 'Registrar depósito' });

  // Act
  const tab = await openFromNotice(context, page, wallet.account, {
    label: 'Abrir Depósitos em outra aba',
    message: 'confira em Depósitos se ele já aparece antes de registrar de novo.',
    path: '/depositos',
  });

  // Assert: a aba nova mostra o depósito gravado; a primeira continua como estava
  await expect(tab.getByRole('row').filter({ hasText: '123,45' })).toBeVisible();
  await expect(amount).toHaveValue('123,45');
  await expect(page.getByLabel('Data do depósito')).toHaveValue('2025-03-03');
  await expect(page.getByLabel('Investimento', { exact: true })).toHaveValue(wallet.asset.id);

  // Act
  await refuseTokenOnce(page, '**/api/Positions', 'POST');
  await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();

  // Assert: o da carteira, o sem resposta e este
  await expect(page.locator('main rf-notice').filter({ hasText: 'Depósito registrado.' })).toBeVisible();
  const api = await apiAs(wallet.account);
  const { positionCount } = await getAssetProjection(api, wallet.asset.id, null);
  await api.dispose();
  expect(positionCount).toBe(3);
});

test('T-432 edição: o link abre o investimento em outra aba, e o formulário continua e envia', async ({
  context,
  page,
}) => {
  // Arrange
  const wallet = await seedWallet('t432e');
  const { id, name } = wallet.asset;
  const renamed = `${name} renomeado`;
  const nameField = page.getByLabel('Como você quer chamar este investimento');
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/investimentos/${id}/editar`);
  await nameField.fill(renamed);
  await interrupt(page, wallet.account, { url: '**/api/Assets/*', method: 'PUT', submit: 'Salvar alterações' });

  // Act
  const tab = await openFromNotice(context, page, wallet.account, {
    label: 'Abrir o investimento em outra aba',
    message: 'confira o investimento antes de salvar de novo.',
    path: `/investimentos/${id}`,
  });

  // Assert
  await expect(pageHeading(tab)).toHaveText(renamed);
  await expect(nameField).toHaveValue(renamed);
  await expect(page.getByLabel('Banco ou emissor')).toHaveValue(wallet.asset.issuer);

  // Act
  await nameField.fill(`${renamed} 2`);
  await refuseTokenOnce(page, '**/api/Assets/*', 'PUT');
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();

  // Assert
  await expect(page.locator('main rf-notice').filter({ hasText: 'Alterações salvas.' })).toBeVisible();
  expect(await assetNamesOf(wallet.account)).toEqual([`${renamed} 2`]);
});
