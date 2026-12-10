import { formatDecimalInput, parseDecimal, parseMoney } from './decimal-input';

describe('parseMoney', () => {
  it.each([
    ['1.234,56', '1234.56'],
    ['1234,56', '1234.56'],
    ['1234', '1234'],
    ['1.234', '1234'],
    ['0,5', '0.5'],
    [' 10,00 ', '10.00'],
    ['R$ 8.000,00', '8000.00'],
  ])('T-176 converte %s para %s sem perda', (text, expected) => {
    // Arrange

    // Act
    const result = parseMoney(text);

    // Assert
    expect(result).toBe(expected);
  });

  it.each(['1234.56', '1,234', '10,555', '1.23,00', '-5', 'abc', ''])('T-177 recusa %s', (text) => {
    // Arrange

    // Act
    const result = parseMoney(text);

    // Assert
    expect(result).toBeNull();
  });

  it('T-178 converte um valor grande sem passar por number', () => {
    // Arrange

    // Act
    const result = parseMoney('99.999.999.999,99');

    // Assert
    expect(result).toBe('99999999999.99');
  });
});

describe('parseDecimal', () => {
  it('T-179 aceita taxa inteira sem parte decimal', () => {
    // Arrange

    // Act
    const rate = parseDecimal('110', 6);

    // Assert
    expect(rate).toBe('110');
  });

  it('T-179 aceita vírgula decimal e remove percentual no fim', () => {
    // Arrange

    // Act
    const rate = parseDecimal('6,123456', 6);
    const percentage = parseDecimal('110%', 6);

    // Assert
    expect(rate).toBe('6.123456');
    expect(percentage).toBe('110');
  });

  it.each(['6,1234567', '1.234,56', '-5', 'abc', ''])('T-179 recusa %s', (text) => {
    // Arrange

    // Act
    const result = parseDecimal(text, 6);

    // Assert
    expect(result).toBeNull();
  });
});

describe('formatDecimalInput', () => {
  it.each([
    [6.123456, '6,123456'],
    [110, '110'],
    [0.000001, '0,000001'],
  ])('T-247 formata %s sem arredondar ou usar notação exponencial', (value, expected) => {
    // Arrange

    // Act
    const result = formatDecimalInput(value);

    // Assert
    expect(result).toBe(expected);
  });
});
