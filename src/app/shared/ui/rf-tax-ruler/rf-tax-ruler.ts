import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RfPercentPipe } from '../../format/rf-percent.pipe';

type StepState = 'past' | 'current' | 'upcoming' | 'neutral';

interface Tier {
  /** A alíquota da faixa, em pontos percentuais, como a API a manda (`taxRate`). */
  rate: number;
  /** O intervalo em dias da RN-03, escrito por extenso. */
  range: string;
}

interface Step extends Tier {
  state: StepState;
  /** Só para leitor de tela: a cor e a linha tracejada não são a única pista (WCAG 1.4.1). */
  status: string | null;
}

/** A tabela regressiva da RN-03. Os dias são os da lei, não meses aproximados. */
const TIERS: readonly Tier[] = [
  { rate: 22.5, range: 'até 180 dias' },
  { rate: 20, range: 'de 181 a 360 dias' },
  { rate: 17.5, range: 'de 361 a 720 dias' },
  { rate: 15, range: 'depois de 720 dias' },
];

const STATUS: Readonly<Record<StepState, string | null>> = {
  past: 'já passou',
  current: null,
  upcoming: 'ainda vai chegar',
  neutral: null,
};

/**
 * Régua da tabela regressiva do Imposto de Renda: as quatro faixas da RN-03 e em qual delas o depósito está. A posição
 * vem da alíquota que a API calculou (`currentRate`, o `taxRate`): o componente só procura a faixa de mesmo valor, não
 * conta dias nem datas (D-07). Sem faixa igual (alíquota zero, ou uma tabela que a lei mudou), nenhuma é marcada.
 */
@Component({
  selector: 'rf-tax-ruler',
  imports: [RfPercentPipe],
  templateUrl: './rf-tax-ruler.html',
  styleUrl: './rf-tax-ruler.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-tax-ruler' },
})
export class RfTaxRuler {
  /** A alíquota em vigor do depósito, em pontos percentuais (`17.5`), como a API a manda. */
  readonly currentRate = input.required<number>();

  protected readonly steps = computed<Step[]>(() => {
    const current = TIERS.findIndex((tier) => tier.rate === this.currentRate());
    return TIERS.map((tier, index) => {
      const state = this.stateOf(index, current);
      return { ...tier, state, status: STATUS[state] };
    });
  });

  private stateOf(index: number, current: number): StepState {
    if (current < 0) {
      return 'neutral';
    }
    if (index < current) {
      return 'past';
    }
    return index === current ? 'current' : 'upcoming';
  }
}
