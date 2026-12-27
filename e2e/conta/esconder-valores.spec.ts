import { expect, type BrowserContext, type Page } from '@playwright/test';
import { apiAs, createPosition } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { createInvestment, refuseFirstDeposit } from '../support/cadastro';
import {
  accountButton,
  hideAmountsSwitch,
  pageHeading,
  setAmountsHidden,
  settled,
  signInByForm,
  signOutByMenu,
  trackApiRequests,
} from '../support/conta-ui';
import { createEmptyAccount, seedWallet, type Wallet } from '../support/carteira';
import { test } from '../support/csp';
import { loseSessionOnNext } from '../support/falhas';
import { useBrowserFont200 } from '../support/fonte';
import { expectNoHorizontalScrollAt } from '../support/rolagem';
import { APP_URL } from '../support/servers';
import { signIn } from '../support/session';
import {
  collectAmounts,
  expectNoAmounts,
  HIDDEN_KEY,
  hiddenNote,
  outlineOf,
  startHidden,
  watchMoneyFromTheStart,
} from '../support/valores-escondidos';

// Projeto `conta` (W9, P7; CA-47 a CA-53): "Esconder valores" contra a API de verdade, com uma carteira só do teste.

/** Uma carteira com dois depósitos no mesmo dia e um recente, que ainda paga IOF. */
async function seedRichWallet(label: string): Promise<Wallet> {
  const wallet = await seedWallet(label);
  const api = await apiAs(wallet.account);
  await createPosition(api, { assetId: wallet.asset.id, investedAmount: 1234.56, applicationDate: '2025-02-03' });
  await createPosition(api, { assetId: wallet.asset.id, investedAmount: 5678.9, applicationDate: '2025-06-02' });
  await api.dispose();
  return wallet;
}

/** As quatro telas com dinheiro da pessoa. */
function moneyScreens(wallet: Wallet): { name: string; path: string }[] {
  return [
    { name: 'Início', path: '/inicio' },
    { name: 'Meus investimentos', path: '/investimentos' },
    { name: 'Depósitos', path: '/depositos' },
    { name: 'Detalhe', path: `/investimentos/${wallet.asset.id}` },
    // Uma data com IOF e antes do segundo dia de depósito.
    { name: 'Detalhe em outra data', path: `/investimentos/${wallet.asset.id}?data=2025-02-14` },
    { name: 'Detalhe antes do primeiro depósito', path: `/investimentos/${wallet.asset.id}?data=2025-01-15` },
  ];
}

const amountField = (page: Page) => page.getByLabel('Valor, em reais');

async function openTabAt(context: BrowserContext, path: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`${APP_URL}${path}`);
  return page;
}

test('T-460 nas quatro telas, o valor não está em lugar nenhum, e o resto da tela é o mesmo', async ({ page }) => {
  // Arrange
  const wallet = await seedRichWallet('t460');
  await signIn(page, wallet.account);
  const pending = trackApiRequests(page);
  const amounts = collectAmounts(page);

  for (const { name, path } of moneyScreens(wallet)) {
    await test.step(name, async () => {
      await page.goto(`${APP_URL}${path}`);
      await expect(page.getByRole('main')).toContainText('R$');
      // O gráfico do Detalhe só é pedido depois do resto.
      if (path.startsWith('/investimentos/'))
        await expect(page.locator('rf-detail-projection-chart svg')).toBeVisible();
      await settled(page, pending);
      const shown = await outlineOf(page);
      await expect(hiddenNote(page)).toHaveCount(0);

      // Act
      await setAmountsHidden(page, true);

      // Assert
      await expect(hiddenNote(page)).toBeVisible();
      await expectNoAmounts(page, await amounts(), name);
      expect(await outlineOf(page)).toEqual(shown);

      await setAmountsHidden(page, false);
      expect(await outlineOf(page), `${name}, de volta à mostra`).toEqual(shown);
    });
  }
});

test('T-460 trocar a data com os valores escondidos não traz nenhum, nem no anúncio', async ({ page }) => {
  // Arrange
  const wallet = await seedRichWallet('t460d');
  await startHidden(page);
  await signIn(page, wallet.account);
  const pending = trackApiRequests(page);
  const amounts = collectAmounts(page);

  for (const { path, announces } of [
    { path: '/inicio', announces: true },
    { path: '/investimentos', announces: false },
    { path: `/investimentos/${wallet.asset.id}`, announces: true },
  ]) {
    await test.step(path, async () => {
      await page.goto(`${APP_URL}${path}`);
      await settled(page, pending);

      // Act
      await page.getByLabel('Ver os valores em outra data').fill('2025-02-14');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/data=2025-02-14/);
      await settled(page, pending);

      // Assert: o anúncio, nas telas que o fazem, saiu, e sem valor
      if (announces) await expect(page.locator('.cdk-live-announcer-element')).toContainText('14/02/2025');
      await expectNoAmounts(page, await amounts(), `${path} em outra data`);
    });
  }
});

test.describe('com o movimento permitido', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('T-461 o observador enxerga o valor que sobe quando a escolha está desligada', async ({ page }) => {
    // Arrange: a prova de que o teste seguinte tem o que achar
    const wallet = await seedWallet('t461c');
    const money = await watchMoneyFromTheStart(page);
    await signIn(page, wallet.account);
    const pending = trackApiRequests(page);

    // Act
    await page.goto(`${APP_URL}/inicio`);
    await settled(page, pending);

    // Assert
    await expect.poll(async () => (await money()).length).toBeGreaterThan(5);
  });

  test('T-461 recarregar, abrir outra aba e sair e entrar não mostram valor em nenhum momento', async ({
    context,
    page,
  }) => {
    // Arrange
    const wallet = await seedWallet('t461');
    await signIn(page, wallet.account);
    await page.goto(`${APP_URL}/inicio`);
    await expectArrivedWithAmounts(page);
    await setAmountsHidden(page, true);
    const money = await watchMoneyFromTheStart(page);
    const pending = trackApiRequests(page);

    // Act e Assert: recarregar
    await page.reload();
    await expect(hiddenNote(page)).toBeVisible();
    await settled(page, pending);
    expect(await money(), 'depois de recarregar').toEqual([]);

    // Outra aba, em cada tela
    const other = await context.newPage();
    const otherMoney = await watchMoneyFromTheStart(other);
    const otherPending = trackApiRequests(other);
    for (const { name, path } of moneyScreens(wallet).slice(0, 4)) {
      await other.goto(`${APP_URL}${path}`);
      await expect(hiddenNote(other)).toBeVisible();
      await settled(other, otherPending);
      expect(await otherMoney(), `${name} em outra aba`).toEqual([]);
    }
    await other.close();

    // Sair e entrar, sem recarregar
    await signOutByMenu(page);
    await signInByForm(page, wallet.account);
    await expect(hiddenNote(page)).toBeVisible();
    await settled(page, pending);
    expect(await money(), 'depois de sair e entrar').toEqual([]);
  });
});

/** A Início com os valores à mostra. */
async function expectArrivedWithAmounts(page: Page): Promise<void> {
  await expect(page.getByRole('main')).toContainText('R$');
  await expect(hiddenNote(page)).toHaveCount(0);
}

test('T-462 ligar numa aba esconde na outra, e desligar numa não mostra na outra', async ({ context, page }) => {
  // Arrange
  const wallet = await seedWallet('t462');
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/inicio`);
  const other = await openTabAt(context, `/investimentos/${wallet.asset.id}`);
  await expectArrivedWithAmounts(page);
  await expectArrivedWithAmounts(other);

  // Act
  await setAmountsHidden(page, true);

  // Assert
  await expect(hiddenNote(other)).toBeVisible();
  await expect(other.getByRole('main')).not.toContainText('R$');

  // Act
  await setAmountsHidden(page, false);

  // Assert: a outra continua escondida e diz por quê
  await expectArrivedWithAmounts(page);
  await accountButton(other).click();
  await expect(hideAmountsSwitch(other)).toBeChecked();
  await expect(hideAmountsSwitch(other)).toHaveAccessibleDescription(
    'Você mostrou os valores em outra aba. Aqui eles continuam escondidos até recarregar.',
  );
  await expect(other.getByRole('main')).not.toContainText('R$');

  // Act: a recarga segue a escolha guardada
  await other.reload();

  // Assert
  await expectArrivedWithAmounts(other);
});

test('T-462 a escolha é do navegador: sair e entrar, com a mesma conta e com outra, a mantém', async ({ page }) => {
  // Arrange
  const [first, second] = [await seedWallet('t462a'), await seedWallet('t462b')];
  await signIn(page, first.account);
  await page.goto(`${APP_URL}/inicio`);
  await expectArrivedWithAmounts(page);
  await setAmountsHidden(page, true);

  for (const wallet of [first, second]) {
    // Act
    await signOutByMenu(page);
    await signInByForm(page, wallet.account);

    // Assert
    await expect(page.getByRole('main')).toContainText(wallet.asset.name);
    await expect(hiddenNote(page)).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('R$');
  }
});

test('T-462 a página guardada pelo navegador, com a escolha ligada no meio, reaparece escondida', async ({ page }) => {
  // Arrange
  const wallet = await seedWallet('t462g');
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/inicio`);
  await expectArrivedWithAmounts(page);

  // Act: a página é guardada, a escolha muda sem aviso nenhum a ela, e a página volta
  const visibleOnReturn = await page.evaluate((key) => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    localStorage.setItem(key, '1');
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    const main = document.querySelector('main') as HTMLElement;
    // O texto que o quadro seguinte pintaria: fora de vista até a sessão ser conferida.
    return main.checkVisibility({ visibilityProperty: true }) ? main.innerText : '';
  }, HIDDEN_KEY);

  // Assert
  expect(visibleOnReturn).not.toContain('R$');
  await expect(hiddenNote(page)).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('R$');
});

test.describe('T-463 o campo "Valor" com os valores escondidos', () => {
  test('mostra o digitado depois da falha parcial, e "Voltar" o encontra vazio depois de gravado', async ({ page }) => {
    // Arrange
    await startHidden(page);
    await signIn(page, await createEmptyAccount('t463'));
    await refuseFirstDeposit(page);
    await createInvestment(page, 'Falha parcial', '2025-02-03');
    await expect(pageHeading(page)).toHaveText('Investimento salvo');

    // Act
    await page.locator('main rf-notice').getByRole('link', { name: 'Registrar o depósito' }).click();

    // Assert
    await expect(amountField(page)).toHaveValue('4.444,44');

    // Act: gravado, e "Voltar"
    await page.unrouteAll();
    await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();
    await expect(pageHeading(page)).toHaveText('Falha parcial');
    await expect(hiddenNote(page)).toBeVisible();
    await page.goBack();

    // Assert
    await expect(page).toHaveURL(/\/depositos\/novo/);
    await expect(page.getByLabel('Investimento', { exact: true })).not.toHaveValue('');
    await expect(amountField(page)).toHaveValue('');
    expect(await page.evaluate(() => JSON.stringify(history.state))).not.toContain('4.444,44');
  });

  test('"Voltar" o encontra vazio também para quem saiu da tela com o envio em andamento', async ({ page }) => {
    // Arrange
    await signIn(page, await createEmptyAccount('t463s'));
    await refuseFirstDeposit(page);
    await createInvestment(page, 'Envio lento', '2025-02-03');
    await page.locator('main rf-notice').getByRole('link', { name: 'Registrar o depósito' }).click();
    await expect(amountField(page)).toHaveValue('4.444,44');
    await page.unrouteAll();
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/Positions', async (route) => {
      if (route.request().method() === 'POST') await held;
      await route.continue();
    });

    // Act: envia, sai da tela e só então a API responde
    const saved = page.waitForResponse(
      (response) => response.url().endsWith('/api/Positions') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();
    await page.getByRole('banner').getByRole('link', { name: 'CDI e inflação' }).click();
    await expect(pageHeading(page)).toHaveText('CDI e inflação');
    release();
    expect((await saved).status()).toBe(201);
    // Gravado, o app leva ao investimento: a entrada do formulário fica duas atrás.
    await expect(pageHeading(page)).toHaveText('Envio lento');
    await page.evaluate(() => {
      history.go(-2);
    });

    // Assert
    await expect(page).toHaveURL(/\/depositos\/novo/);
    await expect(page.getByLabel('Investimento', { exact: true })).not.toHaveValue('');
    await expect(amountField(page)).toHaveValue('');
  });

  test('mostra o digitado no formulário recuperado depois de a sessão se perder', async ({ page }) => {
    // Arrange
    const wallet = await seedWallet('t463r');
    await startHidden(page);
    await signIn(page, wallet.account);
    await page.goto(`${APP_URL}/depositos/novo?investimento=${wallet.asset.id}`);
    await amountField(page).fill('123,45');
    await page.getByLabel('Data do depósito').fill('2025-03-03');
    await loseSessionOnNext(page, '**/api/Positions', 'POST');
    await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();

    // Act
    await signInByForm(page, wallet.account);

    // Assert
    await expect(amountField(page)).toHaveValue('123,45');
  });
});

for (const { width, font } of [
  { width: 1280, font: 100 },
  { width: 320, font: 100 },
  { width: 1280, font: 200 },
  { width: 320, font: 200 },
] as const) {
  test(`T-464 as quatro telas escondidas em ${String(width)} px com a fonte em ${String(font)}%: sem violação do axe nem rolagem de lado`, async ({
    page,
  }) => {
    // Arrange
    const wallet = await seedRichWallet('t464');
    await startHidden(page);
    await signIn(page, wallet.account);
    const pending = trackApiRequests(page);

    for (const { name, path } of moneyScreens(wallet)) {
      await test.step(name, async () => {
        // Act
        await page.goto(`${APP_URL}${path}`);
        await settled(page, pending);
        if (font === 200) await useBrowserFont200(page);

        // Assert
        await expect(hiddenNote(page)).toBeVisible();
        await expectNoHorizontalScrollAt(page, width, name);
        await expectNoViolations(page);
      });
    }
  });
}

test('T-465 o navegador guarda só a chave e o valor fixos, também depois de sair', async ({ context, page }) => {
  // Arrange
  const wallet = await seedWallet('t465');
  await signIn(page, wallet.account);
  await page.goto(`${APP_URL}/inicio`);
  await expectArrivedWithAmounts(page);
  const stored = () =>
    page.evaluate(async () => ({
      local: Object.fromEntries(Object.entries(localStorage)),
      session: Object.fromEntries(Object.entries(sessionStorage)),
      indexed: (await indexedDB.databases()).map((database) => database.name),
      cookie: document.cookie,
    }));
  const onlyTheChoice = { local: { [HIDDEN_KEY]: '1' }, session: {}, indexed: [], cookie: '' };

  // Act
  await setAmountsHidden(page, true);

  // Assert
  expect(await stored()).toEqual(onlyTheChoice);
  await signOutByMenu(page);
  expect(await stored()).toEqual(onlyTheChoice);
  expect(await context.cookies()).toEqual([]);

  // Act: desligar apaga a chave
  await signInByForm(page, wallet.account);
  await setAmountsHidden(page, false);

  // Assert
  expect(await stored()).toEqual({ ...onlyTheChoice, local: {} });
});

test('T-467 trocar não pede nada à API, não tira o foco do interruptor e não muda a rolagem', async ({ page }) => {
  // Arrange: a página rolada, com o painel aberto
  const wallet = await seedRichWallet('t467');
  await page.setViewportSize({ width: 1280, height: 500 });
  await signIn(page, wallet.account);
  const pending = trackApiRequests(page);

  for (const { name, path } of moneyScreens(wallet).slice(0, 4)) {
    await test.step(name, async () => {
      await page.goto(`${APP_URL}${path}`);
      await settled(page, pending);
      await accountButton(page).click();
      await hideAmountsSwitch(page).focus();
      await page.evaluate(() => {
        window.scrollTo(0, 40);
      });
      const requests: string[] = [];
      const note = (request: { url(): string }): void => {
        if (new URL(request.url()).pathname.startsWith('/api/')) requests.push(request.url());
      };
      page.on('request', note);
      const before = await page.evaluate(() => window.scrollY);
      expect(before, 'a página rolou').toBe(40);

      for (const hidden of [true, false]) {
        // Act
        await page.keyboard.press('Space');

        // Assert
        await expect(hideAmountsSwitch(page)).toBeChecked({ checked: hidden });
        await expect(hiddenNote(page)).toHaveCount(hidden ? 1 : 0);
        await settled(page, pending);
        await expect(hideAmountsSwitch(page)).toBeFocused();
        await expect(accountButton(page)).toHaveAttribute('aria-expanded', 'true');
        expect(await page.evaluate(() => window.scrollY), 'a rolagem').toBe(before);
      }
      expect(requests).toEqual([]);
      page.off('request', note);
    });
  }
});

for (const width of [1280, 390]) {
  test(`T-468 a linha da decisão 8 já tem o lugar dela enquanto a tela carrega, em ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange: a API só responde depois de o esqueleto ser medido
    await page.setViewportSize({ width, height: 900 });
    const wallet = await seedWallet('t468');
    await startHidden(page);
    await signIn(page, wallet.account);
    let release = (): void => undefined;
    let held = Promise.resolve();
    await page.route(/\/api\/(Portfolio|Assets|Positions)/, async (route) => {
      await held;
      await route.continue();
    });

    // No celular, a descrição do Detalhe ocupa uma ou duas linhas conforme o texto do investimento, e o esqueleto não a conhece.
    for (const { name, path } of moneyScreens(wallet).slice(0, width === 390 ? 3 : 4)) {
      await test.step(name, async () => {
        held = new Promise<void>((resolve) => (release = resolve));
        await page.goto(`${APP_URL}${path}`);
        const line = page.locator('.rf-hidden-amounts-note__text');
        await expect(page.locator('main rf-skeleton').first()).toBeVisible();
        await expect(line).toHaveCSS('visibility', 'hidden');
        await page.evaluate(() => document.fonts.ready);
        const reserved = await line.boundingBox();

        // Act
        release();
        await expect(line).toHaveCSS('visibility', 'visible');
        await expect(page.locator('rf-skeleton')).toHaveCount(0);

        // Assert
        const shown = await line.boundingBox();
        expect(reserved, name).not.toBeNull();
        expect(shown?.y, `${name}: a linha não muda de lugar`).toBeCloseTo(reserved?.y ?? 0, 0);
        expect(shown?.height, `${name}: nem de altura`).toBeCloseTo(reserved?.height ?? 0, 0);
      });
    }
  });
}
