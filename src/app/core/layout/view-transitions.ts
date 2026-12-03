import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import { ViewTransitionInfo } from '@angular/router';
import { RouteFocus } from './route-focus';

// Com movimento reduzido a troca de tela é instantânea (DESIGN.md, seção 9). O Router chama esta função
// dentro de um contexto de injeção; a janela vem do DOCUMENT para o teste poder substituir o matchMedia.
//
// O pulo espera a transição ficar pronta (`ready`): pular antes disso rejeita `ready` com "AbortError: Transition was
// skipped", e o Router (em modo de desenvolvimento) registra essa rejeição como erro no console a cada troca de rota.
// Pronta e pulada no mesmo instante, a transição termina sem desenhar quadro nenhum e sem rejeitar nada.
export function skipTransitionWhenReducedMotion(info: ViewTransitionInfo): void {
  // `Partial`: há janelas (ambientes de teste, WebViews antigas) sem `matchMedia`.
  const view: Partial<Window> | null = inject(DOCUMENT).defaultView;
  const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduced) {
    const { transition } = info;
    transition.ready.then(
      () => {
        transition.skipTransition();
      },
      // `ready` rejeitada por outro motivo (a atualização do DOM falhou): não há o que pular, e o Router já a registra.
      () => undefined,
    );
  }
}

// Chamado pelo Router a cada View Transition criada: respeita o movimento reduzido e entrega a transição ao
// `RouteFocus`, que só foca o `<h1>` depois que a tela nova entra no DOM (R2).
export function onViewTransitionCreated(info: ViewTransitionInfo): void {
  skipTransitionWhenReducedMotion(info);
  inject(RouteFocus).trackTransition(info.transition);
}
