import { inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Session } from '../../../core/session/session';

/**
 * O e-mail digitado passa de entrar para criar conta e de volta (WCAG 3.3.7), nunca a senha. Só na memória: a tela que
 * sai o deixa, a que chega o leva, e o fim de uma sessão apaga o que tiver sobrado.
 */
@Injectable({ providedIn: 'root' })
export class TypedEmail {
  private email = '';

  constructor() {
    inject(Session)
      .ended.pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.email = '';
      });
  }

  leave(email: string): void {
    this.email = email;
  }

  /** Entrega uma vez só. */
  take(): string {
    const email = this.email;
    this.email = '';
    return email;
  }
}
