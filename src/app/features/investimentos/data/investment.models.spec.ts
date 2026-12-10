import { ApiError, GENERIC_ERROR_MESSAGE } from '../../../core/http/api-error';
import { readInvestmentAsset } from '../../../core/assets/asset.models';
import { exampleAsset } from '../../../core/http/testing/envelopes';
import { exampleAssetProjection } from './testing/projection-fixtures';
import { readAssetProjection } from './investment.models';

describe('readAssetProjection', () => {
  it('aceita uma projeção por título com os campos obrigatórios', () => {
    // Arrange
    const projection = exampleAssetProjection();

    // Act
    const result = readAssetProjection(projection);

    // Assert
    expect(result.positions).toHaveLength(1);
  });

  it('recusa uma projeção por título sem positions com ApiError genérico', () => {
    // Arrange
    const withoutPositions: Partial<ReturnType<typeof exampleAssetProjection>> = {
      ...exampleAssetProjection(),
      positions: undefined,
    };

    // Act
    const call = () => readAssetProjection(withoutPositions);

    // Assert
    expect(call).toThrow(ApiError);
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });
});

describe('readAssetProjection, depósitos', () => {
  it('recusa uma projeção em que o depósito não traz o netAmount, com ApiError genérico (D-06)', () => {
    // Arrange
    const projection = exampleAssetProjection();
    const [first] = projection.positions ?? [];
    const broken = { ...projection, positions: [{ ...first, netAmount: undefined }] };

    // Act
    const call = () => readAssetProjection(broken);

    // Assert
    expect(call).toThrow(ApiError);
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });

  it('recusa uma projeção com um depósito nulo, com ApiError genérico', () => {
    // Arrange
    const broken = { ...exampleAssetProjection(), positions: [null] };

    // Act
    const call = () => readAssetProjection(broken);

    // Assert
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });
});

describe('readInvestmentAsset', () => {
  it('aceita o investimento com os campos obrigatórios', () => {
    // Arrange
    const asset = exampleAsset();

    // Act
    const result = readInvestmentAsset(asset);

    // Assert
    expect(result.name).toBe('QA-01 CDB XYZ 100% CDI');
    expect(result.maturityDate).toBe('2027-06-01');
  });

  it('recusa o investimento sem vencimento com ApiError genérico', () => {
    // Arrange
    const withoutMaturity: Partial<ReturnType<typeof exampleAsset>> = { ...exampleAsset(), maturityDate: undefined };

    // Act
    const call = () => readInvestmentAsset(withoutMaturity);

    // Assert
    expect(call).toThrow(ApiError);
    expect(call).toThrow(GENERIC_ERROR_MESSAGE);
  });
});
