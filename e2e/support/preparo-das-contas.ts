import { request as playwright } from '@playwright/test';
import { createSharedAccounts, expectApiUp, expectRatesImported } from './stack-pronta';

// `globalSetup` da parte `contas` do `npm run e2e:api` (playwright.config.ts): prepara a stack dela como os dois testes do
// `api-pronta`, que ficam na parte `carteira`. Se algo faltar, nenhum teste roda, e a mensagem diz o quê.
export default async function prepareAccounts(): Promise<void> {
  const request = await playwright.newContext();
  try {
    await expectApiUp(request);
    await expectRatesImported(request);
    await createSharedAccounts(request);
  } finally {
    await request.dispose();
  }
}
