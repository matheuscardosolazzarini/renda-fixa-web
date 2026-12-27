import { expect } from '@playwright/test';
import { ACCOUNT_A, signInContext, test } from '../support/session';
import { getSummary, money } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { FIXED_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';
import { isAuthRequest } from '../support/sessao-simulada';

// T-166: com a rede da API cortada, a Início mostra a mensagem de conexão e "Tentar de novo".
//
// A API completa não tem um 400 de "data sem cotação" que se consiga reproduzir (o `reference-date` que o CDI não cobre
// seria sempre um dado das cotações importadas); por isso o estado de erro no navegador é provado cortando a rede com
// `route.abort()`, que não falsifica valor nenhum. A mensagem que a API manda num 400 é provada pelo T-136 (Vitest).

// O texto é o do DESIGN §7.2 ("Erro de rede"), não o da constante do app: o teste vale também se alguém mudar a constante.
const CONNECTION_MESSAGE = 'Não conseguimos carregar seus investimentos. Seus dados continuam salvos.';

for (const colorScheme of ['dark', 'light'] as const) {
  test(`T-166 a Início com a rede da API cortada mostra a mensagem de conexão e "Tentar de novo", com axe (${colorScheme})`, async ({
    browser,
    request,
  }) => {
    // Arrange
    test.setTimeout(60_000);
    const { totalNetAmount } = await getSummary(request, FIXED_DATE);
    const context = await browser.newContext({ colorScheme, viewport: { width: 1280, height: 900 } });
    await signInContext(context, ACCOUNT_A);
    const page = await context.newPage();
    // Só a API cai: a sessão é retomada pelo login, que continua no ar.
    await page.route('**/api/**', (route) =>
      isAuthRequest(route) ? route.fallback() : route.abort('connectionrefused'),
    );

    try {
      // Act: o interceptor repete duas vezes antes de desistir (cerca de 2 s)
      await page.goto(`${APP_URL}/inicio?data=${FIXED_DATE}`);

      // Assert
      const alert = page.getByRole('alert');
      await expect(alert).toContainText(CONNECTION_MESSAGE, { timeout: 15_000 });
      await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Início');
      await expect(page.getByLabel('Ver os valores em outra data')).toHaveValue(FIXED_DATE);
      await expect(page.locator('main')).not.toContainText('R$');
      await expectNoViolations(page);

      // Act: a rede volta e a pessoa tenta de novo
      await page.unroute('**/api/**');
      await page.getByRole('button', { name: 'Tentar de novo' }).click();

      // Assert: o valor da API aparece e o foco foi ao <h1> (o botão sumiu)
      await expect(page.locator('rf-home-summary rf-amount .cdk-visually-hidden').first()).toHaveText(
        `${money(totalNetAmount)} (veja a nota)`,
      );
      await expect(page.getByRole('alert')).toHaveCount(0);
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    } finally {
      await context.close();
    }
  });
}
