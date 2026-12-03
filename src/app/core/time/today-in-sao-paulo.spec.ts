import { TestBed } from '@angular/core/testing';
import { TODAY, todayInSaoPaulo } from './today-in-sao-paulo';

describe('todayInSaoPaulo', () => {
  it('devolve o dia anterior de São Paulo quando em UTC já virou o dia (01:30 UTC de 01/12/2026)', () => {
    // Arrange
    const clock = (): Date => new Date(Date.UTC(2026, 11, 1, 1, 30));

    // Act
    const today = todayInSaoPaulo(clock);

    // Assert
    expect(today).toBe('2026-11-30');
  });

  it('devolve o mesmo dia de UTC quando já é dia em São Paulo (03:00 UTC de 01/12/2026)', () => {
    // Arrange
    const clock = (): Date => new Date(Date.UTC(2026, 11, 1, 3, 0));

    // Act
    const today = todayInSaoPaulo(clock);

    // Assert
    expect(today).toBe('2026-12-01');
  });

  it('devolve uma data aaaa-mm-dd com o relógio do sistema', () => {
    // Arrange / Act
    const today = todayInSaoPaulo();

    // Assert
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('o token TODAY entrega, por padrão, o "hoje" de São Paulo como aaaa-mm-dd', () => {
    // Arrange
    const today = TestBed.inject(TODAY);

    // Act
    const result = today();

    // Assert
    expect(result).toBe(todayInSaoPaulo());
  });

  it('o token TODAY pode ser trocado nos testes por uma data fixa', () => {
    // Arrange
    TestBed.configureTestingModule({ providers: [{ provide: TODAY, useValue: () => '2026-11-30' }] });

    // Act
    const result = TestBed.inject(TODAY)();

    // Assert
    expect(result).toBe('2026-11-30');
  });
});
