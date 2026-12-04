import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ViewTransitionInfo } from '@angular/router';
import { FakeViewTransition } from './testing/fake-view-transition';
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
  const transition = { skipTransition, ready: Promise.resolve() };
  return { transition } as unknown as ViewTransitionInfo;
}

function run(info: ViewTransitionInfo): void {
  TestBed.runInInjectionContext(() => {
    skipTransitionWhenReducedMotion(info);
  });
}

/** Deixa os `then` pendentes rodarem. */
function flushPromises(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve);
  });
}

describe('skipTransitionWhenReducedMotion', () => {
  it('com movimento reduzido, pula a transição de tela (T-32)', async () => {
    // Arrange
    const { queries } = configureWindow(true);
    let skipped = 0;
    const info = fakeTransitionInfo(() => skipped++);

    // Act
    run(info);
    await flushPromises();

    // Assert
    expect(queries).toEqual([REDUCED_MOTION_QUERY]);
    expect(skipped).toBe(1);
  });

  it('sem movimento reduzido, não pula a transição de tela (T-33)', async () => {
    // Arrange
    configureWindow(false);
    let skipped = 0;
    const info = fakeTransitionInfo(() => skipped++);

    // Act
    run(info);
    await flushPromises();

    // Assert
    expect(skipped).toBe(0);
  });

  it('numa janela sem matchMedia, não pula a transição e não lança', async () => {
    // Arrange
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { defaultView: {} } }],
    });
    let skipped = 0;
    const info = fakeTransitionInfo(() => skipped++);

    // Act
    const act = (): void => {
      run(info);
    };
    await flushPromises();

    // Assert
    expect(act).not.toThrow();
    await flushPromises();
    expect(skipped).toBe(0);
  });

  it('com movimento reduzido, só pula depois de a transição estar pronta, para `ready` não ser rejeitada', async () => {
    // Arrange
    configureWindow(true);
    const transition = new FakeViewTransition();

    // Act
    run(transition.asInfo());
    await flushPromises();

    // Assert: ainda não está pronta, então pular agora rejeitaria `ready` com "Transition was skipped"
    expect(transition.skipCalls).toBe(0);
    expect(transition.readyRejected).toBe(false);

    // Act
    transition.becomeReady();
    await flushPromises();

    // Assert
    expect(transition.skipCalls).toBe(1);
    expect(transition.readyRejected).toBe(false);
  });

  it('com movimento reduzido, não pula uma transição cuja `ready` já foi rejeitada e não deixa rejeição sem tratamento', async () => {
    // Arrange
    configureWindow(true);
    const transition = new FakeViewTransition();

    // Act
    run(transition.asInfo());
    transition.failReady(new DOMException('Transition was skipped', 'AbortError'));
    await flushPromises();

    // Assert
    expect(transition.skipCalls).toBe(0);
  });

  it('sem movimento reduzido, não mexe na transição (T-33)', async () => {
    // Arrange
    configureWindow(false);
    const transition = new FakeViewTransition();

    // Act
    run(transition.asInfo());
    transition.becomeReady();
    await flushPromises();

    // Assert
    expect(transition.skipCalls).toBe(0);
  });
});
