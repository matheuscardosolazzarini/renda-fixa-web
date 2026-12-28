import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '../session/session';
import { PAGE_PROBE } from './page-probe';
import { type CarriedState, type SavedKind, type SavedWrite, WholeLoad } from './whole-load';

/** A tela a abrir depois de a API gravar, e o que ela diz ao chegar (UI-07). */
export interface NextScreen {
  kind: SavedKind;
  commands: readonly string[];
  confirmation: string;
}

/**
 * O caminho de uma escrita gravada até a tela seguinte, o mesmo para todas as telas que escrevem. Daqui em diante nada é
 * erro de escrita: quem lesse que falhou enviaria de novo e gravaria duas vezes. Se a navegação falha, a tela é carregada
 * por inteiro, uma vez; se nem isso dá, `unopened` diz o que foi gravado e para onde ir.
 *
 * Provido em cada tela que escreve. Quem chama mantém o envio bloqueado depois de `open`.
 */
@Injectable()
export class AfterWrite {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly whole = inject(WholeLoad);
  private readonly probe = inject(PAGE_PROBE);
  private readonly destroyRef = inject(DestroyRef);

  private readonly failed = signal<SavedWrite | null>(null);
  private readonly unopenedState = signal<SavedWrite | null>(null);
  /** A escrita gravada cuja tela não abriu de jeito nenhum: toma o lugar do formulário. */
  readonly unopened = this.unopenedState.asReadonly();

  constructor() {
    // Com outra navegação em curso (a pessoa clicou num link), espera: se ela abrir, esta tela sai; se falhar, o aviso
    // aparece, e o endereço volta a ser o do destino.
    effect(() => {
      const failed = this.failed();
      if (failed === null || this.router.currentNavigation() !== null) return;
      untracked(() => {
        this.unopenedState.set(failed);
        this.markDestination(failed);
      });
    });
  }

  async open({ kind, commands, confirmation }: NextScreen): Promise<void> {
    const accountId = this.session.user()?.id;
    const url = this.router.serializeUrl(this.router.createUrlTree([...commands]));
    const state: CarriedState = { rfSaved: kind, confirmation, accountId };
    const saved: SavedWrite = { kind, url, state };

    const here = !this.destroyRef.destroyed;
    const screen = this.router.lastSuccessfulNavigation();
    /**
     * Nenhuma outra tela abriu nem foi pedida, e a conta é a que gravou. Quem saiu no meio do envio não perde o que faz
     * na tela nova. Não basta esta tela existir: a seguinte pode falhar ao ser criada, com o formulário já fora.
     */
    const waiting = (): boolean =>
      here &&
      this.sameAccount(accountId) &&
      this.router.currentNavigation() === null &&
      this.router.lastSuccessfulNavigation() === screen;

    let refused = false;
    try {
      if (await this.router.navigate([...commands], { state: { confirmation, accountId } })) return;
    } catch {
      refused = true;
    }
    // Interrompida por outra navegação não é tela que não abriu: não há o que recarregar.
    if (refused && waiting()) {
      // Já, porque a conferência pode demorar, e a pessoa pode apertar F5 antes de ela terminar.
      this.markDestination(saved);
      if ((await this.probe(url)) && waiting()) {
        try {
          // No lugar da entrada do formulário: "Voltar" não o reabre, e a troca passa onde uma entrada nova foi recusada.
          this.whole.load(url, true, state);
          return;
        } catch {
          // O navegador recusou mexer no histórico.
        }
      }
    }
    if (!this.destroyRef.destroyed && this.sameAccount(accountId)) this.failed.set(saved);
  }

  private sameAccount(accountId: string | undefined): boolean {
    return this.session.user()?.id === accountId;
  }

  /** F5 e "Voltar" não reabrem o formulário vazio (como na QA-W4-03). */
  private markDestination({ url, state }: SavedWrite): void {
    try {
      this.whole.mark(url, state);
    } catch {
      // Sem isso, o aviso e o link continuam valendo.
    }
  }
}
