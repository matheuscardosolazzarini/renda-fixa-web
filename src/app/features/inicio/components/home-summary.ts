import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RfAmount } from '../../../shared/ui/rf-amount/rf-amount';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfMoney } from '../../../shared/ui/rf-money/rf-money';

/**
 * O elemento dominante da Início (CA-01): quanto a pessoa recebe se resgatar tudo, a frase de apoio e as duas ações.
 * Burro: os textos que dependem da data chegam prontos e os valores vêm da API, só formatados (D-07). O "cerca de" fica
 * no número e no "ficou para você"; "Você colocou" nunca leva "cerca de" (UI-09). Com rendimento negativo a frase diz
 * "perdeu", com o valor sem sinal.
 */
@Component({
  selector: 'rf-home-summary',
  imports: [RfAmount, RfButton, RfMoney, RouterLink],
  templateUrl: './home-summary.html',
  styleUrl: './home-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-home-summary' },
})
export class HomeSummary {
  /** O rótulo do número, escolhido pela data usada ("Se você resgatar tudo hoje, recebe"). */
  readonly headline = input.required<string>();
  readonly totalNetAmount = input.required<number>();
  readonly totalInvestedAmount = input.required<number>();
  readonly totalNetYield = input.required<number>();
  /** Algum valor é estimado ou projetado: "cerca de" no número e no "ficou para você". */
  readonly approximate = input(false);
  /** O número leva o asterisco do Tesouro antes do vencimento. */
  readonly note = input(false);
}
