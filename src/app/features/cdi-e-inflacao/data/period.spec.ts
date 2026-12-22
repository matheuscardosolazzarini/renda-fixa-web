import {
  customPeriod,
  parsePeriod,
  periodQuery,
  startOfYear,
  tenYearsAfter,
  thisYearPeriod,
  twelveMonthsPeriod,
  validatePeriodDraft,
  yearBefore,
} from './period';

const TODAY = '2026-12-15';

describe('funções de data do período (só sobre a string, D-07)', () => {
  it('yearBefore devolve o mesmo dia do ano anterior', () => {
    // Arrange e Act
    const result = yearBefore('2026-12-15');

    // Assert
    expect(result).toBe('2025-12-15');
  });

  it('yearBefore leva 29/02 para 28/02 quando o ano anterior não é bissexto', () => {
    // Arrange e Act
    const result = yearBefore('2028-02-29');

    // Assert
    expect(result).toBe('2027-02-28');
  });

  it('yearBefore leva 29/02 para 28/02 em qualquer ano bissexto, porque o ano anterior nunca o é', () => {
    // Arrange e Act
    const result = yearBefore('2032-02-29');

    // Assert
    expect(result).toBe('2031-02-28');
  });

  it('yearBefore escreve o ano com quatro dígitos', () => {
    // Arrange e Act
    const result = yearBefore('1000-05-10');

    // Assert
    expect(result).toBe('0999-05-10');
  });

  it('startOfYear devolve o 1º de janeiro do ano da data', () => {
    // Arrange e Act
    const result = startOfYear('2026-12-15');

    // Assert
    expect(result).toBe('2026-01-01');
  });

  it('tenYearsAfter soma dez anos ao mesmo dia', () => {
    // Arrange e Act
    const result = tenYearsAfter('2016-05-10');

    // Assert
    expect(result).toBe('2026-05-10');
  });

  it('tenYearsAfter leva 29/02/2016 para 28/02/2026, como o AddMonths(120) da API', () => {
    // Arrange e Act
    const result = tenYearsAfter('2016-02-29');

    // Assert
    expect(result).toBe('2026-02-28');
  });

  it('tenYearsAfter leva qualquer 29/02 para 28/02 e não mexe nos outros dias de fevereiro', () => {
    // Arrange e Act
    const result = tenYearsAfter('2020-02-29');

    // Assert
    expect(result).toBe('2030-02-28');
    expect(tenYearsAfter('2018-02-28')).toBe('2028-02-28');
  });
});

describe('os períodos de atalho', () => {
  it('"12 meses" vai de hoje menos um ano até hoje', () => {
    // Arrange e Act
    const period = twelveMonthsPeriod(TODAY);

    // Assert
    expect(period).toEqual({ kind: 'twelve-months', from: '2025-12-15', to: '2026-12-15' });
  });

  it('"12 meses" em 29/02 começa em 28/02 do ano anterior', () => {
    // Arrange e Act
    const period = twelveMonthsPeriod('2028-02-29');

    // Assert
    expect(period.from).toBe('2027-02-28');
    expect(period.to).toBe('2028-02-29');
  });

  it('"Este ano" vai de 1º de janeiro até hoje', () => {
    // Arrange e Act
    const period = thisYearPeriod(TODAY);

    // Assert
    expect(period).toEqual({ kind: 'this-year', from: '2026-01-01', to: '2026-12-15' });
  });

  it('"Este ano" em 1º de janeiro tem from igual a to', () => {
    // Arrange e Act
    const period = thisYearPeriod('2027-01-01');

    // Assert
    expect(period.from).toBe(period.to);
  });

  it('um período escolhido guarda as duas datas como vieram', () => {
    // Arrange e Act
    const period = customPeriod('2020-03-01', '2024-03-01');

    // Assert
    expect(period).toEqual({ kind: 'custom', from: '2020-03-01', to: '2024-03-01' });
  });
});

describe('parsePeriod (T-278)', () => {
  it('T-278 sem query vale "12 meses" e a URL não precisa mudar', () => {
    // Arrange e Act
    const result = parsePeriod({}, TODAY);

    // Assert
    expect(result.period).toEqual({ kind: 'twelve-months', from: '2025-12-15', to: '2026-12-15' });
    expect(result.normalizeUrl).toBe(false);
  });

  it('T-278 ?periodo=este-ano vale "Este ano" até hoje, e continua valendo noutro dia', () => {
    // Arrange e Act
    const result = parsePeriod({ periodo: 'este-ano' }, TODAY);
    const nextYear = parsePeriod({ periodo: 'este-ano' }, '2027-03-10');

    // Assert
    expect(result.period).toEqual({ kind: 'this-year', from: '2026-01-01', to: '2026-12-15' });
    expect(result.normalizeUrl).toBe(false);
    expect(nextYear.period).toEqual({ kind: 'this-year', from: '2027-01-01', to: '2027-03-10' });
  });

  it('T-278 ?de e ?ate válidos valem como período escolhido', () => {
    // Arrange e Act
    const result = parsePeriod({ de: '2020-03-01', ate: '2024-03-01' }, TODAY);

    // Assert
    expect(result.period).toEqual({ kind: 'custom', from: '2020-03-01', to: '2024-03-01' });
    expect(result.normalizeUrl).toBe(false);
  });

  it('T-278 aceita exatamente 10 anos, inclusive o de 29/02/2016 a 28/02/2026', () => {
    // Arrange e Act
    const result = parsePeriod({ de: '2016-02-29', ate: '2026-02-28' }, TODAY);

    // Assert
    expect(result.period).toEqual({ kind: 'custom', from: '2016-02-29', to: '2026-02-28' });
    expect(result.normalizeUrl).toBe(false);
  });

  it.each([
    ['formato diferente de aaaa-mm-dd', { de: '15/12/2025', ate: '2026-12-15' }],
    ['mês 13', { de: '2025-13-01', ate: '2026-12-15' }],
    ['dia que não existe', { de: '2025-02-30', ate: '2026-12-15' }],
    ['29/02 em ano que não é bissexto', { de: '2025-12-15', ate: '2027-02-29' }],
    ['texto qualquer', { de: 'ontem', ate: 'hoje' }],
    ['datas iguais', { de: '2026-06-01', ate: '2026-06-01' }],
    ['fora de ordem', { de: '2026-06-02', ate: '2026-06-01' }],
    ['mais de 10 anos', { de: '2016-02-29', ate: '2026-03-01' }],
    ['só ?de', { de: '2025-12-15' }],
    ['só ?ate', { ate: '2026-12-15' }],
    ['?de vazio', { de: '', ate: '2026-12-15' }],
  ])('T-278 %s volta para "12 meses" e pede para tirar os parâmetros da URL', (_name, query) => {
    // Arrange e Act
    const result = parsePeriod(query, TODAY);

    // Assert
    expect(result.period).toEqual({ kind: 'twelve-months', from: '2025-12-15', to: '2026-12-15' });
    expect(result.normalizeUrl).toBe(true);
  });

  it.each(['semana', '12-meses', '', 'ESTE-ANO'])(
    'T-278 ?periodo=%j desconhecido volta para "12 meses" e pede para tirar o parâmetro da URL',
    (periodo) => {
      // Arrange e Act
      const result = parsePeriod({ periodo }, TODAY);

      // Assert
      expect(result.period.kind).toBe('twelve-months');
      expect(result.normalizeUrl).toBe(true);
    },
  );

  it('QA-W5-B05 ?periodo junto com ?de e ?ate é ambíguo: vale "12 meses" desde já e a URL perde os três', () => {
    // Arrange e Act
    const result = parsePeriod({ periodo: 'este-ano', de: '2020-03-01', ate: '2024-03-01' }, TODAY);

    // Assert
    expect(result.period).toEqual(twelveMonthsPeriod(TODAY));
    expect(result.normalizeUrl).toBe(true);
  });
});

describe('periodQuery', () => {
  it('"12 meses" não leva parâmetro', () => {
    // Arrange e Act
    const query = periodQuery(twelveMonthsPeriod(TODAY));

    // Assert
    expect(query).toEqual({});
  });

  it('"Este ano" leva ?periodo=este-ano', () => {
    // Arrange e Act
    const query = periodQuery(thisYearPeriod(TODAY));

    // Assert
    expect(query).toEqual({ periodo: 'este-ano' });
  });

  it('o período escolhido leva ?de e ?ate', () => {
    // Arrange e Act
    const query = periodQuery(customPeriod('2020-03-01', '2024-03-01'));

    // Assert
    expect(query).toEqual({ de: '2020-03-01', ate: '2024-03-01' });
  });
});

describe('validatePeriodDraft (T-279)', () => {
  it('T-279 "De" vazio pede a data de início', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '', to: '2026-12-15' });

    // Assert
    expect(errors).toEqual({ from: 'Escolha a data de início.', to: null });
  });

  it('T-279 "Até" vazio pede a data final', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '2026-01-01', to: '' });

    // Assert
    expect(errors).toEqual({ from: null, to: 'Escolha a data final.' });
  });

  it('T-279 os dois vazios mostram as duas mensagens', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '', to: '' });

    // Assert
    expect(errors).toEqual({ from: 'Escolha a data de início.', to: 'Escolha a data final.' });
  });

  it('T-279 "Até" igual a "De" pede uma data depois de "De", em dd/mm/aaaa', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '2026-06-01', to: '2026-06-01' });

    // Assert
    expect(errors).toEqual({ from: null, to: 'Escolha uma data depois de 01/06/2026.' });
  });

  it('T-279 "Até" antes de "De" pede uma data depois de "De"', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '2026-06-10', to: '2026-06-09' });

    // Assert
    expect(errors).toEqual({ from: null, to: 'Escolha uma data depois de 10/06/2026.' });
  });

  it('T-279 mais de 10 anos pede um período de até 10 anos', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '2015-06-01', to: '2025-06-02' });

    // Assert
    expect(errors).toEqual({ from: null, to: 'Escolha um período de até 10 anos.' });
  });

  it('T-279 exatamente 10 anos é aceito', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '2015-06-01', to: '2025-06-01' });

    // Assert
    expect(errors).toEqual({ from: null, to: null });
  });

  it('T-279 29/02/2016 até 28/02/2026 é aceito', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '2016-02-29', to: '2026-02-28' });

    // Assert
    expect(errors).toEqual({ from: null, to: null });
  });

  it('T-279 29/02/2016 até 01/03/2026 é recusado', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '2016-02-29', to: '2026-03-01' });

    // Assert
    expect(errors).toEqual({ from: null, to: 'Escolha um período de até 10 anos.' });
  });

  it('T-279 um período comum é aceito', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '2025-12-15', to: '2026-12-15' });

    // Assert
    expect(errors).toEqual({ from: null, to: null });
  });

  it('T-279 "De" vazio com "Até" preenchido só reclama do "De"', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '', to: '2026-01-01' });

    // Assert
    expect(errors.to).toBeNull();
  });

  it('T-279 texto que não é data vale como campo vazio', () => {
    // Arrange e Act
    const errors = validatePeriodDraft({ from: '2026-02-30', to: 'abc' });

    // Assert
    expect(errors).toEqual({ from: 'Escolha a data de início.', to: 'Escolha a data final.' });
  });
});
