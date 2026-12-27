import { successEnvelope } from '../../http/testing/envelopes';
import type { SessionChannel, SessionMessage } from '../session-channel';
import type { SessionClock } from '../session-clock';
import type { SessionLocks } from '../session-lock';

/** As contas dos testes; a primeira é a do exemplo do contrato do login (`API.md` do auth). */
export const USER_A = { id: '7c1f0e52-3a4b-4e0d-9b8a-2d5c6f1a9e01', email: 'pessoa@example.com' };
export const USER_B = { id: '2f9d4c1a-8b7e-4a35-9c61-0d4e7b2a5f13', email: 'outra@example.com' };

/** Corpo de sucesso de entrar, criar conta e renovar, no formato do login. */
export function authEnvelope(user: typeof USER_A, accessToken: string, status = 200) {
  return successEnvelope({ accessToken, expiresAt: '2026-12-24T12:15:00+00:00', user }, status);
}

/** Trava exclusiva em memória: atende um pedido por vez, na ordem, como o Web Locks. */
export class FakeLocks implements SessionLocks {
  readonly requests: { name: string; mode: string }[] = [];
  /** Há uma tarefa desta aba rodando sob a trava. */
  busy = false;
  #queue: Promise<unknown> = Promise.resolve();

  request<T>(name: string, options: { mode: 'exclusive'; signal: AbortSignal }, task: () => Promise<T>): Promise<T> {
    this.requests.push({ name, mode: options.mode });
    return new Promise<T>((resolve, reject) => {
      let granted = false;
      options.signal.addEventListener('abort', () => {
        if (!granted) reject(new DOMException('Desistiu da trava.', 'AbortError'));
      });
      this.#queue = this.#queue.then(async () => {
        if (options.signal.aborted) return;
        granted = true;
        this.busy = true;
        await task().then(resolve, reject);
        this.busy = false;
      });
    });
  }

  /** Outra aba fica com a trava até a função devolvida ser chamada. */
  holdElsewhere(): () => void {
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    this.#queue = this.#queue.then(() => held);
    return release;
  }
}

/** Canal entre abas em memória: guarda o que esta aba enviou e entrega o que o teste mandar como se fosse de outra. */
export class FakeChannel implements SessionChannel {
  readonly sent: SessionMessage[] = [];
  #listener: (message: SessionMessage) => void = () => undefined;

  post(message: SessionMessage): void {
    this.sent.push(message);
  }

  listen(listener: (message: SessionMessage) => void): void {
    this.#listener = listener;
  }

  receive(message: SessionMessage): void {
    this.#listener(message);
  }
}

/** Relógio do teste: acompanha os timers falsos e pode saltar (`skew`), como numa aba em segundo plano. */
export class FakeClock implements SessionClock {
  skew = 0;
  randomValue = 0;

  now(): number {
    return Date.now() + this.skew;
  }

  random(): number {
    return this.randomValue;
  }
}
