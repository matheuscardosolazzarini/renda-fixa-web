import { expect, type Page } from '@playwright/test';
import { test } from '../support/fonte-do-navegador';
import { openStory, settle } from '../support/storybook';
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

// Cartões do `rf-table` em 360 e 390 px (a lista "Meus investimentos"): com a fonte em 200% o rótulo e o valor não cabem
// lado a lado. O rótulo não pode ir a uma letra por linha, nem o valor passar da borda do cartão: o rótulo sobe para cima
// do valor (uma coluna só).
const LIST_STORY = 'componentes-tabela--meus-investimentos';
const MIN_LABEL_PX = 64;

interface CardMeasure {
  readonly fontSize: number;
  readonly cards: boolean;
  readonly pageScroll: { scrollWidth: number; clientWidth: number };
  /** Células cujo texto passa da borda do cartão (`tr`), com a medida da sobra. */
  readonly overflowing: string[];
  /** As colunas de cada célula (`grid-template-columns` calculado, em px): uma é rótulo empilhado, duas é lado a lado. */
  readonly tracks: number[][];
}

async function measureCards(page: Page): Promise<CardMeasure> {
  await settle(page);
  return page.evaluate(() => {
    const overflowing: string[] = [];
    const tracks: number[][] = [];
    for (const row of document.querySelectorAll('rf-table tbody tr')) {
      const card = row.getBoundingClientRect();
      for (const cell of row.querySelectorAll('td')) {
        const range = document.createRange();
        range.selectNodeContents(cell);
        const text = range.getBoundingClientRect();
        const box = cell.getBoundingClientRect();
        const right = Math.max(text.right, box.right);
        if (right > card.right + 0.5 || Math.min(text.left, box.left) < card.left - 0.5) {
          overflowing.push(
            `${cell.getAttribute('data-label') ?? '?'} (${String(Math.round(right - card.right))} px além)`,
          );
        }
        tracks.push(
          getComputedStyle(cell)
            .gridTemplateColumns.split(' ')
            .map((track) => parseFloat(track)),
        );
      }
    }
    const table = document.querySelector('rf-table table');
    return {
      fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
      cards: table !== null && getComputedStyle(table).display === 'block',
      pageScroll: {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      },
      overflowing,
      tracks,
    };
  });
}

test.describe('cartões do rf-table com a fonte do navegador em 200% (rótulo empilhado)', () => {
  for (const width of [360, 390]) {
    test(`em ${String(width)} px nenhuma célula do cartão transborda e o rótulo não é espremido`, async ({
      bigFontPage: page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 });
      await openStory(page, LIST_STORY);

      // Act
      const layout = await measureCards(page);

      // Assert
      expect(layout.fontSize, 'a fonte do navegador não está em 32 px').toBe(32);
      expect(layout.cards, 'a tabela deveria estar em cartões').toBe(true);
      expect(layout.overflowing, 'células que passam da borda do cartão').toEqual([]);
      expect(layout.pageScroll.scrollWidth, 'rolagem horizontal da página').toBeLessThanOrEqual(
        layout.pageScroll.clientWidth,
      );
      for (const columns of layout.tracks) {
        // Empilhado (uma coluna) ou, lado a lado, com uma coluna de rótulo de largura razoável.
        expect(columns.length === 1 || columns[0] >= MIN_LABEL_PX, `colunas do cartão: ${columns.join(' / ')}`).toBe(
          true,
        );
      }
      expect(
        layout.tracks.every((columns) => columns.length === 1),
        'com a fonte em 200% o rótulo deveria estar acima do valor',
      ).toBe(true);
    });
  }
});

test.describe('cartões do rf-table com a fonte padrão (rótulo ao lado do valor)', () => {
  for (const width of [360, 390]) {
    test(`em ${String(width)} px o rótulo fica à esquerda do valor, como no artboard do celular`, async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 });
      await openStory(page, LIST_STORY);

      // Act
      const layout = await measureCards(page);

      // Assert
      expect(layout.cards).toBe(true);
      expect(layout.overflowing, 'células que passam da borda do cartão').toEqual([]);
      expect(layout.tracks.every((columns) => columns.length === 2 && columns[0] >= MIN_LABEL_PX)).toBe(true);
    });
  }
});
