import { describeGain } from './gain';

describe('describeGain', () => {
  it('T-254 descreve ganho positivo, negativo e zero', () => {
    // Arrange
    const positive = 10.5;
    const negative = -10.5;
    const zero = 0;

    // Act
    const gain = describeGain(positive);
    const loss = describeGain(negative);
    const neutral = describeGain(zero);

    // Assert
    expect(gain).toEqual({ sign: '+', tone: 'positive', text: '\u00a0R$\u00a010,50' });
    expect(loss).toEqual({ sign: '−', tone: 'negative', text: '\u00a0R$\u00a010,50' });
    expect(neutral).toEqual({ sign: '', tone: 'neutral', text: 'R$\u00a00,00' });
  });
});
