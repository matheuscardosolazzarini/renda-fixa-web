import { InjectionToken } from '@angular/core';

/** O relógio e o sorteio que a sessão usa, trocados nos testes. */
export interface SessionClock {
  now(): number;
  /** Número em `[0, 1)`, para as abas não repetirem juntas. */
  random(): number;
}

export const SESSION_CLOCK = new InjectionToken<SessionClock>('SESSION_CLOCK', {
  providedIn: 'root',
  factory: () => ({ now: () => Date.now(), random: () => Math.random() }),
});
