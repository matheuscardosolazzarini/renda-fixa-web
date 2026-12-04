import { expect, test, type Locator } from '@playwright/test';
import { openStory } from '../support/storybook';

// QA-W3-05: com `forced-colors: active` o navegador apaga `background-color`. As faixas da régua de IR usavam só o fundo
// e sumiam. Agora cada barra tem borda e as cores de sistema (WCAG 1.4.11). O Chromium só liga a media query; o Firefox
// troca as cores de verdade (projeto `firefox-componentes`). Em ambos os estilos calculados contam a mesma história.
// No tema claro, o Highlight (roxo escuro) quase não se distingue do CanvasText (preto) das faixas passadas: por isso a
// atual também se diferencia pela forma (um contorno com respiro), que não depende da cor do sistema.
const RULER_STORY = 'componentes-régua-de-ir--terceira-faixa';

test.use({ forcedColors: 'active', viewport: { width: 1280, height: 800 } });

interface BarStyle {
  readonly borderWidth: number;
  readonly borderStyle: string;
  readonly borderColor: string;
  readonly background: string;
  readonly adjust: string;
  readonly outlineStyle: string;
  readonly outlineWidth: number;
  readonly outlineOffset: number;
}

async function barStyles(bars: Locator): Promise<BarStyle[]> {
  return bars.evaluateAll((elements) =>
    elements.map((bar) => {
      const style = getComputedStyle(bar);
      return {
        borderWidth: parseFloat(style.borderTopWidth),
        borderStyle: style.borderTopStyle,
        borderColor: style.borderTopColor,
        background: style.backgroundColor,
        adjust: style.getPropertyValue('forced-color-adjust'),
        outlineStyle: style.outlineStyle,
        outlineWidth: parseFloat(style.outlineWidth),
        outlineOffset: parseFloat(style.outlineOffset),
      };
    }),
  );
}

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe(`rf-tax-ruler em cores forçadas, tema ${colorScheme === 'dark' ? 'escuro' : 'claro'}`, () => {
    test.use({ colorScheme });

    test('as quatro faixas têm borda visível, e a ainda não alcançada é tracejada', async ({ page }) => {
      // Arrange
      await openStory(page, RULER_STORY);
      await expect(page.locator('rf-tax-ruler li')).toHaveCount(4);

      // Act
      const styles = await barStyles(page.locator('.rf-tax-ruler__bar'));

      // Assert: terceira faixa = duas já passadas, a atual e a que ainda vai chegar
      expect(styles).toHaveLength(4);
      for (const style of styles) {
        expect(style.borderWidth).toBeGreaterThan(0);
        expect(style.borderStyle).not.toBe('none');
        expect(style.borderColor).not.toBe('rgba(0, 0, 0, 0)');
      }
      expect(styles[3].borderStyle).toBe('dashed');
      expect(styles.slice(0, 3).every((style) => style.borderStyle === 'solid')).toBe(true);
    });

    test('a faixa atual se distingue das passadas e da que vem depois por cor de sistema, além do texto "você está aqui"', async ({
      page,
    }) => {
      // Arrange
      await openStory(page, RULER_STORY);
      await expect(page.locator('rf-tax-ruler li')).toHaveCount(4);

      // Act
      const [past, , current, upcoming] = await barStyles(page.locator('.rf-tax-ruler__bar'));
      const empty = 'rgba(0, 0, 0, 0)';

      // Assert: o fundo da atual existe e é diferente do das passadas; a futura fica só no contorno
      expect(current.adjust).toBe('none');
      expect(current.background).not.toBe(empty);
      expect(current.background).not.toBe(past.background);
      expect(current.background).not.toBe(upcoming.background);
      await expect(page.getByText('você está aqui')).toHaveCount(1);
    });

    test('a faixa atual se distingue também pela forma (contorno com respiro), não só pela cor do sistema', async ({
      page,
    }) => {
      // Arrange
      await openStory(page, RULER_STORY);
      await expect(page.locator('rf-tax-ruler li')).toHaveCount(4);

      // Act
      const [first, second, current, upcoming] = await barStyles(page.locator('.rf-tax-ruler__bar'));

      // Assert: só a atual tem contorno, afastado da barra; as passadas e a que vem depois não têm
      expect(current.outlineStyle).toBe('solid');
      expect(current.outlineWidth).toBeGreaterThan(0);
      expect(current.outlineOffset).toBeGreaterThan(0);
      for (const other of [first, second, upcoming]) {
        expect(other.outlineStyle).toBe('none');
      }
    });
  });
}
