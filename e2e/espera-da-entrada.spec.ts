import { expect, type Page } from '@playwright/test';
import { accountButton, pageHeading, signOutButton } from './support/conta-ui';
import { simulateSignedOut, test } from './support/sessao-simulada';
import { APP_URL } from './support/servers';

// QA-W8-05: enquanto o pedaço da tela de entrada não chega, a área principal mostra a espera, e não um vazio. Sem a
// stack: a sessão e a saída são simuladas, e o pedaço é reconhecido pelo título da tela, porque o nome dele muda a cada build.

const SIGN_IN_TITLE = 'Entre na sua conta';

/** Segura o pedaço da tela de entrada até `release()`. */
async function holdSignInScreen(page: Page): Promise<{ requested: Promise<void>; release: () => void }> {
  let asked = (): void => undefined;
  let release = (): void => undefined;
  const requested = new Promise<void>((resolve) => (asked = resolve));
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.js', async (route) => {
    const response = await route.fetch();
    if ((await response.text()).includes(SIGN_IN_TITLE)) {
      asked();
      await held;
    }
    await route.fulfill({ response });
  });
  return { requested, release };
}

/** O pedido do pedaço saiu e não voltou: a tela diz que está esperando, sem nada da entrada nem da conta. */
async function expectWaiting(page: Page): Promise<void> {
  const main = page.getByRole('main');
  await expect(main.getByRole('status')).toHaveText('Só um momento…');
  await expect(main).toHaveText('Só um momento…');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0);
  await expect(page.getByRole('contentinfo', { includeHidden: true })).toBeHidden();
}

test('QA-W8-05 sem sessão, com o pedaço de /entrar atrasado, a área principal não fica vazia', async ({
  context,
  page,
}) => {
  // Arrange
  await simulateSignedOut(context);
  const chunk = await holdSignInScreen(page);

  // Act
  await page.goto(`${APP_URL}/inicio`, { waitUntil: 'commit' });
  await chunk.requested;

  // Assert
  await expectWaiting(page);

  // Act e Assert: o pedaço chega
  chunk.release();
  await expect(pageHeading(page)).toHaveText(SIGN_IN_TITLE);
  await expect(page.getByText('Só um momento…')).toHaveCount(0);
  await expect(page.getByRole('contentinfo')).toBeVisible();
});

test('QA-W8-05 ao sair, com o pedaço de /entrar atrasado, a área principal não fica vazia', async ({
  context,
  page,
}) => {
  // Arrange
  await context.route('**/api/auth/logout', (route) => route.fulfill({ status: 204 }));
  await context.route('**/api/Positions', (route) =>
    route.fulfill({ json: { statusCode: 200, success: true, message: null, data: [] } }),
  );
  await context.route('**/api/Assets', (route) =>
    route.fulfill({ json: { statusCode: 200, success: true, message: null, data: [] } }),
  );
  const chunk = await holdSignInScreen(page);
  await page.goto(`${APP_URL}/depositos`);
  await expect(pageHeading(page)).toHaveText('Depósitos');

  // Act
  await accountButton(page).click();
  await signOutButton(page).click();
  await chunk.requested;

  // Assert
  await expectWaiting(page);

  // Act e Assert
  chunk.release();
  await expect(pageHeading(page)).toHaveText(SIGN_IN_TITLE);
  await expect(pageHeading(page)).toBeFocused();
  await expect(page.locator('main rf-notice')).toHaveText('Você saiu da sua conta.');
});
