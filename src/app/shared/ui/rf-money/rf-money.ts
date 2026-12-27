import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AMOUNTS_HIDDEN, HIDDEN_AMOUNT, HIDDEN_AMOUNT_SPOKEN } from '../../format/amounts-hidden';
import { RfCurrencyPipe } from '../../format/rf-currency.pipe';

/**
 * Valor em reais dentro de um texto: numa frase, numa célula ou numa lista. À mostra é só o texto do `rfCurrency`, sem
 * nenhum elemento a mais. Com "Esconder valores" ligado (UI-19) vira quatro pontos para quem vê e "valor escondido" para
 * quem ouve, e o número não fica em lugar nenhum da página.
 *
 * Todo valor em reais da pessoa numa tela passa por aqui, pelo `rf-amount` ou pelo `rf-composition-bar`. O pipe
 * `rfCurrency` direto num template não sabe esconder.
 */
@Component({
  selector: 'rf-money',
  templateUrl: './rf-money.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-money' },
})
export class RfMoney {
  /** Valor vindo da API. Sem valor (`null` ou `undefined`) não escreve nada, escondido ou não. */
  readonly value = input.required<number | null | undefined>();
  /** Sem o sinal do negativo, para a frase que já diz "perdeu". */
  readonly unsigned = input(false, { transform: booleanAttribute });

  private readonly currency = new RfCurrencyPipe();
  private readonly hidden = inject(AMOUNTS_HIDDEN);

  protected readonly dots = HIDDEN_AMOUNT;
  protected readonly spoken = HIDDEN_AMOUNT_SPOKEN;

  protected readonly text = computed(() =>
    this.currency.transform(this.value(), this.unsigned() ? 'unsigned' : 'signed'),
  );

  /** O que sobra do valor quando ele se esconde: o sinal, ou vazio. `null` quando há o que mostrar (ou nada a esconder). */
  protected readonly hiddenSign = computed(() => {
    const text = this.text();
    if (!this.hidden() || text === '') return null;
    return text.startsWith('-') ? '-' : '';
  });
}
