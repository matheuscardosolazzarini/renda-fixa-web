import { type Provider, type Signal } from '@angular/core';
import { AMOUNTS_HIDDEN } from '../../../shared/format/amounts-hidden';

/** O que o app faz com `provideHiddenAmounts()`, com o valor na mão do teste. */
export function amountsHiddenAs(hidden: Signal<boolean>): Provider {
  return { provide: AMOUNTS_HIDDEN, useValue: hidden };
}

const MONEY = /-?R\$\u00a0[\d.]+,\d{2}/g;
const NOTE = 'rf-hidden-amounts-note';

function textWithout(root: Element, selector: string): string {
  const copy = root.cloneNode(true) as Element;
  copy.querySelectorAll(selector).forEach((element) => {
    element.remove();
  });
  return copy.textContent.replace(/[ \t\r\n]+/g, ' ').trim();
}

/** O texto de quem vê, sem a linha que ensina a mostrar os valores. */
export function seen(root: Element): string {
  return textWithout(root, `.cdk-visually-hidden, ${NOTE}`);
}

/** O texto de quem ouve, sem a linha que ensina a mostrar os valores. */
export function heard(root: Element): string {
  return textWithout(root, `[aria-hidden="true"], ${NOTE}`);
}

/** O que a tela à mostra vira quando os valores se escondem: só os valores mudam. O sinal que o formatador escreve fica. */
export function masked(text: string, replacement: string): string {
  return text.replace(MONEY, (money) => (money.startsWith('-') ? `-${replacement}` : replacement));
}

/** A linha que ensina a mostrar os valores, se está à vista (reservando lugar no esqueleto ela não está). */
export function visibleNote(root: Element): HTMLElement | null {
  return root.querySelector<HTMLElement>('.rf-hidden-amounts-note__text:not(.rf-hidden-amounts-note__text--reserved)');
}

export function reservedNote(root: Element): HTMLElement | null {
  return root.querySelector<HTMLElement>('.rf-hidden-amounts-note__text--reserved');
}

/** Os valores que ainda estão no HTML, nas três escritas (`1234.56`, `1234,56` e `1.234,56`), e qualquer "R$". */
export function amountsLeft(root: Element, amounts: readonly number[]): string[] {
  const html = root.outerHTML.replace(/ _ng(?:content|host)-[\w-]+=""/g, '');
  const written = amounts
    .filter((amount) => amount !== 0)
    .flatMap((amount) => {
      const plain = Math.abs(amount).toFixed(2);
      return [plain, plain.replace('.', ','), Math.abs(amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })];
    });
  return ['R$', ...new Set(written)].filter((text) => html.includes(text));
}

/** Todos os números com `Amount` ou `Yield` no nome: os valores em reais de uma resposta da API. */
export function amountsOf(response: unknown): number[] {
  if (Array.isArray(response)) return response.flatMap(amountsOf);
  if (typeof response !== 'object' || response === null) return [];
  return Object.entries(response).flatMap(([key, value]: [string, unknown]) =>
    typeof value === 'number' ? (/(Amount|Yield)$/.test(key) ? [value] : []) : amountsOf(value),
  );
}
