import { Location } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { belongsToAccount } from '../session/account-state';
import { PAGE_RELOAD } from './page-reload';

/** O que a API acabou de gravar, quando a tela seguinte não abre. */
export type SavedKind = 'deposit' | 'investment' | 'deletion';
const SAVED_KINDS: readonly unknown[] = ['deposit', 'investment', 'deletion'] satisfies SavedKind[];

/** O que vai com o endereço até o documento novo, no `history.state`. */
export interface CarriedState {
  rfSaved?: SavedKind;
  /** A confirmação da tela de destino (UI-07) e a conta que gravou. */
  confirmation?: string;
  accountId?: string;
}

/** Uma escrita gravada, e a tela que faltou abrir. */
export interface SavedWrite {
  kind: SavedKind;
  url: string;
  state: CarriedState;
}

/** Marca, no `history.state` da entrada, o endereço que o app mandou carregar por inteiro. */
const RELOADED_STATE = { rfReloaded: true } as const;

type RecordState = Record<string, unknown>;

/**
 * A carga por inteiro de um endereço que não abriu: quando a imagem do front muda no ar, o pedaço da tela some, e o
 * navegador não o busca de novo no mesmo documento. Vêm o `index.html` novo e, pelo cookie, a mesma sessão. A marca diz
 * ao documento novo que ele já é a segunda tentativa: se falhar também, ninguém recarrega sozinho outra vez.
 */
@Injectable({ providedIn: 'root' })
export class WholeLoad {
  private readonly location = inject(Location);
  private readonly reload = inject(PAGE_RELOAD);

  private readonly arrivedUrl = this.location.path();
  /** O que o documento anterior mandou para este, até a tela abrir ou a sessão acabar. */
  private arrived = this.readArrived();
  /** Este documento foi pedido pelo app, e não pela pessoa. */
  readonly requested = this.arrived !== null;

  /** Pode falhar: o navegador recusa endereços demais no histórico em pouco tempo. */
  load(url: string, replaceUrl: boolean, state: CarriedState = this.carriedTo(url)): void {
    if (replaceUrl) {
      this.mark(url, state);
    } else {
      this.location.go(url, '', { ...state, ...RELOADED_STATE });
    }
    this.reload();
  }

  /** Só troca a entrada do histórico: quem recarregar vai a `url`, com a marca. */
  mark(url: string, state: CarriedState = this.carriedTo(url)): void {
    this.location.replaceState(url, '', { ...state, ...RELOADED_STATE });
  }

  /** A escrita gravada cuja tela é `url`, se quem está na aba é a conta que gravou. */
  savedAt(url: string, accountId: string | null): SavedWrite | null {
    const state = this.carriedTo(url);
    if (state.rfSaved === undefined || accountId === null || !belongsToAccount({ ...state }, accountId)) return null;
    return { kind: state.rfSaved, url, state };
  }

  /** A tela abriu: o aviso do que foi gravado sai do histórico, para uma falha futura não o repetir. */
  opened(): void {
    const state = this.location.getState() as RecordState | null;
    if (state !== null && 'rfSaved' in state) {
      const rest = Object.fromEntries(Object.entries(state).filter(([key]) => key !== 'rfSaved'));
      try {
        this.location.replaceState(this.location.path(true), '', rest);
      } catch {
        // O navegador recusou: o aviso só voltaria se esta tela falhasse num F5, e para a mesma conta.
      }
    }
    this.forget();
  }

  /** O que a conta deixou não passa para a sessão seguinte. */
  forget(): void {
    this.arrived = null;
  }

  private carriedTo(url: string): CarriedState {
    return url === this.arrivedUrl ? (this.arrived ?? {}) : {};
  }

  /** O `history.state` sobrevive à aba e à versão do app: só vale o que tiver a forma certa. */
  private readArrived(): CarriedState | null {
    const state = this.location.getState() as RecordState | null;
    if (state?.['rfReloaded'] !== true) return null;
    const { rfSaved, confirmation, accountId } = state;
    return {
      ...(SAVED_KINDS.includes(rfSaved) ? { rfSaved: rfSaved as SavedKind } : {}),
      ...(typeof confirmation === 'string' ? { confirmation } : {}),
      ...(typeof accountId === 'string' ? { accountId } : {}),
    };
  }
}
