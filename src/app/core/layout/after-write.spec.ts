import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, inject, signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationStart, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { filter, firstValueFrom } from 'rxjs';
import { Session } from '../session/session';
import { AfterWrite, BACK_PATIENCE_MS } from './after-write';
import { PAGE_PROBE } from './page-probe';
import { PAGE_RELOAD } from './page-reload';
import { PREVIOUS_ENTRY_PATH } from './previous-entry';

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
  let previousPath: string | null;
  const user = signal<{ id: string } | null>(null);

  const missing = (): Promise<never> => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

  beforeEach(async () => {
    reload = vi.fn<() => void>();
    probe = vi.fn<(url: string) => Promise<boolean>>().mockResolvedValue(true);
    user.set({ id: 'conta-a' });
    detail = missing;
    previousPath = null;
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
        { provide: PREVIOUS_ENTRY_PATH, useValue: () => previousPath },
      ],
    });
    router = TestBed.inject(Router);
    location = TestBed.inject(Location);
    router.setUpLocationChangeListener();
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

  it('enquanto ela não chega, F5 já vai ao destino; quando chega, toma o lugar do formulário no histórico', async () => {
    // Arrange
    await harness.navigateByUrl('/outra');
    page = await harness.navigateByUrl('/formulario', FormPage);
    const chunk = gate<typeof OtherPage>();
    detail = () => chunk.promise;

    // Act
    const opening = page.afterWrite.open(NEXT);

    // Assert
    expect(location.path()).toBe(DESTINATION);
    expect(location.getState()).toEqual({ ...CARRIED, rfReloaded: true });
    expect(router.url).toBe('/formulario');

    // Act
    chunk.open(OtherPage);
    await opening;

    // Assert
    expect(router.url).toBe(DESTINATION);
    expect(location.getState()).toMatchObject({ confirmation: 'Depósito registrado.', accountId: 'conta-a' });
    expect(location.getState()).not.toHaveProperty('rfSaved');
    location.back();
    expect(location.path()).toBe('/outra');
  });

  it('se o destino é a tela de trás, volta a ela com a confirmação, em vez de repeti-la', async () => {
    // Arrange
    detail = () => Promise.resolve(OtherPage);
    await harness.navigateByUrl('/outra');
    await harness.navigateByUrl(`${DESTINATION}?data=2026-01-05`);
    page = await harness.navigateByUrl('/formulario', FormPage);
    previousPath = DESTINATION;

    // Act
    await page.afterWrite.open(NEXT);

    // Assert
    expect(router.url).toBe(DESTINATION);
    expect(location.path()).toBe(DESTINATION);
    expect(router.lastSuccessfulNavigation()?.extras.state).toEqual({
      confirmation: 'Depósito registrado.',
      accountId: 'conta-a',
    });
    location.back();
    expect(location.path()).toBe('/outra');
  });

  describe('se o navegador não avisa que voltou à tela de trás', () => {
    beforeEach(() => {
      detail = () => Promise.resolve(OtherPage);
      previousPath = DESTINATION;
      vi.spyOn(location, 'back').mockImplementation(() => undefined);
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('segue para o destino pela navegação normal, com a confirmação', async () => {
      // Act
      const opening = page.afterWrite.open(NEXT);
      await vi.advanceTimersByTimeAsync(BACK_PATIENCE_MS);
      await opening;

      // Assert
      expect(router.url).toBe(DESTINATION);
      expect(location.getState()).toMatchObject({ confirmation: 'Depósito registrado.', accountId: 'conta-a' });
      expect(reload).not.toHaveBeenCalled();
    });

    it('e a pessoa já foi para outra tela, não a leva ao destino', async () => {
      // Arrange
      const opening = page.afterWrite.open(NEXT);
      const clicked = router.navigateByUrl('/outra');
      await vi.advanceTimersByTimeAsync(0);
      await clicked;

      // Act
      await vi.advanceTimersByTimeAsync(BACK_PATIENCE_MS);
      await opening;

      // Assert
      expect(router.url).toBe('/outra');
      expect(location.path()).toBe('/outra');
    });

    it('e o link que a pessoa clicou não abre, mostra o aviso', async () => {
      // Arrange
      const link = gate<never>();
      other = () => link.promise.then(missing);
      const opening = page.afterWrite.open(NEXT);
      const clicked = router.navigateByUrl('/outra').catch(() => false);

      // Act
      await vi.advanceTimersByTimeAsync(BACK_PATIENCE_MS);
      await opening;
      const during = heading();
      link.open(undefined as never);
      await clicked;

      // Assert
      expect(during).toBe('formulário');
      expect(heading()).toBe('deposit');
      expect(location.path()).toBe(DESTINATION);
    });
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

  it('quem já saiu da tela não é levado ao destino, e o endereço dele não muda', async () => {
    // Arrange
    detail = () => Promise.resolve(OtherPage);
    await harness.navigateByUrl('/outra');
    const navigate = vi.spyOn(router, 'navigate');

    // Act
    await page.afterWrite.open(NEXT);

    // Assert
    expect(navigate).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
    expect(location.path()).toBe('/outra');
  });

  it('com um link já clicado quando a API confirma, a pessoa vai para ele, e F5 na espera vai ao destino', async () => {
    // Arrange
    const link = gate<typeof OtherPage>();
    other = () => link.promise;
    const clicked = router.navigateByUrl('/outra');
    await vi.waitFor(() => {
      expect(router.currentNavigation()).not.toBeNull();
    });

    // Act
    await page.afterWrite.open(NEXT);

    // Assert
    expect(location.path()).toBe(DESTINATION);
    expect(heading()).toBe('formulário');

    // Act
    link.open(OtherPage);
    await clicked;

    // Assert
    expect(router.url).toBe('/outra');
    expect(reload).not.toHaveBeenCalled();
    location.back();
    expect(location.path()).toBe(DESTINATION);
  });

  it('com "Voltar" já em curso, não mexe na entrada de trás', async () => {
    // Arrange
    await harness.navigateByUrl('/outra');
    page = await harness.navigateByUrl('/formulario', FormPage);
    const goingBack = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationStart)));
    location.back();
    await goingBack;

    // Act
    await page.afterWrite.open(NEXT);
    await vi.waitFor(() => {
      expect(router.url).toBe('/outra');
    });

    // Assert
    expect(location.path()).toBe('/outra');
    expect(location.getState()).not.toHaveProperty('rfSaved');
    expect(reload).not.toHaveBeenCalled();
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
