import { ChangeDetectionStrategy, Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import { readErrorMessage } from '../../../../core/http/read-error-message';
import { RfPercentPipe } from '../../../../shared/format/rf-percent.pipe';
import { RfButton } from '../../../../shared/ui/rf-button/rf-button';
import { RfNotice } from '../../../../shared/ui/rf-notice/rf-notice';
import type { IndexView } from '../../data/indexes-api';
import {
  cutText,
  CDI_EXPLANATION,
  emptyText,
  INDEX_NAMES,
  IPCA_EXPLANATION,
  meaningText,
  periodText,
} from '../../data/index-presentation';
import type { IndexKind } from '../../data/index.models';
import type { IndexPeriod } from '../../data/period';
import { IndexSkeleton } from '../index-skeleton/index-skeleton';

/**
 * O cartão de um indicador (CDI ou inflação): o acumulado que a API devolveu, o período que ela usou, o que o número quer
 * dizer, o corte (CA-22) e a explicação do termo. Burro: o estado vem pronto do `IndexesApi` e o cartão só o desenha; as
 * ações saem como eventos para a página. O cartão fica na tela em todos os estados (esqueleto, dados, vazio, erro), para o
 * foco não se perder no "Tentar de novo".
 */
@Component({
  selector: 'rf-index-card',
  imports: [IndexSkeleton, RfButton, RfNotice, RfPercentPipe],
  templateUrl: './index-card.html',
  styleUrl: './index-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-index-card',
    role: 'group',
    '[attr.aria-labelledby]': 'labelId()',
    '[attr.aria-busy]': "view().status === 'loading' || view().busy ? 'true' : 'false'",
  },
})
export class IndexCard {
  readonly kind = input.required<IndexKind>();
  readonly view = input.required<IndexView>();
  /** O período pedido: decide se "Ver os últimos 12 meses" faz sentido (fora do padrão) e o tom da frase de corte. */
  readonly period = input.required<IndexPeriod>();

  /** "Tentar de novo" (sem resposta e 500): a página repete as leituras deste indicador. */
  readonly retry = output();
  /** "Escolher outras datas" (400): a página abre o formulário com o foco no "De". */
  readonly chooseDates = output();
  /** "Ver os últimos 12 meses": a página volta ao período padrão. */
  readonly useDefaultPeriod = output();

  private readonly label = viewChild.required<ElementRef<HTMLElement>>('label');

  protected readonly names = computed(() => INDEX_NAMES[this.kind()]);
  protected readonly labelId = computed(() => `rf-index-card-label-${this.kind().toLowerCase()}`);
  protected readonly loadingName = computed(() => `${this.names().article} ${this.names().name}`);
  protected readonly explanationTitle = computed(() => (this.kind() === 'Cdi' ? 'O que é o CDI?' : 'O que é o IPCA?'));
  protected readonly explanation = computed(() => (this.kind() === 'Cdi' ? CDI_EXPLANATION : IPCA_EXPLANATION));
  protected readonly emptyMessage = computed(() => emptyText(this.kind()));
  /** O corte do CDI ganha destaque só quando a pessoa escolheu as datas: nos atalhos o `to` é do app, não dela. */
  protected readonly highlightCut = computed(() => this.kind() === 'Cdi' && this.period().kind === 'custom');
  protected readonly showDefaultPeriod = computed(() => this.period().kind !== 'twelve-months');

  /** Os textos do estado com dados. */
  protected readonly data = computed(() => {
    const { accumulation, monthly } = this.view();
    if (accumulation === null || monthly === null) {
      return null;
    }
    const kind = this.kind();
    return {
      accumulation,
      period: periodText(kind, accumulation, monthly),
      meaning: meaningText(kind, accumulation),
      cut: cutText(kind, accumulation),
    };
  });

  /** O 400 depende do período: repetir não resolve, a pessoa escolhe outras datas. */
  protected readonly isPeriodError = computed(() => this.view().error?.status === 400);

  protected readonly errorMessage = computed(() => {
    const error = this.view().error;
    return error === null ? '' : readErrorMessage(error, this.kind() === 'Cdi' ? 'cdi' : 'inflation');
  });

  /** O botão some quando o cartão recarrega: o foco vai ao título do cartão, que continua na tela. */
  protected retryReading(): void {
    this.retry.emit();
    this.label().nativeElement.focus();
  }
}
