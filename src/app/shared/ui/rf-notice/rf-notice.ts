import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';

export type NoticeTone = 'info' | 'error';

/**
 * Aviso em linha. No erro, só o invólucro da mensagem tem `role="alert"`; a ação (`[rfNoticeAction]`) fica fora
 * dele, para o leitor de tela não ler o botão. A informação não tem `role`: os avisos fixos a pessoa lê no fluxo.
 */
@Component({
  selector: 'rf-notice',
  templateUrl: './rf-notice.html',
  styleUrl: './rf-notice.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-notice',
    '[class.rf-notice--info]': "tone() === 'info'",
    '[class.rf-notice--error]': "tone() === 'error'",
  },
})
export class RfNotice {
  /** `info` (gelo) ou `error` (coral, com `role="alert"`). */
  readonly tone = input<NoticeTone>('info');
  /**
   * Só na informação que nasce de uma ação do usuário (a confirmação da UI-07): o texto é anunciado uma vez, em
   * `polite`, depois do primeiro render. No erro o `role="alert"` já anuncia.
   */
  readonly announce = input(false, { transform: booleanAttribute });
  /** Permite que um erro de formulário receba o foco depois de um envio recusado. */
  readonly focusable = input(false, { transform: booleanAttribute });

  private readonly messageBox = viewChild.required<ElementRef<HTMLElement>>('messageBox');
  private readonly liveAnnouncer = inject(LiveAnnouncer);

  constructor() {
    afterNextRender(() => {
      if (this.tone() === 'info' && this.announce()) {
        void this.liveAnnouncer.announce(this.messageBox().nativeElement.textContent.trim(), 'polite');
      }
    });
  }

  focus(): void {
    if (this.focusable()) this.messageBox().nativeElement.focus();
  }
}
