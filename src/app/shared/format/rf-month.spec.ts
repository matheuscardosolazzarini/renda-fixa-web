import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { formatMonth, RfMonthPipe } from './rf-month';

@Component({
  selector: 'rf-month-host',
  imports: [RfMonthPipe],
  template: `<span>{{ month | rfMonth: 'long' }}</span>`,
})
class MonthHostComponent {
  readonly month = '2025-12-01';
}

describe('RfMonthPipe', () => {
  const pipe = new RfMonthPipe();

  it('T-265 formata dezembro nas quatro formas', () => {
    // Arrange
    const month = '2025-12-01';

    // Act
    const short = pipe.transform(month, 'short');
    const shortWithYear = pipe.transform(month, 'shortWithYear');
    const long = pipe.transform(month, 'long');
    const year = pipe.transform(month, 'year');

    // Assert
    expect(short).toBe('dez');
    expect(shortWithYear).toBe('dez/2025');
    expect(long).toBe('dezembro de 2025');
    expect(year).toBe('2025');
  });

  it('T-265 formata janeiro nas quatro formas', () => {
    // Arrange
    const month = '2026-01-31';

    // Act
    const short = pipe.transform(month, 'short');
    const shortWithYear = pipe.transform(month, 'shortWithYear');
    const long = pipe.transform(month, 'long');
    const year = pipe.transform(month, 'year');

    // Assert
    expect(short).toBe('jan');
    expect(shortWithYear).toBe('jan/2026');
    expect(long).toBe('janeiro de 2026');
    expect(year).toBe('2026');
  });

  it('T-265 lê aaaa-mm sem dia, igual a aaaa-mm-dd', () => {
    // Arrange
    const withDay = '2025-03-15';
    const withoutDay = '2025-03';

    // Act
    const resultWithDay = pipe.transform(withDay, 'long');
    const resultWithoutDay = pipe.transform(withoutDay, 'long');

    // Assert
    expect(resultWithoutDay).toBe('março de 2025');
    expect(resultWithoutDay).toBe(resultWithDay);
  });

  it('T-265 usa a tabela fixa dos 12 meses em pt-BR, curta e por extenso', () => {
    // Arrange
    const months = Array.from({ length: 12 }, (_, index) => `2024-${String(index + 1).padStart(2, '0')}`);

    // Act
    const short = months.map((month) => pipe.transform(month, 'short'));
    const long = months.map((month) => pipe.transform(month, 'long'));

    // Assert
    expect(short).toEqual(['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']);
    expect(long).toEqual([
      'janeiro de 2024',
      'fevereiro de 2024',
      'março de 2024',
      'abril de 2024',
      'maio de 2024',
      'junho de 2024',
      'julho de 2024',
      'agosto de 2024',
      'setembro de 2024',
      'outubro de 2024',
      'novembro de 2024',
      'dezembro de 2024',
    ]);
  });

  it('T-265 devolve vazio para null e undefined', () => {
    // Arrange
    const nullValue = null;
    const undefinedValue = undefined;

    // Act
    const nullResult = pipe.transform(nullValue, 'long');
    const undefinedResult = pipe.transform(undefinedValue, 'long');

    // Assert
    expect(nullResult).toBe('');
    expect(undefinedResult).toBe('');
  });

  it.each(['', 'abc', '09/11/2026', '2025-1', '2025-1-9', '25-12-01', '2025-12-01T00:00:00', '2025-00', '2025-13-01'])(
    'T-265 devolve vazio quando a entrada está fora do formato ou o mês não existe: "%s"',
    (input) => {
      // Arrange
      const forms = ['short', 'shortWithYear', 'long', 'year'] as const;

      // Act
      const results = forms.map((form) => pipe.transform(input, form));

      // Assert
      expect(results).toEqual(['', '', '', '']);
    },
  );

  it('T-265 a função pura dá o mesmo resultado do pipe', () => {
    // Arrange
    const month = '2025-12-01';

    // Act
    const result = formatMonth(month, 'shortWithYear');

    // Assert
    expect(result).toBe('dez/2025');
    expect(formatMonth('2025-13', 'long')).toBe('');
  });

  it('T-265 funciona num template pelo nome rfMonth', () => {
    // Arrange
    const fixture = TestBed.createComponent(MonthHostComponent);

    // Act
    fixture.detectChanges();

    // Assert
    expect((fixture.nativeElement as HTMLElement).textContent).toBe('dezembro de 2025');
  });
});
