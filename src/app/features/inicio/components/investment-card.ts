import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { describeInvestment } from '../../../core/portfolio/investment-description';
import { isTreasuryBeforeMaturity, maturityText } from '../../../core/portfolio/investment-status';
import type { InvestmentSummary } from '../../../core/portfolio/portfolio.models';
import { RfAmount } from '../../../shared/ui/rf-amount/rf-amount';
import { RfMoney } from '../../../shared/ui/rf-money/rf-money';
import { describeGain } from '../../../core/portfolio/gain';

/**
 * Um investimento da lista da Início: o nome (o único link, com a área de clique estendida ao cartão por CSS, para o
 * nome acessível ser curto), a descrição, o vencimento e, à direita, "recebe" e "ficou para você". Burro: os valores são
 * os do `byAsset`, só formatados (D-07). "Cerca de" e asterisco seguem os campos do investimento (UI-09, CA-17).
 */
@Component({
  selector: 'rf-investment-card',
  imports: [RfAmount, RfMoney, RouterLink],
  templateUrl: './investment-card.html',
  styleUrl: './investment-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-investment-card' },
})
export class InvestmentCard {
  readonly investment = input.required<InvestmentSummary>();
  /** A data usada (`referenceDate` da resposta): decide "vence em" ou "venceu em" e o asterisco do Tesouro. */
  readonly usedDate = input.required<string>();
  /** O `?data=` atual, repassado ao link do Detalhe; `null` quando a URL não tem data. */
  readonly queryParams = input<Params | null>(null);

  protected readonly description = computed(() => describeInvestment(this.investment().asset));
  protected readonly maturity = computed(() => maturityText(this.investment().asset.maturityDate, this.usedDate()));
  protected readonly approximate = computed(() => this.investment().isEstimated || this.investment().isProjected);
  protected readonly treasuryNote = computed(() => isTreasuryBeforeMaturity(this.investment().asset, this.usedDate()));

  /** O "ficou para você" já com o sinal e o tom: "+" em positivo, "−" em negativo, nada quando zero. */
  protected readonly gain = computed(() => describeGain(this.investment().totalNetYield));
}
