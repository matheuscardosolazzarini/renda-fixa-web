import { expect, test } from '@playwright/test';
import { expectNoViolations } from '../support/axe';
import { openStory } from '../support/storybook';

const UNCHECKED_STORY = 'componentes-caixa-de-marcacao--desmarcado';
const FORM_STORY = 'componentes-caixa-de-marcacao--ligado-a-formulario';

test('rf-checkbox: o rotulo tem area de toque minima de 44px (T-251)', async ({ page }) => {
  // Arrange
  await openStory(page, UNCHECKED_STORY);
  const checkbox = page.getByRole('checkbox');
  const label = page.locator('.rf-checkbox__label');

  // Act
  const bounds = await label.boundingBox();

  // Assert
  await expect(checkbox).toBeVisible();
  expect(bounds).not.toBeNull();
  expect(bounds?.height).toBeGreaterThanOrEqual(44);
  await expectNoViolations(page);
});

test('rf-checkbox: Espaço alterna a caixa ligada ao formulario (T-251)', async ({ page }) => {
  // Arrange
  await openStory(page, FORM_STORY);
  const checkbox = page.getByRole('checkbox');

  // Act
  await checkbox.press('Space');

  // Assert
  await expect(checkbox).not.toBeChecked();
  await checkbox.press('Space');
  await expect(checkbox).toBeChecked();
  await expectNoViolations(page);
});
