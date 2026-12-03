import type { ViewTransitionInfo } from '@angular/router';

/**
 * Imita o que o navegador faz com a `ViewTransition` que importa para o app: `skipTransition()` chamado antes de a
 * transição estar pronta rejeita `ready` com `AbortError: Transition was skipped`; depois de pronta, não rejeita nada.
 * O teste decide quando a transição fica pronta (`becomeReady`), quando `ready` falha por conta própria (`failReady`) e
 * quando a atualização do DOM termina (`finishUpdate`). Rejeição sem tratamento derruba a execução do Vitest.
 */
export class FakeViewTransition {
  readonly ready: Promise<void>;
  readonly updateCallbackDone: Promise<void>;
  readonly finished: Promise<void>;
  skipCalls = 0;
  /** Verdadeiro se `ready` foi rejeitada (a rejeição que vira "Transition was skipped" no console). */
  readyRejected = false;

  private isReady = false;
  private resolveReady: () => void = () => undefined;
  private rejectReady: (reason: unknown) => void = () => undefined;
  private resolveUpdate: () => void = () => undefined;

  constructor(options: { updateDone?: Promise<void> } = {}) {
    this.ready = new Promise<void>((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    // Trata só a promessa original, como o Router faz; o que o código sob teste encadear precisa se tratar sozinho.
    this.ready.catch(() => {
      this.readyRejected = true;
    });
    this.updateCallbackDone =
      options.updateDone ??
      new Promise<void>((resolve) => {
        this.resolveUpdate = resolve;
      });
    this.finished = this.updateCallbackDone;
  }

  skipTransition(): void {
    this.skipCalls += 1;
    if (!this.isReady) {
      this.rejectReady(new DOMException('Transition was skipped', 'AbortError'));
    }
  }

  becomeReady(): void {
    this.isReady = true;
    this.resolveReady();
  }

  failReady(reason: unknown): void {
    this.rejectReady(reason);
  }

  finishUpdate(): void {
    this.resolveUpdate();
  }

  asInfo(): ViewTransitionInfo {
    return { transition: this } as unknown as ViewTransitionInfo;
  }
}
