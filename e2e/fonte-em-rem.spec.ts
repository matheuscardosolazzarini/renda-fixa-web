import { expect } from '@playwright/test';
import { test } from './support/sessao-simulada';
import { fontSize, overflow, useBrowserFont200 } from './support/fonte';
import { APP_URL } from './support/servers';
import { openStory, setStoryArgs, settle } from './support/storybook';

// R1: o tamanho de fonte que a pessoa escolheu no navegador (aqui, 200%) tem de mudar o texto do app (WCAG 1.4.4). A
// Início e o Detalhe com dados da API em 360 px estão em `e2e/api/rolagem-horizontal.spec.ts` (T-81).

test.describe('R1: fonte do navegador em 200%', () => {
  test('T-79 o corpo passa de 15 para 30 px e o h1 de 34 para 68 px', async ({ page }) => {
    // Arrange
    // O <h1> da Início é de propósito do tamanho do h2 (P8, abaixo do número dominante); o de 34 px é o de Meus investimentos.
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${APP_URL}/investimentos`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await fontSize(page, 'body')).toBe('15px');
    expect(await fontSize(page, 'h1')).toBe('34px');

    // Act
    await useBrowserFont200(page);

    // Assert
    expect(await fontSize(page, 'body')).toBe('30px');
    expect(await fontSize(page, 'h1')).toBe('68px');
  });

  test('com a fonte padrão a barra inferior continua com 61 px e os textos nos tamanhos de referência', async ({
    page,
  }) => {
    // Arrange e Act
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${APP_URL}/investimentos`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Assert
    const bar = await page.getByRole('navigation', { name: 'Principal' }).boundingBox();
    expect(bar?.height).toBe(61);
    expect(await fontSize(page, '.rf-nav__link')).toBe('11px');
    expect(await fontSize(page, 'h1')).toBe('34px');
  });

  for (const width of [360, 320]) {
    test(`T-80 em ${String(width)} px a barra inferior não corta nem sobrepõe os rótulos e o rodapé não fica sob ela`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 640 });
      await page.goto(`${APP_URL}/investimentos`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      // Act
      await useBrowserFont200(page);

      // Assert: cada item contém o próprio texto e não invade o vizinho
      const bar = page.getByRole('navigation', { name: 'Principal' });
      const items = await bar.getByRole('link').evaluateAll((links) =>
        links.map((link) => {
          const box = link.getBoundingClientRect();
          const text = Array.from(link.querySelectorAll<HTMLElement>('span'))
            .filter((span) => span.getBoundingClientRect().width > 0)
            .map((span) => span.getBoundingClientRect());
          return {
            left: box.left,
            right: box.right,
            top: box.top,
            bottom: box.bottom,
            clippedX: link.scrollWidth > link.clientWidth,
            clippedY: link.scrollHeight > link.clientHeight,
            textLeft: Math.min(...text.map((rect) => rect.left)),
            textRight: Math.max(...text.map((rect) => rect.right)),
          };
        }),
      );
      expect(items).toHaveLength(4);
      for (const [index, item] of items.entries()) {
        expect(item.clippedX, `item ${String(index)} cortado na horizontal`).toBe(false);
        expect(item.clippedY, `item ${String(index)} cortado na vertical`).toBe(false);
        expect(item.textLeft, `texto do item ${String(index)} passa da esquerda`).toBeGreaterThanOrEqual(
          item.left - 0.5,
        );
        expect(item.textRight, `texto do item ${String(index)} passa da direita`).toBeLessThanOrEqual(item.right + 0.5);
      }
      for (const [index, [item, next]] of items
        .slice(0, -1)
        .map((item, i) => [item, items[i + 1]] as const)
        .entries()) {
        expect(item.right, `item ${String(index)} sobrepõe o seguinte`).toBeLessThanOrEqual(next.left + 0.5);
      }

      // Assert: no fim da página, o rodapé termina acima da barra
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
      });
      await settle(page);
      const footerLink = page.getByRole('link', { name: 'Como esse projeto foi feito' });
      const linkBox = await footerLink.boundingBox();
      const barBox = await bar.boundingBox();
      expect(linkBox).not.toBeNull();
      expect(barBox).not.toBeNull();
      if (linkBox && barBox) {
        expect(linkBox.y + linkBox.height, 'o rodapé fica sob a barra').toBeLessThanOrEqual(barBox.y);
      }
    });
  }

  for (const [story, value] of [
    ['componentes-valor--display', 1234567.89],
    ['componentes-valor--hero', 1234567.89],
    ['componentes-valor--cerca-de', 1234567.89],
  ] as const) {
    test(`T-81 em 360 px o número dominante (${story}) com ${String(value)} quebra entre "R$" e o valor, sem rolagem horizontal`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 360, height: 640 });
      await openStory(page, story);

      // Act
      await useBrowserFont200(page);
      await setStoryArgs(page, story, { value });
      await expect(page.locator('.rf-amount__main')).toHaveText(/1\.234\.567/);

      // Assert
      const { scrollWidth, clientWidth } = await overflow(page);
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      const main = page.locator('.rf-amount__main');
      const lines = await main.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return new Set(Array.from(range.getClientRects()).map((rect) => Math.round(rect.top))).size;
      });
      expect(lines, 'o número quebra em mais de uma linha só entre R$ e o valor').toBeLessThanOrEqual(2);
    });
  }
});
