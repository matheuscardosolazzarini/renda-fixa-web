import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AMOUNTS_HIDDEN, HIDDEN_AMOUNT, HIDDEN_AMOUNT_SPOKEN } from '../../format/amounts-hidden';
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

/** O valor partido logo depois do "R$ " (com o espaço sem quebra do formatador): a quebra só é permitida ali. */
function splitAfterSymbol(text: string): { lead: string; rest: string } {
  const symbol = text.indexOf('R$');
  const cut = symbol === -1 ? 0 : symbol + 3;
  return { lead: text.slice(0, cut), rest: text.slice(cut) };
}

interface LegendRow {
  /** Tipo cuja cor pinta o marcador. Difere do `kind` no `net-yield` negativo, que usa o tom do imposto. */
  swatchKind: CompositionKind;
  label: string;
  sign: string;
  /** O valor formatado, sem o sinal; começa com U+00A0 quando há sinal, para separá-lo do "R$". */
  text: string;
  tone: LegendTone;
  /** O valor está escondido: quatro pontos no lugar do número, com o mesmo sinal e a mesma cor (UI-19). */
  masked: boolean;
  /** Valor ausente ou não finito: a legenda mostra o traço e "sem valor", sem inventar número (UI-09). */
  empty: boolean;
  /** "cerca de" antes do sinal: só quando a barra é aproximada e o valor não é o que a pessoa colocou nem zero. */
  approximate: boolean;
}

/** A menor largura de um segmento com os valores escondidos, em `%`: arredondado, o pequeno não some. */
const SMALLEST_WIDTH = 0.1;

/** Uma casa: o bastante para o desenho e pouco para refazer a conta que deu nele. */
function roundToTenth(percent: number): number {
  return Math.round(percent * 10) / 10;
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
 *
 * Com "Esconder valores" ligado (UI-19) o desenho é arredondado a uma casa: a fração com todas as casas identificaria os
 * centavos (spec da W9). A legenda troca os números por pontos.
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
  /**
   * Os valores vêm de um cálculo estimado ou projetado (CA-03, UI-09): a legenda leva "cerca de" antes de cada valor,
   * menos "Você colocou" (é o que a pessoa depositou) e os zeros (não há valor a aproximar).
   */
  readonly approximate = input(false, { transform: booleanAttribute });

  private readonly currency = new RfCurrencyPipe();
  private readonly hidden = inject(AMOUNTS_HIDDEN);

  protected readonly dots = HIDDEN_AMOUNT;
  protected readonly spoken = HIDDEN_AMOUNT_SPOKEN;

  protected readonly geometry = computed(() => {
    const total = this.total();
    const drawn: DrawnSegment[] = [];
    const junctions: string[] = [];
    // `Number.isFinite` só confere o dado (não é conta): `Infinity` passaria em `> 0` e viraria largura inválida.
    if (!(Number.isFinite(total) && total > 0)) {
      return { drawn, junctions };
    }

    // Geometria, não dinheiro (D-07): fração do trilho = parte / total; x = soma das frações já desenhadas.
    // Escondido, quem é arredondado são as fronteiras, para um segmento continuar começando onde o anterior termina.
    const hidden = this.hidden();
    let start = 0;
    for (const segment of this.segments()) {
      // `amount` zero não é desenhado; o `net-yield` negativo também não (a legenda o mostra com "−").
      if (!(Number.isFinite(segment.amount) && segment.amount > 0)) {
        continue;
      }
      const fraction = segment.amount / total;
      const from = hidden ? roundToTenth(start * 100) : start * 100;
      const width = hidden
        ? Math.max(roundToTenth(roundToTenth((start + fraction) * 100) - from), SMALLEST_WIDTH)
        : fraction * 100;
      const x = `${String(from)}%`;
      if (drawn.length > 0) {
        junctions.push(x);
      }
      drawn.push({
        kind: segment.kind,
        className: `rf-composition-bar__segment rf-composition-bar__segment--${segment.kind}`,
        x,
        width: `${String(width)}%`,
      });
      start += fraction;
    }
    return { drawn, junctions };
  });

  protected readonly split = splitAfterSymbol;

  protected readonly legend = computed<LegendRow[]>(() => this.segments().map((segment) => this.legendRow(segment)));

  private legendRow(segment: CompositionSegment): LegendRow {
    const { kind, label, amount } = segment;
    const base = { swatchKind: kind, label, sign: '', masked: this.hidden(), empty: false, approximate: false };
    if (!Number.isFinite(amount)) {
      return { ...base, text: '', tone: 'zero', empty: true };
    }
    // Escondido, o texto nem chega a existir: do valor ficam só o sinal e o tom.
    const formatted = this.hidden() ? '' : this.currency.transform(amount);
    if (amount === 0) {
      return { ...base, text: formatted, tone: 'zero' };
    }
    if (kind === 'net-yield' && amount < 0) {
      // Sem conta: tira o hífen da string formatada e põe o "−" no lugar.
      return {
        ...base,
        swatchKind: 'tax',
        sign: MINUS,
        text: NBSP + formatted.replace(/^[-−]/, ''),
        tone: 'negative',
        approximate: this.approximate(),
      };
    }
    const sign = SIGN_BY_KIND[kind];
    return {
      ...base,
      sign,
      text: sign ? NBSP + formatted : formatted,
      tone: TONE_BY_KIND[kind],
      approximate: this.approximate() && kind !== 'invested',
    };
  }
}
