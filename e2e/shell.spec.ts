import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './support/sessao-simulada';
import { APP_URL } from './support/servers';

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 720 };

async function openInvestments(page: Page): Promise<void> {
  await page.goto(`${APP_URL}/investimentos`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test.describe('shell: navegação nos dois tamanhos', () => {
  test('T-73 em 390 px o rótulo do item ativo é o curto, o nome acessível é "Investimentos" e o ativo tem o traço do topo', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(MOBILE);

    // Act
    await openInvestments(page);

    // Assert
    const active = page
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: 'Investimentos', exact: true });
    await expect(active).toHaveAttribute('aria-current', 'page');
    await expect(active.locator('.rf-nav__short-label')).toBeVisible();
    await expect(active.locator('.rf-nav__label')).toBeHidden();

    const marker = await active.evaluate((element) => {
      const style = getComputedStyle(element, '::before');
      return {
        content: style.content,
        position: style.position,
        height: style.height,
        background: style.backgroundColor,
      };
    });
    expect(marker).toEqual({
      content: '""',
      position: 'absolute',
      height: '2px',
      background: 'rgb(168, 221, 240)',
    });
  });

  test('T-73 em 1280 px o rótulo do item ativo é o completo, "Meus investimentos", sem o traço do topo', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(DESKTOP);

    // Act
    await openInvestments(page);

    // Assert
    const active = page
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: 'Meus investimentos', exact: true });
    await expect(active).toHaveAttribute('aria-current', 'page');
    await expect(active.locator('.rf-nav__label')).toBeVisible();
    await expect(active.locator('.rf-nav__short-label')).toBeHidden();
    expect(await active.evaluate((element) => getComputedStyle(element, '::before').content)).toBe('none');
  });
});

test.describe('shell: foco', () => {
  test('T-74 em 390 px o último link do rodapé, focado por Tab, não cruza a barra fixa (WCAG 2.4.11)', async ({
    page,
  }) => {
    // Arrange: uma página longa o bastante para o rodapé ficar abaixo da dobra, como as telas reais ficarão
    await page.setViewportSize(MOBILE);
    await openInvestments(page);
    await page.locator('main').evaluate((main) => {
      main.style.minHeight = '3000px';
    });
    const footerLink = page.getByRole('link', { name: 'Como esse projeto foi feito' });
    const bar = page.getByRole('navigation', { name: 'Principal' });

    // Act
    for (let presses = 0; presses < 20; presses += 1) {
      await page.keyboard.press('Tab');
      if (await footerLink.evaluate((element) => element === document.activeElement)) {
        break;
      }
    }

    // Assert
    await expect(footerLink).toBeFocused();
    const linkBox = await footerLink.boundingBox();
    const barBox = await bar.boundingBox();
    expect(linkBox).not.toBeNull();
    expect(barBox).not.toBeNull();
    if (linkBox && barBox) {
      expect(barBox.y).toBeGreaterThan(MOBILE.height / 2);
      expect(linkBox.y + linkBox.height, 'o link termina acima do começo da barra').toBeLessThanOrEqual(barBox.y);
      expect(linkBox.y).toBeGreaterThanOrEqual(0);
    }
  });

  test('T-75 o primeiro Tab mostra "Pular para o conteúdo" e Enter leva o foco ao <main>', async ({ page }) => {
    // Arrange
    await page.setViewportSize(DESKTOP);
    await page.goto(`${APP_URL}/inicio`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
    const hiddenBox = await skip.boundingBox();

    // Act
    await page.keyboard.press('Tab');

    // Assert: aparece na tela
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport({ ratio: 1 });
    const shownBox = await skip.boundingBox();
    expect(hiddenBox === null || shownBox === null || hiddenBox.y < shownBox.y, 'o link desce para a tela').toBe(true);

    // Act
    await page.keyboard.press('Enter');

    // Assert: o foco vai ao <main> e a URL não muda
    await expect(page.locator('main#conteudo')).toBeFocused();
    expect(new URL(page.url()).pathname).toBe('/inicio');
  });

  test('o link de pular aponta para o conteúdo da rota atual e não para a raiz (QA-W2-04)', async ({ page }) => {
    // Arrange
    await page.setViewportSize(DESKTOP);
    await openInvestments(page);
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });

    // Act
    const target = new URL(await skip.evaluate((link) => (link as HTMLAnchorElement).href));

    // Assert
    expect(target.pathname).toBe('/investimentos');
    expect(target.hash).toBe('#conteudo');

    // Act: navega e confere que o destino acompanha a rota
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Depósitos' }).click();
    await expect(page).toHaveURL(/\/depositos$/);

    // Assert
    const next = new URL(await skip.evaluate((link) => (link as HTMLAnchorElement).href));
    expect(next.pathname).toBe('/depositos');
    expect(next.hash).toBe('#conteudo');
  });

  test('o clique do meio no link de pular abre a rota atual com o fragmento, não a raiz (QA-W2-04)', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(DESKTOP);
    await openInvestments(page);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
    await expect(skip).toBeFocused();
    const popup = page.context().waitForEvent('page');

    // Act
    await skip.click({ button: 'middle' });

    // Assert
    const opened = await popup;
    await opened.waitForLoadState();
    const url = new URL(opened.url());
    expect(url.pathname).toBe('/investimentos');
    expect(url.hash).toBe('#conteudo');
  });
});

test.describe('shell: contraste forçado', () => {
  test.use({ forcedColors: 'active' });

  test('T-77 em 1280 px com contraste forçado a aba ativa tem borda inferior diferente das inativas e peso 600', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(DESKTOP);
    await openInvestments(page);
    const links = page.getByRole('navigation', { name: 'Principal' }).getByRole('link');
    const active = links.and(page.locator('[aria-current="page"]'));
    const inactive = links.and(page.locator(':not([aria-current="page"])'));
    const look = (link: Locator): Promise<{ border: string; weight: string }> =>
      link.evaluate((element) => {
        const style = getComputedStyle(element);
        return { border: style.borderBottomColor, weight: style.fontWeight };
      });

    // Act
    const activeLook = await look(active);
    const inactiveLooks = await Promise.all([0, 1, 2].map((index) => look(inactive.nth(index))));

    // Assert
    await expect(active).toHaveCount(1);
    await expect(inactive).toHaveCount(3);
    expect(activeLook.weight).toBe('600');
    for (const other of inactiveLooks) {
      expect(other.border).not.toBe(activeLook.border);
    }
  });
});

test.describe('página não encontrada e URL estranha', () => {
  for (const path of ['/cdi-e-inflacao/x', '/investimentos/x/y']) {
    test(`QA-W5-B09 em ${path} nenhuma aba é a atual (aria-current)`, async ({ page }) => {
      // Arrange
      await page.setViewportSize(DESKTOP);

      // Act
      await page.goto(`${APP_URL}${path}`);

      // Assert
      await expect(page.getByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeVisible();
      const navigation = page.getByRole('navigation', { name: 'Principal' });
      await expect(navigation.getByRole('link')).toHaveCount(4);
      await expect(navigation.locator('[aria-current]')).toHaveCount(0);
    });
  }

  test('QA-W5-B03 /sobre-o-projeto?y=% abre a Sobre, com o console limpo', async ({ page }) => {
    // Arrange
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        problems.push(message.text());
      }
    });

    // Act
    await page.goto(`${APP_URL}/sobre-o-projeto?y=%`);

    // Assert
    await expect(page.getByRole('heading', { level: 1, name: 'Como o Rende foi feito' })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/sobre-o-projeto');
    expect(problems).toEqual([]);
  });
});
