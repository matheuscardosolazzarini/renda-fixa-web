import { Location } from '@angular/common';
import type { Router } from '@angular/router';

/** Lê uma confirmação da navegação e a apaga do histórico sem mudar o endereço atual (UI-07). */
export function consumeConfirmation(
  router: Router,
  location: Location,
  historyState: unknown = window.history.state,
): string | null {
  const navigationState = router.currentNavigation()?.extras.state;
  const state =
    isRecord(navigationState) && typeof navigationState['confirmation'] === 'string'
      ? navigationState
      : isRecord(historyState)
        ? historyState
        : null;
  if (state === null || typeof state['confirmation'] !== 'string') {
    return null;
  }

  const confirmation = state['confirmation'];
  const currentState = isRecord(historyState) ? { ...historyState } : {};
  delete currentState['confirmation'];
  location.replaceState(location.path(true), '', currentState);
  return confirmation;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
