import { expect, test, type Page } from '@playwright/test';
import { openStory, setStoryArgs } from '../support/storybook';

const NARROW = { width: 320, height: 640 };

async function overflow(page: Page): Promise<{ scrollWidth: number; clientWidth: number }> {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
}

test.describe('texto sem espaço não cria rolagem horizontal em 320 px (WCAG 1.4.10)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(NARROW);
  });

  test('rótulo longo do botão (QA-W2-06)', async ({ page }) => {
    // Arrange
    const id = 'componentes-botão--primario';
    const label = 'X'.repeat(120);
    await openStory(page, id);

    // Act
    await setStoryArgs(page, id, { label });
    await expect(page.getByRole('button')).toHaveText(label);

    // Assert
    const { scrollWidth, clientWidth } = await overflow(page);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });

  test('rótulo longo do cartão de escolha (QA-W2-06)', async ({ page }) => {
    // Arrange
    const id = 'componentes-escolha--cartoes';
    const label = 'Z'.repeat(60);
    await openStory(page, id);

    // Act
    await setStoryArgs(page, id, {
      options: [
        { value: 'a', label },
        { value: 'b', label: 'Outro' },
      ],
    });
    await expect(page.getByText(label)).toBeVisible();

    // Assert
    const { scrollWidth, clientWidth } = await overflow(page);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });

  test('rótulo longo da pílula (QA-W2-06)', async ({ page }) => {
    // Arrange
    const id = 'componentes-escolha--pilulas';
    const label = 'Z'.repeat(60);
    await openStory(page, id);

    // Act
    await setStoryArgs(page, id, {
      options: [
        { value: 'a', label },
        { value: 'b', label: 'Outro' },
      ],
    });
    await expect(page.getByRole('button', { name: label })).toBeVisible();

    // Assert
    const { scrollWidth, clientWidth } = await overflow(page);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });

  test('rótulo longo na legenda da barra de composição (QA-W2-06)', async ({ page }) => {
    // Arrange
    const id = 'componentes-barra-de-composição--investimento-tipico';
    const label = `Rótulo ${'W'.repeat(80)}`;
    await openStory(page, id);

    // Act
    await setStoryArgs(page, id, {
      total: 100,
      segments: [
        { kind: 'invested', label, amount: 70 },
        { kind: 'net-yield', label: 'Ficou para você', amount: 30 },
      ],
    });
    await expect(page.getByText(label)).toBeVisible();

    // Assert
    const { scrollWidth, clientWidth } = await overflow(page);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });

  test('mensagem longa e sem espaço do aviso de erro (QA-W5-B06)', async ({ page }) => {
    // Arrange
    const id = 'componentes-aviso--erro';
    const message = 'M'.repeat(500);
    await openStory(page, id);

    // Act
    await setStoryArgs(page, id, { message });
    await expect(page.getByRole('alert')).toHaveText(message);

    // Assert
    const { scrollWidth, clientWidth } = await overflow(page);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });
});
