import { expect } from '@playwright/test';
import { test } from './support/sessao-simulada';
import { MOBILE, openPresentation, scrollToEnd, translucentTexts } from './support/apresentacao';
import { expectNoViolations } from './support/axe';
import { overflow, useBrowserFont200 } from './support/fonte';
import { APP_URL } from './support/servers';
import { settle } from './support/storybook';
import { screenTransitionEnded } from './support/transicao';

// A Apresentação (`/`) não chama a API: estes testes não precisam da stack. As seções, o cabeçalho próprio, as âncoras
// locais e o movimento por rolagem vêm da W5 (P8, decisão 5 da spec).

test.describe('Apresentação: cabeçalho e rodapé (T-300)', () => {
  test('T-300 em 1280 px o cabeçalho tem a marca para /, "Nesta página" e "Abrir o Rende", sem as abas do app', async ({
    page,
  }) => {
    // Arrange / Act
    await openPresentation(page);

    // Assert
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Rende', exact: true })).toHaveAttribute('href', '/');
    await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
    const onPage = page.getByRole('navigation', { name: 'Nesta página' });
    await expect(onPage.getByRole('link')).toHaveText(['Como funciona', 'Dúvidas', 'Abrir o Rende']);
    await expect(onPage.getByRole('link', { name: 'Abrir o Rende' })).toHaveAttribute('href', '/inicio');
    await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toHaveCount(1);
  });

  test('T-300 "Abrir o Rende" leva a /inicio, onde o cabeçalho volta a ter as abas do app', async ({ page }) => {
    // Arrange
    await openPresentation(page);

    // Act
    await page.getByRole('navigation', { name: 'Nesta página' }).getByRole('link', { name: 'Abrir o Rende' }).click();

    // Assert
    await expect(page).toHaveURL(/\/inicio$/);
    await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Nesta página' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Abrir o Rende' })).toHaveCount(0);
  });

  test('T-300 o rodapé de / tem a frase de recomendação e o de /investimentos só o link', async ({ page }) => {
    // Arrange / Act
    await openPresentation(page);
    const phrase = page.getByText('Rende não é recomendação de investimento.');
    const onPresentation = await phrase.count();
    await page.goto(`${APP_URL}/investimentos`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Assert
    expect(onPresentation).toBe(1);
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: 'Como esse projeto foi feito' }),
    ).toBeVisible();
    await expect(page.getByText('Rende não é recomendação de investimento.')).toHaveCount(0);
  });

  test('T-300 em 360 px com a fonte em 200% o cabeçalho quebra em linhas e a página não rola de lado', async ({
    page,
  }) => {
    // Arrange
    await openPresentation(page, { width: 360, height: 640 });

    // Act
    await useBrowserFont200(page);

    // Assert
    const brand = await page.getByRole('banner').getByRole('link', { name: 'Rende', exact: true }).boundingBox();
    const nav = await page.getByRole('navigation', { name: 'Nesta página' }).boundingBox();
    expect(brand).not.toBeNull();
    expect(nav).not.toBeNull();
    if (brand && nav) {
      expect(nav.y, 'os links e o botão ficam abaixo da marca').toBeGreaterThanOrEqual(brand.y + brand.height);
    }
    const sizes = await overflow(page);
    expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.clientWidth);
  });

  test('T-300 o cabeçalho público já é o primeiro a aparecer: carregar / em 390 px não desloca nada (DESIGN.md §8)', async ({
    page,
  }) => {
    // Arrange
    await page.addInitScript(() => {
      const shifts: number[] = [];
      Object.defineProperty(window, '__shifts', { value: shifts });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
          if (!entry.hadRecentInput) {
            shifts.push(entry.value);
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });

    // Act
    await openPresentation(page, MOBILE);
    await settle(page);
    await page.waitForTimeout(500);

    // Assert
    const total = await page.evaluate(() =>
      (window as unknown as { __shifts: number[] }).__shifts.reduce((a, b) => a + b, 0),
    );
    expect(total).toBeLessThan(0.01);
  });

  test('em 390 px a página não tem barra inferior e o rodapé não reserva o espaço dela', async ({ page }) => {
    // Arrange / Act
    await openPresentation(page, MOBILE);

    // Assert
    await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
    const sizes = await overflow(page);
    expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.clientWidth);
  });

  test('não tem violação de acessibilidade (axe) em 1280 e em 390 px', async ({ page }) => {
    // Arrange / Act
    await openPresentation(page);
    await expectNoViolations(page);
    await page.setViewportSize(MOBILE);

    // Assert
    await expectNoViolations(page);
  });
});

test.describe('Apresentação: âncoras (T-301)', () => {
  test('T-301 "Ver como funciona" leva a seção para a tela e o foco a ela, sem mudar a URL', async ({ page }) => {
    // Arrange
    await openPresentation(page);

    // Act
    await page.getByRole('link', { name: 'Ver como funciona' }).click();

    // Assert
    const section = page.locator('section#como');
    await expect(section).toBeFocused();
    await expect(section.getByRole('heading', { level: 2 })).toBeInViewport();
    expect(new URL(page.url()).pathname).toBe('/');
    expect(new URL(page.url()).hash).toBe('');
  });

  test('T-301 "Dúvidas" do cabeçalho leva a seção para a tela e o foco a ela', async ({ page }) => {
    // Arrange
    await openPresentation(page);

    // Act
    await page.getByRole('navigation', { name: 'Nesta página' }).getByRole('link', { name: 'Dúvidas' }).click();

    // Assert
    const section = page.locator('section#duvidas');
    await expect(section).toBeFocused();
    await expect(section.getByRole('heading', { level: 2 })).toBeInViewport();
  });

  // QA-W5-B04: Ctrl+clique é "abrir em nova aba" e não pode ser interceptado. O Cmd+clique (macOS) e as outras teclas estão nos
  // testes unitários: no Chromium do Windows a tecla Meta não abre aba nova, então não há como prová-lo aqui.
  for (const modifier of ['Control'] as const) {
    test(`QA-W5-B04 ${modifier}+clique em "Como funciona" abre \`/#como\` numa aba nova e não rola a atual`, async ({
      page,
      context,
    }) => {
      // Arrange
      await openPresentation(page);
      const link = page.getByRole('navigation', { name: 'Nesta página' }).getByRole('link', { name: 'Como funciona' });
      const opened = context.waitForEvent('page');

      // Act
      await link.click({ modifiers: [modifier] });

      // Assert
      const tab = await opened;
      await tab.waitForLoadState();
      expect(new URL(tab.url()).pathname).toBe('/');
      expect(new URL(tab.url()).hash).toBe('#como');
      await expect(page.locator('section#como')).not.toBeFocused();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });
  }

  for (const [id, heading] of [
    ['duvidas', 'Dúvidas comuns'],
    ['como', 'Começar leva poucos minutos'],
  ] as const) {
    test(`T-301 uma aba nova aberta direto em /#${id} mostra a seção e leva o foco a ela`, async ({ page }) => {
      // Arrange e Act
      await page.setViewportSize(MOBILE);
      await page.goto(`${APP_URL}/#${id}`);

      // Assert
      const section = page.locator(`section#${id}`);
      await expect(section).toBeFocused();
      await expect(section.getByRole('heading', { level: 2, name: heading })).toBeInViewport();
    });
  }

  test('T-301 "Como funciona" do cabeçalho, pelo teclado, leva o foco a "Começar leva poucos minutos"', async ({
    page,
  }) => {
    // Arrange
    await openPresentation(page);
    const link = page.getByRole('navigation', { name: 'Nesta página' }).getByRole('link', { name: 'Como funciona' });
    await link.focus();

    // Act
    await page.keyboard.press('Enter');

    // Assert
    await expect(page.locator('section#como')).toBeFocused();
  });
});

test.describe('Apresentação: movimento (T-302, CA-26)', () => {
  test('T-302 com movimento reduzido nada anima e todo o texto fica visível, antes e depois de rolar', async ({
    page,
  }) => {
    // Arrange
    await openPresentation(page);
    await settle(page);

    // Act
    const before = await page.evaluate(() => document.getAnimations().length);
    const translucentBefore = await translucentTexts(page);
    await scrollToEnd(page);

    // Assert
    expect(before).toBe(0);
    expect(translucentBefore).toEqual([]);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    expect(await translucentTexts(page)).toEqual([]);
  });

  test.describe('com movimento permitido', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('T-302 depois de rolar até o fim nenhum texto fica translúcido', async ({ page }) => {
      // Arrange
      await openPresentation(page);
      const timeline = await page
        .locator('section#duvidas > .rf-presentation__inner')
        .evaluate((element) => getComputedStyle(element).animationTimeline);
      expect(timeline).toContain('view');

      // Act
      await scrollToEnd(page);

      // Assert
      expect(await translucentTexts(page)).toEqual([]);
    });

    test('T-302 no celular, com o topo da seção a 85% da altura da tela o texto já está inteiro (opacidade 1)', async ({
      page,
    }) => {
      // Arrange
      await openPresentation(page, MOBILE);
      await settle(page);
      const count = await page.locator('.rf-presentation__reveal').count();
      expect(count).toBeGreaterThan(1);

      for (let index = 1; index < count; index += 1) {
        // Act: rola até o topo da seção ficar a 85% da altura da tela (a seção entrou 15% da tela)
        await page.evaluate((position) => {
          const element = document.querySelectorAll<HTMLElement>('.rf-presentation__reveal')[position];
          const top = element.getBoundingClientRect().top + window.scrollY;
          window.scrollTo(0, top - window.innerHeight * 0.85);
        }, index);
        await settle(page);

        // Assert
        const reading = await page.evaluate((position) => {
          const element = document.querySelectorAll<HTMLElement>('.rf-presentation__reveal')[position];
          return {
            top: element.getBoundingClientRect().top / window.innerHeight,
            opacity: Number(getComputedStyle(element).opacity),
          };
        }, index);
        expect(reading.top, `seção ${String(index)} no ponto de leitura`).toBeCloseTo(0.85, 1);
        expect(reading.opacity, `seção ${String(index)} a 85% da tela`).toBe(1);
      }
    });

    test('T-302 a seção ainda não vista aparece animada: começa translúcida abaixo da tela e termina inteira', async ({
      page,
    }) => {
      // Arrange
      await openPresentation(page);
      await screenTransitionEnded(page);
      const section = page.locator('section#duvidas > .rf-presentation__inner');
      const opacity = (): Promise<number> => section.evaluate((element) => Number(getComputedStyle(element).opacity));

      // Act
      const below = await opacity();
      await scrollToEnd(page);
      const after = await opacity();

      // Assert
      expect(below).toBeLessThan(1);
      expect(after).toBe(1);
    });
  });
});
