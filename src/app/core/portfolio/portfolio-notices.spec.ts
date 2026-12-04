import {
  estimatedNotice,
  maturedNotice,
  MATURITY_PROJECTED_NOTICE,
  projectedNotice,
  TREASURY_NOTE,
  valuesAnnouncement,
} from './portfolio-notices';

describe('estimatedNotice', () => {
  it('cita o nome do investimento estimado', () => {
    // Arrange
    const names = ['Aposentadoria'];

    // Act
    const text = estimatedNotice(names);

    // Assert
    expect(text).toBe('A inflação mais recente ainda não saiu. Usamos a última publicada para estimar Aposentadoria.');
  });

  it('liga dois nomes por "e"', () => {
    // Arrange
    const names = ['Aposentadoria', 'Casa nova'];

    // Act
    const text = estimatedNotice(names);

    // Assert
    expect(text).toBe(
      'A inflação mais recente ainda não saiu. Usamos a última publicada para estimar Aposentadoria e Casa nova.',
    );
  });

  it('liga três nomes com vírgula e "e"', () => {
    // Arrange
    const names = ['A', 'B', 'C'];

    // Act
    const text = estimatedNotice(names);

    // Assert
    expect(text).toContain('estimar A, B e C.');
  });
});

describe('projectedNotice', () => {
  it('diz a data usada e que é uma estimativa', () => {
    // Arrange
    const usedDate = '2027-03-10';

    // Act
    const text = projectedNotice(usedDate);

    // Assert
    expect(text).toBe(
      'Para 10/03/2027, supomos que o CDI e a inflação mais recentes se mantêm até lá. É uma estimativa, não uma garantia.',
    );
  });
});

describe('TREASURY_NOTE', () => {
  it('é a nota do Tesouro antes do vencimento', () => {
    // Assert
    expect(TREASURY_NOTE).toBe(
      '* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor.',
    );
  });
});

describe('valuesAnnouncement', () => {
  it('diz só "Valores de dd/mm/aaaa" quando não há aviso', () => {
    // Arrange
    const usedDate = '2026-10-30';

    // Act
    const text = valuesAnnouncement(usedDate, []);

    // Assert
    expect(text).toBe('Valores de 30/10/2026');
  });

  it('acrescenta o texto dos avisos depois da data', () => {
    // Arrange
    const usedDate = '2027-03-10';
    const notices = ['Primeiro aviso.', 'Segundo aviso.'];

    // Act
    const text = valuesAnnouncement(usedDate, notices);

    // Assert
    expect(text).toBe('Valores de 10/03/2027. Primeiro aviso. Segundo aviso.');
  });
});

describe('MATURITY_PROJECTED_NOTICE', () => {
  it('diz que o CDI e a inflação mais recentes se mantêm até o vencimento, sem data', () => {
    // Arrange e Act e Assert
    expect(MATURITY_PROJECTED_NOTICE).toBe(
      'Supomos que o CDI e a inflação mais recentes se mantêm até o vencimento. É uma estimativa, não uma garantia.',
    );
  });
});

describe('maturedNotice', () => {
  it('diz que o investimento venceu e que os valores da tela são os do vencimento (RN-02)', () => {
    // Arrange e Act
    const text = maturedNotice('2027-06-01');

    // Assert
    expect(text).toBe('Venceu em 01/06/2027. Os valores acima são os do vencimento.');
  });
});
