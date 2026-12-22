import { expect, test, type Page } from '@playwright/test';
import { openStory, settle } from '../support/storybook';

// QA-W2-05: o hover dos cartões do `rf-choice` só vale com ponteiro que passa por cima (`@media (hover: hover)`). Num
// aparelho de toque o `:hover` fica preso depois do dedo sair, então o cartão não pode mudar de fundo.
const CARDS = 'componentes-escolha--cartoes';
// O primeiro cartão da história já vem ligado (fundo de marcado): o teste usa um que não está.
const CARD = '.rf-choice__card:not(.rf-choice__card--checked)';

async function cardBackground(page: Page): Promise<string> {
  const card = page.locator(CARD).first();
  return card.evaluate((element) => getComputedStyle(element).backgroundColor);
}

test.describe('rf-choice cartões: hover (QA-W2-05)', () => {
  test('com mouse, o fundo do cartão muda ao passar por cima', async ({ page }) => {
    // Arrange
    await openStory(page, CARDS);
    await settle(page);
    expect(await page.evaluate(() => window.matchMedia('(hover: hover)').matches)).toBe(true);
    const before = await cardBackground(page);

    // Act
    await page.locator(CARD).first().hover();

    // Assert
    await expect.poll(() => cardBackground(page)).not.toBe(before);
  });

  test.describe('num aparelho de toque', () => {
    test.use({ hasTouch: true, isMobile: true });

    test('o fundo do cartão não muda com o ponteiro em cima, porque o hover não se aplica', async ({ page }) => {
      // Arrange
      await openStory(page, CARDS);
      await settle(page);
      expect(await page.evaluate(() => window.matchMedia('(hover: hover)').matches)).toBe(false);
      const before = await cardBackground(page);

      // Act
      await page.locator(CARD).first().hover();
      await settle(page);

      // Assert
      expect(await cardBackground(page)).toBe(before);
    });
  });
});
