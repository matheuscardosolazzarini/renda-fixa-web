import { expect, type Page } from '@playwright/test';
import { settle } from './storybook';

// R1: o tamanho de fonte que a pessoa escolheu no navegador (aqui, 200%) tem de mudar o texto do app (WCAG 1.4.4).
const FONT_200 = 'html { font-size: 200% }';

/**
 * Põe a fonte do navegador em 200%, como quem mexe nas configurações, e espera o reflow. A folha é construída pelo CSSOM:
 * um `<style>` posto na página é recusado pela Content-Security-Policy do app (W8). Confere que a fonte cresceu de fato,
 * para nenhum teste passar por não ter mudado nada.
 */
export async function useBrowserFont200(page: Page): Promise<void> {
  await page.evaluate((css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }, FONT_200);
  const sizes = await page.evaluate(() => {
    // O padrão do navegador, lido num elemento que não herda da raiz.
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.fontSize = 'initial';
    const initial = parseFloat(getComputedStyle(probe).fontSize);
    probe.remove();
    return { initial, root: parseFloat(getComputedStyle(document.documentElement).fontSize) };
  });
  expect(sizes.root, 'a fonte da raiz em 200% da do navegador').toBe(2 * sizes.initial);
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
