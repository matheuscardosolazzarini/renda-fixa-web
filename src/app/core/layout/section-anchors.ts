import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';

/**
 * Âncoras locais da Apresentação: leva a seção à tela e o foco a ela. Não usa `withInMemoryScrolling`, que mudaria a
 * rolagem de toda navegação e o foco da R2: aqui só os links da página rolam. A rolagem é suave só quando a pessoa não
 * pediu movimento reduzido, e o foco vai por script, sem mexer na URL nem no histórico. A seção precisa de
 * `tabindex="-1"` para receber o foco.
 */
@Injectable({ providedIn: 'root' })
export class SectionAnchors {
  private readonly document = inject(DOCUMENT);

  /** Rola até o elemento de `id` e leva o foco a ele. Sem elemento com esse `id`, não faz nada. */
  go(id: string): void {
    const target = this.document.getElementById(id);
    if (!target) {
      return;
    }
    target.scrollIntoView({ behavior: this.motionAllowed() ? 'smooth' : 'auto', block: 'start' });
    // `preventScroll`: o foco não interrompe a rolagem suave que acabou de começar.
    target.focus({ preventScroll: true });
  }

  private motionAllowed(): boolean {
    // `Partial`: há janelas (ambientes de teste, WebViews antigas) sem `matchMedia`.
    const view: Partial<Window> | null = this.document.defaultView;
    return view?.matchMedia?.('(prefers-reduced-motion: no-preference)').matches ?? false;
  }
}

/**
 * O clique é o simples, que o link da página trata sozinho: botão principal e nenhuma tecla modificadora. Ctrl, Cmd,
 * Shift e Alt (nova aba, nova janela, baixar) e o botão do meio ficam com o navegador, que abre o `href` de verdade
 * (QA-W5-B04, WCAG 2.1.1).
 */
export function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}
