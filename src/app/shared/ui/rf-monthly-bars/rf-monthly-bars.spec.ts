import { inputBinding } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { RfMonthlyBars, type MonthlyBar } from './rf-monthly-bars';
import { ALL_ZERO, CDI_13_MONTHS, illustrativeMonths, IPCA_12_MONTHS } from './testing/monthly-bars.fixtures';

interface Sizes {
  host: number;
  value: number;
  month: number;
  year: number;
  gap: number;
}

// Medidas de referência em px, na fonte padrão (as mesmas do `monthly-bars-logic.spec.ts`).
const WIDE: Sizes = { host: 1000, value: 40, month: 26, year: 32, gap: 8 };
const NARROW: Sizes = { ...WIDE, host: 326 };

interface LayoutStub {
  sizes: Sizes;
  /** Muda as medidas e avisa os observadores de tamanho, como o navegador faria. */
  resize(sizes: Sizes): void;
  restore(): void;
}

/**
 * O jsdom não faz layout. O teste diz as larguras do componente e dos rótulos de medida pelo mesmo canal que o componente
 * lê no navegador (`getBoundingClientRect`), e dispara o `ResizeObserver` falso.
 */
function stubLayout(initial: Sizes): LayoutStub {
  const original = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
  const callbacks = new Set<() => void>();
  class FakeResizeObserver {
    constructor(callback: () => void) {
      callbacks.add(callback);
    }
    observe(): void {
      // O disparo é do teste.
    }
    unobserve(): void {
      // Nada a soltar.
    }
    disconnect(): void {
      // Nada a soltar.
    }
  }
  Object.defineProperty(window, 'ResizeObserver', { configurable: true, writable: true, value: FakeResizeObserver });

  const stub: LayoutStub = {
    sizes: initial,
    resize(sizes) {
      stub.sizes = sizes;
      callbacks.forEach((callback) => {
        callback();
      });
    },
    restore() {
      vi.restoreAllMocks();
      if (original) {
        Object.defineProperty(window, 'ResizeObserver', original);
      } else {
        Reflect.deleteProperty(window, 'ResizeObserver');
      }
    },
  };

  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const probe = this.getAttribute('data-probe');
    const width =
      probe === null
        ? this.classList.contains('rf-monthly-bars')
          ? stub.sizes.host
          : 0
        : stub.sizes[probe as keyof Sizes];
    return new DOMRect(0, 0, width, 0);
  });
  return stub;
}

interface RenderOptions {
  bars: readonly MonthlyBar[];
  indicator?: string;
  article?: 'o' | 'a';
  valueLabel?: string;
  negativeNote?: string;
}

describe('RfMonthlyBars', () => {
  let layout: LayoutStub;
  let fixture: ComponentFixture<RfMonthlyBars>;

  beforeEach(() => {
    layout = stubLayout(WIDE);
  });

  afterEach(() => {
    layout.restore();
  });

  async function render(options: RenderOptions): Promise<HTMLElement> {
    const bindings = [
      inputBinding('bars', () => options.bars),
      inputBinding('indicator', () => options.indicator ?? 'CDI'),
      inputBinding('article', () => options.article ?? 'o'),
      inputBinding('valueLabel', () => options.valueLabel ?? 'CDI no mês'),
      ...(options.negativeNote === undefined ? [] : [inputBinding('negativeNote', () => options.negativeNote)]),
    ];
    fixture = TestBed.createComponent(RfMonthlyBars, { bindings });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const bars = (root: HTMLElement): SVGRectElement[] =>
    Array.from(root.querySelectorAll<SVGRectElement>('svg .rf-monthly-bars__bar'));

  const percent = (element: Element, attribute: string): number =>
    Number.parseFloat(element.getAttribute(attribute) ?? 'NaN');

  const texts = (root: HTMLElement, selector: string): string[] =>
    Array.from(root.querySelectorAll(selector)).map((element) => element.textContent.trim());

  const compact = (element: Element | null): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

  describe('geometria (decisão 9, só para desenhar)', () => {
    it('a altura de cada barra é o valor sobre o maior valor, e a maior ocupa a altura útil toda (T-268)', async () => {
      // Arrange
      const series = illustrativeMonths(2026, 3).map((bar, index) => ({ ...bar, value: [0.5, 1, 0.25][index] }));

      // Act
      const root = await render({ bars: series });

      // Assert
      const drawn = bars(root);
      expect(drawn.map((bar) => bar.getAttribute('height'))).toEqual(['50%', '100%', '25%']);
      expect(drawn.map((bar) => bar.getAttribute('y'))).toEqual(['50%', '0%', '75%']);
    });

    it('sem valor negativo a linha de base fica no pé do gráfico e a altura útil é a de uma barra cheia (T-268)', async () => {
      // Arrange e Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      const baseline = root.querySelector('.rf-monthly-bars__baseline');
      expect(baseline?.getAttribute('y1')).toBe('100%');
      expect(root.querySelector<HTMLElement>('.rf-monthly-bars__field')?.style.getPropertyValue('--chart-span')).toBe(
        '1',
      );
    });

    it('a barra de deflação desce da linha de base e as positivas sobem dela, todas na escala do maior valor (T-268)', async () => {
      // Arrange: o maior valor absoluto do IPCA é 0,88 (março) e o único negativo é -0,32 (agosto)
      const root = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });

      // Act
      const drawn = bars(root);
      const baseline = percent(root.querySelector('.rf-monthly-bars__baseline') as Element, 'y1');
      const span = Number.parseFloat(
        root.querySelector<HTMLElement>('.rf-monthly-bars__field')?.style.getPropertyValue('--chart-span') ?? 'NaN',
      );

      // Assert
      const august = drawn[8];
      expect(percent(august, 'y')).toBeCloseTo(baseline, 4);
      for (const index of [0, 2, 3]) {
        expect(percent(drawn[index], 'y') + percent(drawn[index], 'height')).toBeCloseTo(baseline, 3);
      }
      // altura útil: porcentagem da área × amplitude / 100 = valor / maior absoluto
      const expected = IPCA_12_MONTHS.map((bar) => Math.abs(bar.value) / 0.88);
      drawn.forEach((bar, index) => {
        expect((percent(bar, 'height') * span) / 100).toBeCloseTo(expected[index], 3);
      });
    });

    it('com todos os meses em zero as barras têm altura zero, só a linha de base aparece e nada vira NaN (T-268)', async () => {
      // Arrange e Act
      const root = await render({ bars: ALL_ZERO });

      // Assert
      expect(bars(root).map((bar) => bar.getAttribute('height'))).toEqual(Array<string>(13).fill('0%'));
      expect(root.querySelector('.rf-monthly-bars__baseline')).not.toBeNull();
      expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
      expect(texts(root, '.rf-monthly-bars__value')).toEqual(Array<string>(13).fill('0,00%'));
    });

    it('o rótulo de valor fica em cima da barra positiva e embaixo da negativa (T-268)', async () => {
      // Arrange: 0,88, 0,44 e -0,32 ocupam 1,2 (0,88 + 0,32); a barra de 0,44 termina a (0,32 + 0,44) / 1,2 da base da área
      const series = illustrativeMonths(2026, 3).map((bar, index) => ({ ...bar, value: [0.88, 0.44, -0.32][index] }));

      // Act
      const root = await render({ bars: series });

      // Assert
      const [tallest, middle, negative] = Array.from(root.querySelectorAll<HTMLElement>('.rf-monthly-bars__value'));
      expect(Number.parseFloat(tallest.style.bottom)).toBeCloseTo(100, 3);
      expect(Number.parseFloat(middle.style.bottom)).toBeCloseTo(((0.32 + 0.44) / 1.2) * 100, 3);
      expect(middle.style.top).toBe('');
      expect(Number.parseFloat(negative.style.top)).toBeCloseTo(100, 3);
      expect(negative.style.bottom).toBe('');
    });
  });

  // W8, P8: a Content-Security-Policy recusa o atributo `style` do template.
  describe('sondas de medida', () => {
    it('a folga entre rótulos é medida por uma sonda com classe própria, sem o atributo style (T-425)', async () => {
      // Arrange e Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      const gap = root.querySelector('[data-probe="gap"]');
      expect(gap?.classList).toContain('rf-monthly-bars__gap');
      expect(gap?.hasAttribute('style')).toBe(false);
    });
  });

  describe('cores e formas', () => {
    it('a barra de deflação leva a classe do token de imposto e o sinal no rótulo, e as outras não (T-269)', async () => {
      // Arrange e Act
      const root = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });

      // Assert
      const negative = bars(root).filter((bar) => bar.classList.contains('rf-monthly-bars__bar--negative'));
      expect(negative).toHaveLength(1);
      expect(bars(root)[8]).toBe(negative[0]);
      expect(texts(root, '.rf-monthly-bars__value')[8]).toBe('-0,32%');
      expect(texts(root, '.rf-monthly-bars__value')[3]).toBe('0,88%');
    });

    it('a legenda da deflação só aparece quando há mês negativo (T-269)', async () => {
      // Arrange e Act
      const withDeflation = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });
      TestBed.resetTestingModule();
      const without = await render({ bars: CDI_13_MONTHS });

      // Assert
      expect(compact(withDeflation.querySelector('.rf-monthly-bars__legend'))).toBe(
        'Em %. Meses em que os preços caíram ficam abaixo da linha, em coral.',
      );
      expect(compact(without.querySelector('.rf-monthly-bars__legend'))).not.toContain('abaixo da linha');
    });

    it('nas barras horizontais a legenda da deflação diz "à esquerda da linha", porque a barra negativa vai para a esquerda (T-269)', async () => {
      // Arrange
      layout.sizes = NARROW;

      // Act
      const root = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });

      // Assert
      expect(root.getAttribute('data-layout')).toBe('rows');
      expect(compact(root.querySelector('.rf-monthly-bars__legend'))).toBe(
        'Em %. Meses em que os preços caíram ficam à esquerda da linha, em coral.',
      );
    });

    it('a legenda acompanha o leiaute quando a largura muda: abaixo da linha nas colunas, à esquerda nas barras horizontais (T-269)', async () => {
      // Arrange
      const root = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });
      const columns = compact(root.querySelector('.rf-monthly-bars__legend'));

      // Act
      layout.resize(NARROW);
      await fixture.whenStable();

      // Assert
      expect(columns).toContain('abaixo da linha');
      expect(compact(root.querySelector('.rf-monthly-bars__legend'))).toContain('à esquerda da linha');
    });

    it('o texto da legenda da deflação pode ser trocado pela página (T-269)', async () => {
      // Arrange e Act
      const root = await render({ bars: IPCA_12_MONTHS, negativeNote: 'Meses abaixo da linha, em coral.' });

      // Assert
      expect(compact(root.querySelector('.rf-monthly-bars__legend'))).toBe('Em %. Meses abaixo da linha, em coral.');
    });

    it('o mês contado só em parte tem a classe do contorno tracejado e a legenda diz o que é (T-270)', async () => {
      // Arrange e Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      const partial = bars(root).map((bar) => bar.classList.contains('rf-monthly-bars__bar--partial'));
      expect(partial).toEqual([true, ...Array<boolean>(11).fill(false), true]);
      expect(compact(root.querySelector('.rf-monthly-bars__legend'))).toBe(
        'Em %. Contorno tracejado: mês contado só em parte.',
      );
    });

    it('sem mês parcial nem deflação a legenda só diz que os valores estão em % (T-270)', async () => {
      // Arrange
      const complete = CDI_13_MONTHS.map((bar) => ({ ...bar, partial: false }));

      // Act
      const root = await render({ bars: complete });

      // Assert
      expect(compact(root.querySelector('.rf-monthly-bars__legend'))).toBe('Em %.');
      expect(root.querySelector('.rf-monthly-bars__bar--partial')).toBeNull();
    });
  });

  describe('leiaute pela largura disponível', () => {
    it('com espaço para o rótulo mais largo desenha colunas com o valor de cada mês e o mês curto (T-271)', async () => {
      // Arrange e Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      expect(root.getAttribute('data-layout')).toBe('columns');
      expect(texts(root, '.rf-monthly-bars__value').slice(0, 3)).toEqual(['0,66%', '1,16%', '1,00%']);
      expect(texts(root, '.rf-monthly-bars__month').slice(0, 3)).toEqual(['dez', 'jan', 'fev']);
    });

    it('o ano vai numa linha própria, uma vez por ano (T-271)', async () => {
      // Arrange e Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      expect(texts(root, '.rf-monthly-bars__year')).toEqual(['2025', '2026']);
    });

    it('com uma coluna só o eixo do ano leva data-single, que o centra sob a barra, e com mais colunas não', async () => {
      // Arrange e Act
      const one = await render({ bars: CDI_13_MONTHS.slice(0, 1) });
      const oneYears = one.querySelector('.rf-monthly-bars__axis--years');
      fixture.destroy();
      const many = await render({ bars: CDI_13_MONTHS.slice(0, 3) });
      const manyYears = many.querySelector('.rf-monthly-bars__axis--years');

      // Assert
      expect(oneYears?.hasAttribute('data-single')).toBe(true);
      expect(manyYears?.hasAttribute('data-single')).toBe(false);
    });

    it('sem espaço nas colunas, com 13 meses, vira barras horizontais com "dez/2025" e o valor à direita (T-271)', async () => {
      // Arrange
      layout.sizes = NARROW;

      // Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      expect(root.getAttribute('data-layout')).toBe('rows');
      expect(texts(root, '.rf-monthly-bars__month').slice(0, 2)).toEqual(['dez/2025', 'jan/2026']);
      expect(texts(root, '.rf-monthly-bars__value')).toHaveLength(13);
      expect(root.querySelector('.rf-monthly-bars__year')).toBeNull();
    });

    describe('linhas empilhadas, sem largura útil para a barra (QA-W5-B08)', () => {
      // 360 px com a fonte em 200%: o gráfico tem 266 px e todas as medidas dobram.
      const STACKED: Sizes = { host: 266, value: 80, month: 52, year: 64, gap: 16 };

      it('o mês e o valor ficam numa linha e a barra na de baixo, com o mês com ano e o valor de cada mês', async () => {
        // Arrange
        layout.sizes = STACKED;

        // Act
        const root = await render({ bars: CDI_13_MONTHS });

        // Assert: continua sendo barras horizontais (`rows`), só que empilhadas
        expect(root.getAttribute('data-layout')).toBe('rows');
        expect(root.hasAttribute('data-stacked')).toBe(true);
        expect(texts(root, '.rf-monthly-bars__month').slice(0, 2)).toEqual(['dez/2025', 'jan/2026']);
        expect(texts(root, '.rf-monthly-bars__value')).toHaveLength(13);
        expect(root.querySelectorAll('.rf-monthly-bars__stack-row')).toHaveLength(13);
        expect(root.querySelector('.rf-monthly-bars__rows')).toBeNull();
      });

      it('com largura útil ao lado do mês e do valor não empilha', async () => {
        // Arrange
        layout.sizes = NARROW;

        // Act
        const root = await render({ bars: CDI_13_MONTHS });

        // Assert
        expect(root.getAttribute('data-layout')).toBe('rows');
        expect(root.hasAttribute('data-stacked')).toBe(false);
        expect(root.querySelector('.rf-monthly-bars__stack')).toBeNull();
      });

      it('cada barra começa no topo da segunda das duas linhas do mês (colada ao seu mês), sobre as 6 linhas do desenho de 3 meses', async () => {
        // Arrange
        layout.sizes = STACKED;
        const series = illustrativeMonths(2026, 3).map((bar, index) => ({ ...bar, value: [0.5, 1, 0.25][index] }));

        // Act
        const root = await render({ bars: series });

        // Assert: a barra i começa em (2i + 1) / 6, sem folga em cima, e ocupa 0,7 / 6 do desenho (a folga fica embaixo)
        const drawn = bars(root);
        expect(drawn.map((bar) => bar.getAttribute('y'))).toEqual(['16.6667%', '50%', '83.3333%']);
        expect(drawn.map((bar) => bar.getAttribute('height'))).toEqual(['11.6667%', '11.6667%', '11.6667%']);
        expect(drawn.map((bar) => bar.getAttribute('width'))).toEqual(['50%', '100%', '25%']);
      });

      it('a linha de base é um traço por barra, só na altura dela, para não cortar o texto das linhas do mês', async () => {
        // Arrange
        layout.sizes = STACKED;

        // Act
        const root = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });

        // Assert
        const lines = Array.from(root.querySelectorAll('.rf-monthly-bars__baseline'));
        expect(lines).toHaveLength(12);
        expect(lines[0].getAttribute('y1')).toBe('4.1667%');
        // A barra 0 vai de 1/24 a (1 + 0,7)/24 do desenho de 12 meses
        expect(lines[0].getAttribute('y2')).toBe('7.0833%');
      });

      it('a barra de deflação continua à esquerda da linha, e a legenda diz isso', async () => {
        // Arrange
        layout.sizes = STACKED;

        // Act
        const root = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });

        // Assert
        const baseline = percent(root.querySelector('.rf-monthly-bars__baseline') as Element, 'x1');
        const drawn = bars(root);
        expect(percent(drawn[3], 'x')).toBeCloseTo(baseline, 3);
        expect(percent(drawn[8], 'x') + percent(drawn[8], 'width')).toBeCloseTo(baseline, 3);
        expect(compact(root.querySelector('.rf-monthly-bars__legend'))).toContain('à esquerda da linha');
      });
    });

    it('nas barras horizontais a barra positiva cresce para a direita e a de deflação para a esquerda da linha (T-271)', async () => {
      // Arrange
      layout.sizes = NARROW;

      // Act
      const root = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });

      // Assert
      const drawn = bars(root);
      const baseline = percent(root.querySelector('.rf-monthly-bars__baseline') as Element, 'x1');
      expect(percent(drawn[3], 'x')).toBeCloseTo(baseline, 3);
      expect(percent(drawn[8], 'x') + percent(drawn[8], 'width')).toBeCloseTo(baseline, 3);
    });

    it('muda de leiaute quando a largura muda e o navegador avisa (T-271)', async () => {
      // Arrange
      const root = await render({ bars: CDI_13_MONTHS });
      expect(root.getAttribute('data-layout')).toBe('columns');

      // Act
      layout.resize(NARROW);
      await fixture.whenStable();

      // Assert
      expect(root.getAttribute('data-layout')).toBe('rows');
    });

    it('com mais de 24 meses desenha colunas sem rótulo de valor e o eixo só com o ano (T-271)', async () => {
      // Arrange
      const series = illustrativeMonths(2017, 120);

      // Act
      const root = await render({ bars: series });

      // Assert
      expect(root.getAttribute('data-layout')).toBe('dense');
      expect(bars(root)).toHaveLength(120);
      expect(root.querySelector('.rf-monthly-bars__value')).toBeNull();
      expect(root.querySelector('.rf-monthly-bars__month')).toBeNull();
      expect(texts(root, '.rf-monthly-bars__year')).toEqual(
        Array.from({ length: 10 }, (_unused, index) => String(2017 + index)),
      );
    });

    it('nas colunas sem rótulo pula os anos que não cabem (T-271)', async () => {
      // Arrange: 120 meses em 300 px, 30 px por ano: de dois em dois
      layout.sizes = { ...WIDE, host: 300 };
      const series = illustrativeMonths(2017, 120);

      // Act
      const root = await render({ bars: series });

      // Assert
      expect(texts(root, '.rf-monthly-bars__year')).toEqual(['2017', '2019', '2021', '2023', '2025']);
    });
  });

  describe('leitor de tela', () => {
    it('o gráfico é uma imagem com descrição curta, sem valores, que aponta para a tabela (T-272)', async () => {
      // Arrange e Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      const svg = root.querySelector('svg');
      expect(svg?.getAttribute('role')).toBe('img');
      expect(svg?.getAttribute('aria-label')).toBe(
        'Gráfico de barras do CDI mês a mês, de dezembro de 2025 a dezembro de 2026. Os valores estão em Ver em tabela, logo abaixo.',
      );
      expect(svg?.getAttribute('aria-label')).not.toMatch(/\d,\d|%/);
    });

    it('a descrição da inflação concorda com o gênero (T-272)', async () => {
      // Arrange e Act
      const root = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });

      // Assert
      expect(root.querySelector('svg')?.getAttribute('aria-label')).toBe(
        'Gráfico de barras da inflação mês a mês, de dezembro de 2025 a novembro de 2026. Os valores estão em Ver em tabela, logo abaixo.',
      );
    });

    it('com um mês só a descrição não repete o mês (T-272)', async () => {
      // Arrange e Act
      const root = await render({ bars: CDI_13_MONTHS.slice(0, 1) });

      // Assert
      expect(root.querySelector('svg')?.getAttribute('aria-label')).toBe(
        'Gráfico de barras do CDI mês a mês, em dezembro de 2025. Os valores estão em Ver em tabela, logo abaixo.',
      );
    });

    it('todo texto do gráfico fica escondido do leitor de tela e o SVG não está dentro de nada escondido (T-272)', async () => {
      // Arrange e Act
      const root = await render({ bars: IPCA_12_MONTHS, indicator: 'inflação', article: 'a' });

      // Assert
      const labels = Array.from(root.querySelectorAll('.rf-monthly-bars__label'));
      expect(labels.length).toBeGreaterThan(0);
      for (const label of labels) {
        expect(label.closest('[aria-hidden="true"]')).not.toBeNull();
      }
      expect(root.querySelector('.rf-monthly-bars__legend')?.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(root.querySelector('svg')?.closest('[aria-hidden="true"]')).toBeNull();
    });

    it('nas barras horizontais o texto também fica escondido e o SVG continua sendo a imagem (T-272)', async () => {
      // Arrange
      layout.sizes = NARROW;

      // Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      for (const label of Array.from(root.querySelectorAll('.rf-monthly-bars__label'))) {
        expect(label.closest('[aria-hidden="true"]')).not.toBeNull();
      }
      expect(root.querySelector('svg')?.getAttribute('role')).toBe('img');
      expect(root.querySelector('svg')?.closest('[aria-hidden="true"]')).toBeNull();
    });
  });

  describe('Ver em tabela', () => {
    it('é um <details> fechado, com "Ver em tabela" visível e o resto do nome só para o leitor de tela (T-273)', async () => {
      // Arrange e Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      const details = root.querySelector('details');
      const summary = details?.querySelector('summary');
      expect(details?.open).toBe(false);
      expect(compact(summary ?? null)).toBe('Ver em tabela o CDI mês a mês');
      expect(summary?.querySelector('.cdk-visually-hidden')?.textContent.trim()).toBe('o CDI mês a mês');
    });

    it('tem <caption>, as colunas "Mês" e a do indicador e um mês por linha (T-273)', async () => {
      // Arrange e Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      expect(root.querySelector('caption')?.textContent.trim()).toBe('CDI mês a mês');
      expect(texts(root, 'thead th')).toEqual(['Mês', 'CDI no mês']);
      const rows = Array.from(root.querySelectorAll('tbody tr'));
      expect(rows).toHaveLength(13);
      expect(texts(rows[1] as HTMLElement, 'td')).toEqual(['jan/2026', '1,16%']);
      expect(rows[1].querySelector('td')?.getAttribute('data-label')).toBe('Mês');
      expect(rows[1].querySelectorAll('td')[1].getAttribute('data-label')).toBe('CDI no mês');
    });

    it('a tabela da inflação usa o nome e o rótulo da coluna recebidos, e o valor negativo sai com o sinal (T-273)', async () => {
      // Arrange e Act
      const root = await render({
        bars: IPCA_12_MONTHS,
        indicator: 'inflação',
        article: 'a',
        valueLabel: 'Inflação no mês',
      });

      // Assert
      expect(root.querySelector('caption')?.textContent.trim()).toBe('Inflação mês a mês');
      expect(texts(root, 'thead th')).toEqual(['Mês', 'Inflação no mês']);
      expect(compact(root.querySelector('summary'))).toBe('Ver em tabela a inflação mês a mês');
      const august = Array.from(root.querySelectorAll('tbody tr'))[8];
      expect(texts(august as HTMLElement, 'td')).toEqual(['ago/2026', '-0,32%']);
    });

    it('o mês parcial diz o pedaço nos três casos (T-273)', async () => {
      // Arrange: a partir de, até e de ... a ...
      const series: MonthlyBar[] = [
        { month: '2025-12-01', value: 0.66, partial: true, from: '2025-12-15', to: '2026-01-01' },
        { month: '2026-01-01', value: 1.16, partial: false, from: '2026-01-01', to: '2026-02-01' },
        { month: '2026-02-01', value: 0.5, partial: true, from: '2026-02-01', to: '2026-02-10' },
        { month: '2026-03-01', value: 0.3, partial: true, from: '2026-03-14', to: '2026-03-15' },
      ];

      // Act
      const root = await render({ bars: series });

      // Assert
      const months = Array.from(root.querySelectorAll('tbody tr')).map((row) => compact(row.querySelector('td')));
      expect(months).toEqual([
        'dez/2025, a partir de 15/12/2025',
        'jan/2026',
        'fev/2026, até 10/02/2026',
        'mar/2026, de 14/03/2026 a 15/03/2026',
      ]);
    });

    it('a tabela é a mesma nos três leiautes (T-273)', async () => {
      // Arrange
      layout.sizes = NARROW;

      // Act
      const root = await render({ bars: CDI_13_MONTHS });

      // Assert
      expect(root.querySelectorAll('tbody tr')).toHaveLength(13);
    });
  });

  describe('lista vazia', () => {
    it('não desenha SVG, tabela, legenda nem "Ver em tabela" (T-274)', async () => {
      // Arrange e Act
      const root = await render({ bars: [] });

      // Assert
      expect(root.querySelector('svg')).toBeNull();
      expect(root.querySelector('table')).toBeNull();
      expect(root.querySelector('details')).toBeNull();
      expect(root.querySelector('.rf-monthly-bars__legend')).toBeNull();
      expect(root.textContent.trim()).toBe('');
    });
  });

  it('valor que não é número finito vira barra sem altura, "—" no gráfico e "sem valor" na tabela, sem inventar número (UI-09)', async () => {
    // Arrange
    const series = illustrativeMonths(2026, 2).map((bar, index) => ({ ...bar, value: [Number.NaN, 1][index] }));

    // Act
    const root = await render({ bars: series });

    // Assert
    expect(bars(root)[0].getAttribute('height')).toBe('0%');
    expect(texts(root, '.rf-monthly-bars__value')).toEqual(['—', '1,00%']);
    expect(compact(root.querySelector('tbody tr td:nth-child(2)'))).toContain('sem valor');
    expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
  });
});
