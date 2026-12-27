import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, RouterLink } from '@angular/router';
import { HiddenAmounts, type UnsavedChoice } from '../../preferences/hidden-amounts';
import { Session, SignOutOutcome } from '../../session/session';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfCheckbox } from '../../../shared/ui/rf-checkbox/rf-checkbox';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';

/** Falha ao sair nunca diz que a pessoa saiu. */
const FAILURES: Record<Exclude<SignOutOutcome, 'signed-out'>, string> = {
  'rate-limited':
    'Muitas tentativas em pouco tempo. Você continua na sua conta: espere um minuto e tente sair de novo.',
  unconfirmed:
    'Não conseguimos confirmar a saída. Considere que a sua conta continua aberta neste navegador e tente de novo.',
};

/** O interruptor diz "ligado" igual nos três casos: sem isto, recarregar mostraria os valores de surpresa. */
const UNSAVED: Record<UnsavedChoice, string> = {
  refused: 'Este navegador não guardou a escolha. Ela vale só nesta aba, até recarregar.',
  'shown-elsewhere': 'Você mostrou os valores em outra aba. Aqui eles continuam escondidos até recarregar.',
};

/**
 * O lugar da conta no cabeçalho (decisão 8 da spec da W8): "Conta", que abre o painel com o e-mail, "Esconder valores"
 * (UI-19) e "Sair"; fora dela, "Entrar"; e nada enquanto não se sabe. O painel é um bloco que abre e fecha, não um menu
 * ARIA.
 */
@Component({
  selector: 'rf-account-menu',
  imports: [RfButton, RfCheckbox, RfNotice, RouterLink],
  templateUrl: './account-menu.html',
  styleUrl: './account-menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-account',
    '(focusout)': 'onFocusOut($event)',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class AccountMenu {
  protected readonly session = inject(Session);
  protected readonly preference = inject(HiddenAmounts);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly trigger = viewChild<unknown, ElementRef<HTMLElement>>('trigger', { read: ElementRef });
  private readonly notice = viewChild(RfNotice);

  /** O primeiro caractere do e-mail, em maiúscula; número ou símbolo, como é. */
  protected readonly initial = computed(() => {
    // A desestruturação anda por code point: um caractere fora do plano básico não fica pela metade.
    const [first = ''] = this.session.user()?.email ?? '';
    return first.toUpperCase();
  });

  // Fim da sessão ou troca de conta: nada do painel da anterior passa para a seguinte.
  protected readonly open = linkedSignal({ source: this.session.generation, computation: () => false });
  protected readonly signingOut = linkedSignal({ source: this.session.generation, computation: () => false });
  protected readonly failure = linkedSignal<number, string | null>({
    source: this.session.generation,
    computation: () => null,
  });

  /** Por que a escolha não vale depois de recarregar, ou `null`. */
  protected readonly unsavedText = computed(() => {
    const reason = this.preference.unsaved();
    return reason === null ? null : UNSAVED[reason];
  });

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof NavigationStart) this.close();
      });
    effect(() => {
      const notice = this.notice();
      if (notice && this.failure()) notice.focus();
    });
    effect(() => {
      const message = this.unsavedText();
      // Com o painel fechado, quem o abrir ouve o texto ao chegar ao interruptor.
      if (message !== null && untracked(this.open)) void this.announcer.announce(message, 'polite');
    });
  }

  protected toggle(): void {
    if (this.open()) {
      this.close();
    } else {
      this.open.set(true);
    }
  }

  /** Enquanto a saída está em andamento o painel não fecha: a falha precisa de um lugar para aparecer. */
  private close(): boolean {
    if (!this.open() || this.signingOut()) return false;
    this.open.set(false);
    this.failure.set(null);
    return true;
  }

  protected onEscape(): void {
    if (this.close()) this.trigger()?.nativeElement.focus();
  }

  protected onDocumentClick(event: Event): void {
    // O caminho do evento vale mesmo que o alvo já tenha saído do DOM.
    if (!event.composedPath().includes(this.host)) this.close();
  }

  /** O foco que vai para fora fecha. Sem destino (clique no texto do painel), não. */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (next instanceof Node && !this.host.contains(next)) this.close();
  }

  protected async signOut(): Promise<void> {
    if (this.signingOut()) return;
    this.failure.set(null);
    this.signingOut.set(true);
    const generation = this.session.generation();
    const outcome = await this.session.signOut();
    // Saiu (ou a sessão acabou no meio): não há mais painel a atualizar.
    if (generation !== this.session.generation()) return;
    this.signingOut.set(false);
    if (outcome !== 'signed-out') this.failure.set(FAILURES[outcome]);
  }
}
