import { expect, test, type Page } from '@playwright/test';
import { overflow, useBrowserFont200 } from '../support/fonte';
import { openStory, setStoryArgs } from '../support/storybook';

// O asterisco da nota fica sempre junto dos centavos (nunca sozinho numa linha), e o número no cartão do Detalhe nunca cria
// rolagem horizontal, com sete dígitos, em 390 e 360 px, com a fonte padrão e com a fonte do navegador em 200%. Sem API: as
// histórias do `rf-amount` provam os valores extremos que a API não devolve.

const STORIES = ['componentes-valor--display', 'componentes-valor--hero', 'componentes-valor--dentro-de-um-cartao'];

/** O centro vertical do elemento, para dizer se dois deles estão na mesma linha. */
async function verticalCenter(page: Page, selector: string): Promise<number> {
  return page
    .locator(selector)
    .first()
    .evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return rect.top + rect.height / 2;
    });
}

for (const width of [390, 360]) {
  for (const bigFont of [false, true]) {
    for (const story of STORIES) {
      const scenario = `${story} em ${String(width)} px${bigFont ? ' com a fonte em 200%' : ''}`;

      test(`o asterisco fica na linha dos centavos e não há rolagem horizontal: ${scenario}`, async ({ page }) => {
        // Arrange
        await page.setViewportSize({ width, height: 800 });
        await openStory(page, story);
        const id = story.replace('componentes-valor--', '');
        await setStoryArgs(page, story, { value: 1234567.89, note: true, size: id === 'display' ? 'display' : 'hero' });
        await expect(page.locator('.rf-amount__note')).toHaveText('*');

        // Act
        if (bigFont) {
          await useBrowserFont200(page);
        }

        // Assert
        const { scrollWidth, clientWidth } = await overflow(page);
        expect(scrollWidth, 'rolagem horizontal').toBeLessThanOrEqual(clientWidth);
        const cents = await verticalCenter(page, '.rf-amount__cents');
        const note = await page.locator('.rf-amount__note').first().boundingBox();
        expect(note, 'o asterisco não foi desenhado').not.toBeNull();
        if (note) {
          expect(
            Math.abs(cents - (note.y + note.height / 2)),
            'o asterisco foi para outra linha, longe dos centavos',
          ).toBeLessThan(note.height / 2);
        }
      });
    }
  }
}
