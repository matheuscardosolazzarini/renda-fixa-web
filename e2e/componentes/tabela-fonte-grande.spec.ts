import { expect } from '@playwright/test';
import { test } from '../support/fonte-do-navegador';
import { openStory } from '../support/storybook';
import { expectIntact, measure } from '../support/tabela';

// QA-W3-04: com a fonte do navegador em 200% (preferência real, 32 px), a tabela "Seus depósitos" cortava a última coluna
// entre 641 e cerca de 1000 px e, com um depósito de sete dígitos, até em 1280 px (o `rf-table` tem `overflow: hidden`).
// Agora o `rf-table` vira cartões quando o espaço DELE não comporta a tabela (container query). Aqui: nenhuma célula
// cortada, nenhuma rolagem horizontal da página, e os papéis ARIA acompanham o layout que está na tela.
const TABLE_STORY = 'componentes-tabela--depositos';
const SEVEN_DIGITS_STORY = 'componentes-tabela--sete-digitos';
const WIDTHS = [641, 700, 768, 900, 1000, 1100, 1280];

test.describe('rf-table com a fonte do navegador em 200%', () => {
  test('em 900 px nenhuma coluna é cortada e a página não rola na horizontal (QA-W3-04)', async ({
    bigFontPage: page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 900, height: 900 });
    await openStory(page, TABLE_STORY);

    // Act
    const layout = await measure(page);

    // Assert
    expectIntact(layout, '900 px');
  });

  test('em 1280 px com um depósito de sete dígitos nenhuma coluna é cortada (QA-W3-04)', async ({
    bigFontPage: page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 });
    await openStory(page, SEVEN_DIGITS_STORY);

    // Act
    const layout = await measure(page);

    // Assert
    expectIntact(layout, '1280 px, sete dígitos');
    expect(layout.lastColumnText).toBe('R$ 1.357.024,73');
  });

  for (const [name, story] of [
    ['depósitos', TABLE_STORY],
    ['sete dígitos', SEVEN_DIGITS_STORY],
  ] as const) {
    test(`de 641 a 1280 px (${name}) a tabela nunca corta uma coluna e os papéis acompanham o layout`, async ({
      bigFontPage: page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: WIDTHS[0], height: 900 });
      await openStory(page, story);

      for (const width of WIDTHS) {
        // Act
        await page.setViewportSize({ width, height: 900 });
        await expect
          .poll(async () => {
            const current = await measure(page);
            return current.roles.every((role) => (role !== null) === current.cards);
          })
          .toBe(true);
        const layout = await measure(page);

        // Assert
        expectIntact(layout, `${String(width)} px (${name})`);
      }
    });
  }
});

test.describe('rf-table com a fonte padrão (16 px)', () => {
  test('com sete dígitos a tabela aparece e cabe em 1280 px, e vira cartões em 641 px, sem cortar nada', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 });
    await openStory(page, SEVEN_DIGITS_STORY);

    // Act
    const wide = await measure(page);
    await page.setViewportSize({ width: 641, height: 900 });
    await expect
      .poll(async () => {
        const current = await measure(page);
        return current.cards && current.roles.every((role) => role !== null);
      })
      .toBe(true);
    const narrow = await measure(page);

    // Assert
    expectIntact(wide, '1280 px, fonte padrão', 16);
    expect(wide.cards).toBe(false);
    expectIntact(narrow, '641 px, fonte padrão', 16);
    expect(narrow.cards).toBe(true);
  });
});
