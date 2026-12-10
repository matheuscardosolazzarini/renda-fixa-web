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
