import { expect } from '@playwright/test';
import { fontSize } from './support/fonte';
import { test } from './support/fonte-do-navegador';
import { expectNoHorizontalScrollAtAllWidths, WIDTHS } from './support/rolagem';
import { APP_URL } from './support/servers';

// T-308, metade sem a API: a Apresentação e a Sobre o projeto não rolam na horizontal de 360 a 1440 px, com a fonte padrão e
// com a fonte do navegador em 200% (preferência real, `bigFontPage`). O Detalhe e a tela de CDI e inflação, que leem a API,
// estão em `e2e/api/rolagem-horizontal-w5.spec.ts`.

const SCREENS = [
  { name: 'a Apresentação', path: '/', ready: 'Saiba quanto o seu dinheiro rende de verdade.' },
  { name: 'a Sobre o projeto', path: '/sobre-o-projeto', ready: 'Como o Rende foi feito' },
] as const;

for (const { name, path, ready } of SCREENS) {
  test.describe(`T-308 ${name}`, () => {
    test(`de ${String(WIDTHS[0])} a ${String(WIDTHS[WIDTHS.length - 1])} px, com a fonte padrão, não rola na horizontal`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: WIDTHS[0], height: 900 });

      // Act
      await page.goto(`${APP_URL}${path}`);
      await expect(page.getByRole('heading', { level: 1, name: ready })).toBeVisible();

      // Assert
      await expectNoHorizontalScrollAtAllWidths(page, `${name}, fonte padrão`);
    });

    test(`de ${String(WIDTHS[0])} a ${String(WIDTHS[WIDTHS.length - 1])} px, com a fonte do navegador em 200%, não rola na horizontal`, async ({
      bigFontPage: page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: WIDTHS[0], height: 900 });

      // Act
      await page.goto(`${APP_URL}${path}`);
      await expect(page.getByRole('heading', { level: 1, name: ready })).toBeVisible();

      // Assert
      expect(await fontSize(page, 'html')).toBe('32px');
      await expectNoHorizontalScrollAtAllWidths(page, `${name}, fonte em 200%`);
    });
  });
}
