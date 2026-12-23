import { afterNextRender, type Injector } from '@angular/core';

/**
 * Leva o foco só depois da próxima renderização, para o campo recusado já estar com `aria-invalid` e a mensagem quando o
 * leitor de tela o lê. Se até lá a pessoa levou o foco a outro elemento, ele não é roubado (um elemento que saiu da tela
 * deixa o foco no `<body>`, e aí não há de quem roubar). Com quem pediu destruído, o Angular cancela o pedido.
 */
export function focusAfterRender(document: Document, injector: Injector, focus: () => void): void {
  const origin = document.activeElement;
  afterNextRender(
    () => {
      const active = document.activeElement;
      if (active === origin || active === null || active === document.body) {
        focus();
      }
    },
    { injector },
  );
}
