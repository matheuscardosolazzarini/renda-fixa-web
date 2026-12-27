import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Injectable, signal } from '@angular/core';

const KEY = 'rende-esconder-valores';
const ON = '1';

/**
 * Por que a escolha desta aba não vale depois de recarregar: o navegador não a guardou, ou outra aba mostrou os valores e a
 * apagou.
 */
export type UnsavedChoice = 'refused' | 'shown-elsewhere';

/**
 * A preferência "Esconder valores" (UI-19 e UI-20). É do navegador, e não da conta: continua ligada depois de sair, de
 * propósito, e por isso não é limpa no fim da sessão. Este é o único arquivo do app que grava no navegador: uma chave com um
 * valor fixo, sem dado da conta nem da carteira (a exceção da D-18; o ESLint e o T-381 só a aceitam aqui).
 *
 * O que vem de fora desta aba só esconde. Mostrar é sempre um clique aqui, ou a recarga: outra aba pode estar numa projeção.
 */
@Injectable({ providedIn: 'root' })
export class HiddenAmounts {
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly hiddenSignal = signal(this.isSaved());
  private readonly unsavedSignal = signal<UnsavedChoice | null>(null);

  readonly hidden = this.hiddenSignal.asReadonly();
  readonly unsaved = this.unsavedSignal.asReadonly();

  constructor() {
    const document = inject(DOCUMENT);
    const onStorage = (event: StorageEvent): void => {
      // Sem chave, o armazenamento inteiro foi apagado.
      if (event.key === KEY || event.key === null) this.readAgain();
    };
    // A página que volta do histórico não recebeu os avisos das outras abas, e a aba parada pode tê-los perdido.
    const onReturn = (): void => {
      this.readAgain();
    };
    this.view?.addEventListener('storage', onStorage);
    this.view?.addEventListener('pageshow', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    inject(DestroyRef).onDestroy(() => {
      this.view?.removeEventListener('storage', onStorage);
      this.view?.removeEventListener('pageshow', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    });
  }

  /** A escolha da pessoa nesta aba. Vale aqui mesmo que o navegador não a guarde. */
  set(hidden: boolean): void {
    this.hiddenSignal.set(hidden);
    try {
      if (hidden) {
        this.view?.localStorage.setItem(KEY, ON);
      } else {
        this.view?.localStorage.removeItem(KEY);
      }
    } catch {
      // Bloqueado ou sem espaço: a leitura abaixo diz se a recarga daria outro resultado.
    }
    this.unsavedSignal.set(this.isSaved() === hidden ? null : 'refused');
  }

  private readAgain(): void {
    if (this.isSaved()) {
      this.hiddenSignal.set(true);
      this.unsavedSignal.set(null);
    } else if (!this.hidden()) {
      this.unsavedSignal.set(null);
    } else if (this.unsaved() === null) {
      this.unsavedSignal.set('shown-elsewhere');
    }
  }

  /** A chave com qualquer valor, até vazio, vale como escondido. Um navegador que recusa o acesso não tem preferência. */
  private isSaved(): boolean {
    try {
      return (this.view?.localStorage.getItem(KEY) ?? null) !== null;
    } catch {
      return false;
    }
  }
}
