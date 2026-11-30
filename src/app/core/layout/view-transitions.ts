import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import { ViewTransitionInfo } from '@angular/router';

// Com movimento reduzido a troca de tela é instantânea (DESIGN.md, seção 9). O Router chama esta função
// dentro de um contexto de injeção; a janela vem do DOCUMENT para o teste poder substituir o matchMedia.
export function skipTransitionWhenReducedMotion(info: ViewTransitionInfo): void {
  // `Partial`: há janelas (ambientes de teste, WebViews antigas) sem `matchMedia`.
  const view: Partial<Window> | null = inject(DOCUMENT).defaultView;
  const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduced) {
    info.transition.skipTransition();
  }
}
