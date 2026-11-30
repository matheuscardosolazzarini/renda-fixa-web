import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RfCurrencyPipe } from '../../format/rf-currency.pipe';

export type AmountSize = 'display' | 'hero' | 'body';

interface AmountParts {
  /** Tudo antes dos centavos (`R$ 51.913`), ou o valor inteiro quando os centavos não se separam. */
  main: string;
  /** A vírgula e os centavos (`,12`), ou `null` quando não se separam. */
  cents: string | null;
  /** O valor completo, para o leitor de tela (`R$ 51.913,12`). */
  full: string;
}

/**
 * Valor em reais com os centavos menores. O bloco visual inteiro é `aria-hidden`, e o valor completo vai num texto só
 * para leitor de tela, para ninguém ouvir "R$ 51.913" e depois ",12" separados. Só formata: nenhuma conta com o valor
 * (D-07). Os centavos são separados na string já formatada, depois da última vírgula.
 */
@Component({
  selector: 'rf-amount',
  templateUrl: './rf-amount.html',
  styleUrl: './rf-amount.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-amount',
    '[class.rf-amount--display]': "size() === 'display'",
    '[class.rf-amount--hero]': "size() === 'hero'",
    '[class.rf-amount--body]': "size() === 'body'",
  },
})
export class RfAmount {
  /** Valor vindo da API. `null` mostra um traço e "sem valor" para o leitor, sem inventar número (UI-09). */
  readonly value = input.required<number | null>();
  /** O que o valor representa ("Se você resgatar tudo hoje, recebe"). Fica visível e é lido antes do valor. */
  readonly label = input.required<string>();
  /** `display` (Início), `hero` (Detalhe) ou `body` (dentro de texto, sem separar os centavos). */
  readonly size = input<AmountSize>('body');
  /** Valor estimado: mostra "cerca de" antes dele (DESIGN.md, princípio 4). */
  readonly approximate = input(false, { transform: booleanAttribute });

  private readonly currency = new RfCurrencyPipe();

  protected readonly parts = computed<AmountParts | null>(() => {
    const value = this.value();
    if (value === null) {
      return null;
    }
    const full = this.currency.transform(value);
    const comma = full.lastIndexOf(',');
    if (this.size() === 'body' || comma === -1) {
      return { main: full, cents: null, full };
    }
    return { main: full.slice(0, comma), cents: full.slice(comma), full };
  });
}
