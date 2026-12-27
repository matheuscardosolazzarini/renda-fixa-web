import { expect, test, type Locator } from '@playwright/test';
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

test.describe('interruptor (T-451)', () => {
  const OFF_STORY = 'componentes-caixa-de-marcacao--interruptor-desligado';
  const ON_STORY = 'componentes-caixa-de-marcacao--interruptor-ligado';

  /** O botão é o `::before` do `input`: o deslocamento dele, em pixels, e a transição que está valendo. */
  async function knob(input: Locator): Promise<{ shift: number; transition: string; color: string; track: string }> {
    return input.evaluate((element) => {
      const style = getComputedStyle(element, '::before');
      const shift = style.transform === 'none' ? 0 : new DOMMatrix(style.transform).m41;
      const track = getComputedStyle(element).backgroundColor;
      return { shift, transition: style.transitionDuration, color: style.backgroundColor, track };
    });
  }

  test('a linha inteira troca o estado, com 44px de altura, e Espaço também (T-451)', async ({ page }) => {
    // Arrange
    await openStory(page, OFF_STORY);
    const control = page.getByRole('switch', { name: 'Esconder valores' });
    const row = page.locator('.rf-checkbox__label');
    const box = await row.boundingBox();
    const stage = await page.locator('.stage').boundingBox();
    if (!box || !stage) throw new Error('sem caixa');

    // Act: clica no vão entre o rótulo e o controle
    await page.mouse.click(box.x + box.width * 0.65, box.y + 4);

    // Assert
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeCloseTo(stage.width, 0);
    await expect(control).toBeChecked();
    await control.press('Space');
    await expect(control).not.toBeChecked();
    await expectNoViolations(page);
  });

  test('o estado se lê pela posição do botão, dentro do trilho (T-451)', async ({ page }) => {
    // Arrange e Act
    await openStory(page, OFF_STORY);
    const off = await knob(page.getByRole('switch'));
    await openStory(page, ON_STORY);
    const on = await knob(page.getByRole('switch'));

    // Assert
    expect(off.shift).toBe(0);
    expect(on.shift).toBe(16);
    expect(on.color).not.toBe(off.color);
    await expectNoViolations(page);
  });

  test('com movimento reduzido o botão troca de lado sem deslizar (T-451)', async ({ page }) => {
    // Arrange
    await openStory(page, OFF_STORY);
    const control = page.getByRole('switch');

    // Act
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reduced = await knob(control);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const moving = await knob(control);

    // Assert
    expect(reduced.transition).toBe('0s');
    expect(moving.transition).not.toBe('0s');
  });

  test('em cores forçadas o botão se distingue do trilho, ligado e desligado (T-451)', async ({ page }) => {
    // Arrange
    await page.emulateMedia({ forcedColors: 'active' });

    for (const story of [OFF_STORY, ON_STORY]) {
      // Act
      await openStory(page, story);
      const style = await knob(page.getByRole('switch'));

      // Assert
      expect(style.color).not.toBe(style.track);
    }
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`em cores forçadas o anel de foco usa a cor do sistema, no tema ${colorScheme} (T-451)`, async ({ page }) => {
      // Arrange
      await page.emulateMedia({ forcedColors: 'active', colorScheme });
      await openStory(page, OFF_STORY);

      // Act
      await page.keyboard.press('Tab');
      await expect(page.getByRole('switch')).toBeFocused();

      // Assert: o controle desliga o ajuste automático, então a cor do sistema tem de ser pedida
      const [ring, system] = await page.getByRole('switch').evaluate((element) => {
        const probe = document.body.appendChild(document.createElement('span'));
        probe.style.color = 'CanvasText';
        return [getComputedStyle(element).outlineColor, getComputedStyle(probe).color];
      });
      expect(ring).toBe(system);
    });
  }
});
