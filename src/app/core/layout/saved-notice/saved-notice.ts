import { Location } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { type SavedKind, type SavedWrite, WholeLoad } from '../whole-load';

/** Os textos de cada escrita (DESIGN.md, seção 8). */
const TEXTS: Record<SavedKind, { title: string; message: string; link: string }> = {
  deposit: {
    title: 'Depósito registrado',
    message: 'O depósito foi registrado, mas não conseguimos abrir a próxima tela.',
    link: 'Abrir o investimento',
  },
  investment: {
    title: 'Investimento salvo',
    message: 'O investimento foi salvo, mas não conseguimos abrir a próxima tela.',
    link: 'Abrir o investimento',
  },
  deletion: {
    title: 'Investimento excluído',
    message: 'O investimento foi excluído, mas não conseguimos abrir a próxima tela.',
    link: 'Abrir Meus investimentos',
  },
};

/** Gravou, e a tela seguinte não abriu: o que foi feito e o link, no lugar do formulário. */
@Component({
  selector: 'rf-saved-notice',
  imports: [RfButton, RfNotice],
  templateUrl: './saved-notice.html',
  styleUrl: './saved-notice.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SavedNotice {
  private readonly whole = inject(WholeLoad);
  private readonly location = inject(Location);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  readonly saved = input.required<SavedWrite>();

  protected readonly texts = computed(() => TEXTS[this.saved().kind]);
  protected readonly href = computed(() => this.location.prepareExternalUrl(this.saved().url));

  constructor() {
    // A aba também: o título que ficou é o do formulário, que ainda pede o envio.
    const title = inject(Title);
    effect(() => {
      title.setTitle(`${this.texts().title} — Rende`);
    });
    // O botão que a pessoa usou saiu da tela com o formulário.
    afterNextRender(() => {
      this.heading().nativeElement.focus();
    });
  }

  /**
   * O link já carrega o destino por inteiro, sem o roteador, que não abriria a tela. O clique comum só acrescenta a
   * confirmação; em outra aba, ou se o navegador recusar o histórico, vale o link.
   */
  protected open(event: MouseEvent): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const { url, state } = this.saved();
    try {
      this.whole.load(url, true, state);
      event.preventDefault();
    } catch {
      // Segue o link.
    }
  }
}
