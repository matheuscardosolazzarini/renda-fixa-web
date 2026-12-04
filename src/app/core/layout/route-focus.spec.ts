import { DOCUMENT } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, type ViewTransitionInfo } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Shell } from './shell/shell';
import { FakeViewTransition } from './testing/fake-view-transition';
import { onViewTransitionCreated } from './view-transitions';

@Component({ selector: 'rf-first-page', template: '<h1>Primeira</h1><button type="button">Ação</button>' })
class FirstPage {}

@Component({ selector: 'rf-second-page', template: '<h1>Segunda</h1><button type="button">Ação</button>' })
class SecondPage {}

@Component({ selector: 'rf-no-heading-page', template: '<p>Sem título</p>' })
class NoHeadingPage {}

interface Deferred {
  promise: Promise<void>;
  resolve: () => void;
}

function defer(): Deferred {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function fakeTransitionInfo(updateCallbackDone: Promise<void>): ViewTransitionInfo {
  const transition = { skipTransition: () => undefined, ready: Promise.resolve(), updateCallbackDone };
  return { transition } as unknown as ViewTransitionInfo;
}

describe('RouteFocus', () => {
  function provideFakeRoutes(): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: Shell,
            children: [
              { path: 'inicio', component: FirstPage },
              { path: 'investimentos', component: SecondPage },
              { path: 'sem-titulo', component: NoHeadingPage },
            ],
          },
        ]),
      ],
    });
  }

  function heading(harness: RouterTestingHarness): HTMLElement | null {
    return (harness.routeNativeElement as HTMLElement).querySelector('main h1');
  }

  function settle(): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  }

  it('leva o foco ao <h1> da página nova depois de navegar para outra rota (T-82)', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');

    // Act
    await harness.navigateByUrl('/investimentos');

    // Assert
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(heading(harness));
    });
    expect(heading(harness)?.textContent).toBe('Segunda');
  });

  it('deixa o <h1> focável por script, com tabindex="-1", sem entrar na ordem do Tab (T-82)', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');

    // Act
    await harness.navigateByUrl('/investimentos');

    // Assert
    await vi.waitFor(() => {
      expect(heading(harness)?.getAttribute('tabindex')).toBe('-1');
    });
  });

  it('não muda o foco no carregamento inicial (T-83)', async () => {
    // Arrange
    provideFakeRoutes();

    // Act
    const harness = await RouterTestingHarness.create('/inicio');
    await settle();

    // Assert
    expect(document.activeElement).toBe(document.body);
    expect(heading(harness)?.hasAttribute('tabindex')).toBe(false);
  });

  it('não move o foco quando a navegação só troca a query string (T-84)', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');
    const button = (harness.routeNativeElement as HTMLElement).querySelector('main button');
    (button as HTMLButtonElement).focus();

    // Act
    await harness.navigateByUrl('/inicio?data=2026-10-30');
    await settle();

    // Assert
    expect(document.activeElement).toBe(button);
  });

  it('não move o foco quando a navegação só troca o fragmento (T-84)', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');
    const button = (harness.routeNativeElement as HTMLElement).querySelector('main button');
    (button as HTMLButtonElement).focus();

    // Act
    await harness.navigateByUrl('/inicio#topo');
    await settle();

    // Assert
    expect(document.activeElement).toBe(button);
  });

  it('move o foco quando a rota muda mesmo que a query string seja mantida', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio?data=2026-10-30');

    // Act
    await harness.navigateByUrl('/investimentos?data=2026-10-30');

    // Assert
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(heading(harness));
    });
  });

  it('move o foco de novo ao voltar para a página anterior', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');
    await harness.navigateByUrl('/investimentos');
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(heading(harness));
    });

    // Act
    await harness.navigateByUrl('/inicio');

    // Assert
    await vi.waitFor(() => {
      expect(heading(harness)?.textContent).toBe('Primeira');
      expect(document.activeElement).toBe(heading(harness));
    });
  });

  it('não falha nem move o foco quando a página não tem <h1>', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');
    const button = (harness.routeNativeElement as HTMLElement).querySelector('main button');
    (button as HTMLButtonElement).focus();

    // Act
    await harness.navigateByUrl('/sem-titulo');
    await settle();

    // Assert
    expect(document.activeElement).not.toBe(document.querySelector('main'));
    expect(heading(harness)).toBeNull();
  });

  it('com View Transition, espera o updateCallbackDone para focar o <h1> (T-87)', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');
    const done = defer();
    TestBed.runInInjectionContext(() => {
      onViewTransitionCreated(fakeTransitionInfo(done.promise));
    });

    // Act
    await harness.navigateByUrl('/investimentos');
    await settle();

    // Assert
    expect(document.activeElement).not.toBe(heading(harness));

    // Act
    done.resolve();

    // Assert
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(heading(harness));
    });
  });

  it('com View Transition cuja atualização falha, ainda leva o foco ao <h1>', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');
    TestBed.runInInjectionContext(() => {
      onViewTransitionCreated(fakeTransitionInfo(Promise.reject(new Error('transição abortada'))));
    });

    // Act
    await harness.navigateByUrl('/investimentos');

    // Assert
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(heading(harness));
    });
  });

  it('não usa a transição de uma navegação anterior na navegação seguinte', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');
    const never = defer();
    TestBed.runInInjectionContext(() => {
      onViewTransitionCreated(fakeTransitionInfo(never.promise));
    });
    await harness.navigateByUrl('/investimentos');

    // Act: a próxima navegação não cria transição (movimento reduzido sem suporte, por exemplo)
    await harness.navigateByUrl('/inicio');

    // Assert
    await vi.waitFor(() => {
      expect(heading(harness)?.textContent).toBe('Primeira');
      expect(document.activeElement).toBe(heading(harness));
    });
  });

  it('com movimento reduzido, pula a transição quando ela fica pronta, sem rejeitar `ready` (T-32 segue valendo)', async () => {
    // Arrange
    const fakeWindow = { matchMedia: () => ({ matches: true }) };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: DOCUMENT, useValue: { defaultView: fakeWindow } }],
    });
    const transition = new FakeViewTransition();

    // Act
    TestBed.runInInjectionContext(() => {
      onViewTransitionCreated(transition.asInfo());
    });
    transition.becomeReady();
    await settle();

    // Assert
    expect(transition.skipCalls).toBe(1);
    expect(transition.readyRejected).toBe(false);
  });
});
