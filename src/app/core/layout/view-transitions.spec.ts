import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ViewTransitionInfo } from '@angular/router';
import { skipTransitionWhenReducedMotion } from './view-transitions';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function configureWindow(reduced: boolean): { queries: string[] } {
  const queries: string[] = [];
  const fakeWindow = {
    matchMedia: (query: string) => {
      queries.push(query);
      return { matches: reduced && query === REDUCED_MOTION_QUERY };
    },
  };
  TestBed.configureTestingModule({
    providers: [{ provide: DOCUMENT, useValue: { defaultView: fakeWindow } }],
  });
  return { queries };
}

function fakeTransitionInfo(skipTransition: () => void): ViewTransitionInfo {
  return { transition: { skipTransition } } as unknown as ViewTransitionInfo;
}

describe('skipTransitionWhenReducedMotion', () => {
  it('com movimento reduzido, pula a transição de tela (T-32)', () => {
    // Arrange
    const { queries } = configureWindow(true);
    let skipped = 0;
    const info = fakeTransitionInfo(() => skipped++);

    // Act
    TestBed.runInInjectionContext(() => {
      skipTransitionWhenReducedMotion(info);
    });

    // Assert
    expect(queries).toEqual([REDUCED_MOTION_QUERY]);
    expect(skipped).toBe(1);
  });

  it('sem movimento reduzido, não pula a transição de tela (T-33)', () => {
    // Arrange
    configureWindow(false);
    let skipped = 0;
    const info = fakeTransitionInfo(() => skipped++);

    // Act
    TestBed.runInInjectionContext(() => {
      skipTransitionWhenReducedMotion(info);
    });

    // Assert
    expect(skipped).toBe(0);
  });

  it('numa janela sem matchMedia, não pula a transição e não lança', () => {
    // Arrange
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { defaultView: {} } }],
    });
    let skipped = 0;
    const info = fakeTransitionInfo(() => skipped++);

    // Act
    const run = (): void => {
      TestBed.runInInjectionContext(() => {
        skipTransitionWhenReducedMotion(info);
      });
    };

    // Assert
    expect(run).not.toThrow();
    expect(skipped).toBe(0);
  });
});
