import { expect } from '@playwright/test';
import { apiAs, getSummary, money } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { J01_ASSET_NAME, W4_DEPOSIT_DATE } from '../support/e2e-data';
import { collectConsoleProblems, tabTo } from '../support/navegacao';
import { APP_URL } from '../support/servers';
import { newAccount } from '../support/session';
import { test } from '../support/csp';

// J-01 (P11, T-236): da primeira visita ao primeiro investimento e de volta à Início, só pelo teclado. Desde a W8, começa
// criando a conta. Os valores esperados são pedidos à API depois do cadastro; o projeto `j01` roda antes de `api-dados`.

test.use({ viewport: { width: 1280, height: 900 } });

test('J-01 do zero ao primeiro investimento: criar a conta, cadastrar um CDB pelo teclado e conferir a Início', async ({
  page,
}) => {
  // Arrange
  const problems = collectConsoleProblems(page, { startsSignedOut: true });
  const account = newAccount('j01');

  // Act: sem conta, a Início leva à entrada; dali, à criação da conta, tudo pelo teclado
  await page.goto(`${APP_URL}/inicio`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Entre na sua conta');
  await tabTo(page, page.getByRole('banner').getByRole('link', { name: 'Criar conta', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crie sua conta');
  await tabTo(page, page.getByLabel('E-mail'));
  await page.keyboard.type(account.email);
  await tabTo(page, page.getByLabel('Senha', { exact: true }));
  await page.keyboard.type(account.password);
  await tabTo(page, page.getByRole('button', { name: 'Criar conta', exact: true }));
  await page.keyboard.press('Enter');

  // Assert: a conta nova entra direto na Início vazia (CA-27)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Comece pelo seu primeiro investimento');
  const createLink = page.getByRole('link', { name: 'Cadastrar investimento', exact: true });
  await tabTo(page, createLink);
  await page.keyboard.press('Enter');

  // Assert: formulário e ordem de foco, preenchidos sem mouse
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cadastrar investimento');
  const name = page.getByLabel('Como você quer chamar este investimento');
  await tabTo(page, name);
  await page.keyboard.type(J01_ASSET_NAME);

  const cdb = page.getByRole('radio', { name: 'CDB', exact: true });
  await tabTo(page, cdb);
  await page.keyboard.press('Space');

  const issuer = page.getByLabel('Banco ou emissor');
  await tabTo(page, issuer);
  await page.keyboard.type('Banco E2E');

  const cdi = page.getByRole('radio', { name: 'Uma porcentagem do CDI', exact: true });
  await tabTo(page, cdi);
  await page.keyboard.press('Space');

  const rate = page.getByLabel('Quanto do CDI, em % do CDI');
  await tabTo(page, rate);
  await page.keyboard.type('100');

  const issueDate = page.getByLabel('Data da emissão');
  await tabTo(page, issueDate);
  await issueDate.fill('2026-10-01');

  const maturityDate = page.getByLabel('Data do vencimento');
  await tabTo(page, maturityDate);
  await maturityDate.fill('2030-10-01');

  const firstDeposit = page.getByRole('checkbox', { name: 'Registrar também o primeiro depósito' });
  await expect(firstDeposit).toBeChecked();
  const amount = page.getByLabel('Valor, em reais');
  await tabTo(page, amount);
  await page.keyboard.type('1.000,00');

  const depositDate = page.getByLabel('Data do depósito');
  await tabTo(page, depositDate);
  await depositDate.fill(W4_DEPOSIT_DATE);

  await expectNoViolations(page);
  const submit = page.getByRole('button', { name: 'Cadastrar investimento', exact: true });
  await tabTo(page, submit);
  await page.keyboard.press('Enter');

  // Assert: Detalhe com confirmação e formulário acessível
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(J01_ASSET_NAME);
  await expect(
    page.locator('main rf-notice').getByText('Investimento cadastrado com o primeiro depósito.', { exact: true }),
  ).toBeVisible();
  await expectNoViolations(page);

  // Act: consultar a mesma data padrão da API e voltar à Início pelo teclado
  const api = await apiAs(account);
  const summary = await getSummary(api, null);
  await api.dispose();
  const homeLink = page.getByRole('link', { name: '← Início', exact: true });
  await tabTo(page, homeLink);
  await page.keyboard.press('Enter');

  // Assert: total e data usados vêm da resposta da API
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Início');
  await expect(page.locator('rf-home-summary rf-amount')).toContainText(money(summary.totalNetAmount));
  // A data padrão da API é a do último CDI importado: quando ele já é o de hoje (em São Paulo, como o app calcula em
  // `today-in-sao-paulo.ts`), a tela diz "valores de hoje, …" (`reference-date-texts.ts`). O teste segue a mesma regra,
  // para não depender da hora em que roda.
  const today = await page.evaluate(() =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()),
  );
  const usedDate = summary.referenceDate.split('-').reverse().join('/');
  const dateLine = summary.referenceDate === today ? `valores de hoje, ${usedDate}` : `valores de ${usedDate}`;
  await expect(page.getByText(dateLine, { exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});
