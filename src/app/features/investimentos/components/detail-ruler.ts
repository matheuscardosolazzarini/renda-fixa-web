import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { PositionProjection } from '../../../core/portfolio/portfolio.models';
import { RfTaxRuler } from '../../../shared/ui/rf-tax-ruler/rf-tax-ruler';
import { firstDepositRulerTitle } from '../data/deposit-texts';

/**
 * A régua do Imposto de Renda do depósito mais antigo (CA-15): o título diz quando e para quanto o imposto cai, se a API
 * disse (`nextTaxRate` e `nextTaxRateDate`), e a régua marca a faixa que a alíquota do depósito indica. Burro: nenhuma
 * conta de dias ou de datas (D-07).
 */
@Component({
  selector: 'rf-detail-ruler',
  imports: [RfTaxRuler],
  templateUrl: './detail-ruler.html',
  styleUrl: './detail-ruler.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-detail-ruler' },
})
export class DetailRuler {
  /** O depósito mais antigo. */
  readonly oldest = input.required<PositionProjection>();

  protected readonly title = computed(() => firstDepositRulerTitle(this.oldest()));
}
