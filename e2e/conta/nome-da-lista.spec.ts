import { expect } from '@playwright/test';
import { seedWallet } from '../support/carteira';
import { pageHeading, signInByForm, signOutByMenu } from '../support/conta-ui';
import { expectNothingOf, watchFor } from '../support/dom-inteiro';
import { test } from '../support/csp';
import { APP_URL } from '../support/servers';
import { ACCOUNT_B, signIn } from '../support/session';

// Projeto `conta`. T-494 (SPEC-ACERTOS-FRONT.md, item 3): o nome que a lista carregou é só da conta que a carregou.

test('T-494 outra conta na mesma aba não vê o nome que a lista da anterior deixou', async ({ page }) => {
  // Arrange: A abre o investimento pela lista e sai; nada recarrega a aba
  const { account, asset, secrets } = await seedWallet('t494');
  await signIn(page, account);
  await page.goto(`${APP_URL}/investimentos`);
  await page.locator('main').getByRole('link', { name: asset.name }).first().click();
  await expect(pageHeading(page)).toHaveText(asset.name);
  await expect(page.locator('main').getByRole('link', { name: 'Editar', exact: true })).toBeVisible();
  // "Sair" toma o lugar da última tela no histórico: o investimento fica atrás dela.
  await page.getByRole('banner').getByRole('link', { name: 'CDI e inflação', exact: true }).click();
  await expect(pageHeading(page)).toBeFocused();
  await signOutByMenu(page);
  await signInByForm(page, ACCOUNT_B);
  const seen = await watchFor(page, secrets);
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/Assets/${asset.id}`, async (route) => {
    await gate;
    await route.fallback();
  });
  const asked = page.waitForRequest(`**/api/Assets/${asset.id}`);

  // Act: B volta pelo histórico até o investimento de A
  await page.evaluate((id) => {
    const target = navigation.entries().findIndex(({ url }) => url?.endsWith(id));
    history.go(target - (navigation.currentEntry?.index ?? 0));
  }, asset.id);
  await asked;

  // Assert
  await expect(pageHeading(page)).toHaveText('Investimento');
  await expectNothingOf(page, secrets, 'o Detalhe, antes de a API responder');
  release();
  await expect(pageHeading(page)).toHaveText('Investimento não encontrado');
  expect(await seen()).toEqual([]);
});
