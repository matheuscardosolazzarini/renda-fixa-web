import { expect, type Page } from '@playwright/test';
import { overflow } from './fonte';
import { settle } from './storybook';

// RNF-03 e WCAG 1.4.10 (T-308): de 360 a 1440 px a página não rola na horizontal. O gráfico mensal e o de projeção medem o
// próprio espaço e a fonte (ResizeObserver), então a medida é repetida até assentar, depois de cada troca de largura.
export const WIDTHS = [360, 390, 480, 640, 768, 1024, 1280, 1440] as const;

/** Troca a largura da janela, espera o reflow e confere que a página não tem rolagem horizontal. */
export async function expectNoHorizontalScrollAt(page: Page, width: number, context: string): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await settle(page);
  await expect
    .poll(
      async () => {
        const { scrollWidth, clientWidth } = await overflow(page);
        return scrollWidth - clientWidth;
      },
      { message: `rolagem horizontal em ${context}, ${String(width)} px` },
    )
    .toBeLessThanOrEqual(0);
}

/** Percorre todas as larguras, da menor à maior. */
export async function expectNoHorizontalScrollAtAllWidths(page: Page, context: string): Promise<void> {
  for (const width of WIDTHS) {
    await expectNoHorizontalScrollAt(page, width, context);
  }
}
