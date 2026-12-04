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

  it.each([
    '2026-02-30',
    '2026-13-01',
    '2025-02-29',
    '2026-04-31',
    '2026-00-10',
    '2026-01-00',
    '2026-01-32',
    '2026-06-31',
    '1900-02-29',
    '2100-02-29',
  ])('recusa a data fora do calendário %j', (raw) => {
    // Act
    const result = parseReferenceDate(raw);

    // Assert
    expect(result).toBeNull();
  });

  it.each([
    '2024-02-29',
    '2000-02-29',
    '2028-02-29',
    '2026-02-28',
    '2026-04-30',
    '2026-12-31',
    '2026-01-31',
    '0001-01-01',
  ])('aceita a data do calendário %j (bissexto: divisível por 4, exceto por 100, salvo por 400)', (raw) => {
    // Act
    const result = parseReferenceDate(raw);

    // Assert
    expect(result).toBe(raw);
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
