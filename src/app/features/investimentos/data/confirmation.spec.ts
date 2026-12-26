import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { consumeConfirmation } from './confirmation';

describe('consumeConfirmation', () => {
  it('lê e remove a confirmação do histórico sem alterar a URL', () => {
    // Arrange
    const replaceState = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: Location, useValue: { path: () => '/investimentos?data=2026-11-30', replaceState } },
      ],
    });
    const router = TestBed.inject(Router);

    // Act
    const result = consumeConfirmation(router, TestBed.inject(Location), {
      confirmation: 'Investimento salvo.',
      navigationId: 4,
    });

    // Assert
    expect(result).toBe('Investimento salvo.');
    expect(replaceState).toHaveBeenCalledWith('/investimentos?data=2026-11-30', '', { navigationId: 4 });
  });

  it('não mostra uma confirmação ausente ou que não seja texto', () => {
    // Arrange
    const replaceState = vi.fn();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Location, useValue: { path: () => '/investimentos', replaceState } }],
    });

    // Act
    const absent = consumeConfirmation(TestBed.inject(Router), TestBed.inject(Location), {});
    const invalid = consumeConfirmation(TestBed.inject(Router), TestBed.inject(Location), { confirmation: 42 });

    // Assert
    expect(absent).toBeNull();
    expect(invalid).toBeNull();
    expect(replaceState).not.toHaveBeenCalled();
  });
});

describe('confirmação de outra conta (T-378)', () => {
  function setUp(): { router: Router; location: Location; replaceState: ReturnType<typeof vi.fn> } {
    const replaceState = vi.fn();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Location, useValue: { path: () => '/investimentos', replaceState } }],
    });
    return { router: TestBed.inject(Router), location: TestBed.inject(Location), replaceState };
  }

  it('mostra a da conta que está na tela', () => {
    // Arrange
    const { router, location } = setUp();

    // Act
    const result = consumeConfirmation(router, location, { confirmation: 'Salvo.', accountId: 'conta-a' }, 'conta-a');

    // Assert
    expect(result).toBe('Salvo.');
  });

  it.each(['conta-b', null])('a de outra conta (%s) não aparece e é apagada do histórico', (accountId) => {
    // Arrange
    const { router, location, replaceState } = setUp();

    // Act
    const result = consumeConfirmation(
      router,
      location,
      { confirmation: 'O investimento CDB da conta A foi excluído.', accountId: 'conta-a', navigationId: 2 },
      accountId,
    );

    // Assert
    expect(result).toBeNull();
    expect(replaceState).toHaveBeenCalledWith('/investimentos', '', { accountId: 'conta-a', navigationId: 2 });
  });
});
