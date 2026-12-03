import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RfCurrencyPipe } from '../../../shared/format/rf-currency.pipe';
import { RfAmount } from '../../../shared/ui/rf-amount/rf-amount';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';

/**
 * O elemento dominante da Início (CA-01): quanto a pessoa recebe se resgatar tudo, a frase de apoio e as duas ações.
 * Burro: os textos que dependem da data chegam prontos e os valores vêm da API, só formatados (D-07). O "cerca de" fica
 * no número e no "ficou para você"; "Você colocou" nunca leva "cerca de" (UI-09).
 */
@Component({
  selector: 'rf-home-summary',
  imports: [RfAmount, RfButton, RouterLink],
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

  private readonly currency = new RfCurrencyPipe();

  /** "Você colocou R$ X e ficou para você R$ Y, já sem o imposto." ou, no negativo, "… e, já sem o imposto, perdeu R$ Y." */
  protected readonly support = computed(() => {
    const invested = this.currency.transform(this.totalInvestedAmount());
    const yielded = this.currency.transform(this.totalNetYield(), 'unsigned');
    const about = this.approximate() ? 'cerca de ' : '';
    return this.totalNetYield() < 0
      ? `Você colocou ${invested} e, já sem o imposto, perdeu ${about}${yielded}.`
      : `Você colocou ${invested} e ficou para você ${about}${yielded}, já sem o imposto.`;
  });
}
