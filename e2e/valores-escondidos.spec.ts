import { expect } from '@playwright/test';
import { expectNoViolations } from './support/axe';
import { APP_URL } from './support/servers';
import { test } from './support/sessao-simulada';
import { hiddenNote, HIDDEN_KEY } from './support/valores-escondidos';

// W9, T-464 (CA-51): os exemplos da Apresentação e o texto da Sobre o projeto não são dinheiro da pessoa, e ficam iguais com
// "Esconder valores" ligado. As telas com dinheiro ficam no projeto `conta`, com a API de verdade.

for (const { name, path } of [
  { name: 'Apresentação', path: '/' },
  { name: 'Sobre o projeto', path: '/sobre-o-projeto' },
]) {
  test(`T-464 ${name} é igual com os valores escondidos`, async ({ page }) => {
    // Arrange
    const read = async (): Promise<{ text: string; tree: string }> => {
      await page.goto(`${APP_URL}${path}`);
      await expect(page.locator('h1')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const main = page.getByRole('main');
      return { text: await main.innerText(), tree: await main.ariaSnapshot() };
    };
    const shown = await read();
    expect(shown.text).toContain('R$');

    // Act
    await page.evaluate((key) => {
      localStorage.setItem(key, '1');
    }, HIDDEN_KEY);
    const hidden = await read();

    // Assert
    expect(hidden).toEqual(shown);
    await expect(hiddenNote(page)).toHaveCount(0);
    await expect(page.getByText('valor escondido')).toHaveCount(0);
    await expectNoViolations(page);
  });
}
