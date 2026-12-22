import {
  chooseLayout,
  describePartialMonth,
  MAX_LABELED_MONTHS,
  scaleBars,
  visibleYearStarts,
  yearStartsOf,
  type LayoutInput,
} from './monthly-bars-logic';

// Medidas de referência em px, na fonte padrão: rótulo de valor "1,16%" em JetBrains Mono 13px (~39), mês "dez" (~24),
// ano "2026" (~32) e o espaço mínimo entre rótulos vizinhos (8).
const METRICS = { valueWidth: 40, monthWidth: 26, yearWidth: 32, gap: 8 };

function input(partial: Partial<LayoutInput>): LayoutInput {
  return { width: 1000, count: 13, yearStarts: [0, 1], ...METRICS, ...partial };
}

describe('chooseLayout', () => {
  it('escolhe colunas com rótulos quando cada coluna comporta o rótulo mais largo e o espaço (T-271)', () => {
    // Arrange: 13 colunas em 1000 px dão 76,9 px cada; o rótulo pede 40 + 8 = 48
    const layout = input({ width: 1000, count: 13 });

    // Act
    const chosen = chooseLayout(layout);

    // Assert
    expect(chosen.kind).toBe('columns');
    expect(chosen.yearStep).toBe(1);
  });

  it('passa para barras horizontais quando as colunas não comportam o rótulo, até 24 meses (T-271)', () => {
    // Arrange: 13 colunas em 326 px dão 25 px cada, menos que os 48 que o rótulo pede
    const layout = input({ width: 326, count: 13 });

    // Act
    const chosen = chooseLayout(layout);

    // Assert
    expect(chosen.kind).toBe('rows');
  });

  it('a fronteira é a largura em que a coluna é exatamente o rótulo mais o espaço (T-271)', () => {
    // Arrange: 24 colunas de 48 px = 1152 px
    const exact = input({ width: 1152, count: 24, yearStarts: [0] });
    const shorter = input({ width: 1151, count: 24, yearStarts: [0] });

    // Act e Assert
    expect(chooseLayout(exact).kind).toBe('columns');
    expect(chooseLayout(shorter).kind).toBe('rows');
  });

  it('o mês ou o ano mais largos que o valor também decidem (T-271)', () => {
    // Arrange: o ano (60) é mais largo que o valor (40): a coluna precisa de 68
    const layout = input({ width: 13 * 60, count: 13, yearWidth: 60 });

    // Act e Assert
    expect(chooseLayout(layout).kind).toBe('rows');
    expect(chooseLayout({ ...layout, width: 13 * 68 }).kind).toBe('columns');
  });

  it('com a fonte em 200% os rótulos dobram e a mesma largura passa a pedir barras horizontais (T-271)', () => {
    // Arrange
    const padrao = input({ width: 1000, count: 13 });
    const dobrada = input({ width: 1000, count: 13, valueWidth: 80, monthWidth: 52, yearWidth: 64, gap: 16 });

    // Act e Assert
    expect(chooseLayout(padrao).kind).toBe('columns');
    expect(chooseLayout(dobrada).kind).toBe('rows');
  });

  describe('linhas empilhadas (QA-W5-B08)', () => {
    // A fonte em 200% dobra todas as medidas. O mês e o ano de uma linha ("dez/2025") pedem 52 + 64, o valor 80, e as duas
    // folgas e a do meio 3 x 16: sobra, da largura, o que passa de 244. A barra útil tem pelo menos duas vezes o valor (160).
    const DOUBLED = { valueWidth: 80, monthWidth: 52, yearWidth: 64, gap: 16 };

    it('sem largura útil para a barra ao lado do mês e do valor, empilha: o mês e o valor numa linha e a barra na de baixo', () => {
      // Arrange: 360 px com a fonte em 200% dão 266 px ao gráfico, e sobram 22 px para a barra
      const layout = input({ ...DOUBLED, width: 266, count: 13 });

      // Act
      const chosen = chooseLayout(layout);

      // Assert
      expect(chosen.kind).toBe('stacked');
      expect(chosen.yearStep).toBe(1);
    });

    it('a fronteira é a largura em que a barra ao lado fica com o dobro do rótulo de valor', () => {
      // Arrange: 244 + 160 = 404 px
      const exact = input({ ...DOUBLED, width: 404, count: 13 });
      const shorter = input({ ...DOUBLED, width: 403, count: 13 });

      // Act e Assert
      expect(chooseLayout(exact).kind).toBe('rows');
      expect(chooseLayout(shorter).kind).toBe('stacked');
    });

    it('com a fonte padrão a barra ao lado do mês tem largura de sobra e continua em linhas, até 320 px', () => {
      // Arrange: 320 - (26 + 32) - 40 - 3 x 8 = 198 px para a barra, mais que os 80 que ela pede
      const layout = input({ width: 320, count: 13 });

      // Act e Assert
      expect(chooseLayout(layout).kind).toBe('rows');
    });

    it('acima de 24 meses continua em colunas sem rótulo, qualquer que seja a fonte', () => {
      // Arrange
      const layout = input({ ...DOUBLED, width: 266, count: 60, yearStarts: [0, 12] });

      // Act e Assert
      expect(chooseLayout(layout).kind).toBe('dense');
    });
  });

  it(`acima de ${String(MAX_LABELED_MONTHS)} meses vai para colunas sem rótulo de valor, qualquer que seja a largura (T-271)`, () => {
    // Arrange
    const wide = input({ width: 1440, count: 25, yearStarts: [0, 1, 13] });
    const narrow = input({ width: 320, count: 120, yearStarts: [0, 12] });

    // Act e Assert
    expect(chooseLayout(wide).kind).toBe('dense');
    expect(chooseLayout(narrow).kind).toBe('dense');
  });

  it('com 24 meses ainda cabe em colunas ou barras horizontais, nunca em colunas sem rótulo (T-271)', () => {
    // Arrange e Act
    const chosen = chooseLayout(input({ width: 320, count: MAX_LABELED_MONTHS, yearStarts: [0, 12] }));

    // Assert
    expect(chosen.kind).toBe('rows');
  });

  it('sem medida (largura zero) cai para a contagem: colunas até 24 meses e colunas sem rótulo acima (T-271)', () => {
    // Arrange e Act e Assert
    expect(chooseLayout(input({ width: 0, count: 13 })).kind).toBe('columns');
    expect(chooseLayout(input({ width: 0, count: 120, yearStarts: [0, 12] }))).toEqual({ kind: 'dense', yearStep: 1 });
  });

  describe('passo dos anos nas colunas sem rótulo', () => {
    const years = (count: number, offset = 0): number[] => Array.from({ length: count }, (_u, i) => offset + i * 12);

    it('mostra todos os anos quando cada um tem espaço (T-271)', () => {
      // Arrange: 120 meses em 1200 px, 10 px por coluna, 120 px por ano (precisa de 32 + 8)
      const layout = input({ width: 1200, count: 120, yearStarts: years(10) });

      // Act
      const chosen = chooseLayout(layout);

      // Assert
      expect(chosen).toEqual({ kind: 'dense', yearStep: 1 });
    });

    it('pula anos quando não cabem: de dois em dois, de três em três (T-271)', () => {
      // Arrange: 120 meses em 300 px dão 30 px por ano; o espaço pedido é 32 + 8 = 40, então de dois em dois (60)
      const two = input({ width: 300, count: 120, yearStarts: years(10) });
      // 160 px dão 16 por ano: de dois em dois são 32 (pouco), de três em três são 48
      const three = input({ width: 160, count: 120, yearStarts: years(10) });

      // Act e Assert
      expect(chooseLayout(two).yearStep).toBe(2);
      expect(chooseLayout(three).yearStep).toBe(3);
    });

    it('conta o primeiro ano parcial: começando em novembro, o próximo ano está a duas colunas (T-271)', () => {
      // Arrange: 26 meses a partir de novembro (anos nas colunas 0, 2 e 14), 10 px por coluna
      const layout = input({ width: 260, count: 26, yearStarts: [0, 2, 14] });

      // Act
      const chosen = chooseLayout(layout);

      // Assert: de 0 a 2 são 20 px, menos que 40; de dois em dois o ano 2 sai e sobram 0 e 14 (140 px)
      expect(chosen.yearStep).toBe(2);
    });

    it('com um ano só o passo é um (T-271)', () => {
      // Arrange e Act
      const chosen = chooseLayout(input({ width: 100, count: 30, yearStarts: [0] }));

      // Assert
      expect(chosen.yearStep).toBe(1);
    });
  });
});

describe('visibleYearStarts', () => {
  it('mostra o ano de cada passo, a partir do primeiro (T-271)', () => {
    // Arrange
    const layout = input({ width: 1200, count: 120, yearStarts: [0, 12, 24, 36, 48] });

    // Act
    const shown = visibleYearStarts(layout, 2);

    // Assert
    expect(shown).toEqual([0, 24, 48]);
  });

  it('esconde o ano cujo rótulo passaria da borda direita (T-271)', () => {
    // Arrange: 26 meses em 52 px dão 2 px por coluna; o ano da coluna 24 começa em 48 e o rótulo (32) iria a 80
    const layout = input({ width: 52, count: 26, yearStarts: [0, 24] });

    // Act
    const shown = visibleYearStarts(layout, 1);

    // Assert
    expect(shown).toEqual([0]);
  });
});

describe('yearStartsOf', () => {
  it('devolve a posição do primeiro mês de cada ano, a partir da string do mês (T-271)', () => {
    // Arrange
    const months = ['2025-11-01', '2025-12-01', '2026-01-01', '2026-02-01', '2027-01-01'];

    // Act
    const starts = yearStartsOf(months);

    // Assert
    expect(starts).toEqual([0, 2, 4]);
  });

  it('com a lista vazia não há anos', () => {
    // Arrange e Act e Assert
    expect(yearStartsOf([])).toEqual([]);
  });
});

describe('scaleBars', () => {
  it('altura de cada barra é o valor sobre o maior absoluto, com tudo positivo ocupando a altura útil (T-268)', () => {
    // Arrange
    const values = [0.5, 1, 0.25];

    // Act
    const scale = scaleBars(values);

    // Assert
    expect(scale.span).toBe(1);
    expect(scale.base).toBe(100);
    expect(scale.sizes).toEqual([50, 100, 25]);
  });

  it('com deflação a linha de base sobe e a barra negativa desce dela (T-268)', () => {
    // Arrange: maior positivo 0,88 e menor -0,32; juntos ocupam 1,2
    const values = [0.88, -0.32];

    // Act
    const scale = scaleBars(values);

    // Assert
    expect(scale.span).toBeCloseTo(1.2 / 0.88, 6);
    expect(scale.base).toBeCloseTo((0.88 / 1.2) * 100, 6);
    expect(scale.sizes[0]).toBeCloseTo((0.88 / 1.2) * 100, 6);
    expect(scale.sizes[1]).toBeCloseTo((0.32 / 1.2) * 100, 6);
  });

  it('todos em zero dão altura zero e nenhum NaN, sem dividir por zero (T-268)', () => {
    // Arrange e Act
    const scale = scaleBars([0, 0, 0]);

    // Assert
    expect(scale.sizes).toEqual([0, 0, 0]);
    expect(scale.span).toBe(0);
    expect(Number.isFinite(scale.base)).toBe(true);
  });

  it('valor que não é número finito vira barra de altura zero e não estraga a escala (T-268)', () => {
    // Arrange e Act
    const scale = scaleBars([1, Number.NaN, Number.POSITIVE_INFINITY, -0.5]);

    // Assert
    expect(scale.sizes[1]).toBe(0);
    expect(scale.sizes[2]).toBe(0);
    expect(scale.sizes[0]).toBeCloseTo((1 / 1.5) * 100, 6);
    expect(scale.sizes[3]).toBeCloseTo((0.5 / 1.5) * 100, 6);
  });

  it('só valores negativos põem a linha de base no começo do eixo (T-268)', () => {
    // Arrange e Act
    const scale = scaleBars([-1, -0.5]);

    // Assert
    expect(scale.base).toBe(0);
    expect(scale.sizes).toEqual([100, 50]);
    expect(scale.span).toBe(1);
  });
});

describe('describePartialMonth', () => {
  it('começo no meio do mês e fim no mês seguinte: "a partir de" (T-273)', () => {
    // Arrange
    const bar = { month: '2025-12-01', from: '2025-12-15', to: '2026-01-01' };

    // Act e Assert
    expect(describePartialMonth(bar)).toBe('a partir de 15/12/2025');
  });

  it('começo no dia 1 e fim antes do mês seguinte: "até" (T-273)', () => {
    // Arrange
    const bar = { month: '2026-12-01', from: '2026-12-01', to: '2026-12-15' };

    // Act e Assert
    expect(describePartialMonth(bar)).toBe('até 15/12/2026');
  });

  it('os dois cortes: "de … a …" (T-273)', () => {
    // Arrange
    const bar = { month: '2026-12-01', from: '2026-12-14', to: '2026-12-15' };

    // Act e Assert
    expect(describePartialMonth(bar)).toBe('de 14/12/2026 a 15/12/2026');
  });

  it('dezembro vira janeiro do ano seguinte na comparação do fim (T-273)', () => {
    // Arrange: o fim é o primeiro dia do mês seguinte, 01/01/2027: sem corte no fim
    const bar = { month: '2026-12-01', from: '2026-12-10', to: '2027-01-01' };

    // Act e Assert
    expect(describePartialMonth(bar)).toBe('a partir de 10/12/2026');
  });

  it('sem corte nenhum não diz nada (T-273)', () => {
    // Arrange
    const bar = { month: '2026-03-01', from: '2026-03-01', to: '2026-04-01' };

    // Act e Assert
    expect(describePartialMonth(bar)).toBe('');
  });
});
