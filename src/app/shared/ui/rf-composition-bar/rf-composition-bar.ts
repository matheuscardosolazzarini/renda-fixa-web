import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RfCurrencyPipe } from '../../format/rf-currency.pipe';

export type CompositionKind = 'invested' | 'net-yield' | 'tax' | 'iof';

export interface CompositionSegment {
  kind: CompositionKind;
  /** Rótulo do glossário 7.1: "Você colocou", "Ficou para você", "Imposto de Renda" ou "IOF". */
  label: string;
  /** Magnitude vinda da API. O sinal sai do `kind`; só o `net-yield` pode chegar negativo (deflação). */
  amount: number;
}

type LegendTone = 'neutral' | 'positive' | 'negative' | 'zero';

interface DrawnSegment {
  kind: CompositionKind;
  className: string;
  /** Posição e largura em `%` do trilho. Servem só para desenhar e nunca viram texto. */
  x: string;
  width: string;
}

interface LegendRow {
  /** Tipo cuja cor pinta o marcador. Difere do `kind` no `net-yield` negativo, que usa o tom do imposto. */
  swatchKind: CompositionKind;
  label: string;
  sign: string;
  /** O valor formatado, sem o sinal; começa com U+00A0 quando há sinal, para separá-lo do "R$". */
  text: string;
  tone: LegendTone;
  /** Valor ausente ou não finito: a legenda mostra o traço e "sem valor", sem inventar número (UI-09). */
  empty: boolean;
}

const MINUS = '−';
const NBSP = ' ';
const SIGN_BY_KIND: Record<CompositionKind, string> = {
  invested: '',
  'net-yield': '+',
  tax: MINUS,
  iof: MINUS,
};
const TONE_BY_KIND: Record<CompositionKind, LegendTone> = {
  invested: 'neutral',
  'net-yield': 'positive',
  tax: 'negative',
  iof: 'negative',
};

/**
 * Barra de composição do valor: o que você colocou, o que ficou, o Imposto de Renda e o IOF, com legenda.
 *
 * Nenhuma conta de dinheiro (D-07). A única exceção é de geometria: a largura de cada segmento é `amount / total`, os
 * dois vindos da API, e o `x` é a soma das frações anteriores. O resultado só posiciona o retângulo, em `%` do
 * trilho, e nunca vira texto nem `aria-label`. O componente nunca soma os `amount` para achar o total.
 *
 * A legenda (`<dl>`) é o equivalente textual do gráfico.
 */
@Component({
  selector: 'rf-composition-bar',
  templateUrl: './rf-composition-bar.html',
  styleUrl: './rf-composition-bar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-composition-bar' },
})
export class RfCompositionBar {
  /** O valor bruto da API, a base das larguras. Menor ou igual a zero, ou não finito, desenha só o trilho. */
  readonly total = input.required<number>();
  /** Na ordem em que aparecem na barra e na legenda. */
  readonly segments = input.required<readonly CompositionSegment[]>();
  /** Descrição curta do gráfico para o leitor de tela. Sem valores nem percentuais. */
  readonly label = input('Composição do valor de hoje');

  private readonly currency = new RfCurrencyPipe();

  protected readonly geometry = computed(() => {
    const total = this.total();
    const drawn: DrawnSegment[] = [];
    const junctions: string[] = [];
    // `Number.isFinite` só confere o dado (não é conta): `Infinity` passaria em `> 0` e viraria largura inválida.
    if (!(Number.isFinite(total) && total > 0)) {
      return { drawn, junctions };
    }

    // Geometria, não dinheiro (D-07): fração do trilho = parte / total; x = soma das frações já desenhadas.
    let start = 0;
    for (const segment of this.segments()) {
      // `amount` zero não é desenhado; o `net-yield` negativo também não (a legenda o mostra com "−").
      if (!(Number.isFinite(segment.amount) && segment.amount > 0)) {
        continue;
      }
      const fraction = segment.amount / total;
      const x = `${String(start * 100)}%`;
      if (drawn.length > 0) {
        junctions.push(x);
      }
      drawn.push({
        kind: segment.kind,
        className: `rf-composition-bar__segment rf-composition-bar__segment--${segment.kind}`,
        x,
        width: `${String(fraction * 100)}%`,
      });
      start += fraction;
    }
    return { drawn, junctions };
  });

  protected readonly legend = computed<LegendRow[]>(() => this.segments().map((segment) => this.legendRow(segment)));

  private legendRow(segment: CompositionSegment): LegendRow {
    const { kind, label, amount } = segment;
    if (!Number.isFinite(amount)) {
      return { swatchKind: kind, label, sign: '', text: '', tone: 'zero', empty: true };
    }
    const formatted = this.currency.transform(amount);
    if (amount === 0) {
      return { swatchKind: kind, label, sign: '', text: formatted, tone: 'zero', empty: false };
    }
    if (kind === 'net-yield' && amount < 0) {
      // Sem conta: tira o hífen da string formatada e põe o "−" no lugar.
      return {
        swatchKind: 'tax',
        label,
        sign: MINUS,
        text: NBSP + formatted.replace(/^[-−]/, ''),
        tone: 'negative',
        empty: false,
      };
    }
    const sign = SIGN_BY_KIND[kind];
    return {
      swatchKind: kind,
      label,
      sign,
      text: sign ? NBSP + formatted : formatted,
      tone: TONE_BY_KIND[kind],
      empty: false,
    };
  }
}
