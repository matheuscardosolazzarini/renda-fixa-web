import { DOCUMENT, inject, InjectionToken } from '@angular/core';

const LOCK_NAME = 'rende-sessao';
/** Quanto se espera a vez antes de desistir sem ter enviado nada. */
export const PATIENCE_MS = 15_000;

/** A parte do Web Locks que a sessão usa. */
export interface SessionLocks {
  request<T>(name: string, options: { mode: 'exclusive'; signal: AbortSignal }, task: () => Promise<T>): Promise<T>;
}

/** Nulo fora de um contexto seguro (`http` que não é `localhost`): ali não há Web Locks, e o cookie é recusado. */
export const SESSION_LOCKS = new InjectionToken<SessionLocks | null>('SESSION_LOCKS', {
  providedIn: 'root',
  factory: () => {
    const view = inject(DOCUMENT).defaultView;
    const locks = (view?.navigator as { locks?: LockManager } | undefined)?.locks;
    if (view?.isSecureContext === false || locks === undefined) {
      return null;
    }
    return {
      request: <T>(name: string, options: LockOptions, task: () => Promise<T>) => locks.request(name, options, task),
    };
  },
});

export interface LockedRun<T> {
  /** O resultado da tarefa, ou `not-sent` se a vez não chegou a tempo e ela nunca rodou. */
  readonly done: Promise<T | 'not-sent'>;
  /** A tarefa já começou. */
  sent(): boolean;
}

/**
 * Roda a tarefa sob a trava exclusiva do navegador, que vale entre abas: entrar, criar conta, renovar e sair mexem no
 * mesmo cookie (D-18). A trava só é solta quando a tarefa termina, mesmo que ninguém a espere mais.
 */
export function underSessionLock<T>(locks: SessionLocks | null, task: () => Promise<T>): LockedRun<T> {
  let sent = false;
  if (locks === null) {
    return { done: Promise.resolve('not-sent'), sent: () => sent };
  }
  const giveUp = new AbortController();
  const timer = setTimeout(() => {
    giveUp.abort();
  }, PATIENCE_MS);
  const done = locks
    .request(LOCK_NAME, { mode: 'exclusive', signal: giveUp.signal }, () => {
      sent = true;
      clearTimeout(timer);
      return task();
    })
    .catch((error: unknown) => {
      clearTimeout(timer);
      if (sent) throw error;
      return 'not-sent' as const;
    });
  return { done, sent: () => sent };
}
