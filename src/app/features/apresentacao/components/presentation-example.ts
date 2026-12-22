import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RfAmount } from '../../../shared/ui/rf-amount/rf-amount';
import { CompositionSegment, RfCompositionBar } from '../../../shared/ui/rf-composition-bar/rf-composition-bar';

/** Os valores do exemplo, no formato do consolidado da API. Chegam prontos: o componente só os mostra (D-07). */
export interface ExampleValues {
  /** O que o extrato mostra (`totalGrossAmount`), a base das larguras da barra. */
  readonly statement: number;
  readonly invested: number;
  readonly netYield: number;
  readonly tax: number;
  readonly iof: number;
  /** Se você resgatar hoje, recebe (`netAmount`). */
  readonly received: number;
}

/**
 * O cartão de exemplo da abertura: o "recebe hoje" e a mesma barra de composição da Início, com a legenda dela. Os
 * valores são fixos e fictícios, vindos da página; nenhuma conta (D-07).
 */
@Component({
  selector: 'rf-presentation-example',
  imports: [RfAmount, RfCompositionBar],
  templateUrl: './presentation-example.html',
  styleUrl: './presentation-example.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-presentation-example' },
})
export class PresentationExample {
  readonly values = input.required<ExampleValues>();

  protected readonly segments = computed<readonly CompositionSegment[]>(() => {
    const values = this.values();
    return [
      { kind: 'invested', label: 'Você colocou', amount: values.invested },
      { kind: 'net-yield', label: 'Ficou para você', amount: values.netYield },
      { kind: 'tax', label: 'Imposto de Renda', amount: values.tax },
      { kind: 'iof', label: 'IOF', amount: values.iof },
    ];
  });
}
