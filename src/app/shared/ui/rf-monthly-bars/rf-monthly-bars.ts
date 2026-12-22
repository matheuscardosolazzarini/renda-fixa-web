import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { formatMonth } from '../../format/rf-month';
import { RfPercentPipe } from '../../format/rf-percent.pipe';
import { RfTable } from '../rf-table/rf-table';
import {
  chooseLayout,
  describePartialMonth,
  round,
  scaleBars,
  visibleYearStarts,
  yearStartsOf,
  type LayoutInput,
} from './monthly-bars-logic';

/** Um mês do gráfico. É a forma própria do componente: quem usa mapeia o contrato da API para ela (D-03). */
export interface MonthlyBar {
  /** O mês, `aaaa-mm-dd` (o primeiro dia) ou `aaaa-mm`. */
  month: string;
  /** A variação do mês, em pontos percentuais como a API manda (`1.16` é 1,16%). Negativo é deflação. */
  value: number;
  /** O mês foi contado só em parte (o período pedido começa ou termina dentro dele). */
  partial: boolean;
  /** Primeiro dia contado, `aaaa-mm-dd`. */
  from: string;
  /** Fim do que foi contado, `aaaa-mm-dd`, exclusivo como na API. */
  to: string;
}

/** A janela, com o `ResizeObserver` opcional: há ambientes de teste e WebViews antigas sem ele. */
type View = Partial<Window> & { ResizeObserver?: typeof ResizeObserver };

interface Sizes {
  host: number;
  value: number;
  month: number;
  year: number;
  gap: number;
}

const NO_SIZES: Sizes = { host: 0, value: 0, month: 0, year: 0, gap: 0 };

function sameSizes(a: Sizes, b: Sizes): boolean {
  return a.host === b.host && a.value === b.value && a.month === b.month && a.year === b.year && a.gap === b.gap;
}

/** Fração de cada espaço (coluna ou linha) que fica vazia de cada lado da barra: a barra ocupa 70% do espaço. */
const BAR_INSET = 0.15;
/** A espessura da barra, em fração do espaço: o que sobra depois da folga dos dois lados. */
const BAR_THICKNESS = 1 - 2 * BAR_INSET;
/**
 * Empilhado, a barra é a segunda das duas linhas do mês e começa no topo dela, sem folga em cima: fica a `--space-1` do
 * rótulo do seu mês (o respiro de baixo da linha de texto) e, depois dela, sobram a folga da linha e o respiro de cima
 * do mês seguinte (cerca de `--space-3`). A barra fica mais perto do seu mês do que do seguinte (QA-W5-B08).
 */
const STACKED_BAR_INSET = 0;

// A frase acompanha o leiaute: nas colunas a barra negativa desce da linha de base; nas barras horizontais ela vai para a esquerda.
const COLUMNS_NEGATIVE_NOTE = 'Meses em que os preços caíram ficam abaixo da linha, em coral.';
const ROWS_NEGATIVE_NOTE = 'Meses em que os preços caíram ficam à esquerda da linha, em coral.';
const PARTIAL_NOTE = 'Contorno tracejado: mês contado só em parte.';

const percent = (value: number): string => `${String(round(value))}%`;

interface Item {
  bar: MonthlyBar;
  /** O valor formatado ("1,16%", "-0,32%"). Texto vazio quando o valor não é um número finito. */
  label: string;
  negative: boolean;
}

interface Shape {
  x: string;
  y: string;
  width: string;
  height: string;
  negative: boolean;
  partial: boolean;
  /** Só nas colunas: a distância do rótulo de valor, a partir de baixo (barra positiva) ou de cima (negativa). */
  bottom: string | null;
  top: string | null;
}

/**
 * Gráfico de barras mês a mês do CDI e da inflação, com a tabela equivalente ("Ver em tabela") logo abaixo.
 *
 * Nenhuma conta de dinheiro (D-07). A única conta é a geometria da decisão 9: a altura de cada barra é o valor sobre o
 * maior valor absoluto da lista, vezes a altura útil. O resultado só posiciona retângulos e nunca vira texto nem
 * `aria-label`; os rótulos são o próprio `value`, formatado.
 *
 * O leiaute sai da largura que o componente tem e da largura do rótulo mais largo na fonte atual (`ResizeObserver`, com
 * medidas escondidas na própria árvore, que leem a fonte de verdade), não da contagem de meses sozinha: colunas com
 * rótulos, barras horizontais (até 24 meses) ou colunas sem rótulo de valor (`monthly-bars-logic.ts`). Os rótulos são
 * texto HTML, em `rem` pelos tokens, que cresce com a fonte do navegador; o SVG só desenha barras e a linha de base, em
 * porcentagem, sem `viewBox`.
 */
@Component({
  selector: 'rf-monthly-bars',
  imports: [RfTable],
  templateUrl: './rf-monthly-bars.html',
  styleUrl: './rf-monthly-bars.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-monthly-bars',
    '[attr.data-layout]': 'layoutKind()',
    '[attr.data-stacked]': 'isStacked() ? "" : null',
    '[style.--n]': 'count()',
  },
})
export class RfMonthlyBars {
  /** Os meses, do mais antigo ao mais novo. Lista vazia: o componente não desenha nada. */
  readonly bars = input.required<readonly MonthlyBar[]>();
  /** Nome do indicador, sem artigo: "CDI" ou "inflação". Entra no `aria-label`, no `<caption>` e em "Ver em tabela". */
  readonly indicator = input.required<string>();
  /** Artigo do indicador, para as frases concordarem: "do CDI", "da inflação". */
  readonly article = input<'o' | 'a'>('o');
  /** Rótulo da coluna dos valores na tabela: "CDI no mês" ou "Inflação no mês". */
  readonly valueLabel = input.required<string>();
  /** Frase da legenda quando há mês negativo. Sem ela, vale a da inflação, que acompanha o leiaute (abaixo ou à esquerda da linha). */
  readonly negativeNote = input<string | null | undefined>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly view = inject(DOCUMENT).defaultView as View | null;
  private readonly percentPipe = new RfPercentPipe();

  private readonly sizes = signal<Sizes>(NO_SIZES, { equal: sameSizes });

  protected readonly count = computed(() => this.bars().length);

  protected readonly items = computed<Item[]>(() =>
    this.bars().map((bar) => ({
      bar,
      label: Number.isFinite(bar.value) ? this.percentPipe.transform(bar.value, 'fixed') : '',
      negative: Number.isFinite(bar.value) && bar.value < 0,
    })),
  );

  /** O rótulo de valor mais comprido: na fonte monoespaçada é também o mais largo. É o que a medida escondida mostra. */
  protected readonly longestLabel = computed(() =>
    this.items().reduce((longest, item) => (item.label.length > longest.length ? item.label : longest), ''),
  );

  protected readonly scale = computed(() => scaleBars(this.bars().map((bar) => bar.value)));
  protected readonly span = computed(() => String(round(this.scale().span)));
  protected readonly hasNegative = computed(() => this.items().some((item) => item.negative));
  protected readonly hasPartial = computed(() => this.bars().some((bar) => bar.partial));

  private readonly layoutInput = computed<LayoutInput>(() => {
    const sizes = this.sizes();
    return {
      width: sizes.host,
      count: this.count(),
      valueWidth: sizes.value,
      monthWidth: sizes.month,
      yearWidth: sizes.year,
      gap: sizes.gap,
      yearStarts: yearStartsOf(this.bars().map((bar) => bar.month)),
    };
  });

  private readonly layout = computed(() => chooseLayout(this.layoutInput()));
  /** O `data-layout` do host: o empilhado é barras horizontais (`rows`) com o `data-stacked`, que só muda o desenho. */
  protected readonly layoutKind = computed(() => {
    const { kind } = this.layout();
    return this.count() === 0 ? null : kind === 'stacked' ? 'rows' : kind;
  });
  /** Um mês por linha: lado a lado (`rows`) ou empilhado (`stacked`). A barra é horizontal nos dois. */
  protected readonly isRows = computed(() => this.layout().kind === 'rows' || this.layout().kind === 'stacked');
  protected readonly isStacked = computed(() => this.layout().kind === 'stacked');
  protected readonly showValues = computed(() => this.layout().kind !== 'dense');

  /** Os anos do eixo, com a coluna (a partir de 1) em que cada um começa. */
  protected readonly years = computed(() => {
    const bars = this.bars();
    return visibleYearStarts(this.layoutInput(), this.layout().yearStep).map((start) => ({
      column: start + 1,
      text: formatMonth(bars[start].month, 'year'),
    }));
  });

  protected readonly months = computed(() =>
    this.bars().map((bar) => ({
      short: formatMonth(bar.month, 'short'),
      withYear: formatMonth(bar.month, 'shortWithYear'),
    })),
  );

  /**
   * A linha de base, em % do SVG: horizontal nas colunas e vertical nas barras horizontais. Empilhadas, um traço por
   * barra, só na altura dela, para a linha não cortar o texto do mês e do valor que ficam entre as barras.
   */
  protected readonly baselines = computed(() => {
    const base = this.scale().base;
    if (!this.isRows()) {
      return [{ x1: '0%', x2: '100%', y1: percent(base), y2: percent(base) }];
    }
    const x = percent(100 - base);
    if (!this.isStacked()) {
      return [{ x1: x, x2: x, y1: '0%', y2: '100%' }];
    }
    const lines = this.count() * 2;
    return this.items().map((_item, index) => ({
      x1: x,
      x2: x,
      y1: percent(((index * 2 + 1 + STACKED_BAR_INSET) / lines) * 100),
      y2: percent(((index * 2 + 1 + STACKED_BAR_INSET + BAR_THICKNESS) / lines) * 100),
    }));
  });

  protected readonly shapes = computed<Shape[]>(() => {
    const { base, sizes } = this.scale();
    const rows = this.isRows();
    // Empilhado, cada mês tem duas linhas no desenho (a do texto e a da barra), e a barra fica na segunda.
    const stacked = this.isStacked();
    const n = this.count() * (stacked ? 2 : 1);
    return this.items().map((item, index) => {
      const size = sizes[index];
      // O espaço da barra no eixo das categorias (coluna ou linha), com a folga dos dois lados (empilhado, só embaixo).
      const slot = stacked ? index * 2 + 1 : index;
      const start = percent(((slot + (stacked ? STACKED_BAR_INSET : BAR_INSET)) / n) * 100);
      const thickness = percent((BAR_THICKNESS / n) * 100);
      const length = percent(size);
      const common = { negative: item.negative, partial: item.bar.partial };
      if (rows) {
        const origin = 100 - base;
        return {
          ...common,
          x: percent(item.negative ? origin - size : origin),
          width: length,
          y: start,
          height: thickness,
          bottom: null,
          top: null,
        };
      }
      return {
        ...common,
        x: start,
        width: thickness,
        y: percent(item.negative ? base : base - size),
        height: length,
        // O rótulo fica no lado de fora da barra: em cima da positiva e embaixo da negativa.
        bottom: item.negative ? null : percent(100 - (base - size)),
        top: item.negative ? percent(base + size) : null,
      };
    });
  });

  private readonly negativeNoteText = computed(
    () => this.negativeNote() ?? (this.isRows() ? ROWS_NEGATIVE_NOTE : COLUMNS_NEGATIVE_NOTE),
  );

  protected readonly legend = computed(() =>
    [
      'Em %.',
      ...(this.hasNegative() ? [this.negativeNoteText()] : []),
      ...(this.hasPartial() ? [PARTIAL_NOTE] : []),
    ].join(' '),
  );

  private readonly of = computed(() => `${this.article() === 'a' ? 'da' : 'do'} ${this.indicator()}`);
  /** O nome do gráfico, com artigo, em minúsculas: "o CDI mês a mês". */
  protected readonly fullName = computed(() => `${this.article()} ${this.indicator()} mês a mês`);

  protected readonly caption = computed(() => {
    const name = `${this.indicator()} mês a mês`;
    return name.charAt(0).toUpperCase() + name.slice(1);
  });

  protected readonly chartLabel = computed(() => {
    const bars = this.bars();
    if (bars.length === 0) {
      return '';
    }
    const first = formatMonth(bars[0].month, 'long');
    const last = formatMonth(bars[bars.length - 1].month, 'long');
    const period = bars.length === 1 ? `em ${first}` : `de ${first} a ${last}`;
    return `Gráfico de barras ${this.of()} mês a mês, ${period}. Os valores estão em Ver em tabela, logo abaixo.`;
  });

  protected readonly tableRows = computed(() =>
    this.items().map((item) => {
      const piece = item.bar.partial ? describePartialMonth(item.bar) : '';
      const month = formatMonth(item.bar.month, 'shortWithYear');
      return { month: piece === '' ? month : `${month}, ${piece}`, value: item.label };
    }),
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.measure();
      const view = this.view;
      if (!view?.ResizeObserver) {
        return;
      }
      // O componente muda de largura, e os rótulos de medida mudam de largura quando a fonte muda (a escolhida pela
      // pessoa, ou a web font que acaba de chegar), mesmo com o componente na mesma largura.
      const resizeObserver = new view.ResizeObserver(() => {
        this.measure();
      });
      resizeObserver.observe(this.host);
      for (const probe of Array.from(this.host.querySelectorAll('[data-probe]'))) {
        resizeObserver.observe(probe);
      }
      destroyRef.onDestroy(() => {
        resizeObserver.disconnect();
      });
    });
  }

  private measure(): void {
    const width = (selector: string): number => this.host.querySelector(selector)?.getBoundingClientRect().width ?? 0;
    this.sizes.set({
      host: this.host.getBoundingClientRect().width,
      value: width('[data-probe="value"]'),
      month: width('[data-probe="month"]'),
      year: width('[data-probe="year"]'),
      gap: width('[data-probe="gap"]'),
    });
  }
}
