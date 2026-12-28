import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, inject, signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Session } from '../session/session';
import { AfterWrite } from './after-write';
import { PAGE_PROBE } from './page-probe';
import { PAGE_RELOAD } from './page-reload';

@Component({ template: '<h1>{{ afterWrite.unopened()?.kind ?? "formulário" }}</h1>', providers: [AfterWrite] })
class FormPage {
  readonly afterWrite = inject(AfterWrite);
}

@Component({ template: '<h1>Outra tela</h1>' })
class OtherPage {}

@Component({ template: '' })
class BrokenPage {
  constructor() {
    throw new Error('A tela não pôde ser criada.');
  }
}

const DESTINATION = '/investimentos/1';
const NEXT = { kind: 'deposit', commands: ['/investimentos', '1'], confirmation: 'Depósito registrado.' } as const;
const CARRIED = { rfSaved: 'deposit', confirmation: 'Depósito registrado.', accountId: 'conta-a' };

/** Uma promessa que o teste solta. */
function gate<T>(): { promise: Promise<T>; open: (value: T) => void } {
  let open: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

/** T-470. */
describe('AfterWrite', () => {
  let harness: RouterTestingHarness;
  let router: Router;
  let location: Location;
  let reload: ReturnType<typeof vi.fn<() => void>>;
  let probe: ReturnType<typeof vi.fn<(url: string) => Promise<boolean>>>;
  let detail: () => Promise<Type<unknown>>;
  let other: () => Promise<typeof OtherPage>;
  let page: FormPage;
  const user = signal<{ id: string } | null>(null);

  const missing = (): Promise<never> => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

  beforeEach(async () => {
    reload = vi.fn<() => void>();
    probe = vi.fn<(url: string) => Promise<boolean>>().mockResolvedValue(true);
    user.set({ id: 'conta-a' });
    detail = missing;
    other = () => Promise.resolve(OtherPage);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'formulario', component: FormPage },
          { path: 'investimentos/:id', loadComponent: () => detail() },
          { path: 'outra', loadComponent: () => other() },
        ]),
        provideLocationMocks(),
        { provide: Session, useValue: { user } },
        { provide: PAGE_RELOAD, useValue: reload },
        { provide: PAGE_PROBE, useValue: probe },
      ],
    });
    router = TestBed.inject(Router);
    location = TestBed.inject(Location);
    harness = await RouterTestingHarness.create();
    page = await harness.navigateByUrl('/formulario', FormPage);
  });

  const heading = (): string => {
    harness.detectChanges();
    return harness.routeNativeElement?.querySelector('h1')?.textContent ?? '';
  };

  it('abre a tela seguinte com a confirmação e a conta, sem recarregar', async () => {
    // Arrange
    detail = () => Promise.resolve(OtherPage);

    // Act
    await page.afterWrite.open(NEXT);

    // Assert
    expect(router.url).toBe(DESTINATION);
    expect(router.lastSuccessfulNavigation()?.extras.state).toEqual({
      confirmation: 'Depósito registrado.',
      accountId: 'conta-a',
    });
    expect(probe).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('se ela não abre e o servidor responde, carrega por inteiro uma vez, no lugar do formulário', async () => {
    // Act
    await page.afterWrite.open(NEXT);

    // Assert
    expect(probe).toHaveBeenCalledWith(DESTINATION);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(location.path()).toBe(DESTINATION);
    expect(location.getState()).toEqual({ ...CARRIED, rfReloaded: true });
    expect(heading()).toBe('formulário');
    location.back();
    expect(location.path()).not.toBe('/formulario');
  });

  it('se o servidor não responde, diz o que foi gravado e troca o endereço pelo do destino', async () => {
    // Arrange
    probe.mockResolvedValue(false);

    // Act
    await page.afterWrite.open(NEXT);

    // Assert
    expect(heading()).toBe('deposit');
    expect(page.afterWrite.unopened()).toEqual({ kind: 'deposit', url: DESTINATION, state: CARRIED });
    expect(reload).not.toHaveBeenCalled();
    expect(location.path()).toBe(DESTINATION);
    expect(location.getState()).toEqual({ ...CARRIED, rfReloaded: true });
  });

  it('enquanto confere o servidor, F5 já vai ao destino, e não ao formulário vazio', async () => {
    // Arrange
    const answer = gate<boolean>();
    probe.mockReturnValue(answer.promise);

    // Act
    const opening = page.afterWrite.open(NEXT);
    await vi.waitFor(() => {
      expect(probe).toHaveBeenCalled();
    });

    // Assert
    expect(location.path()).toBe(DESTINATION);
    expect(location.getState()).toEqual({ ...CARRIED, rfReloaded: true });
    expect(reload).not.toHaveBeenCalled();
    answer.open(true);
    await opening;
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a sessão acaba', null],
    ['a conta troca', { id: 'conta-b' }],
  ])('se %s enquanto confere o servidor, não recarrega nem mostra o que foi gravado', async (_, next) => {
    // Arrange
    const answer = gate<boolean>();
    probe.mockReturnValue(answer.promise);
    const opening = page.afterWrite.open(NEXT);
    await vi.waitFor(() => {
      expect(probe).toHaveBeenCalled();
    });
    user.set(next);

    // Act
    answer.open(true);
    await opening;

    // Assert
    expect(reload).not.toHaveBeenCalled();
    expect(heading()).toBe('formulário');
  });

  it('se a tela seguinte falha depois de o formulário sair, também a carrega por inteiro', async () => {
    // Arrange
    detail = () => Promise.resolve(BrokenPage);

    // Act
    await page.afterWrite.open(NEXT);

    // Assert
    expect(reload).toHaveBeenCalledTimes(1);
    expect(location.path()).toBe(DESTINATION);
  });

  it('se o navegador recusa o histórico, o aviso aparece assim mesmo', async () => {
    // Arrange
    const refuse = (): never => {
      throw new DOMException('recusado', 'SecurityError');
    };
    vi.spyOn(location, 'replaceState').mockImplementation(refuse);
    vi.spyOn(router, 'navigate').mockRejectedValue(new Error('recusado'));

    // Act
    await page.afterWrite.open(NEXT);

    // Assert
    expect(heading()).toBe('deposit');
    expect(reload).not.toHaveBeenCalled();
  });

  it('com a pessoa em outra tela quando a navegação falha, não faz nada', async () => {
    // Arrange
    await harness.navigateByUrl('/outra');

    // Act
    await page.afterWrite.open(NEXT);

    // Assert
    expect(probe).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
    expect(router.url).toBe('/outra');
    expect(location.path()).toBe('/outra');
  });

  it('se a pessoa sai enquanto o servidor não responde, não recarrega a tela nova', async () => {
    // Arrange
    const answer = gate<boolean>();
    probe.mockReturnValue(answer.promise);
    const opening = page.afterWrite.open(NEXT);
    await vi.waitFor(() => {
      expect(probe).toHaveBeenCalled();
    });
    await harness.navigateByUrl('/outra');

    // Act
    answer.open(true);
    await opening;

    // Assert
    expect(reload).not.toHaveBeenCalled();
    expect(location.path()).toBe('/outra');
  });

  it('interrompida por um link que a pessoa clicou, espera; se o link também falha, mostra o aviso', async () => {
    // Arrange
    const chunk = gate<typeof OtherPage>();
    const link = gate<never>();
    detail = () => chunk.promise;
    other = () => link.promise.then(missing);
    const opening = page.afterWrite.open(NEXT);
    await vi.waitFor(() => {
      expect(router.currentNavigation()).not.toBeNull();
    });
    const clicked = router.navigateByUrl('/outra').catch(() => false);
    await opening;
    const during = heading();

    // Act
    link.open(undefined as never);
    await clicked;

    // Assert
    expect(during).toBe('formulário');
    expect(heading()).toBe('deposit');
    expect(reload).not.toHaveBeenCalled();
    expect(location.path()).toBe(DESTINATION);
  });

  it('com o aviso na tela, um link que falha não o tira nem devolve o endereço do formulário', async () => {
    // Arrange
    probe.mockResolvedValue(false);
    await page.afterWrite.open(NEXT);
    heading();
    other = missing;

    // Act
    await router.navigateByUrl('/outra').catch(() => false);

    // Assert
    expect(heading()).toBe('deposit');
    expect(location.path()).toBe(DESTINATION);
  });
});
