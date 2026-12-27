import {
  dayBefore,
  daysBetween,
  MAX_POINT_SLOTS,
  placePoints,
  planChartDates,
  withToday,
  type DepositInput,
  type ProjectionPoint,
} from './projection-points';

function deposits(...dates: string[]): DepositInput[] {
  return dates.map((date) => ({ date, amount: 1000 }));
}

function point(date: string, netAmount: number, flags: Partial<ProjectionPoint> = {}): ProjectionPoint {
  return { date, netAmount, projected: false, estimated: false, ...flags };
}

describe('dayBefore', () => {
  it.each([
    ['2026-12-16', '2026-12-15'],
    ['2026-12-01', '2026-11-30'],
    ['2026-03-01', '2026-02-28'],
    ['2024-03-01', '2024-02-29'],
    ['2026-01-01', '2025-12-31'],
    ['2026-05-01', '2026-04-30'],
    ['2000-03-01', '2000-02-29'],
    ['2100-03-01', '2100-02-28'],
  ])('T-293 a véspera de %s é %s, só pela string', (date, expected) => {
    // Arrange e Act
    const result = dayBefore(date);

    // Assert
    expect(result).toBe(expected);
  });

  it('T-293 não usa o construtor Date com a string (a véspera sai igual em qualquer fuso)', () => {
    // Arrange
    const spy = vi.spyOn(globalThis, 'Date');

    // Act
    const result = dayBefore('2026-03-01');

    // Assert
    expect(result).toBe('2026-02-28');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('daysBetween', () => {
  it.each([
    ['2026-12-16', '2026-12-16', 0],
    ['2026-12-15', '2026-12-16', 1],
    ['2026-02-28', '2026-03-01', 1],
    ['2024-02-28', '2024-03-01', 2],
    ['2025-12-31', '2026-01-01', 1],
    ['2026-01-01', '2027-01-01', 365],
    ['2024-01-01', '2025-01-01', 366],
    ['2026-01-01', '2051-01-01', 9131],
    ['2016-02-29', '2026-02-28', 3652],
  ])('T-293 dias entre %s e %s: %i', (from, to, expected) => {
    // Arrange e Act
    const result = daysBetween(from, to);

    // Assert
    expect(result).toBe(expected);
  });

  it('T-293 conta sem o construtor Date, então o horário de verão não desloca nenhum dia', () => {
    // Arrange
    const spy = vi.spyOn(globalThis, 'Date');

    // Act
    const result = daysBetween('2018-11-01', '2018-12-01');

    // Assert
    expect(result).toBe(30);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('planChartDates', () => {
  it('T-292 um depósito só: o dia dele, os dias 1 dos meses no meio e o vencimento', () => {
    // Arrange
    const maturity = '2026-06-01';

    // Act
    const plan = planChartDates(maturity, deposits('2026-03-10'));

    // Assert
    expect(plan).toEqual({
      first: '2026-03-10',
      maturity,
      slots: ['2026-03-10', '2026-04-01', '2026-05-01'],
      deposits: [{ date: '2026-03-10', amounts: [1000] }],
    });
  });

  it('T-292 depósitos no mesmo dia contam uma data só, com os dois valores', () => {
    // Arrange
    const input: DepositInput[] = [
      { date: '2026-03-10', amount: 500 },
      { date: '2026-03-10', amount: 300 },
    ];

    // Act
    const plan = planChartDates('2026-06-01', input);

    // Assert
    expect(plan?.slots).toEqual(['2026-03-10', '2026-04-01', '2026-05-01']);
    expect(plan?.deposits).toEqual([{ date: '2026-03-10', amounts: [500, 300] }]);
  });

  it('T-292 dois depósitos: o mais antigo, a véspera e o dia do seguinte e os meses até 14 datas, sem contar o vencimento', () => {
    // Arrange
    const maturity = '2027-06-01';

    // Act
    const plan = planChartDates(maturity, deposits('2026-07-15', '2026-03-10'));

    // Assert: 3 datas dos depósitos + 11 meses de 14 candidatos (índices 1 a 5 e 7 a 12)
    expect(plan?.first).toBe('2026-03-10');
    expect(plan?.slots).toEqual([
      '2026-03-10',
      '2026-05-01',
      '2026-06-01',
      '2026-07-01',
      '2026-07-14',
      '2026-07-15',
      '2026-08-01',
      '2026-09-01',
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
      '2027-02-01',
      '2027-03-01',
      '2027-04-01',
    ]);
    expect(plan?.slots).toHaveLength(MAX_POINT_SLOTS);
  });

  it('T-292 depósitos em dias seguidos: a véspera do segundo é o dia do primeiro e não se repete', () => {
    // Arrange e Act
    const plan = planChartDates('2026-04-01', deposits('2026-03-10', '2026-03-11'));

    // Assert
    expect(plan?.slots).toEqual(['2026-03-10', '2026-03-11']);
  });

  it('T-292 a véspera do depósito na virada de mês e de ano', () => {
    // Arrange e Act
    const plan = planChartDates('2026-02-01', deposits('2025-11-20', '2026-01-01'));

    // Assert
    expect(plan?.slots).toEqual(['2025-11-20', '2025-12-01', '2025-12-31', '2026-01-01']);
  });

  it('T-292 mais de 5 depósitos seguintes: ficam 5, por índice a intervalos iguais, com o mais recente', () => {
    // Arrange: o mais antigo e 7 seguintes (índices 0 a 6); com 5 vagas saem os de índice 0, 1, 3, 4 e 6
    const dates = deposits(
      '2026-01-05',
      '2026-02-10',
      '2026-03-10',
      '2026-04-10',
      '2026-05-10',
      '2026-06-10',
      '2026-07-10',
      '2026-08-10',
    );

    // Act
    const plan = planChartDates('2026-08-20', dates);

    // Assert
    const kept = ['2026-02-10', '2026-03-10', '2026-05-10', '2026-06-10', '2026-08-10'];
    for (const date of kept) {
      expect(plan?.slots).toContain(date);
      expect(plan?.slots).toContain(dayBefore(date));
    }
    for (const date of ['2026-04-10', '2026-07-10']) {
      expect(plan?.slots).not.toContain(date);
    }
    expect(plan?.slots).toContain('2026-01-05');
    expect(plan?.slots.length).toBeLessThanOrEqual(MAX_POINT_SLOTS);
    // os 8 depósitos continuam no plano, para a tabela
    expect(plan?.deposits.map((deposit) => deposit.date)).toHaveLength(8);
  });

  it('T-292 vencimento em 25 anos: 14 datas no máximo, os meses escolhidos por índice a intervalos iguais', () => {
    // Arrange e Act
    const plan = planChartDates('2051-01-05', deposits('2026-01-05'));

    // Assert: 300 candidatos (de 2026-02 a 2051-01) e 13 vagas, nos índices 21, 42, 64, 85, 107, 128, 150, 171, 192,
    // 214, 235, 257 e 278 (o índice 0 é 2026-02)
    expect(plan?.slots).toHaveLength(MAX_POINT_SLOTS);
    expect(plan?.slots[0]).toBe('2026-01-05');
    expect(plan?.slots[1]).toBe('2027-11-01');
    expect(plan?.slots[2]).toBe('2029-08-01');
    expect(plan?.slots[13]).toBe('2049-04-01');
  });

  it('T-292 o vencimento não entra nas datas a pedir e nunca se repete, nem com depósito no dia do vencimento', () => {
    // Arrange e Act
    const plan = planChartDates('2026-06-01', deposits('2026-03-10', '2026-06-01'));

    // Assert
    expect(plan?.slots).not.toContain('2026-06-01');
    expect(plan?.slots).toContain('2026-05-31');
    expect(new Set(plan?.slots).size).toBe(plan?.slots.length);
  });

  it('T-292 as datas saem em ordem crescente e sem repetição', () => {
    // Arrange e Act
    const plan = planChartDates('2027-06-01', deposits('2026-03-10', '2026-04-01', '2026-04-02', '2026-09-30'));

    // Assert
    const slots = plan?.slots ?? [];
    expect([...slots].sort()).toEqual(slots);
    expect(new Set(slots).size).toBe(slots.length);
  });

  it('sem depósito, ou com o primeiro depósito no vencimento ou depois dele, não há gráfico', () => {
    // Arrange, Act e Assert
    expect(planChartDates('2026-06-01', [])).toBeNull();
    expect(planChartDates('2026-06-01', deposits('2026-06-01'))).toBeNull();
    expect(planChartDates('2026-06-01', deposits('2026-07-01'))).toBeNull();
  });

  it('um depósito depois do vencimento fica fora', () => {
    // Arrange e Act
    const plan = planChartDates('2026-06-01', deposits('2026-03-10', '2026-08-01'));

    // Assert
    expect(plan?.deposits).toEqual([{ date: '2026-03-10', amounts: [1000] }]);
  });
});

describe('withToday', () => {
  const base = [point('2026-03-10', 1000), point('2026-06-01', 1100), point('2026-09-01', 1200)];

  it('T-292 põe a data de hoje entre os pontos quando ela cai dentro do eixo', () => {
    // Arrange e Act
    const merged = withToday(base, point('2026-07-15', 1150));

    // Assert
    expect(merged.map((item) => item.date)).toEqual(['2026-03-10', '2026-06-01', '2026-07-15', '2026-09-01']);
  });

  it('T-292 a data de hoje que já é um ponto conta uma vez só, com o valor de hoje', () => {
    // Arrange e Act
    const merged = withToday(base, point('2026-06-01', 1101));

    // Assert
    expect(merged).toHaveLength(3);
    expect(merged[1].netAmount).toBe(1101);
  });

  it('T-296 hoje antes do primeiro depósito, no vencimento ou depois dele fica fora do eixo', () => {
    // Arrange, Act e Assert
    expect(withToday(base, point('2026-03-09', 0))).toEqual(base);
    expect(withToday(base, point('2026-09-01', 1200))).toEqual(base);
    expect(withToday(base, point('2026-10-01', 1200))).toEqual(base);
  });

  it('hoje igual ao primeiro depósito entra no eixo', () => {
    // Arrange e Act
    const merged = withToday(base, point('2026-03-10', 1001));

    // Assert
    expect(merged).toHaveLength(3);
    expect(merged[0].netAmount).toBe(1001);
  });

  it('sem hoje, devolve os pontos como estão', () => {
    // Arrange, Act e Assert
    expect(withToday(base, null)).toEqual(base);
  });
});

describe('placePoints', () => {
  it('a posição horizontal é a distância em dias sobre a distância total, e a vertical vai do menor ao maior valor', () => {
    // Arrange: 2026-01-01 a 2027-01-01 tem 365 dias; 2026-07-02 está a 182 dias (182,5 arredonda para 49,86)
    const points = [point('2026-01-01', 1000), point('2026-07-02', 1500), point('2027-01-01', 2000)];

    // Act
    const placed = placePoints(points, '2026-01-01', '2027-01-01');

    // Assert
    expect(placed.map((item) => item.x)).toEqual([0, 49.86, 100]);
    expect(placed.map((item) => item.y)).toEqual([100, 50, 0]);
  });

  it('a véspera e o dia do depósito ficam quase na mesma posição horizontal e em alturas diferentes (degrau)', () => {
    // Arrange
    const points = [
      point('2026-01-01', 1000),
      point('2026-07-01', 1060),
      point('2026-07-02', 1560),
      point('2027-01-01', 1700),
    ];

    // Act
    const placed = placePoints(points, '2026-01-01', '2027-01-01');

    // Assert
    expect(placed[2].x - placed[1].x).toBeCloseTo(0.27, 2);
    expect(placed[1].y).toBeGreaterThan(placed[2].y);
  });

  it('com os valores escondidos, a altura tem uma casa só, e a posição horizontal não muda (T-456)', () => {
    // Arrange: com duas casas, 1503,27 fica em 49,67% e 1003,27 em 99,67%
    const points = [point('2026-01-01', 1000), point('2026-07-02', 1503.27), point('2027-01-01', 2000)];

    // Act
    const exact = placePoints(points, '2026-01-01', '2027-01-01');
    const rounded = placePoints(points, '2026-01-01', '2027-01-01', true);

    // Assert
    expect(exact.map((item) => item.y)).toEqual([100, 49.67, 0]);
    expect(rounded.map((item) => item.y)).toEqual([100, 49.7, 0]);
    expect(rounded.map((item) => item.x)).toEqual(exact.map((item) => item.x));
  });

  it('com o menor valor igual ao maior, a linha fica no meio', () => {
    // Arrange
    const points = [point('2026-01-01', 0), point('2027-01-01', 0)];

    // Act
    const placed = placePoints(points, '2026-01-01', '2027-01-01');

    // Assert
    expect(placed.map((item) => item.y)).toEqual([50, 50]);
  });

  it('com um eixo de zero dia (primeiro e último iguais) não divide por zero', () => {
    // Arrange
    const points = [point('2026-01-01', 10)];

    // Act
    const placed = placePoints(points, '2026-01-01', '2026-01-01');

    // Assert
    expect(placed[0].x).toBe(0);
    expect(Number.isFinite(placed[0].y)).toBe(true);
  });
});
