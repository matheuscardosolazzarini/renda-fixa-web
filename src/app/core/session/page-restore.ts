import { DOCUMENT } from '@angular/common';
import { afterNextRender, DestroyRef, effect, inject, Injectable, Injector, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RenewalOutcome, Session } from './session';

export type RestoreState = 'shown' | 'checking' | 'failed';

/** Classe no `<html>` que tira a conta de vista (`styles.scss`). */
const VEILED_CLASS = 'rf-veiled';
const NEUTRAL_TITLE = 'Rende';

/**
 * Uma página guardada no cache de ida e volta não recebe os avisos das outras abas (D-18). O conteúdo da conta some já no
 * `pagehide`, direto no DOM, antes de o navegador guardar a página, e só volta depois de a sessão ser renovada.
 */
@Injectable({ providedIn: 'root' })
export class PageRestore {
  private readonly session = inject(Session);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly stateSignal = signal<RestoreState>('shown');
  private title: string | null = null;

  readonly state = this.stateSignal.asReadonly();

  constructor() {
    const view = this.document.defaultView;
    const hide = (event: PageTransitionEvent): void => {
      this.hide(event);
    };
    const show = (event: PageTransitionEvent): void => {
      this.show(event);
    };
    view?.addEventListener('pagehide', hide);
    view?.addEventListener('pageshow', show);
    inject(DestroyRef).onDestroy(() => {
      view?.removeEventListener('pagehide', hide);
      view?.removeEventListener('pageshow', show);
    });
    // Sessão encerrada ou trocada: o que estava escondido sai da tela na próxima renderização.
    this.session.ended.pipe(takeUntilDestroyed()).subscribe(() => {
      this.reveal();
    });
    // A volta falhou, e uma renovação deu certo depois por outro caminho: é a mesma conta, porque outra teria encerrado
    // esta antes (`ended`). `user` é um objeto novo a cada confirmação.
    effect(() => {
      if (this.session.user() === null) return;
      untracked(() => {
        if (this.stateSignal() === 'failed') this.reveal();
      });
    });
  }

  /** Renova antes de mostrar. Falhou: continua escondido, sem ser destruído. */
  async confirm(): Promise<RenewalOutcome> {
    this.stateSignal.set('checking');
    const outcome = await this.session.renewAfterRestore();
    if (outcome === 'failed') {
      this.stateSignal.set('failed');
    } else {
      this.reveal();
    }
    return outcome;
  }

  private hide(event: PageTransitionEvent): void {
    // Sem `persisted` a página é descartada: não há o que mostrar de volta.
    if (!event.persisted || this.session.status() !== 'active') return;
    this.stateSignal.set('checking');
    this.document.documentElement.classList.add(VEILED_CLASS);
    if (this.document.querySelector('main[data-rf-account]') !== null && this.title === null) {
      this.title = this.document.title;
      this.document.title = NEUTRAL_TITLE;
    }
  }

  private show(event: PageTransitionEvent): void {
    if (!event.persisted) {
      this.reveal();
    } else if (this.stateSignal() !== 'shown') {
      void this.confirm();
    }
  }

  private reveal(): void {
    if (this.stateSignal() === 'shown') return;
    this.stateSignal.set('shown');
    // Só depois de renderizar: quem sai da tela sai antes de a classe deixar de escondê-lo.
    afterNextRender(
      () => {
        if (this.stateSignal() !== 'shown') return;
        this.document.documentElement.classList.remove(VEILED_CLASS);
        if (this.title !== null && this.document.title === NEUTRAL_TITLE) this.document.title = this.title;
        this.title = null;
      },
      { injector: this.injector },
    );
  }
}
