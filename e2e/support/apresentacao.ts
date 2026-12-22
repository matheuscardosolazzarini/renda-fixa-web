import { expect, type Page } from '@playwright/test';
import { APP_URL } from './servers';
import { settle } from './storybook';

export const DESKTOP = { width: 1280, height: 720 };
export const MOBILE = { width: 390, height: 844 };

export async function openPresentation(page: Page, size: { width: number; height: number } = DESKTOP): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(`${APP_URL}/`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** Rola a página até o fim aos poucos, como quem lê, para cada seção passar pela entrada da tela. */
export async function scrollToEnd(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight / 2));
    while (window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 1) {
      window.scrollBy(0, step);
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      });
    }
  });
  await settle(page);
}

/** Os elementos com texto próprio cuja opacidade efetiva (a de todos os ancestrais multiplicada) não é 1. */
export async function translucentTexts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const element of Array.from(document.querySelectorAll<HTMLElement>('main *, header *, footer *'))) {
      const hasOwnText = Array.from(element.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '',
      );
      if (!hasOwnText) {
        continue;
      }
      let opacity = 1;
      for (let current: HTMLElement | null = element; current; current = current.parentElement) {
        opacity *= Number(getComputedStyle(current).opacity);
      }
      if (opacity !== 1) {
        found.push(`${element.tagName.toLowerCase()} "${element.textContent.trim().slice(0, 40)}": ${String(opacity)}`);
      }
    }
    return found;
  });
}
