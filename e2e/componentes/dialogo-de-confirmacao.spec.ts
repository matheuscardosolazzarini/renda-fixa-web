import { expect, test } from '@playwright/test';
import { expectNoViolations } from '../support/axe';
import { openStory } from '../support/storybook';

const OPEN_STORY = 'componentes-diálogo-de-confirmação--aberto';

test('rf-confirm-dialog: teclado, restauração do foco e axe em 1280 e 390 px (T-183)', async ({ page }) => {
  // Arrange
  await openStory(page, OPEN_STORY);
  const opener = page.getByRole('button', { name: 'Abrir confirmação' });

  // Act
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await opener.click();
    const dialog = page.getByRole('alertdialog', { name: 'Excluir Reserva de emergência?' });
    const cancel = dialog.getByRole('button', { name: 'Cancelar' });
    const confirm = dialog.getByRole('button', { name: 'Excluir investimento' });
    await expect(dialog).toBeVisible();
    await expect(cancel).toBeFocused();
    await cancel.press('Tab');
    await expect(confirm).toBeFocused();
    await confirm.press('Tab');
    await expect(cancel).toBeFocused();
    await cancel.press('Shift+Tab');
    await expect(confirm).toBeFocused();
    await expectNoViolations(page);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  }

  // Assert
  await expect(opener).toBeVisible();
});

test.describe('rf-confirm-dialog: movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('não inicia animação ao abrir com movimento reduzido (T-252)', async ({ page }) => {
    // Arrange
    await openStory(page, OPEN_STORY);

    // Act
    await page.getByRole('button', { name: 'Abrir confirmação' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Excluir Reserva de emergência?' });
    const animations = await dialog.evaluate((element) => element.getAnimations({ subtree: true }));

    // Assert
    await expect(dialog).toBeVisible();
    expect(animations).toHaveLength(0);
  });
});
