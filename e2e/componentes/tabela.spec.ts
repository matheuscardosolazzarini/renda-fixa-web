import { expect, test } from '@playwright/test';
import { openStory } from '../support/storybook';

const TABLE_STORY = 'componentes-tabela--depositos';
const RULER_STORY = 'componentes-régua-de-ir--terceira-faixa';

test.describe('rf-table no celular (390 px)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('T-124 cada linha vira um cartão e cada valor mostra o rótulo da coluna', async ({ page }) => {
    // Arrange
    await openStory(page, TABLE_STORY);

    // Act
    const rows = page.locator('rf-table tbody tr');
    const first = rows.first();
    const cell = first.locator('td').nth(3);

    // Assert: a linha é um bloco com borda de cartão, e a célula desenha o rótulo com texto alternativo vazio
    await expect(rows).toHaveCount(2);
    expect(await first.evaluate((row) => getComputedStyle(row).display)).toBe('block');
    expect(await first.evaluate((row) => parseFloat(getComputedStyle(row).borderTopWidth))).toBeGreaterThan(0);
    const labels = await first
      .locator('td')
      .evaluateAll((cells) => cells.map((td) => getComputedStyle(td, '::before').content));
    expect(labels).toEqual(['"Depósito" / ""', '"Imposto de Renda" / ""', '"Rendeu" / ""', '"Recebe hoje" / ""']);
    await expect(cell).toBeVisible();
  });

  test('T-124 a árvore de acessibilidade tem table, row, columnheader e cell, sem o rótulo no nome da célula', async ({
    page,
  }) => {
    // Arrange
    await openStory(page, TABLE_STORY);

    // Act
    const snapshot = await page.locator('rf-table').ariaSnapshot();

    // Assert: papéis explícitos e o nome da tabela vindo do <caption>
    expect(snapshot).toContain('- table "Seus depósitos"');
    expect(snapshot).toContain('- row');
    expect(snapshot).toContain('- columnheader "Depósito"');
    expect(snapshot).toContain('- columnheader "Recebe hoje"');
    // O rótulo visível ("Recebe hoje") não faz parte do nome da célula: ela se chama só pelo conteúdo
    expect(snapshot).toContain('- cell "R$ 10.792,25"');
    expect(snapshot).not.toMatch(/- cell "Recebe hoje/);
    await expect(page.getByRole('table', { name: 'Seus depósitos' })).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(3);
    await expect(page.getByRole('cell')).toHaveCount(8);
    await expect(page.getByRole('cell', { name: 'R$ 10.792,25', exact: true })).toHaveCount(1);
    await expect(page.getByRole('cell', { name: 'Recebe hoje R$ 10.792,25' })).toHaveCount(0);
  });

  test('T-124 os papéis explícitos só existem no layout de cartão', async ({ page }) => {
    // Arrange
    await openStory(page, TABLE_STORY);
    const table = page.locator('rf-table table');
    const rolesOf = (): Promise<(string | null)[]> =>
      page
        .locator('rf-table')
        .evaluate((frame) =>
          Array.from(frame.querySelectorAll('table, thead, tbody, tr, th, td')).map((element) =>
            element.getAttribute('role'),
          ),
        );

    // Act
    const inCard = await rolesOf();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(() => table.getAttribute('role')).toBeNull();
    const inTable = await rolesOf();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => table.getAttribute('role')).toBe('table');

    // Assert
    expect(inCard.every((role) => role !== null)).toBe(true);
    expect(inTable.every((role) => role === null)).toBe(true);
  });

  test('o caption continua sendo o nome da tabela, mesmo escondido da vista', async ({ page }) => {
    // Arrange
    await openStory(page, TABLE_STORY);

    // Act
    const box = await page.locator('rf-table caption').boundingBox();

    // Assert
    expect(box).not.toBeNull();
    expect(box?.width).toBeLessThanOrEqual(1);
    expect(box?.height).toBeLessThanOrEqual(1);
    await expect(page.getByRole('table', { name: 'Seus depósitos' })).toBeAttached();
  });
});

test.describe('rf-table no desktop (1280 px)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('T-125 mostra quatro cabeçalhos columnheader e as linhas como linhas de tabela', async ({ page }) => {
    // Arrange
    await openStory(page, TABLE_STORY);

    // Act
    const headers = page.getByRole('columnheader');
    const rowDisplay = await page
      .locator('rf-table tbody tr')
      .first()
      .evaluate((row) => getComputedStyle(row).display);

    // Assert
    await expect(headers).toHaveCount(4);
    await expect(headers.nth(0)).toHaveText('Depósito');
    await expect(headers.nth(3)).toHaveText('Recebe hoje');
    expect(rowDisplay).toBe('table-row');
  });

  test('T-125 os números ficam alinhados à direita, em JetBrains Mono com algarismos de largura fixa', async ({
    page,
  }) => {
    // Arrange
    await openStory(page, TABLE_STORY);
    const cells = page.locator('rf-table tbody td.rf-table__number');

    // Act
    const measures = await cells.evaluateAll((elements) =>
      elements.map((cell) => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        const content = range.getBoundingClientRect();
        const box = cell.getBoundingClientRect();
        const style = getComputedStyle(cell);
        return {
          gap: box.right - parseFloat(style.paddingRight) - content.right,
          fontFamily: style.fontFamily,
          numeric: style.fontVariantNumeric,
        };
      }),
    );

    // Assert
    expect(measures).toHaveLength(4);
    for (const measure of measures) {
      expect(Math.abs(measure.gap)).toBeLessThanOrEqual(1);
      expect(measure.fontFamily).toContain('JetBrains Mono');
      expect(measure.numeric).toContain('tabular-nums');
    }
  });
});

test.describe('reflow em 320 px (WCAG 1.4.10)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const [name, id] of [
    ['a tabela em cartões', TABLE_STORY],
    ['a régua de IR', RULER_STORY],
    ['o seletor de data', 'componentes-seletor-de-data--data-escolhida'],
  ] as const) {
    test(`${name} não cria rolagem horizontal`, async ({ page }) => {
      // Arrange
      await openStory(page, id);

      // Act
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

      // Assert
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});
