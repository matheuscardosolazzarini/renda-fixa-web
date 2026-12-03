import { ApiError, GENERIC_ERROR_MESSAGE } from '../http/api-error';
import { examplePortfolioSummary } from './testing/portfolio-fixtures';
import { readPortfolioSummary } from './portfolio.models';

describe('readPortfolioSummary', () => {
  it('aceita um consolidado com os campos obrigatórios', () => {
    // Arrange
    const summary = examplePortfolioSummary();

    // Act
    const result = readPortfolioSummary(summary);

    // Assert
    expect(result.totalNetYield).toBe(85.39);
  });

  it('recusa um consolidado sem byAsset com ApiError genérico', () => {
    // Arrange
    const withoutByAsset: Partial<ReturnType<typeof examplePortfolioSummary>> = {
      ...examplePortfolioSummary(),
      byAsset: undefined,
    };

    // Act
    const call = () => readPortfolioSummary(withoutByAsset);

    // Assert
    expect(call).toThrow(ApiError);
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });

  it('recusa um consolidado sem totalNetYield com ApiError genérico', () => {
    // Arrange
    const withoutYield: Partial<ReturnType<typeof examplePortfolioSummary>> = {
      ...examplePortfolioSummary(),
      totalNetYield: undefined,
    };

    // Act
    const call = () => readPortfolioSummary(withoutYield);

    // Assert
    expect(call).toThrow(ApiError);
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });

  it('recusa um consolidado em que o depósito não traz o netAmount da projeção, com ApiError genérico (D-06)', () => {
    // Arrange
    const summary = examplePortfolioSummary();
    const [first] = summary.positions ?? [];
    const broken = { ...summary, positions: [{ ...first, projection: { ...first.projection, netAmount: undefined } }] };

    // Act
    const call = () => readPortfolioSummary(broken);

    // Assert
    expect(call).toThrow(ApiError);
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });

  it('recusa um consolidado em que o depósito não traz a projeção, com ApiError genérico', () => {
    // Arrange
    const summary = examplePortfolioSummary();
    const [first] = summary.positions ?? [];
    const broken = { ...summary, positions: [{ ...first, projection: undefined }] };

    // Act
    const call = () => readPortfolioSummary(broken);

    // Assert
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });

  it('recusa um consolidado em que o título do depósito não traz o vencimento, com ApiError genérico', () => {
    // Arrange
    const summary = examplePortfolioSummary();
    const [first] = summary.positions ?? [];
    const broken = { ...summary, positions: [{ ...first, asset: { ...first.asset, maturityDate: undefined } }] };

    // Act
    const call = () => readPortfolioSummary(broken);

    // Assert
    expect(call).toThrow(ApiError);
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });

  it('recusa um consolidado com um depósito nulo, com ApiError genérico', () => {
    // Arrange
    const broken = { ...examplePortfolioSummary(), positions: [null] };

    // Act
    const call = () => readPortfolioSummary(broken);

    // Assert
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });
});
