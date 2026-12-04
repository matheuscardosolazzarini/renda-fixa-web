import { isMatured, isTreasuryBeforeMaturity, maturityText } from './investment-status';

describe('maturityText e isMatured', () => {
  it('diz "vence em" quando o vencimento é depois da data usada', () => {
    // Arrange
    const maturityDate = '2027-06-01';
    const usedDate = '2026-11-30';

    // Act
    const text = maturityText(maturityDate, usedDate);

    // Assert
    expect(text).toBe('vence em 01/06/2027');
    expect(isMatured(maturityDate, usedDate)).toBe(false);
  });

  it('diz "venceu em" quando o vencimento é anterior à data usada', () => {
    // Arrange
    const maturityDate = '2026-05-15';
    const usedDate = '2026-11-30';

    // Act
    const text = maturityText(maturityDate, usedDate);

    // Assert
    expect(text).toBe('venceu em 15/05/2026');
    expect(isMatured(maturityDate, usedDate)).toBe(true);
  });

  it('diz "venceu em" quando o vencimento é igual à data usada (condição complementar do "vence em")', () => {
    // Arrange
    const date = '2026-11-30';

    // Act
    const text = maturityText(date, date);

    // Assert
    expect(text).toBe('venceu em 30/11/2026');
    expect(isMatured(date, date)).toBe(true);
  });
});

describe('isTreasuryBeforeMaturity', () => {
  it('é verdadeiro para o Tesouro com a data usada antes do vencimento', () => {
    // Arrange
    const asset = { assetType: 'TreasuryBond', maturityDate: '2035-05-15' };

    // Act
    const result = isTreasuryBeforeMaturity(asset, '2026-11-30');

    // Assert
    expect(result).toBe(true);
  });

  it('é falso para o Tesouro na data do vencimento ou depois dela', () => {
    // Arrange
    const asset = { assetType: 'TreasuryBond', maturityDate: '2035-05-15' };

    // Act e Assert
    expect(isTreasuryBeforeMaturity(asset, '2035-05-15')).toBe(false);
    expect(isTreasuryBeforeMaturity(asset, '2035-06-01')).toBe(false);
  });

  it('é falso para CDB, mesmo antes do vencimento', () => {
    // Arrange
    const asset = { assetType: 'Cdb', maturityDate: '2027-06-01' };

    // Act
    const result = isTreasuryBeforeMaturity(asset, '2026-11-30');

    // Assert
    expect(result).toBe(false);
  });
});
