import { DestroyRef, inject, InjectionToken } from '@angular/core';

/** Aviso entre abas: o id da conta, a hora do envio e o motivo. Nunca token, e-mail nem dado da carteira. */
export type SessionMessage =
  | { type: 'started'; userId: string; sentAt: number }
  | { type: 'ended'; userId: string; sentAt: number; reason: 'signed-out' | 'lost' };

export interface SessionChannel {
  post(message: SessionMessage): void;
  /** Só recebe o que as outras abas enviam. */
  listen(listener: (message: SessionMessage) => void): void;
}

function isSessionMessage(data: unknown): data is SessionMessage {
  if (typeof data !== 'object' || data === null) {
    return false;
  }
  const { type, userId, sentAt, reason } = data as Record<string, unknown>;
  if (typeof userId !== 'string' || typeof sentAt !== 'number') {
    return false;
  }
  return type === 'started' || (type === 'ended' && (reason === 'signed-out' || reason === 'lost'));
}

export const SESSION_CHANNEL = new InjectionToken<SessionChannel>('SESSION_CHANNEL', {
  providedIn: 'root',
  factory: () => {
    if (typeof BroadcastChannel === 'undefined') {
      return { post: () => undefined, listen: () => undefined };
    }
    const channel = new BroadcastChannel('rende-sessao');
    inject(DestroyRef).onDestroy(() => {
      channel.close();
    });
    return {
      post: (message) => {
        channel.postMessage(message);
      },
      listen: (listener) => {
        channel.onmessage = ({ data }: MessageEvent<unknown>) => {
          if (isSessionMessage(data)) listener(data);
        };
      },
    };
  },
});
