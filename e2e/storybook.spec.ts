import { expect, test } from '@playwright/test';
import { openStory } from './support/storybook';

test.describe('Storybook isolado', () => {
  test('abrir uma história isolada não gera erro de console e declara o ícone da página (QA-W2-08)', async ({
    page,
  }) => {
    // Arrange
    const missing: string[] = [];
    page.on('response', (response) => {
      if (response.status() === 404) {
        missing.push(response.url());
      }
    });

    // Act
    const probe = await openStory(page, 'fundamentos-movimento--catalogo');

    // Assert
    const icon = page.locator('link[rel~="icon"]');
    await expect(icon).toHaveCount(1);
    const response = await page.request.get(await icon.evaluate((link) => (link as HTMLLinkElement).href));
    expect(response.status()).toBe(200);
    expect(missing).toEqual([]);
    expect(probe.consoleErrors).toEqual([]);
  });
});
