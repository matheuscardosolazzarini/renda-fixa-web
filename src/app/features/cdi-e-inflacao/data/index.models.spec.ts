import { ApiError, GENERIC_ERROR_MESSAGE } from '../../../core/http/api-error';
import { readIndexAccumulation, readIndexMonthly } from './index.models';
import {
  exampleCdiAccumulation,
  exampleCdiMonthly,
  exampleCdiMonthlyWithoutQuotes,
  exampleIpcaMonthly,
} from './testing/index-fixtures';

describe('readIndexAccumulation', () => {
  it('aceita o acumulado com os campos obrigatórios e devolve o que a API mandou', () => {
    // Arrange
    const response = exampleCdiAccumulation();

    // Act
    const result = readIndexAccumulation(response);

    // Assert
    expect(result.accumulatedPercentage).toBe(14.100037);
    expect(result.from).toBe('2025-12-15');
    expect(result.effectiveTo).toBe('2026-12-15');
  });

  it.each(['indexType', 'from', 'to', 'effectiveTo', 'accumulatedPercentage'] as const)(
    'recusa o acumulado sem %s, com ApiError genérico (D-06)',
    (field) => {
      // Arrange
      const broken = { ...exampleCdiAccumulation(), [field]: undefined };

      // Act
      const call = () => readIndexAccumulation(broken);

      // Assert
      expect(call).toThrow(ApiError);
      expect(call).toThrow(GENERIC_ERROR_MESSAGE);
    },
  );

  it('recusa um corpo que não é objeto', () => {
    // Arrange e Act
    const call = () => readIndexAccumulation(null);

    // Assert
    expect(call).toThrow(ApiError);
  });
});

describe('readIndexMonthly', () => {
  it('aceita o mês a mês do CDI com os 13 itens, sem mexer nas datas (D-07)', () => {
    // Arrange
    const response = exampleCdiMonthly();

    // Act
    const result = readIndexMonthly(response);

    // Assert
    expect(result.months).toHaveLength(13);
    expect(result.months[0]).toEqual({
      month: '2025-12-01',
      from: '2025-12-15',
      effectiveTo: '2026-01-01',
      variationPercentage: 0.663582,
      isPartial: true,
    });
    expect(result.effectiveTo).toBe('2026-12-15');
  });

  it('aceita a deflação do IPCA como número negativo', () => {
    // Arrange
    const response = exampleIpcaMonthly();

    // Act
    const result = readIndexMonthly(response);

    // Assert
    expect(result.months.find((item) => item.month === '2026-08-01')?.variationPercentage).toBe(-0.32);
  });

  it('aceita o período sem cotação: effectiveTo nulo e months vazio', () => {
    // Arrange
    const response = exampleCdiMonthlyWithoutQuotes();

    // Act
    const result = readIndexMonthly(response);

    // Assert
    expect(result.effectiveTo).toBeNull();
    expect(result.months).toEqual([]);
  });

  it('trata months nulo como lista vazia', () => {
    // Arrange
    const response = { ...exampleCdiMonthlyWithoutQuotes(), months: null };

    // Act
    const result = readIndexMonthly(response);

    // Assert
    expect(result.months).toEqual([]);
  });

  it.each(['indexType', 'from', 'to', 'effectiveTo', 'months'] as const)(
    'recusa o mês a mês sem %s, com ApiError genérico (D-06)',
    (field) => {
      // Arrange
      const broken = { ...exampleCdiMonthly(), [field]: undefined };

      // Act
      const call = () => readIndexMonthly(broken);

      // Assert
      expect(call).toThrow(ApiError);
      expect(call).toThrow(GENERIC_ERROR_MESSAGE);
    },
  );

  it.each(['month', 'from', 'effectiveTo', 'variationPercentage', 'isPartial'] as const)(
    'recusa um mês sem %s, com ApiError genérico (D-06)',
    (field) => {
      // Arrange
      const response = exampleCdiMonthly();
      const [first, ...rest] = response.months ?? [];
      const broken = { ...response, months: [{ ...first, [field]: undefined }, ...rest] };

      // Act
      const call = () => readIndexMonthly(broken);

      // Assert
      expect(call).toThrow(ApiError);
      expect(call).toThrow(GENERIC_ERROR_MESSAGE);
    },
  );

  it('recusa um item de months que não é objeto', () => {
    // Arrange
    const broken = { ...exampleCdiMonthly(), months: [null] };

    // Act
    const call = () => readIndexMonthly(broken);

    // Assert
    expect(call).toThrow(ApiError);
  });
});
