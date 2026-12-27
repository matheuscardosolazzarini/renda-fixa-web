import { booleanAttribute, ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { AMOUNTS_HIDDEN } from '../../shared/format/amounts-hidden';

/**
 * A linha que diz como mostrar os valores (UI-19), antes do primeiro valor de cada tela com dinheiro. Só existe com os
 * valores escondidos, e a tela só a põe quando há algum valor. Não é anunciada: quem acabou de ligar o interruptor já ouviu
 * o estado dele. Fica em `core` porque são telas de várias features, e uma não importa a outra (D-03).
 */
@Component({
  selector: 'rf-hidden-amounts-note',
  template: `@if (hidden()) {
    <p class="rf-hidden-amounts-note__text" [class.rf-hidden-amounts-note__text--reserved]="reserved()">
      Valores escondidos. Para mostrar, abra Conta e desligue Esconder valores.
    </p>
  }`,
  styleUrl: './hidden-amounts-note.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-hidden-amounts-note' },
})
export class HiddenAmountsNote {
  /** No esqueleto: ocupa o lugar da linha sem mostrá-la, para nada pular quando os valores chegam. */
  readonly reserved = input(false, { transform: booleanAttribute });

  protected readonly hidden = inject(AMOUNTS_HIDDEN);
}
