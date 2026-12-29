import type { Page } from '@playwright/test';

/** O limite de deslocamento de uma tela no carregamento (DESIGN.md, seção 8: nada pula de lugar). */
export const MAX_CLS = 0.01;

declare global {
  interface Window {
    __rfCls?: number;
  }
}

interface LayoutShiftEntry extends PerformanceEntry {
  readonly value: number;
  readonly hadRecentInput: boolean;
}

/** Roda no navegador antes do app: soma os `layout-shift` sem entrada do usuário em `window.__rfCls`. */
export function watchLayoutShift(): void {
  window.__rfCls = 0;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as LayoutShiftEntry[]) {
      if (!entry.hadRecentInput) {
        window.__rfCls = (window.__rfCls ?? 0) + entry.value;
      }
    }
  }).observe({ type: 'layout-shift', buffered: true });
}

/** A soma até agora; `-1` se `watchLayoutShift` não rodou. */
export const layoutShift = (page: Page): Promise<number> => page.evaluate(() => window.__rfCls ?? -1);
