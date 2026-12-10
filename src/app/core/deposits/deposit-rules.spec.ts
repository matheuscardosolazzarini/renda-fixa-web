import { depositAmountError, depositDateError } from './deposit-rules';

describe('deposit-rules', () => {
  it('T-253 explica datas antes da emissão e depois do vencimento com nome e datas formatadas', () => {
    // Arrange
    const issueDate = '2026-02-01';
    const maturityDate = '2027-02-01';

    // Act
    const before = depositDateError('2026-01-31', issueDate, maturityDate, ' CDB ');
    const after = depositDateError('2027-02-02', issueDate, maturityDate, 'CDB');

    // Assert
    expect(before).toBe(
      'A data do depósito (31/01/2026) é anterior à emissão do CDB (01/02/2026). Confira a data no extrato e tente de novo.',
    );
    expect(after).toBe(
      'A data do depósito (02/02/2027) é posterior ao vencimento do CDB (01/02/2027). Confira a data no extrato e tente de novo.',
    );
  });

  it('T-253 aceita os limites da vigência e usa “do investimento” quando o nome está vazio', () => {
    // Arrange
    const issueDate = '2026-02-01';
    const maturityDate = '2027-02-01';

    // Act
    const onIssue = depositDateError(issueDate, issueDate, maturityDate, '   ');
    const onMaturity = depositDateError(maturityDate, issueDate, maturityDate, '   ');

    // Assert
    expect(onIssue).toBeNull();
    expect(onMaturity).toBeNull();
    expect(depositDateError('2026-01-31', issueDate, maturityDate, ' ')).toBe(
      'A data do depósito (31/01/2026) é anterior à emissão do investimento (01/02/2026). Confira a data no extrato e tente de novo.',
    );
  });

  it('valida o valor sem converter para number', () => {
    // Arrange
    const invalid = '1.23,00';
    const zero = '0,00';
    const nonzero = '0,01';

    // Act
    const formatError = depositAmountError(invalid);
    const zeroError = depositAmountError(zero);
    const valid = depositAmountError(nonzero);

    // Assert
    expect(formatError).toBe('Digite o valor, como 1.234,56.');
    expect(zeroError).toBe('O valor precisa ser maior que zero.');
    expect(valid).toBeNull();
  });
});
