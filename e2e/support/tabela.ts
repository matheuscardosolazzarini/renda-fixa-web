import { expect, type Page } from '@playwright/test';
import { BROWSER_FONT_PX } from './fonte-do-navegador';
import { settle } from './storybook';

// Apoio dos testes da tabela "Seus depósitos" com a fonte do navegador em 200% (QA-W3-04): na história do Storybook e na
// tela de verdade. Mede o que a pessoa vê, não o CSS.

export interface Layout {
  readonly fontSize: number;
  readonly pageScroll: { scrollWidth: number; clientWidth: number };
  readonly cards: boolean;
  readonly roles: (string | null)[];
  readonly outside: string[];
  readonly lastColumnText: string;
}

/** Na tela de verdade, a tabela "Seus depósitos" do Detalhe (o gráfico de projeção, antes dela, tem outra rf-table). */
export const DEPOSITS_TABLE = 'rf-detail-deposits rf-table';

/**
 * Mede a tabela como a pessoa a vê: o layout, as células que passam da moldura e os papéis escritos. `selector` escolhe
 * o rf-table; o padrão serve à história do Storybook, que tem uma só.
 */
export async function measure(page: Page, selector = 'rf-table'): Promise<Layout> {
  await settle(page);
  return page.evaluate((hostSelector) => {
    const host = document.querySelector(hostSelector);
    const table = host?.querySelector('table');
    if (!host || !table) {
      throw new Error(`O ${hostSelector} não existe.`);
    }
    const frame = host.getBoundingClientRect();
    const outside: string[] = [];
    for (const cell of host.querySelectorAll('th, td')) {
      const box = cell.getBoundingClientRect();
      // O cabeçalho dos cartões fica só para o leitor de tela (1 px, recortado): não conta como conteúdo à vista.
      if (box.width <= 1 || (cell.closest('thead')?.getBoundingClientRect().width ?? 2) <= 1) {
        continue;
      }
      const range = document.createRange();
      range.selectNodeContents(cell);
      const text = range.getBoundingClientRect();
      const right = Math.max(box.right, text.right);
      const left = Math.min(box.left, text.left);
      if (right > frame.right + 0.5 || left < frame.left - 0.5) {
        outside.push(`${cell.textContent.trim().slice(0, 30)} (${String(Math.round(right - frame.right))} px além)`);
      }
    }
    const lastCell = host.querySelector('tbody tr td:last-child');
    return {
      fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
      pageScroll: {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      },
      cards: getComputedStyle(table).display === 'block',
      roles: Array.from(host.querySelectorAll('table, thead, tbody, tr, th, td')).map((element) =>
        element.getAttribute('role'),
      ),
      outside,
      lastColumnText: lastCell?.textContent.trim() ?? '',
    };
  }, selector);
}

export function expectIntact(layout: Layout, where: string, fontPx: number = BROWSER_FONT_PX): void {
  expect(layout.fontSize, `${where}: a fonte do navegador não está em ${String(fontPx)} px`).toBe(fontPx);
  expect(layout.outside, `${where}: células cortadas pela moldura`).toEqual([]);
  expect(layout.pageScroll.scrollWidth, `${where}: rolagem horizontal da página`).toBeLessThanOrEqual(
    layout.pageScroll.clientWidth,
  );
  expect(layout.lastColumnText, `${where}: a última coluna ("Recebe hoje") ficou sem texto`).toMatch(/^R\$/);
  // Os papéis explícitos existem se, e só se, a tabela está no layout de cartões (senão o leitor de tela perde a tabela).
  const expected = layout.cards;
  expect(
    layout.roles.every((role) => (role !== null) === expected),
    `${where}: papéis ARIA fora de compasso com o layout (${layout.cards ? 'cartões' : 'tabela'}): ${layout.roles.join(',')}`,
  ).toBe(true);
}
