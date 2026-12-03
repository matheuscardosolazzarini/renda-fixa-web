import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { PortfolioSummary } from '../../../core/portfolio/portfolio.models';
import type { ReferenceDateTexts } from '../../../core/portfolio/reference-date-texts';
import { CompositionSegment, RfCompositionBar } from '../../../shared/ui/rf-composition-bar/rf-composition-bar';

/**
 * "Para onde vai o seu dinheiro": a barra de composição com os totais do consolidado e a linha da data usada. Burro: a
 * barra recebe o `totalGrossAmount` como base e os quatro totais da API como segmentos, e só ela faz a conta de geometria
 * (D-07, UI-01).
 */
@Component({
  selector: 'rf-home-breakdown',
  imports: [RfCompositionBar],
  templateUrl: './home-breakdown.html',
  styleUrl: './home-breakdown.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-home-breakdown' },
})
export class HomeBreakdown {
  readonly summary = input.required<PortfolioSummary>();
  /** Os textos da data usada: a linha "valores de hoje, dd/mm/aaaa" e a descrição da barra. */
  readonly texts = input.required<ReferenceDateTexts>();
  /** Algum valor da resposta é estimado ou projetado (CA-03): a legenda da barra leva "cerca de". */
  readonly approximate = input(false);

  protected readonly segments = computed<CompositionSegment[]>(() => {
    const summary = this.summary();
    return [
      { kind: 'invested', label: 'Você colocou', amount: summary.totalInvestedAmount },
      { kind: 'net-yield', label: 'Ficou para você', amount: summary.totalNetYield },
      { kind: 'tax', label: 'Imposto de Renda', amount: summary.totalTaxAmount },
      { kind: 'iof', label: 'IOF', amount: summary.totalIofAmount },
    ];
  });
}
