import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RfCurrencyPipe } from '../../../shared/format/rf-currency.pipe';

/** "No extrato" e "Você recebe": os dois valores do exemplo, um ao lado do outro. Só formata (D-07). */
@Component({
  selector: 'rf-presentation-compare',
  imports: [RfCurrencyPipe],
  templateUrl: './presentation-compare.html',
  styleUrl: './presentation-compare.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-presentation-compare' },
})
export class PresentationCompare {
  /** O que o extrato mostra. */
  readonly statement = input.required<number>();
  /** O que a pessoa recebe se resgatar. */
  readonly received = input.required<number>();
}
