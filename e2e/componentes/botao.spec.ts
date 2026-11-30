import { expect, test, type Locator, type Page } from '@playwright/test';
import { openStory, setStoryArgs } from '../support/storybook';

const PRIMARY = 'componentes-botão--primario';
const SECONDARY = 'componentes-botão--secundario';
const LINK = 'componentes-botão--link';
const ANCHOR = 'componentes-botão--como-ancora';
const LOADING_ANCHOR = 'componentes-botão--ancora-carregando';

function button(page: Page): Locator {
  return page.locator('[rf-button]');
}

function widthOf(locator: Locator): Promise<number> {
  return locator.evaluate((element) => element.getBoundingClientRect().width);
}

test.describe('rf-button: tamanho em carregamento', () => {
  for (const [name, id] of [
    ['primário', PRIMARY],
    ['secundário', SECONDARY],
    ['link', LINK],
  ] as const) {
    test(`não muda a largura do botão ${name} ao ligar e desligar o carregamento (QA-W2-01)`, async ({ page }) => {
      // Arrange
      await openStory(page, id);
      // A fonte do rótulo carrega sob demanda e muda a largura: mede só depois dela.
      await page.evaluate(() => document.fonts.ready);
      const target = button(page);
      const resting = await widthOf(target);

      // Act
      await setStoryArgs(page, id, { loading: true });
      await expect(target).toHaveAttribute('aria-disabled', 'true');
      const loading = await widthOf(target);
      await setStoryArgs(page, id, { loading: false });
      await expect(target).not.toHaveAttribute('aria-disabled', 'true');
      const back = await widthOf(target);

      // Assert
      expect(loading).toBeCloseTo(resting, 1);
      expect(back).toBeCloseTo(resting, 1);
    });
  }
});

test.describe('rf-button: âncora', () => {
  test('o clique do meio e o clique com Ctrl ou Shift em âncora carregando não abrem outra aba (QA-W2-02)', async ({
    page,
  }) => {
    // Arrange
    await openStory(page, LOADING_ANCHOR);
    const link = page.getByRole('link');
    await expect(link).toHaveAttribute('aria-disabled', 'true');
    const opened: string[] = [];
    page.context().on('page', (popup) => opened.push(popup.url()));
    await page.evaluate(() => {
      window.__rfAuxclicks = [];
      // Na captura do documento, antes do botão: guarda o evento e lê o `defaultPrevented` depois que ele terminou.
      document.addEventListener('auxclick', (event) => window.__rfAuxclicks?.push(event), { capture: true });
    });

    // Act: `force`, porque o Playwright trata `aria-disabled` como "não habilitado" e não clicaria
    await link.click({ button: 'middle', force: true });
    await link.click({ modifiers: ['Control'], force: true });
    await link.click({ modifiers: ['Shift'], force: true });
    await page.waitForTimeout(300);

    // Assert
    expect(await page.evaluate(() => window.__rfAuxclicks?.map((event) => event.defaultPrevented))).toEqual([true]);
    expect(opened).toEqual([]);
    expect(page.context().pages()).toHaveLength(1);
  });

  test('fora do carregamento, o clique do meio na âncora abre o destino em outra aba (QA-W2-02)', async ({ page }) => {
    // Arrange
    await openStory(page, ANCHOR);
    const link = page.getByRole('link');
    await expect(link).not.toHaveAttribute('aria-disabled', 'true');
    const popup = page.context().waitForEvent('page');

    // Act
    await link.click({ button: 'middle' });

    // Assert
    expect(new URL((await popup).url()).hash).toBe('#investimentos');
  });
});

declare global {
  interface Window {
    __rfAuxclicks?: Event[];
  }
}
