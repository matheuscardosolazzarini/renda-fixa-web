import { Location } from '@angular/common';
import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { filter, firstValueFrom, map, of, timeout } from 'rxjs';
import { Session } from '../session/session';
import { PAGE_PROBE } from './page-probe';
import { PREVIOUS_ENTRY_PATH } from './previous-entry';
import { type CarriedState, type SavedKind, type SavedWrite, WholeLoad } from './whole-load';

/** A tela a abrir depois de a API gravar, e o que ela diz ao chegar (UI-07). */
export interface NextScreen {
  kind: SavedKind;
  commands: readonly string[];
  confirmation: string;
}

/** O navegador avisa em milésimos que voltou. Depois disto, o aviso não vem mais, e a pessoa não pode ficar presa. */
export const BACK_PATIENCE_MS = 2000;

/**
 * O caminho de uma escrita gravada até a tela seguinte, o mesmo para todas as telas que escrevem. Daqui em diante nada é
 * erro de escrita: quem lesse que falhou enviaria de novo e gravaria duas vezes. O endereço já é o do destino antes de a
 * tela dele chegar, e a entrada do formulário some do histórico: nem F5 nem "Voltar" o reabrem vazio. Se a navegação falha,
 * a tela é carregada por inteiro, uma vez; se nem isso dá, `unopened` diz o que foi gravado e para onde ir.
 *
 * Provido em cada tela que escreve. Quem chama mantém o envio bloqueado depois de `open`.
 */
@Injectable()
export class AfterWrite {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly whole = inject(WholeLoad);
  private readonly probe = inject(PAGE_PROBE);
  private readonly previousPath = inject(PREVIOUS_ENTRY_PATH);
  private readonly location = inject(Location);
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
    // Quem saiu durante o envio não é levado de volta, e a entrada do histórico já é a de outra tela.
    if (this.destroyRef.destroyed) return;
    const accountId = this.session.user()?.id;
    const url = this.router.serializeUrl(this.router.createUrlTree([...commands]));
    const state: CarriedState = { rfSaved: kind, confirmation, accountId };
    const saved: SavedWrite = { kind, url, state };

    const screen = this.router.lastSuccessfulNavigation();
    /**
     * Nenhuma outra tela abriu nem foi pedida, e a conta é a que gravou. Quem saiu no meio do envio não perde o que faz
     * na tela nova. Não basta esta tela existir: a seguinte pode falhar ao ser criada, com o formulário já fora.
     */
    const waiting = (): boolean =>
      this.sameAccount(accountId) &&
      this.router.currentNavigation() === null &&
      this.router.lastSuccessfulNavigation() === screen;
    /** O aviso, se ainda há a quem dar. Com outra navegação em curso, só aparece se ela falhar. */
    const tell = (): void => {
      if (!this.destroyRef.destroyed && this.sameAccount(accountId)) this.failed.set(saved);
    };

    const leaving = this.router.currentNavigation();
    // Com "Voltar" em curso, a entrada atual já é a de trás.
    if (leaving?.trigger !== 'popstate') this.markDestination(saved);
    if (leaving !== null) {
      // A pessoa já pediu outra tela, que ainda não chegou: vale a escolha dela. Se ela não abrir, o aviso aparece.
      this.failed.set(saved);
      return;
    }

    let refused = false;
    try {
      const moved = this.previousPath() !== url || (await this.goBack());
      // Sem o aviso do navegador, a navegação normal ainda leva ao destino, a não ser que a pessoa já tenha pedido outra tela.
      if (!moved && !waiting()) {
        tell();
        return;
      }
      if (await this.router.navigate([...commands], { state: { confirmation, accountId }, replaceUrl: true })) return;
    } catch {
      refused = true;
    }
    // Interrompida por outra navegação não é tela que não abriu: não há o que recarregar.
    if (refused && waiting()) {
      // De novo: ao falhar, o roteador repôs o endereço do formulário, e a conferência pode demorar.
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
    tell();
  }

  /**
   * O destino é a tela de onde o formulário foi aberto: volta à entrada dela, para "Voltar" não mostrar a mesma tela duas
   * vezes. A navegação de quem chama toma o lugar da que o roteador começa, e leva a confirmação. `false` se o navegador não
   * avisou que voltou: ele pode descartar o pedido, por exemplo quando outra troca de endereço chega antes.
   */
  private async goBack(): Promise<boolean> {
    const arrived = firstValueFrom(
      this.router.events.pipe(
        filter((event) => event instanceof NavigationStart && event.navigationTrigger === 'popstate'),
        map(() => true),
        timeout({ first: BACK_PATIENCE_MS, with: () => of(false) }),
      ),
    );
    this.location.back();
    return arrived;
  }

  private sameAccount(accountId: string | undefined): boolean {
    return this.session.user()?.id === accountId;
  }

  /** Já, e não quando a tela chegar: F5 e "Voltar" não reabrem o formulário vazio (como na QA-W4-03). */
  private markDestination({ url, state }: SavedWrite): void {
    try {
      this.whole.mark(url, state);
    } catch {
      // Sem isso, o aviso e o link continuam valendo.
    }
  }
}
