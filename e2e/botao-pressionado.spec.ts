import { expect, test, type Page } from '@playwright/test';
import { openStory } from './support/storybook';

/** Cor computada de um token: o navegador resolve o `var()` num elemento de prova, sem repetir o valor aqui. */
async function colorOf(page: Page, token: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, token);
}

/** O `transform` que a escala do `--motion-press-scale` produz, no formato do `getComputedStyle`. */
async function pressedTransform(page: Page): Promise<string> {
  const scale = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.transform = 'scale(var(--motion-press-scale))';
    document.body.append(probe);
    const transform = getComputedStyle(probe).transform;
    probe.remove();
    return transform;
  });
  expect(scale, 'o token existe e dá uma escala').toMatch(/^matrix\(/);
  return scale;
}

function primaryButton(page: Page): ReturnType<Page['getByRole']> {
  return page.getByRole('button').first();
}

async function transformOf(page: Page): Promise<string> {
  return primaryButton(page).evaluate((element) => getComputedStyle(element).transform);
}

async function backgroundOf(page: Page): Promise<string> {
  return primaryButton(page).evaluate((element) => getComputedStyle(element).backgroundColor);
}

test.describe('rf-button pressionado, com movimento permitido', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('T-78 o primário afunda a escala do --motion-press-scale enquanto o mouse está apertado', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-botão--pressionado');
    const box = await primaryButton(page).boundingBox();
    expect(box).not.toBeNull();
    const expected = await pressedTransform(page);
    expect(await transformOf(page), 'em repouso não há transform').toBe('none');

    // Act
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    }
    await page.mouse.down();

    // Assert
    try {
      await expect.poll(() => transformOf(page)).toBe(expected);
    } finally {
      await page.mouse.up();
    }
  });

  test('T-78 o botão em carregamento não afunda ao pressionar', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-botão--carregando');
    const button = primaryButton(page);
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    const box = await button.boundingBox();
    expect(box).not.toBeNull();

    // Act
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    }
    await page.mouse.down();

    // Assert: espera mais que a transição (--duration-fast) antes de conferir
    try {
      await expect(button).toHaveCSS('cursor', 'progress');
      await page.waitForTimeout(400);
      expect(await transformOf(page)).toBe('none');
    } finally {
      await page.mouse.up();
    }
  });
});

test.describe('rf-button pressionado, com movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('T-78 o primário não afunda e troca o fundo para --color-accent-hover', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-botão--pressionado');
    const box = await primaryButton(page).boundingBox();
    expect(box).not.toBeNull();
    const hover = await colorOf(page, '--color-accent-hover');
    const rest = await colorOf(page, '--color-accent');
    expect(await backgroundOf(page), 'em repouso o fundo é o acento').toBe(rest);

    // Act
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    }
    await page.mouse.down();

    // Assert
    try {
      await expect.poll(() => backgroundOf(page)).toBe(hover);
      expect(await transformOf(page)).toBe('none');
    } finally {
      await page.mouse.up();
    }
  });
});
