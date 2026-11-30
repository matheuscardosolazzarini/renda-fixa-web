import { expect, test, type Page } from '@playwright/test';
import { listAnimations, openStory, readStories, settle } from './support/storybook';

const stories = readStories();

const SKELETON_STORY = 'componentes-esqueleto--linha';
const MOTION_STORY = 'fundamentos-movimento--catalogo';

async function prefersReducedMotion(page: Page): Promise<boolean> {
  return page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

test.describe('com movimento reduzido (CA-26, metade de animação)', () => {
  test('T-60 a configuração do teste liga o movimento reduzido', async ({ page }) => {
    // Arrange e Act
    await openStory(page, SKELETON_STORY);

    // Assert
    expect(await prefersReducedMotion(page)).toBe(true);
  });

  for (const story of stories) {
    test(`T-60 "${story.title} / ${story.name}" não tem animação rodando, nem depois do mouse e dos cliques`, async ({
      page,
    }) => {
      // Arrange
      await openStory(page, story.id);
      await settle(page);

      // Assert: logo depois da carga
      expect(await listAnimations(page)).toEqual([]);

      // Act: passa o mouse e pressiona cada elemento interativo
      const targets = page.locator(
        'button, a[href], label[for], select, input:not(.cdk-visually-hidden), [tabindex="0"]',
      );
      const total = await targets.count();
      for (let index = 0; index < total; index += 1) {
        const target = targets.nth(index);
        if (!(await target.isVisible())) {
          continue;
        }
        await target.hover();
        await page.mouse.down();
        expect(await listAnimations(page), `com o botão do mouse pressionado em #${String(index)}`).toEqual([]);
        await page.mouse.up();
        await settle(page);
      }

      // Assert: depois da interação
      expect(await listAnimations(page)).toEqual([]);
    });
  }
});

test.describe('contraprova: sem movimento reduzido há animação (T-64)', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('T-64 o rf-skeleton tem o brilho infinito rodando logo depois da carga', async ({ page }) => {
    // Arrange e Act
    await openStory(page, SKELETON_STORY);
    await settle(page);

    // Assert
    expect(await prefersReducedMotion(page)).toBe(false);
    expect(await listAnimations(page)).toContain('animação rf-shimmer running');
  });

  test('T-64 a página Movimento tem as animações do catálogo rodando logo depois da carga', async ({ page }) => {
    // Arrange e Act
    await openStory(page, MOTION_STORY);
    await settle(page);

    // Assert
    const animations = await listAnimations(page);
    expect(animations).toContain('animação rf-shimmer running');
    for (const name of ['rf-enter', 'rf-grow-y', 'rf-grow-x', 'rf-draw', 'rf-pulse']) {
      expect(
        animations.some((line) => line.startsWith(`animação ${name} `)),
        `${name} em ${JSON.stringify(animations)}`,
      ).toBe(true);
    }
  });
});
