import { expect, test, type Page } from '@playwright/test';
import { openPresentation, scrollToEnd } from './support/apresentacao';
import { listAnimations, openStory, readStories, settle } from './support/storybook';

const stories = readStories();

const SKELETON_STORY = 'componentes-esqueleto--linha';
const MOTION_STORY = 'fundamentos-movimento--catalogo';
// W5: as barras mensais (13 meses de CDI, dois parciais; e 12 de inflação, com deflação), com as histórias do componente.
const BARS_STORIES = ['componentes-gráfico-mensal--cdi-treze-meses', 'componentes-gráfico-mensal--inflacao-doze-meses'];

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

// W5 (CA-26, T-277 e T-302): a Apresentação, as barras mensais e (com a API, em `e2e/api/movimento-reduzido-w5.spec.ts`) a
// linha do gráfico do Detalhe. Cada uma tem a metade com movimento reduzido (nada anima, nem depois de rolar ou de
// passar o mouse) e a contraprova com `no-preference`, que prova que a animação existe e o teste enxerga.
test.describe('W5 com movimento reduzido: a Apresentação e as barras mensais não animam', () => {
  test('T-302 a Apresentação não tem animação rodando antes nem depois de rolar até o fim, nem com o botão do mouse pressionado', async ({
    page,
  }) => {
    // Arrange
    await openPresentation(page);
    await settle(page);

    // Act
    const before = await listAnimations(page);
    await scrollToEnd(page);
    const afterScroll = await listAnimations(page);
    await page.getByRole('link', { name: 'Começar agora' }).first().scrollIntoViewIfNeeded();
    await page.getByRole('link', { name: 'Começar agora' }).first().hover();
    await page.mouse.down();
    const afterPress = await listAnimations(page);
    await page.mouse.up();

    // Assert
    expect(await prefersReducedMotion(page)).toBe(true);
    expect(before).toEqual([]);
    expect(afterScroll).toEqual([]);
    expect(afterPress).toEqual([]);
  });

  for (const story of BARS_STORIES) {
    test(`T-277 as barras mensais (${story}) não crescem: nenhuma animação, e as barras estão na altura final`, async ({
      page,
    }) => {
      // Arrange
      await openStory(page, story);
      await settle(page);

      // Act
      const animations = await listAnimations(page);
      const transforms = await page
        .locator('.rf-monthly-bars__bar')
        .evaluateAll((bars) => bars.map((bar) => getComputedStyle(bar).transform));

      // Assert
      expect(animations).toEqual([]);
      expect(transforms.length).toBeGreaterThan(0);
      expect(new Set(transforms)).toEqual(new Set(['none']));
    });
  }
});

test.describe('W5 contraprova: sem movimento reduzido há animação (T-64, T-277, T-302)', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('T-302 a Apresentação tem as seções entrando conforme a rolagem e a barra de composição crescendo', async ({
    page,
  }) => {
    // Arrange e Act
    await openPresentation(page);
    await settle(page);

    // Assert
    expect(await prefersReducedMotion(page)).toBe(false);
    const animations = await listAnimations(page);
    expect(animations.some((line) => line.startsWith('animação rf-enter '))).toBe(true);
    expect(animations.some((line) => line.startsWith('animação rf-grow-x '))).toBe(true);
  });

  for (const story of BARS_STORIES) {
    test(`T-277 as barras mensais (${story}) crescem da base, uma animação por barra`, async ({ page }) => {
      // Arrange e Act
      await openStory(page, story);
      await settle(page);

      // Assert
      const bars = await page.locator('.rf-monthly-bars__bar').count();
      const growing = (await listAnimations(page)).filter((line) => /^animação rf-grow-[xy] /.test(line));
      expect(bars).toBeGreaterThan(0);
      expect(growing).toHaveLength(bars);
    });
  }
});
