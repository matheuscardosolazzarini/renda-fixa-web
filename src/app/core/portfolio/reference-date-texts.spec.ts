import { referenceDateTexts } from './reference-date-texts';

const TODAY = '2026-11-30';

describe('referenceDateTexts', () => {
  it('com a data usada igual a hoje, usa os textos de hoje (T-123)', () => {
    // Arrange
    const usedDate = '2026-11-30';

    // Act
    const texts = referenceDateTexts(usedDate, TODAY);

    // Assert
    expect(texts.portfolioHeadline).toBe('Se você resgatar tudo hoje, recebe');
    expect(texts.investmentHeadline).toBe('Se você resgatar hoje, recebe');
    expect(texts.column).toBe('Recebe hoje');
    expect(texts.dateLine).toBe('valores de hoje, 30/11/2026');
    expect(texts.compositionLabel).toBe('Composição do valor de hoje');
  });

  it('com a data usada antes de hoje, fala no passado com a data (T-123)', () => {
    // Arrange
    const usedDate = '2026-10-30';

    // Act
    const texts = referenceDateTexts(usedDate, TODAY);

    // Assert
    expect(texts.portfolioHeadline).toBe('Se você tivesse resgatado tudo em 30/10/2026, teria recebido');
    expect(texts.investmentHeadline).toBe('Se você tivesse resgatado em 30/10/2026, teria recebido');
    expect(texts.column).toBe('Recebia em 30/10/2026');
    expect(texts.dateLine).toBe('valores de 30/10/2026');
    expect(texts.compositionLabel).toBe('Composição do valor em 30/10/2026');
  });

  it('com a data usada depois de hoje, fala no futuro com a data (T-123)', () => {
    // Arrange
    const usedDate = '2027-01-15';

    // Act
    const texts = referenceDateTexts(usedDate, TODAY);

    // Assert
    expect(texts.portfolioHeadline).toBe('Em 15/01/2027, se resgatar tudo, você recebe');
    expect(texts.investmentHeadline).toBe('Em 15/01/2027, se resgatar, você recebe');
    expect(texts.column).toBe('Recebe em 15/01/2027');
    expect(texts.dateLine).toBe('valores de 15/01/2027');
    expect(texts.compositionLabel).toBe('Composição do valor em 15/01/2027');
  });

  it('compara as datas como texto: virada de ano e de mês não confunde antes com depois (T-123)', () => {
    // Arrange
    const yesterdayAcrossYears = referenceDateTexts('2026-12-31', '2027-01-01');
    const tomorrowAcrossYears = referenceDateTexts('2027-01-01', '2026-12-31');

    // Act e Assert
    expect(yesterdayAcrossYears.column).toBe('Recebia em 31/12/2026');
    expect(tomorrowAcrossYears.column).toBe('Recebe em 01/01/2027');
  });
});
