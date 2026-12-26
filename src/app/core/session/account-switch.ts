import { inject, Injectable } from '@angular/core';
import { Session } from './session';

/** O aviso de que a aba passou a mostrar outra conta: a porta o arma, e a Início o mostra uma vez. */
@Injectable({ providedIn: 'root' })
export class AccountSwitch {
  private readonly session = inject(Session);
  private pending = false;

  expect(): void {
    this.pending = true;
  }

  forget(): void {
    this.pending = false;
  }

  /** O e-mail da conta nova, na primeira leitura depois da troca; `null` se não houve troca. */
  take(): string | null {
    const user = this.session.user();
    if (!this.pending || user === null) return null;
    this.pending = false;
    return user.email;
  }
}
