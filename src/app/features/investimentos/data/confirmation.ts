import { Location } from '@angular/common';
import type { Router } from '@angular/router';
import { belongsToAccount } from '../../../core/session/account-state';

/**
 * Lê uma confirmação da navegação e a apaga do histórico sem mudar o endereço atual (UI-07). A de outra conta é apagada
 * sem ser mostrada.
 */
export function consumeConfirmation(
  router: Router,
  location: Location,
  historyState: unknown = window.history.state,
  accountId: string | null = null,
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
  return belongsToAccount(state, accountId) ? confirmation : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
