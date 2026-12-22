import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RfMonthlyBars } from '../../../../shared/ui/rf-monthly-bars/rf-monthly-bars';
import { INDEX_NAMES, toMonthlyBars } from '../../data/index-presentation';
import type { IndexView } from '../../data/indexes-api';
import type { IndexKind } from '../../data/index.models';
import { IndexSkeleton } from '../index-skeleton/index-skeleton';

const NO_BARS = 'Sem barras para este período.';

/**
 * A seção "CDI mês a mês" ou "Inflação mês a mês": o `rf-monthly-bars` com o que a API devolveu, ou o estado do
 * indicador. Em erro diz só que o gráfico não carregou (falha de rede e 5xx); no 400 não houve falha, o período é que não
 * vale, e a seção diz o mesmo do vazio, "Sem barras para este período." (decisão de 17/12/2026). Sem `role="alert"` e sem
 * botão: o cartão do mesmo indicador já tem o aviso e a ação, e o leitor de tela não ouve o mesmo alerta duas vezes.
 */
@Component({
  selector: 'rf-index-chart',
  imports: [IndexSkeleton, RfMonthlyBars],
  templateUrl: './index-chart.html',
  styleUrl: './index-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-index-chart',
    role: 'region',
    '[attr.aria-labelledby]': 'titleId()',
    '[attr.aria-busy]': "view().status === 'loading' || view().busy ? 'true' : 'false'",
  },
})
export class IndexChart {
  readonly kind = input.required<IndexKind>();
  readonly view = input.required<IndexView>();

  protected readonly names = computed(() => INDEX_NAMES[this.kind()]);
  protected readonly titleId = computed(() => `rf-index-chart-title-${this.kind().toLowerCase()}`);
  protected readonly title = computed(() => (this.kind() === 'Cdi' ? 'CDI mês a mês' : 'Inflação mês a mês'));
  protected readonly valueLabel = computed(() => (this.kind() === 'Cdi' ? 'CDI no mês' : 'Inflação no mês'));
  protected readonly loadingName = computed(() => `o gráfico ${this.kind() === 'Cdi' ? 'do CDI' : 'da inflação'}`);
  protected readonly errorText = computed(() =>
    this.view().error?.status === 400 ? NO_BARS : 'Não conseguimos carregar o gráfico.',
  );
  protected readonly bars = computed(() => toMonthlyBars(this.view().monthly?.months ?? []));
}
