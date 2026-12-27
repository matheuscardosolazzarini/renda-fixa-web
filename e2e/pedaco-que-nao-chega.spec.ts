import { expect, type BrowserContext, type Page } from '@playwright/test';
import { APP_URL } from './support/servers';
import { test } from './support/sessao-simulada';

// W8: numa aba aberta antes de a imagem do front mudar, o pedaço de uma tela já não existe no servidor. Quando é a
// sessão que leva a essa tela, o endereço é carregado por inteiro, uma vez; falhando de novo, para no aviso.

/** Um texto que só o pedaço das telas de entrar e de criar conta tem. */
const ONLY_IN_THE_ENTRY_CHUNK = 'Entre na sua conta';

/** A saída responde 204, e a renovação, a partir dela, 401. */
async function simulateSignOut(context: BrowserContext): Promise<void> {
  let signedOut = false;
  await context.route('**/api/auth/refresh', (route) =>
    signedOut ? route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }) : route.fallback(),
  );
  await context.route('**/api/auth/logout', (route) => {
    signedOut = true;
    return route.fulfill({ status: 204 });
  });
}

/** O pedaço da tela de entrada responde 404 enquanto `missing` disser. Devolve quantos documentos foram carregados. */
async function breakEntryChunk(page: Page, missing: () => boolean): Promise<() => number> {
  let documents = 0;
  page.on('request', (request) => {
    if (request.resourceType() === 'document') documents++;
  });
  await page.route('**/*.js', async (route) => {
    const response = await route.fetch();
    if (missing() && (await response.text()).includes(ONLY_IN_THE_ENTRY_CHUNK)) {
      await route.fulfill({ status: 404, body: 'Not found' });
    } else {
      await route.fulfill({ response });
    }
  });
  return () => documents;
}

async function signOut(page: Page): Promise<void> {
  const banner = page.getByRole('banner');
  await banner.getByRole('button', { name: 'Conta', exact: true }).click();
  await banner.getByRole('button', { name: 'Sair', exact: true }).click();
}

test.beforeEach(async ({ context }) => {
  await simulateSignOut(context);
});

test('sair sem o pedaço da tela de entrada carrega o endereço por inteiro, uma vez, e a tela abre', async ({
  page,
}) => {
  // Arrange: o pedaço falta só para o documento que já está aberto
  let documentsSoFar = (): number => 0;
  documentsSoFar = await breakEntryChunk(page, () => documentsSoFar() < 2);
  await page.goto(`${APP_URL}/inicio`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Início');

  // Act
  await signOut(page);

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Entre na sua conta');
  expect(new URL(page.url()).pathname).toBe('/entrar');
  expect(documentsSoFar()).toBe(2);
});

test('se o pedaço continua faltando depois da recarga, para no aviso, e "Tentar de novo" carrega outra vez', async ({
  page,
}) => {
  // Arrange
  let missing = true;
  const documents = await breakEntryChunk(page, () => missing);
  await page.goto(`${APP_URL}/inicio`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Início');

  // Act
  await signOut(page);

  // Assert: uma recarga, e mais nenhuma
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Não deu para abrir agora');
  await expect(page.getByRole('banner').getByText('pessoa@example.com')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  expect(documents()).toBe(2);
  expect(new URL(page.url()).pathname).toBe('/entrar');

  // Act: o servidor voltou a ter o pedaço
  missing = false;
  await page.getByRole('button', { name: 'Tentar de novo' }).click();

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Entre na sua conta');
  expect(documents()).toBe(3);
});
