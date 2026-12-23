import { editErrorFields } from './edit-error-fields';

const LOADED = { issueDate: '2026-06-01', maturityDate: '2027-06-01' };
const LOCKED_DATES = ['issueDate', 'maturityDate'] as const;

describe('editErrorFields', () => {
  it('T-331 QA-W4-08 aponta só a emissão quando só ela mudou', () => {
    // Arrange
    const submitted = { issueDate: '2026-06-02', maturityDate: '2027-06-01' };

    // Act
    const result = editErrorFields(LOCKED_DATES, LOADED, submitted);

    // Assert
    expect(result).toEqual(['issueDate']);
  });

  it('T-331 QA-W4-08 aponta só o vencimento quando só ele mudou', () => {
    // Arrange
    const submitted = { issueDate: '2026-06-01', maturityDate: '2027-06-02' };

    // Act
    const result = editErrorFields(LOCKED_DATES, LOADED, submitted);

    // Assert
    expect(result).toEqual(['maturityDate']);
  });

  it('T-331 QA-W4-08 aponta as duas datas quando as duas mudaram', () => {
    // Arrange
    const submitted = { issueDate: '2026-06-02', maturityDate: '2027-06-02' };

    // Act
    const result = editErrorFields(LOCKED_DATES, LOADED, submitted);

    // Assert
    expect(result).toEqual(['issueDate', 'maturityDate']);
  });

  it('T-331 não aponta campo quando nenhuma das duas datas difere do que foi carregado', () => {
    // Arrange
    const submitted = { ...LOADED };

    // Act
    const result = editErrorFields(LOCKED_DATES, LOADED, submitted);

    // Assert
    expect(result).toEqual([]);
  });

  it.each([[['rate']], [['issueDate']], [['maturityDate']], [['name', 'issuer']]] as const)(
    'T-331 não filtra o que não é o par de datas (%j)',
    (fields) => {
      // Arrange
      const submitted = { ...LOADED };

      // Act
      const result = editErrorFields(fields, LOADED, submitted);

      // Assert
      expect(result).toEqual(fields);
    },
  );
});
