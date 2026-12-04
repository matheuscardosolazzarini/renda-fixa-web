import type { Page } from '@playwright/test';
import { settle } from './storybook';

// R1: o tamanho de fonte que a pessoa escolheu no navegador (aqui, 200%) tem de mudar o texto do app (WCAG 1.4.4).
const FONT_200 = 'html { font-size: 200% }';

/** Põe a fonte do navegador em 200%, como quem mexe nas configurações, e espera o reflow. */
export async function useBrowserFont200(page: Page): Promise<void> {
  await page.addStyleTag({ content: FONT_200 });
  await settle(page);
}

/** O tamanho de fonte calculado do primeiro elemento que casa com o seletor. */
export async function fontSize(page: Page, selector: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((element) => getComputedStyle(element).fontSize);
}

/** Largura do conteúdo contra a da janela: `scrollWidth` maior que `clientWidth` é rolagem horizontal. */
export async function overflow(page: Page): Promise<{ scrollWidth: number; clientWidth: number }> {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
}
