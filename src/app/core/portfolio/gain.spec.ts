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
    expect(gain).toEqual({ sign: '+\u00a0', tone: 'positive', amount: 10.5 });
    expect(loss).toEqual({ sign: '−\u00a0', tone: 'negative', amount: -10.5 });
    expect(neutral).toEqual({ sign: '', tone: 'neutral', amount: 0 });
  });
});
