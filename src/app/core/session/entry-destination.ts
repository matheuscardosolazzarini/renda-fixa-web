import { DOCUMENT, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { safeReturnUrl } from './return-url';
import { firstSegment } from './route-access';
import { Session } from './session';

const HOME = '/inicio';

/**
 * Para onde vai quem está numa tela de entrada e passou a estar dentro. Quem leva é a porta do shell e o `guestGuard`:
 * as telas não navegam depois de entrar.
 */
@Injectable({ providedIn: 'root' })
export class EntryDestination {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly origin = inject(DOCUMENT).location.origin;
  /** A conta cuja sessão se perdeu nesta aba: o endereço de volta é dela, e outra conta não o segue. */
  private lostAccount: string | null = null;
  /** Para onde voltar no lugar da tela que a sessão deixou. */
  private replacement: string | null = null;

  constructor() {
    this.session.ended.pipe(takeUntilDestroyed()).subscribe((end) => {
      this.lostAccount = end.reason === 'lost' ? end.userId : null;
      // Vale por um fim de sessão: esta assinatura é anterior à de quem o define.
      this.replacement = null;
    });
  }

  /** O cadastro que parou no meio volta ao depósito do investimento salvo, e não ao formulário que o duplicaria. */
  sendBackTo(url: string): void {
    this.replacement = url;
  }

  returnTo(url: string): string {
    return this.replacement ?? url;
  }

  /** `guestUrl` é o endereço da tela de entrar ou de criar conta, com o `?voltar=`. */
  after(guestUrl: string): string {
    const tree = this.router.parseUrl(guestUrl);
    // Uma conta nova não tem o que o endereço pede.
    if (firstSegment(tree) !== 'entrar') return HOME;
    if (this.lostAccount !== null && this.session.user()?.id !== this.lostAccount) return HOME;
    return safeReturnUrl(tree.queryParams['voltar'], this.origin) ?? HOME;
  }
}
