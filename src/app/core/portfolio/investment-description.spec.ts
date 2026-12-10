import { describeInvestment, investmentTypeLabel } from './investment-description';

describe('describeInvestment', () => {
  it('descreve um CDB pós-fixado em CDI com a porcentagem do CDI (T-122)', () => {
    // Arrange
    const asset = { assetType: 'Cdb', indexType: 'Cdi', rate: 100 };

    // Act
    const result = describeInvestment(asset);

    // Assert
    expect(result).toBe('CDB · 100% do CDI');
  });

  it('descreve um CDB prefixado com a taxa ao ano, sem zero à direita (T-122)', () => {
    // Arrange
    const asset = { assetType: 'Cdb', indexType: 'PreFixed', rate: 12.5 };

    // Act
    const result = describeInvestment(asset);

    // Assert
    expect(result).toBe('CDB · 12,5% ao ano');
  });

  it('descreve o Tesouro atrelado ao IPCA como inflação mais uma taxa (T-122)', () => {
    // Arrange
    const asset = { assetType: 'TreasuryBond', indexType: 'Ipca', rate: 6 };

    // Act
    const result = describeInvestment(asset);

    // Assert
    expect(result).toBe('Tesouro · inflação + 6% ao ano');
  });

  it('descreve a LCI com "sem Imposto de Renda" no fim (T-122)', () => {
    // Arrange
    const asset = { assetType: 'Lci', indexType: 'Cdi', rate: 92 };

    // Act
    const result = describeInvestment(asset);

    // Assert
    expect(result).toBe('LCI · 92% do CDI · sem Imposto de Renda');
  });

  it('descreve a LCA com "sem Imposto de Renda" no fim (T-122)', () => {
    // Arrange
    const asset = { assetType: 'Lca', indexType: 'Cdi', rate: 95.5 };

    // Act
    const result = describeInvestment(asset);

    // Assert
    expect(result).toBe('LCA · 95,5% do CDI · sem Imposto de Renda');
  });

  it('descreve o Tesouro prefixado com a taxa ao ano e sem a frase de isenção (T-122)', () => {
    // Arrange
    const asset = { assetType: 'TreasuryBond', indexType: 'PreFixed', rate: 12 };

    // Act
    const result = describeInvestment(asset);

    // Assert
    expect(result).toBe('Tesouro · 12% ao ano');
  });

  it('não inventa texto para tipo ou indexador que não conhece (UI-09)', () => {
    // Arrange
    const unknownType = { assetType: 'Debenture', indexType: 'Cdi', rate: 100 };
    const missing = { assetType: null, indexType: null, rate: 100 };

    // Act
    const withUnknownType = describeInvestment(unknownType);
    const withNothing = describeInvestment(missing);

    // Assert
    expect(withUnknownType).toBe('100% do CDI');
    expect(withNothing).toBe('');
  });
});

describe('investmentTypeLabel', () => {
  it('retorna o rótulo do tipo conhecido e não inventa texto para tipo desconhecido (UI-03, UI-09)', () => {
    // Arrange
    const known = 'Cdb';
    const unknown = 'Debenture';

    // Act
    const knownLabel = investmentTypeLabel(known);
    const unknownLabel = investmentTypeLabel(unknown);

    // Assert
    expect(knownLabel).toBe('CDB');
    expect(unknownLabel).toBe('');
  });
});
