/** O papel explícito de cada parte da tabela quando o `display` a tira da semântica nativa (cartão no celular). */
const ROLE_BY_SELECTOR: readonly (readonly [string, string])[] = [
  ['thead, tbody, tfoot', 'rowgroup'],
  ['tr', 'row'],
  ['th', 'columnheader'],
  ['td', 'cell'],
];

/** Marca os papéis que este arquivo pôs, para tirar só eles e nunca um papel que o consumidor tenha escrito. */
const MARKER = 'data-rf-table-role';

/**
 * Põe `role` explícito na tabela projetada e em suas partes. O Chromium e o WebKit perdem a semântica de tabela quando
 * o CSS troca o `display` (o layout de cartão faz isso), então o papel precisa vir escrito. Não mexe no que já tem
 * `role` e não duplica o trabalho em chamadas seguidas (as linhas podem chegar depois).
 */
export function applyTableRoles(table: HTMLTableElement): void {
  setRole(table, 'table');
  for (const [selector, role] of ROLE_BY_SELECTOR) {
    for (const element of table.querySelectorAll(selector)) {
      setRole(element, role);
    }
  }
}

/** Desfaz o `applyTableRoles`: a tabela nativa volta a valer sozinha. */
export function removeTableRoles(table: HTMLTableElement): void {
  for (const element of [table, ...table.querySelectorAll(`[${MARKER}]`)]) {
    if (element.hasAttribute(MARKER)) {
      element.removeAttribute('role');
      element.removeAttribute(MARKER);
    }
  }
}

function setRole(element: Element, role: string): void {
  if (!element.hasAttribute('role')) {
    element.setAttribute('role', role);
    element.setAttribute(MARKER, '');
  }
}
