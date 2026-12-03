import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TREASURY_NOTE } from '../../../core/portfolio/portfolio-notices';
import type { ReferenceDateTexts } from '../../../core/portfolio/reference-date-texts';
import { RfAmount } from '../../../shared/ui/rf-amount/rf-amount';
import { CompositionSegment, RfCompositionBar } from '../../../shared/ui/rf-composition-bar/rf-composition-bar';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import type { AssetProjection } from '../data/investment.models';

/**
 * O elemento dominante do Detalhe (CA-14): quanto a pessoa recebe na data usada, a nota do Tesouro, os avisos de
 * estimado e projetado e a barra de composição, num cartão. Burro: os textos que dependem da data chegam prontos e os
 * valores são os da projeção, só formatados (D-07). A barra recebe o `totalGrossAmount` como base e os totais da API
 * como segmentos, e só ela faz a conta de geometria (UI-01).
 */
@Component({
  selector: 'rf-detail-today',
  imports: [RfAmount, RfCompositionBar, RfNotice],
  templateUrl: './detail-today.html',
  styleUrl: './detail-today.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-detail-today' },
})
export class DetailToday {
  readonly projection = input.required<AssetProjection>();
  /** Os textos da data usada: o rótulo do número, a linha da data e a descrição da barra. */
  readonly texts = input.required<ReferenceDateTexts>();
  /** Algum depósito é estimado ou projetado: "cerca de" no número. */
  readonly approximate = input(false);
  /** Tesouro antes do vencimento: o número leva o asterisco e a nota vem logo depois (CA-17). */
  readonly note = input(false);
  /** Os avisos de informação (estimado e projetado), já escritos. */
  readonly notices = input<readonly string[]>([]);
  /** "Venceu em dd/mm/aaaa. Os valores acima são os do vencimento.", quando a data usada alcança o vencimento. */
  readonly maturedText = input<string | null>(null);

  protected readonly treasuryNote = TREASURY_NOTE;

  protected readonly segments = computed<CompositionSegment[]>(() => {
    const projection = this.projection();
    return [
      { kind: 'invested', label: 'Você colocou', amount: projection.totalInvestedAmount },
      { kind: 'net-yield', label: 'Ficou para você', amount: projection.totalNetYield },
      { kind: 'tax', label: 'Imposto de Renda', amount: projection.totalTaxAmount },
      { kind: 'iof', label: 'IOF', amount: projection.totalIofAmount },
    ];
  });
}
