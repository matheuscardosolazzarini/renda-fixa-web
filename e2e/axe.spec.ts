import { expect, test, type Page } from '@playwright/test';
import { expectNoViolations } from './support/axe';
import { APP_URL } from './support/servers';

// T-307, metade sem a API: a Apresentação (`/`) e a Sobre o projeto (`/sobre-o-projeto`) não chamam a API, então o axe
// (WCAG 2.2 A e AA) delas roda no projeto `chromium`, sem a stack, nos dois temas e em 1280 e 390 px. As mesmas telas
// também estão em `e2e/api/axe-w5.spec.ts`, com a stack subida. O axe das telas que leem a API fica em `e2e/api/`.

const SIZES = [
  ['1280 px', { width: 1280, height: 900 }],
  ['390 px', { width: 390, height: 844 }],
] as const;

const SCREENS = [
  { name: 'a Apresentação', path: '/', heading: undefined },
  { name: 'a Sobre o projeto', path: '/sobre-o-projeto', heading: 'Como o Rende foi feito' },
] as const;

async function visit(page: Page, path: string, heading: string | undefined): Promise<void> {
  await page.goto(`${APP_URL}${path}`);
  const title = page.getByRole('heading', { level: 1 });
  await (heading === undefined ? expect(title).toBeVisible() : expect(title).toHaveText(heading));
}

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe(`axe sem API, tema ${colorScheme}`, () => {
    test.use({ colorScheme });

    for (const { name, path, heading } of SCREENS) {
      for (const [label, size] of SIZES) {
        test(`T-307 ${name} em ${label} (${colorScheme})`, async ({ page }) => {
          // Arrange
          await page.setViewportSize(size);

          // Act
          await visit(page, path, heading);

          // Assert
          await expectNoViolations(page);
        });
      }
    }
  });
}
