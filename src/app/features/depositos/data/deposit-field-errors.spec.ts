import { fieldForApiMessage } from './deposit-field-errors';

describe('fieldForApiMessage de depósito', () => {
  it('T-190 associa mensagens de data e valor pelo começo', () => {
    // Arrange
    const applicationDate = 'Data de aporte 2051-01-01 fora do período coberto.';
    const investedAmount = 'InvestedAmount deve ser maior que zero.';
    const unrelated = 'Falha inesperada.';

    // Act
    const actual = [applicationDate, investedAmount, unrelated].map(fieldForApiMessage);

    // Assert
    expect(actual).toEqual(['applicationDate', 'investedAmount', null]);
  });
});
