import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Location } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { ErrorHandler } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { apiEnvelopeInterceptor } from './core/http/api-envelope.interceptor';
import { exampleAsset, successEnvelope } from './core/http/testing/envelopes';
import { PAGE_PROBE } from './core/layout/page-probe';
import { PAGE_RELOAD } from './core/layout/page-reload';
import { Shell } from './core/layout/shell/shell';
import { SESSION_CHANNEL } from './core/session/session-channel';
import { sessionInterceptor } from './core/session/session.interceptor';
import { SESSION_LOCKS } from './core/session/session-lock';
import { authEnvelope, FakeChannel, FakeLocks, USER_A } from './core/session/testing/session-fakes';

/** A API gravou e a tela seguinte não abriu, no app montado: rotas, shell, porta e telas de verdade (T-473 e T-474). */

const ASSET = exampleAsset();
const ASSET_ID = ASSET.id as string;
const DETAIL = `/investimentos/${ASSET_ID}`;
const INVESTMENT_SAVED = {
  title: 'Investimento salvo',
  message: 'O investimento foi salvo, mas não conseguimos abrir a próxima tela.',
  link: 'Abrir o investimento',
  url: DETAIL,
};

interface Flow {
  name: string;
  /** Vai da tela aberta até a API confirmar. */
  save: () => Promise<void>;
  writes: string[];
  confirmation: string;
  notice: { title: string; message: string; link: string; url: string };
}

describe('a API gravou e a tela seguinte não abriu', () => {
  let fixture: ComponentFixture<Shell>;
  let root: HTMLElement;
  let httpMock: HttpTestingController;
  let reload: ReturnType<typeof vi.fn<() => void>>;
  let probed: string[];
  let serverUp: boolean;
  let announced: string[];
  /** As escritas que chegaram à API. */
  let writes: string[];

  beforeAll(async () => {
    for (const route of routes) {
      await (route.loadChildren?.() ?? route.loadComponent?.());
    }
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-30T15:00:00Z'));
    reload = vi.fn<() => void>();
    probed = [];
    serverUp = true;
    announced = [];
    writes = [];
    TestBed.configureTestingModule({
      rethrowApplicationErrors: false,
      providers: [
        { provide: ErrorHandler, useValue: { handleError: () => undefined } },
        provideRouter(routes, withComponentInputBinding()),
        provideLocationMocks(),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor, sessionInterceptor])),
        provideHttpClientTesting(),
        { provide: SESSION_LOCKS, useValue: new FakeLocks() },
        { provide: SESSION_CHANNEL, useValue: new FakeChannel() },
        { provide: PAGE_RELOAD, useValue: reload },
        {
          provide: PAGE_PROBE,
          useValue: (url: string) => {
            probed.push(url);
            return Promise.resolve(serverUp);
          },
        },
        {
          provide: LiveAnnouncer,
          useValue: {
            announce: (message: string) => {
              announced.push(message.replace(/\s+/g, ' ').trim());
              return Promise.resolve();
            },
          },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function settle(): Promise<void> {
    for (let turn = 0; turn < 6; turn++) {
      await vi.dynamicImportSettled();
      await vi.advanceTimersByTimeAsync(5);
    }
  }

  const text = (element: Element | null | undefined): string =>
    (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const heading = (): HTMLElement | null => root.querySelector('main h1');
  const mainText = (): string => text(root.querySelector('main'));
  const address = (): string => TestBed.inject(Location).path();
  const historyState = (): Record<string, unknown> => TestBed.inject(Location).getState() as Record<string, unknown>;

  function type(name: string, value: string): void {
    const input = root.querySelector<HTMLInputElement>(`[data-field="${name}"]`);
    if (input === null) throw new Error(`Campo não encontrado: ${name}`);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function press(scope: ParentNode, label: string): void {
    const button = Array.from(scope.querySelectorAll<HTMLElement>('button, a, rf-choice label')).find((item) =>
      text(item).startsWith(label),
    );
    if (!button) throw new Error(`Não encontrado: ${label}`);
    button.click();
  }

  async function request(method: string, path: string): Promise<TestRequest> {
    await settle();
    return httpMock.expectOne((candidate) => candidate.method === method && candidate.url === path);
  }

  async function answer(method: string, path: string, data: unknown): Promise<void> {
    const found = await request(method, path);
    if (method !== 'GET') writes.push(`${method} ${path}`);
    found.flush(successEnvelope(data));
    await settle();
  }

  async function open(path: string): Promise<void> {
    TestBed.inject(Location).go(path);
    fixture = TestBed.createComponent(Shell);
    root = fixture.nativeElement as HTMLElement;
    TestBed.inject(Router).initialNavigation();
    (await request('POST', '/api/auth/refresh')).flush(authEnvelope(USER_A, 'token-a'));
    await settle();
  }

  async function submit(): Promise<void> {
    root.querySelector<HTMLButtonElement>('main form button[type="submit"]')?.click();
    await settle();
  }

  /**
   * O navegador recusa a troca de endereço do roteador, uma vez: a navegação falha. Ela toma o lugar do formulário
   * (`replaceUrl`) e é reconhecida pelo `navigationId`; as marcas que o app põe na mesma entrada passam.
   */
  function refuseNextScreen(): void {
    vi.restoreAllMocks();
    const location = TestBed.inject(Location);
    const replaceState = location.replaceState.bind(location);
    let refused = false;
    vi.spyOn(location, 'replaceState').mockImplementation((path, query, state: unknown) => {
      if (!refused && typeof state === 'object' && state !== null && 'navigationId' in state) {
        refused = true;
        throw new DOMException('recusado', 'SecurityError');
      }
      replaceState(path, query, state);
    });
  }

  async function sendDeposit(): Promise<void> {
    await open(`/depositos/novo?investimento=${ASSET_ID}`);
    await answer('GET', '/api/Assets', [ASSET]);
    type('investedAmount', '1.500,00');
    type('applicationDate', '2026-11-30');
    await settle();
    refuseNextScreen();
    await submit();
  }

  async function sendInvestment(withDeposit: boolean): Promise<void> {
    await open('/investimentos/novo');
    press(root, 'CDB');
    press(root, 'Uma porcentagem do CDI');
    await settle();
    if (withDeposit) {
      type('investedAmount', '8.000,00');
      type('applicationDate', '2026-11-30');
    } else {
      root.querySelector<HTMLInputElement>('rf-checkbox input')?.click();
    }
    type('name', 'Reserva');
    type('issuer', 'Banco XYZ');
    type('rate', '110');
    type('issueDate', '2026-01-01');
    type('maturityDate', '2027-01-01');
    await settle();
    refuseNextScreen();
    await submit();
    await answer('POST', '/api/Assets', ASSET);
  }

  async function openEdit(): Promise<void> {
    await open(`${DETAIL}/editar`);
    await answer('GET', `/api/Assets/${ASSET_ID}`, ASSET);
  }

  const FLOWS: Flow[] = [
    {
      name: 'registro de depósito',
      save: async () => {
        await sendDeposit();
        await answer('POST', '/api/Positions', null);
      },
      writes: ['POST /api/Positions'],
      confirmation: 'Depósito registrado.',
      notice: {
        title: 'Depósito registrado',
        message: 'O depósito foi registrado, mas não conseguimos abrir a próxima tela.',
        link: 'Abrir o investimento',
        url: DETAIL,
      },
    },
    {
      name: 'cadastro sem depósito',
      save: () => sendInvestment(false),
      writes: ['POST /api/Assets'],
      confirmation: 'Investimento cadastrado.',
      notice: INVESTMENT_SAVED,
    },
    {
      name: 'cadastro com depósito',
      save: async () => {
        await sendInvestment(true);
        await answer('POST', '/api/Positions', null);
      },
      writes: ['POST /api/Assets', 'POST /api/Positions'],
      confirmation: 'Investimento cadastrado com o primeiro depósito.',
      notice: INVESTMENT_SAVED,
    },
    {
      name: 'edição',
      save: async () => {
        await openEdit();
        type('name', 'Outro nome');
        await settle();
        refuseNextScreen();
        await submit();
        await answer('PUT', `/api/Assets/${ASSET_ID}`, ASSET);
      },
      writes: [`PUT /api/Assets/${ASSET_ID}`],
      confirmation: 'Alterações salvas.',
      notice: INVESTMENT_SAVED,
    },
    {
      name: 'exclusão',
      save: async () => {
        await openEdit();
        refuseNextScreen();
        press(root, 'Excluir investimento');
        await settle();
        const dialog = document.querySelector('[role="alertdialog"]');
        if (dialog === null) throw new Error('Sem o diálogo de confirmação.');
        press(dialog, 'Excluir investimento');
        await answer('DELETE', `/api/Assets/${ASSET_ID}`, null);
      },
      writes: [`DELETE /api/Assets/${ASSET_ID}`],
      confirmation: 'O investimento QA-01 CDB XYZ 100% CDI foi excluído.',
      notice: {
        title: 'Investimento excluído',
        message: 'O investimento foi excluído, mas não conseguimos abrir a próxima tela.',
        link: 'Abrir Meus investimentos',
        url: '/investimentos',
      },
    },
  ];

  describe.each(FLOWS)('$name', ({ save, writes: expectedWrites, confirmation, notice }) => {
    it('carrega a tela seguinte por inteiro, uma vez, com a confirmação e sem erro de escrita (T-473)', async () => {
      // Act
      await save();
      await vi.advanceTimersByTimeAsync(60_000);

      // Assert
      expect(reload).toHaveBeenCalledTimes(1);
      expect(address()).toBe(notice.url);
      expect(historyState()).toMatchObject({ rfReloaded: true, confirmation, accountId: USER_A.id });
      expect(root.querySelector('main [role="alert"]')).toBeNull();

      // Act: enquanto o documento novo não chega, um segundo envio não sai
      await submit();

      // Assert
      expect(writes).toEqual(expectedWrites);
      httpMock.expectNone((candidate) => candidate.method !== 'GET');
    });

    it('se nem a página inteira abre, diz que gravou, com o link, no lugar do formulário (T-474)', async () => {
      // Arrange
      serverUp = false;

      // Act
      await save();

      // Assert
      expect(probed).toEqual([notice.url]);
      expect(reload).not.toHaveBeenCalled();
      expect(text(heading())).toBe(notice.title);
      expect(document.activeElement).toBe(heading());
      expect(mainText()).toBe(`${notice.title} ${notice.message} ${notice.link}`);
      expect(announced).toContain(notice.message);
      expect(root.querySelector('main form')).toBeNull();
      expect(root.querySelector('main button')).toBeNull();
      // F5 não reabre o formulário vazio.
      expect(address()).toBe(notice.url);
      const link = root.querySelector<HTMLAnchorElement>('main a');
      expect(link?.getAttribute('href')).toBe(notice.url);

      // Act
      link?.click();
      await settle();

      // Assert: a carga é por inteiro, com a confirmação, e nada foi enviado de novo
      expect(reload).toHaveBeenCalledTimes(1);
      expect(historyState()).toMatchObject({ rfReloaded: true, confirmation, accountId: USER_A.id });
      expect(writes).toEqual(expectedWrites);
      httpMock.expectNone((candidate) => candidate.method !== 'GET');
    });
  });

  it('o pedaço da tela seguinte que não chega leva ao mesmo caminho (T-473)', async () => {
    // Arrange
    await sendDeposit();
    vi.restoreAllMocks();
    const router = TestBed.inject(Router);
    router.resetConfig(
      routes.map((route) =>
        route.path === 'investimentos'
          ? {
              ...route,
              loadChildren: () => Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
            }
          : route,
      ),
    );

    // Act
    await answer('POST', '/api/Positions', null);

    // Assert
    expect(reload).toHaveBeenCalledTimes(1);
    expect(address()).toBe(DETAIL);
    expect(root.querySelector('main [role="alert"]')).toBeNull();
  });

  it('com a pessoa já em outra tela, a navegação que falha não recarrega nem mostra nada (T-473)', async () => {
    // Arrange
    await sendDeposit();
    vi.restoreAllMocks();
    await TestBed.inject(Router).navigateByUrl('/sobre-o-projeto');
    await settle();
    const before = mainText();
    refuseNextScreen();

    // Act
    await answer('POST', '/api/Positions', null);

    // Assert
    expect(probed).toEqual([]);
    expect(reload).not.toHaveBeenCalled();
    expect(TestBed.inject(Router).url).toBe('/sobre-o-projeto');
    expect(mainText()).toBe(before);
  });
});
