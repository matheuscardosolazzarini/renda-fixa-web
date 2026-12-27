import { expect, type Page } from '@playwright/test';
import { type TestAccount } from '../support/api';
import { expectArrived, pageHeading, signInByForm, signOutByMenu } from '../support/conta-ui';
import { createEmptyAccount } from '../support/carteira';
import { APP_URL } from '../support/servers';
import { signIn } from '../support/session';
import { test } from '../support/csp';

// Projeto `conta` (W8, QA-W8-02; CA-40): o rascunho no `history.state` só vale na sessão que o criou. Depois de "Sair", o
// "Voltar" não o traz de volta, nem na mesma conta. A confirmação de escrita é apagada do histórico ao aparecer.

/** Cadastra um investimento pelo formulário, com o primeiro depósito na data dada. */
async function createInvestment(page: Page, name: string, depositDate: string): Promise<void> {
  await page.goto(`${APP_URL}/investimentos/novo`);
  await page.getByLabel('Como você quer chamar este investimento').fill(name);
  await page.getByText('CDB', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco do rascunho');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('100');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  await page.getByLabel('Valor, em reais').fill('4.444,44');
  await page.getByLabel('Data do depósito').fill(depositDate);
  await page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();
}

/** O primeiro depósito sai com data anterior à emissão: a API o recusa de verdade, e o cadastro para no meio. */
async function refuseFirstDeposit(page: Page): Promise<void> {
  await page.route('**/api/Positions', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const body = route.request().postDataJSON() as Record<string, unknown>;
    return route.continue({ postData: JSON.stringify({ ...body, applicationDate: '2024-12-31' }) });
  });
}

/** "Conta", "Sair" e a entrada na mesma conta, pela aba "Início"; depois, o "Voltar" do navegador. */
async function leaveAndComeBack(page: Page, account: TestAccount, reloadWhileOut: boolean): Promise<void> {
  await page
    .getByRole('banner')
    .getByRole('link', { name: /^Início$/ })
    .click();
  await expectArrived(page);
  await signOutByMenu(page);
  if (reloadWhileOut) await page.reload();
  await signInByForm(page, account);
  await page.goBack();
}

const historyState = (page: Page): Promise<string> => page.evaluate(() => JSON.stringify(history.state ?? {}));

for (const reloadWhileOut of [false, true]) {
  const variant = reloadWhileOut ? ', com a entrada recarregada no meio' : '';

  test(`QA-W8-02 o rascunho do depósito não volta depois de sair${variant}`, async ({ page }) => {
    // Arrange: o depósito é recusado, e "Registrar o depósito" traz a tela preenchida
    const account = await createEmptyAccount('qa02');
    await signIn(page, account);
    await refuseFirstDeposit(page);
    await createInvestment(page, 'Rascunho', '2025-02-03');
    await expect(pageHeading(page)).toHaveText('Investimento salvo');
    await page.locator('main rf-notice').getByRole('link', { name: 'Registrar o depósito' }).click();
    await expect(page.getByLabel('Valor, em reais')).toHaveValue('4.444,44');
    await expect(page.getByLabel('Data do depósito')).toHaveValue('2025-02-03');

    // Act
    await leaveAndComeBack(page, account, reloadWhileOut);

    // Assert: a mesma tela, em branco, sem o rascunho no histórico, nem depois de recarregar
    await expect(page).toHaveURL(/\/depositos\/novo\?investimento=/);
    for (const step of ['ao voltar', 'depois de recarregar']) {
      await expect(page.getByLabel('Investimento', { exact: true }), step).not.toHaveValue('');
      await expect(page.getByLabel('Valor, em reais'), step).toHaveValue('');
      await expect(page.getByLabel('Data do depósito'), step).toHaveValue('');
      expect(await historyState(page), step).not.toContain('4.444,44');
      if (step === 'ao voltar') await page.reload();
    }
  });
}

test('QA-W8-02 a confirmação de escrita não volta depois de sair', async ({ page }) => {
  // Arrange
  const account = await createEmptyAccount('qa02c');
  const confirmation = page.locator('main').getByText('Investimento cadastrado com o primeiro depósito.');
  await signIn(page, account);
  await createInvestment(page, 'Confirmado', '2025-02-03');
  await expect(confirmation).toBeVisible();

  // Act
  await leaveAndComeBack(page, account, false);

  // Assert
  await expect(pageHeading(page)).toHaveText('Confirmado');
  await expect(confirmation).toHaveCount(0);
  expect(await historyState(page)).not.toContain('confirmation');
});
