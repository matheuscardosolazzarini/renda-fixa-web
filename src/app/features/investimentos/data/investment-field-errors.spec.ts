import { fieldForApiMessage, fieldsForApiMessage } from './investment-field-errors';

describe('fieldForApiMessage de investimento', () => {
  it('T-189 associa o começo da mensagem ao campo e ignora texto sem correspondência', () => {
    // Arrange
    const rate = 'Rate deve ser no máximo 500 para títulos indexados a Cdi.';
    const maturity = 'Não é possível alterar IssueDate ou MaturityDate de um título com aportes.';
    const issue = "O valor do campo 'issueDate' é inválido.";
    const unrelated = 'Ocorreu um erro inesperado.';

    // Act
    const actual = [rate, maturity, issue, unrelated].map(fieldForApiMessage);

    // Assert
    expect(actual).toEqual(['rate', 'maturityDate', 'issueDate', null]);
  });
});

describe('fieldsForApiMessage de investimento', () => {
  const RN06 = 'Não é possível alterar IssueDate ou MaturityDate de um título com aportes.';
  const loaded = { issueDate: '2026-06-01', maturityDate: '2027-06-01' };

  it('QA-W4-08 aponta a emissão quando só ela mudou', () => {
    // Arrange
    const submitted = { issueDate: '2026-06-02', maturityDate: '2027-06-01' };

    // Act
    const actual = fieldsForApiMessage(RN06, loaded, submitted);

    // Assert
    expect(actual).toEqual(['issueDate']);
  });

  it('QA-W4-08 aponta o vencimento quando só ele mudou', () => {
    // Arrange
    const submitted = { issueDate: '2026-06-01', maturityDate: '2027-06-02' };

    // Act
    const actual = fieldsForApiMessage(RN06, loaded, submitted);

    // Assert
    expect(actual).toEqual(['maturityDate']);
  });

  it('QA-W4-08 aponta os dois campos quando os dois mudaram', () => {
    // Arrange
    const submitted = { issueDate: '2026-06-02', maturityDate: '2027-06-02' };

    // Act
    const actual = fieldsForApiMessage(RN06, loaded, submitted);

    // Assert
    expect(actual).toEqual(['issueDate', 'maturityDate']);
  });

  it('QA-W4-08 mantém o vencimento quando nenhuma das duas datas difere do que foi carregado', () => {
    // Arrange e Act
    const actual = fieldsForApiMessage(RN06, loaded, loaded);

    // Assert
    expect(actual).toEqual(['maturityDate']);
  });

  it('QA-W4-08 não mexe nas outras mensagens e ignora texto sem correspondência', () => {
    // Arrange
    const submitted = { issueDate: '2026-06-02', maturityDate: '2027-06-02' };

    // Act
    const rate = fieldsForApiMessage('Rate deve ser no máximo 500.', loaded, submitted);
    const unrelated = fieldsForApiMessage('Ocorreu um erro inesperado.', loaded, submitted);

    // Assert
    expect(rate).toEqual(['rate']);
    expect(unrelated).toEqual([]);
  });
});
