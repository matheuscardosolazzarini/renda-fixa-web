import { expect, test, type Page } from '@playwright/test';
import { openStory } from './support/storybook';

declare global {
  interface Window {
    __rfClicks?: number;
  }
}

/** Conta os cliques que chegam ao documento: o que o botão barra (carregando) não chega. */
async function countClicks(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__rfClicks = 0;
    document.addEventListener('click', () => {
      window.__rfClicks = (window.__rfClicks ?? 0) + 1;
    });
  });
}

async function clicks(page: Page): Promise<number> {
  return page.evaluate(() => window.__rfClicks ?? 0);
}

test.describe('rf-button no teclado', () => {
  test('T-68 dispara a ação com Enter e com Espaço', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-botão--primario');
    await countClicks(page);

    // Act
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Cadastrar investimento' })).toBeFocused();
    await page.keyboard.press('Enter');
    const afterEnter = await clicks(page);
    await page.keyboard.press('Space');

    // Assert
    expect(afterEnter).toBe(1);
    expect(await clicks(page)).toBe(2);
  });

  test('T-68 em carregamento o botão recebe foco e não dispara com Enter nem com Espaço', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-botão--carregando');
    await countClicks(page);

    // Act
    await page.keyboard.press('Tab');
    const button = page.getByRole('button', { name: /Salvando/ });
    await expect(button).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');

    // Assert
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(await clicks(page)).toBe(0);
  });
});

test.describe('rf-notice no teclado', () => {
  test('T-69 Tab chega à ação projetada', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-aviso--erro-com-acao');

    // Act
    await page.keyboard.press('Tab');

    // Assert
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeFocused();
  });
});

test.describe('rf-field no teclado', () => {
  test('T-70 Tab chega ao controle e o anel de foco aparece na moldura', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-campo--texto');
    const control = page.getByLabel('Como você quer chamar este investimento');
    const frame = page.locator('.rf-field__frame');
    const ringOf = (selector: 'frame' | 'control'): Promise<string> =>
      (selector === 'frame' ? frame : control).evaluate((element) => {
        const style = getComputedStyle(element);
        return `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`;
      });
    expect(await ringOf('frame')).toMatch(/^none /);

    // Act
    await page.keyboard.press('Tab');

    // Assert: anel de 2px na cor de foco (--palette-ice-300, #A8DDF0), na moldura e não no controle
    await expect(control).toBeFocused();
    expect(await ringOf('frame')).toBe('solid 2px rgb(168, 221, 240)');
    expect(await ringOf('control')).toMatch(/^none /);
  });
});

test.describe('rf-choice no teclado', () => {
  test('T-71 em cartões, as setas mudam a opção escolhida', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-escolha--cartoes');
    const cdb = page.getByRole('radio', { name: 'CDB' });
    const lci = page.getByRole('radio', { name: 'LCI' });
    const tesouro = page.getByRole('radio', { name: 'Tesouro Direto' });

    // Act e Assert
    await page.keyboard.press('Tab');
    await expect(cdb).toBeFocused();
    await expect(cdb).toBeChecked();

    await page.keyboard.press('ArrowDown');
    await expect(lci).toBeFocused();
    await expect(lci).toBeChecked();
    await expect(cdb).not.toBeChecked();

    await page.keyboard.press('ArrowRight');
    await expect(tesouro).toBeFocused();
    await expect(tesouro).toBeChecked();

    await page.keyboard.press('ArrowUp');
    await expect(lci).toBeChecked();
  });

  test('T-71 em pílulas, Espaço alterna aria-pressed', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-escolha--pilulas');
    const pill = page.getByRole('button', { name: 'Sem Imposto de Renda' });

    // Act e Assert
    await page.keyboard.press('Tab');
    await expect(pill).toBeFocused();
    await expect(pill).toHaveAttribute('aria-pressed', 'false');

    await page.keyboard.press('Space');
    await expect(pill).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Space');
    await expect(pill).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('rf-nav no teclado', () => {
  test('T-72 Tab percorre os links na ordem e Enter navega', async ({ page }) => {
    // Arrange
    await openStory(page, 'componentes-navegação--desktop');
    const navigation = page.getByRole('navigation', { name: 'Principal' });
    const names = ['Início', 'Meus investimentos', 'Depósitos', 'CDI e inflação'];
    await expect(navigation.getByRole('link', { name: 'Meus investimentos' })).toHaveAttribute('aria-current', 'page');

    // Act e Assert: a ordem do Tab
    for (const name of names) {
      await page.keyboard.press('Tab');
      await expect(navigation.getByRole('link', { name })).toBeFocused();
    }

    // Act: volta ao terceiro link e aperta Enter
    await page.keyboard.press('Shift+Tab');
    await expect(navigation.getByRole('link', { name: 'Depósitos' })).toBeFocused();
    await page.keyboard.press('Enter');

    // Assert
    await expect(navigation.getByRole('link', { name: 'Depósitos' })).toHaveAttribute('aria-current', 'page');
    await expect(navigation.getByRole('link', { name: 'Meus investimentos' })).not.toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
