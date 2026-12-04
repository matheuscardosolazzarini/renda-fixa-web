import { ChangeDetectionStrategy, Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import { MATURITY_PROJECTED_NOTICE } from '../../../core/portfolio/portfolio-notices';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfAmount } from '../../../shared/ui/rf-amount/rf-amount';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';
import type { AssetProjection } from '../data/investment.models';

/**
 * O cartão "No vencimento" (CA-14): quanto a pessoa recebe se esperar até o vencimento. Pesa menos que o número de
 * hoje (princípio 1): o valor é `body`. Tem estado próprio (carregando, erro, valor), para uma falha só dele não
 * derrubar a tela. "Cerca de" e o aviso só com `approximate`, isto é, quando algum depósito é projetado ou estimado
 * (UI-09).
 */
@Component({
  selector: 'rf-detail-maturity',
  imports: [RfAmount, RfButton, RfDateOnlyPipe, RfNotice, RfSkeleton],
  templateUrl: './detail-maturity.html',
  styleUrl: './detail-maturity.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-detail-maturity' },
})
export class DetailMaturity {
  /** A projeção no vencimento, ou `null` enquanto não chegou. */
  readonly projection = input.required<AssetProjection | null>();
  /** O dia do vencimento (`aaaa-mm-dd`). */
  readonly maturityDate = input.required<string>();
  /** A mensagem de erro da leitura do vencimento, ou `null` quando não falhou. */
  readonly errorMessage = input.required<string | null>();
  /** Algum depósito no vencimento é projetado ou estimado. */
  readonly approximate = input(false);
  /** Pedido de "Tentar de novo" só desta projeção. */
  readonly retry = output();

  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  protected readonly notice = MATURITY_PROJECTED_NOTICE;

  protected readonly state = computed<'error' | 'loading' | 'data'>(() => {
    if (this.errorMessage() !== null) {
      return 'error';
    }
    return this.projection() === null ? 'loading' : 'data';
  });

  /** O botão some quando a leitura recomeça: o foco vai ao título do cartão antes, para não se perder. */
  protected retryReading(): void {
    this.retry.emit();
    const title = this.title().nativeElement;
    // Focável por script, fora da ordem do Tab; sem anel quando o foco não é `:focus-visible`.
    title.setAttribute('tabindex', '-1');
    title.focus();
  }
}
