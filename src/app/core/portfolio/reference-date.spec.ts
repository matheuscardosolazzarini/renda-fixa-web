import { parseReferenceDate } from './reference-date';

describe('parseReferenceDate', () => {
  it('aceita uma data no formato aaaa-mm-dd', () => {
    // Arrange
    const raw = '2026-10-30';

    // Act
    const result = parseReferenceDate(raw);

    // Assert
    expect(result).toBe('2026-10-30');
  });

  it.each(['30-10-2026', '2026-10-3', '2026-1-30', '2026-10-30T00:00', ' 2026-10-30', 'abc'])('recusa %j', (raw) => {
    // Act
    const result = parseReferenceDate(raw);

    // Assert
    expect(result).toBeNull();
  });

  it('trata o texto vazio e a ausência de valor como sem data', () => {
    // Act
    const empty = parseReferenceDate('');
    const missing = parseReferenceDate(undefined);

    // Assert
    expect(empty).toBeNull();
    expect(missing).toBeNull();
  });
});
