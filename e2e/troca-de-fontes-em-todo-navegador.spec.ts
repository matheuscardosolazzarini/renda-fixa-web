import type { Page } from '@playwright/test';
import { expect, familiesIn, holdFonts, TEST_TIMEOUT_MS } from './support/troca-de-fontes';
import { APP_URL } from './support/servers';
import { test } from './support/sessao-simulada';
import { settle } from './support/storybook';

// O Firefox não mede `layout-shift` nem diz a fonte desenhada: aqui se compara o lugar de cada texto da Apresentação antes e
// depois da troca (DESIGN.md, seção 5, "Fonte reserva"). O Chromium roda junto, e o resto está em `troca-de-fontes.spec.ts`.

/** O topo e a altura de cada texto da primeira seção. */
const places = (page: Page): Promise<{ text: string; top: number; height: number }[]> =>
  page.locator('.rf-presentation__intro :is(h1, p, a)').evaluateAll((elements) =>
    elements.map((element) => {
      const { top, height } = element.getBoundingClientRect();
      return { text: element.textContent.trim().slice(0, 30), top: Math.round(top), height: Math.round(height) };
    }),
  );

test.describe.configure({ timeout: TEST_TIMEOUT_MS });

for (const width of [360, 390, 1280]) {
  test(`T-483 Apresentação em ${String(width)} px: cada texto continua no lugar quando as fontes chegam`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 });
    const release = await holdFonts(page);
    await page.goto(`${APP_URL}/`, { waitUntil: 'commit' });
    await expect(page.locator('.rf-presentation__intro a')).toHaveCount(2);
    await expect.poll(() => familiesIn(page, 'loading')).toContain('Space Grotesk');
    await expect.poll(() => familiesIn(page, 'loaded', 'Reserva ')).toContain('Reserva Space Grotesk Arial');
    expect(await familiesIn(page, 'loaded'), 'nenhuma fonte do app chegou ainda').toEqual([]);
    const before = await places(page);

    // Act
    release();
    await expect.poll(() => familiesIn(page, 'loading')).toEqual([]);
    expect(await familiesIn(page, 'loaded')).toEqual(expect.arrayContaining(['Inter', 'Space Grotesk']));
    await settle(page);

    // Assert
    expect(await places(page)).toEqual(before);
  });
}
