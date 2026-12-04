import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { PositionProjection } from '../../../core/portfolio/portfolio.models';
import { RfCurrencyPipe } from '../../../shared/format/rf-currency.pipe';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfTable } from '../../../shared/ui/rf-table/rf-table';
import { iofFreeHint, iofLine, nextTaxText, signedAmount, taxLabel, taxLine } from '../data/deposit-texts';

/**
 * "Seus depósitos" (CA-15, CA-16): um depósito por linha, com data, valor, alíquota de IR, o que rendeu e quanto
 * recebe na data usada. Burro: recebe os depósitos já ordenados e os textos da data. Nenhum valor é calculado: tudo é o
 * que a API devolveu, formatado (D-07). Nulo não vira texto (UI-09): "cai para" e "deixa de ser cobrado" só aparecem
 * com o campo preenchido, e a linha do IOF só com IOF cobrado.
 */
@Component({
  selector: 'rf-detail-deposits',
  imports: [RfCurrencyPipe, RfDateOnlyPipe, RfTable],
  templateUrl: './detail-deposits.html',
  styleUrl: './detail-deposits.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-detail-deposits' },
})
export class DetailDeposits {
  /** Os depósitos do mais antigo para o mais recente. */
  readonly deposits = input.required<readonly PositionProjection[]>();
  /** O nome da coluna do valor final ("Recebe hoje", "Recebia em dd/mm/aaaa"). */
  readonly column = input.required<string>();
  /** Tesouro antes do vencimento: o valor de cada depósito leva o asterisco (CA-17). */
  readonly note = input(false);

  protected readonly taxLabel = taxLabel;
  protected readonly nextTaxText = nextTaxText;
  protected readonly taxLine = taxLine;
  protected readonly iofLine = iofLine;
  protected readonly iofFreeHint = iofFreeHint;
  protected readonly signedAmount = signedAmount;
}
