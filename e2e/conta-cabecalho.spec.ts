import { expect, type Locator, type Page } from '@playwright/test';
import { expectNoViolations } from './support/axe';
import { useBrowserFont200 } from './support/fonte';
import { APP_URL } from './support/servers';
import { isAuthRequest, simulateSignedOut, test } from './support/sessao-simulada';

// W8, P6: o cabeçalho e o painel "Conta" num navegador de verdade (T-395 e T-403) e dois acabamentos das telas de conta.
// W9, P2: os limites com o botão novo e o lugar reservado para ele (T-438).

const LONG_EMAIL = `${'um-nome-muito-comprido.'.repeat(5)}pessoa@um-dominio-tambem-comprido.example.com`;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('Elemento sem caixa.');
  return box;
}

const sameRow = (a: Box, b: Box): boolean => a.y < b.y + b.height && b.y < a.y + a.height;

async function hasHorizontalScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}

function header(page: Page): {
  banner: Locator;
  brand: Locator;
  tabs: Locator;
  account: Locator;
} {
  const banner = page.getByRole('banner');
  return {
    banner,
    brand: banner.getByRole('link', { name: 'Rende', exact: true }),
    tabs: banner.getByRole('navigation', { name: 'Principal' }),
    account: banner.getByRole('button', { name: 'Conta', exact: true }),
  };
}

async function openAbout(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`${APP_URL}/sobre-o-projeto`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** O que está focado, pelo nome que a pessoa vê, sem o que é `aria-hidden` (a inicial e a seta do botão "Conta"). */
async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const copy = document.activeElement?.cloneNode(true) as Element | undefined;
    copy?.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => {
      hidden.remove();
    });
    return (copy?.textContent ?? '').replace(/\s+/g, ' ').trim();
  });
}

test.describe('cabeçalho com a conta (T-403)', () => {
  for (const [width, layout] of [
    [390, 'barra embaixo'],
    [700, 'abas na linha de baixo'],
    // Os 800 px do T-403 e os dois lados do limite (51em): com o botão novo, só a partir de 817 px tudo cabe junto.
    [800, 'abas na linha de baixo'],
    [816, 'abas na linha de baixo'],
    [817, 'uma linha só'],
    [1280, 'uma linha só'],
  ] as const) {
    test(`em ${String(width)} px: ${layout}, "Conta" na linha da marca, sem rolagem de lado`, async ({ page }) => {
      // Arrange / Act
      await openAbout(page, width);
      const { brand, tabs, account } = header(page);
      await expect(account).toBeVisible();

      // Assert
      const [brandBox, accountBox, tabsBox] = await Promise.all([boxOf(brand), boxOf(account), boxOf(tabs)]);
      expect(sameRow(brandBox, accountBox), '"Conta" fica na linha da marca').toBe(true);
      expect(accountBox.x, '"Conta" fica à direita da marca').toBeGreaterThan(brandBox.x + brandBox.width);
      if (layout === 'uma linha só') {
        expect(sameRow(brandBox, tabsBox)).toBe(true);
        expect(tabsBox.x + tabsBox.width, 'as abas vêm antes de "Conta"').toBeLessThanOrEqual(accountBox.x);
        expect(
          accountBox.x - (tabsBox.x + tabsBox.width),
          'as abas ficam do lado de "Conta", e não no meio',
        ).toBeLessThanOrEqual(24);
      } else if (layout === 'abas na linha de baixo') {
        expect(tabsBox.y).toBeGreaterThanOrEqual(brandBox.y + brandBox.height);
        expect(tabsBox.y).toBeGreaterThanOrEqual(accountBox.y + accountBox.height);
      } else {
        expect(tabsBox.y, 'a barra fica no pé da tela').toBeGreaterThan(700);
      }
      expect(await hasHorizontalScroll(page)).toBe(false);
    });

    test(`em ${String(width)} px, o Tab vai da marca às abas e delas a "Conta"`, async ({ page }) => {
      // Arrange
      await openAbout(page, width);
      await expect(header(page).account).toBeVisible();

      // Act
      const order: string[] = [];
      for (let step = 0; step < 7; step++) {
        await page.keyboard.press('Tab');
        order.push(await focusedName(page));
      }

      // Assert
      expect(order[0]).toBe('Pular para o conteúdo');
      expect(order[1]).toBe('Rende');
      expect(order.slice(2, 6).map((name) => name.replace('Meus investimentosInvestimentos', 'Investimentos'))).toEqual(
        ['Início', 'Investimentos', 'Depósitos', 'CDI e inflação'],
      );
      expect(order[6]).toBe('Conta');
    });
  }

  for (const width of [390, 800, 1280] as const) {
    test(`em ${String(width)} px, o lugar de "Conta" fica reservado enquanto não se sabe, e "Entrar" o ocupa`, async ({
      page,
      context,
    }) => {
      // Arrange: a renovação fica sem resposta até o teste soltar.
      let release = (): void => undefined;
      const held = new Promise<void>((resolve) => (release = resolve));
      await context.route('**/api/auth/refresh', async (route) => {
        await held;
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ statusCode: 401, success: false, message: 'Sessão inválida.', data: null }),
        });
      });
      await openAbout(page, width);
      const { banner, brand, tabs } = header(page);
      const before = { banner: await boxOf(banner), brand: await boxOf(brand), tabs: await boxOf(tabs) };
      await expect(banner.getByRole('button')).toHaveCount(0);
      await expect(banner.getByRole('link', { name: 'Entrar' })).toHaveCount(0);

      // Act
      release();
      const signIn = banner.getByRole('link', { name: 'Entrar' });
      await expect(signIn).toBeVisible();

      // Assert: nada mudou de lugar quando a resposta chegou.
      expect({ banner: await boxOf(banner), brand: await boxOf(brand), tabs: await boxOf(tabs) }).toEqual(before);
      expect(sameRow(before.brand, await boxOf(signIn))).toBe(true);
      await expect(brand).toHaveAttribute('href', '/');
    });
  }

  for (const width of [390, 800, 1280] as const) {
    for (const font of [100, 200] as const) {
      test(`em ${String(width)} px com a fonte em ${String(font)}%, o botão "Conta" chega ao lugar reservado sem deslocar nada (T-438)`, async ({
        page,
        context,
      }) => {
        // Arrange: a renovação fica presa até o teste soltar, e então responde com a conta da sessão simulada.
        let release = (): void => undefined;
        const held = new Promise<void>((resolve) => (release = resolve));
        await context.route('**/api/auth/refresh', async (route) => {
          await held;
          await route.fallback();
        });
        await openAbout(page, width);
        if (font === 200) await useBrowserFont200(page);
        const { banner, brand, tabs, account } = header(page);
        const slot = banner.locator('.rf-shell__account');
        const boxes = async (): Promise<Box[]> => [
          await boxOf(banner),
          await boxOf(brand),
          await boxOf(tabs),
          await boxOf(slot),
        ];
        const before = await boxes();
        await expect(banner.getByRole('button')).toHaveCount(0);

        // Act
        release();
        await expect(account).toBeVisible();

        // Assert: nada mudou de lugar, e o botão tem o tamanho exato do lugar.
        expect(await boxes()).toEqual(before);
        const button = await boxOf(account);
        const reserved = before[3];
        expect(button.width, 'a largura reservada').toBeCloseTo(reserved.width, 0);
        expect(button.height, 'a altura reservada').toBeCloseTo(reserved.height, 0);
      });
    }
  }
});

test.describe('painel "Conta" (T-395)', () => {
  test('abre pelo teclado, o Tab que sai fecha e o Esc devolve o foco ao botão', async ({ page }) => {
    // Arrange
    await openAbout(page, 1280);
    const { banner, account } = header(page);
    const hideAmounts = banner.getByRole('switch', { name: 'Esconder valores' });
    const signOut = banner.getByRole('button', { name: 'Sair', exact: true });

    // Act
    await account.focus();
    await page.keyboard.press('Enter');

    // Assert
    await expect(account).toHaveAttribute('aria-expanded', 'true');
    await expect(banner.getByText('pessoa@example.com')).toBeVisible();

    // Act: Tab até o interruptor e até "Sair", e mais um sai do painel.
    await page.keyboard.press('Tab');
    await expect(hideAmounts).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(signOut).toBeFocused();
    await page.keyboard.press('Tab');

    // Assert
    await expect(account).toHaveAttribute('aria-expanded', 'false');
    await expect(signOut).toHaveCount(0);

    // Act: de volta, abre com a barra de espaço e fecha com o Esc de dentro do painel.
    await account.focus();
    await page.keyboard.press('Space');
    // O painel é desenhado depois da tecla: um Tab antes disso passaria direto por ele.
    await expect(signOut).toBeVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(signOut).toBeFocused();
    await page.keyboard.press('Escape');

    // Assert
    await expect(account).toHaveAttribute('aria-expanded', 'false');
    await expect(account).toBeFocused();
  });

  test('o clique fora fecha, e o clique no e-mail não', async ({ page }) => {
    // Arrange
    await openAbout(page, 1280);
    const { banner, account } = header(page);
    await account.click();

    // Act
    await banner.getByText('pessoa@example.com').click();

    // Assert
    await expect(account).toHaveAttribute('aria-expanded', 'true');

    // Act
    await page.getByRole('heading', { level: 1 }).click();

    // Assert
    await expect(account).toHaveAttribute('aria-expanded', 'false');
  });

  for (const width of [390, 1280] as const) {
    test(`em ${String(width)} px, um e-mail muito longo quebra dentro da tela, sem violação do axe`, async ({
      page,
      context,
    }) => {
      // Arrange
      await context.route('**/api/auth/refresh', (route) =>
        route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({
            statusCode: 200,
            success: true,
            message: null,
            data: {
              accessToken: 'token-de-mentira',
              expiresAt: '2099-01-01T00:00:00+00:00',
              user: { id: '7c1f0e52-3a4b-4e0d-9b8a-2d5c6f1a9e01', email: LONG_EMAIL },
            },
          }),
        }),
      );
      await openAbout(page, width);

      // Act
      await header(page).account.click();
      const email = header(page).banner.getByText(LONG_EMAIL);
      await expect(email).toBeVisible();

      // Assert
      const box = await boxOf(email);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.height, 'o e-mail ocupa mais de uma linha').toBeGreaterThan(30);
      expect(await hasHorizontalScroll(page)).toBe(false);
      await expectNoViolations(page);
    });
  }

  // Com a fonte grande e a janela estreita, "Conta" desce para uma linha própria: o painel abre para a esquerda dela.
  for (const width of [360, 340, 320] as const) {
    test(`em ${String(width)} px com a fonte em 200%, o painel "Conta" não sai da tela`, async ({ page }) => {
      // Arrange
      await openAbout(page, width);
      await useBrowserFont200(page);
      const { account } = header(page);

      // Act
      await account.click();
      const panel = page.locator('#rf-account-panel');
      await expect(panel).toBeVisible();

      // Assert
      const box = await boxOf(panel);
      expect(box.x, 'a borda esquerda do painel').toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, 'a borda direita do painel').toBeLessThanOrEqual(width);
    });
  }

  test('a página que volta do histórico esconde "Conta" e o e-mail, também numa tela pública', async ({ page }) => {
    // Arrange
    await openAbout(page, 1280);
    const { banner, account } = header(page);
    await account.click();
    await expect(banner.getByText('pessoa@example.com')).toBeVisible();

    // Act: o que o navegador faz ao guardar a página no cache de ida e volta.
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    });

    // Assert
    await expect(banner.getByText('pessoa@example.com')).toBeHidden();
    await expect(banner.locator('button', { hasText: 'Conta' })).toBeHidden();
  });
});

test.describe('a tela da conta que volta do histórico', () => {
  const ASSET = {
    id: '24e7dc84-5fd4-4f14-91de-7a2e4156cade',
    name: 'QA-01 CDB XYZ 100% CDI',
    issuer: 'Banco XYZ',
    assetType: 'Cdb',
    indexType: 'Cdi',
    rate: 100,
    issueDate: '2026-06-01',
    maturityDate: '2027-06-01',
  };

  async function openEdit(page: Page): Promise<void> {
    await page.route('**/api/**', (route) =>
      isAuthRequest(route)
        ? route.fallback()
        : route.fulfill({
            contentType: 'application/json',
            body: JSON.stringify({ statusCode: 200, success: true, message: null, data: ASSET }),
          }),
    );
    await page.goto(`${APP_URL}/investimentos/${ASSET.id}/editar`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Editar investimento');
  }

  /** O que o navegador faz ao guardar a página no cache de ida e volta. */
  async function leavePage(page: Page): Promise<void> {
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    });
  }

  test('o conteúdo do <main> fica fora de vista já no pagehide', async ({ page }) => {
    // Arrange
    await openEdit(page);
    const main = page.getByRole('main');
    await expect(main.getByText(ASSET.name)).toBeVisible();

    // Act
    await leavePage(page);

    // Assert
    await expect(main.getByText(ASSET.name)).toBeHidden();
    await expect(main.locator('h1')).toBeHidden();
    await expect(main.locator('input').first()).toBeHidden();
  });

  test('o diálogo de exclusão aberto também fica fora de vista', async ({ page }) => {
    // Arrange
    await openEdit(page);
    await page.getByRole('button', { name: 'Excluir investimento' }).click();
    const overlay = page.locator('.cdk-overlay-container');
    await expect(overlay.getByText(`Excluir ${ASSET.name}?`)).toBeVisible();

    // Act
    await leavePage(page);

    // Assert
    await expect(overlay.getByText(`Excluir ${ASSET.name}?`)).toBeHidden();
    await expect(overlay.locator('button').first()).toBeHidden();
  });
});

test.describe('acabamentos das telas de conta', () => {
  test('numa coluna estreita em janela larga, a ação do aviso desce para baixo do texto', async ({ page, context }) => {
    // Arrange: o login não responde.
    await context.route('**/api/auth/refresh', (route) => route.abort());
    await page.setViewportSize({ width: 1280, height: 800 });

    // Act
    await page.goto(`${APP_URL}/entrar`);
    const notice = page.locator('rf-notice');
    const action = notice.getByRole('button', { name: 'Tentar de novo' });
    await expect(action).toBeVisible();

    // Assert
    const message = await boxOf(notice.getByRole('alert'));
    const actionBox = await boxOf(action);
    expect(actionBox.y).toBeGreaterThanOrEqual(message.y + message.height);
    expect(message.width, 'o texto usa a largura do aviso').toBeGreaterThan(300);
  });

  test('o indicador do botão largo fica junto do texto, sem mudar o botão nem mover o rótulo', async ({
    page,
    context,
  }) => {
    // Arrange: a entrada fica sem resposta.
    await simulateSignedOut(context);
    await context.route('**/api/auth/login', () => undefined);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${APP_URL}/entrar`);
    await page.getByLabel('E-mail').fill('pessoa@example.com');
    await page.getByLabel('Senha', { exact: true }).fill('uma senha com 15 ou mais');
    const button = page.locator('button[type="submit"]');
    const label = (): Promise<{ x: number; width: number }> =>
      button.evaluate((element) => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node !== null && node.textContent?.trim() !== 'Entrar') node = walker.nextNode();
        const range = document.createRange();
        range.selectNodeContents(node as Node);
        const rect = range.getBoundingClientRect();
        return { x: rect.x, width: rect.width };
      });
    const before = { box: await boxOf(button), label: await label() };

    // Act
    await button.click();
    await expect(button).toHaveAttribute('aria-disabled', 'true');

    // Assert
    const indicator = await boxOf(button.locator('.rf-button__indicator'));
    const after = { box: await boxOf(button), label: await label() };
    expect(after).toEqual(before);
    const gap = after.label.x - (indicator.x + indicator.width);
    expect(gap).toBeGreaterThanOrEqual(2);
    expect(gap).toBeLessThanOrEqual(12);
  });
});
