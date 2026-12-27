import type { Page } from '@playwright/test';
import { APP_URL } from './servers';

// O cadastro de um investimento com o primeiro depósito, pela tela, e a falha parcial de verdade.

/** Cadastra um investimento pelo formulário, com o primeiro depósito na data dada. */
export async function createInvestment(page: Page, name: string, depositDate: string): Promise<void> {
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
export async function refuseFirstDeposit(page: Page): Promise<void> {
  await page.route('**/api/Positions', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const body = route.request().postDataJSON() as Record<string, unknown>;
    return route.continue({ postData: JSON.stringify({ ...body, applicationDate: '2024-12-31' }) });
  });
}
