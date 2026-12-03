import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { RfButton } from '../rf-button/rf-button';
import { RfField, RfFieldControl } from '../rf-field/rf-field';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Seletor da data de referência (UI-08, J-02). Burro: recebe a data em uso e devolve o pedido de troca; quem navega
 * é a página. A data só é aplicada pelo botão "Ver valores" ou pelo Enter (envio do formulário nativo), nunca a cada
 * tecla: o `<input type="date">` do Chromium dispara `change` a cada ano parcial digitado. A data fica como texto
 * `aaaa-mm-dd` o tempo todo (D-07).
 */
@Component({
  selector: 'rf-reference-date',
  imports: [RfButton, RfField, RfFieldControl],
  templateUrl: './rf-reference-date.html',
  styleUrl: './rf-reference-date.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-reference-date' },
})
export class RfReferenceDate {
  /** A data em uso (`aaaa-mm-dd`), ou `null` quando a tela usa a data padrão da API. */
  readonly value = input.required<string | null>();
  /** Mostra "Ver os valores mais recentes": só quando a URL tem uma data escolhida. */
  readonly showLatest = input(false, { transform: booleanAttribute });
  /** Pedido de troca, com a data escolhida (`aaaa-mm-dd`). Não sai com campo incompleto nem com a data em uso. */
  readonly apply = output<string>();
  /** Pedido de voltar aos valores mais recentes (tirar a data da URL). */
  readonly latest = output();

  private readonly control = viewChild.required(RfFieldControl);
  private readonly dateInput = viewChild.required<ElementRef<HTMLInputElement>>('dateInput');

  /** Leva o foco ao campo de data (por exemplo, depois de a troca de data terminar). */
  focus(): void {
    this.control().focus();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const date = this.dateInput().nativeElement.value;
    if (DATE_ONLY.test(date) && date !== this.value()) {
      this.apply.emit(date);
    }
  }

  // O botão some quando a página tira a data da URL: o foco vai ao campo antes, para não se perder.
  protected showLatestValues(): void {
    this.latest.emit();
    this.focus();
  }
}
