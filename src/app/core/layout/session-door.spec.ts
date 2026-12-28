import { Location } from '@angular/common';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { ErrorHandler } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavigationStart, provideRouter, Router, Routes, withComponentInputBinding } from '@angular/router';
import { apiEnvelopeInterceptor } from '../http/api-envelope.interceptor';
import { networkRetryInterceptor } from '../http/network-retry.interceptor';
import { errorEnvelope, successEnvelope } from '../http/testing/envelopes';
import { EntryDestination } from '../session/entry-destination';
import { Session, SessionEnd } from '../session/session';
import { SESSION_CHANNEL } from '../session/session-channel';
import { SESSION_CLOCK } from '../session/session-clock';
import { sessionInterceptor } from '../session/session.interceptor';
import { SESSION_LOCKS } from '../session/session-lock';
import { BUILDS, DOOR_ROUTES } from '../session/testing/door-routes';
import { authEnvelope, FakeChannel, FakeClock, FakeLocks, USER_A, USER_B } from '../session/testing/session-fakes';
import { PAGE_RELOAD } from './page-reload';
import { Shell } from './shell/shell';

const REFRESH_URL = '/api/auth/refresh';
const UNAVAILABLE_MESSAGE =
  'Não conseguimos conferir a sua entrada agora. Se você já tem conta, seus dados continuam salvos.';

/** As telas cujo pedaço lazy não chega, como numa aba antiga depois de a imagem do front mudar. */
const BROKEN = new Set<string>();
/** As telas cujo grupo de rotas não chega, como as do app: ele é buscado antes de a guarda conferir a sessão. */
const BROKEN_GROUP = new Set<string>();
/** As telas cujo pedaço lazy só chega quando o teste soltar. */
const HELD = new Map<string, Promise<void>>();

function lazyRoutes(): Routes {
  return DOOR_ROUTES.map((route) => {
    const { component, ...rest } = route;
    const path = route.path ?? '';
    if (component === undefined || path === '' || path === '**') return route;
    if (BROKEN_GROUP.has(path)) {
      return {
        ...rest,
        loadChildren: () => Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
      };
    }
    return {
      ...rest,
      loadComponent: () =>
        BROKEN.has(path)
          ? Promise.reject(new TypeError('Failed to fetch dynamically imported module'))
          : (HELD.get(path) ?? Promise.resolve()).then(() => component),
    };
  });
}

describe('a porta das telas da conta', () => {
  let fixture: ComponentFixture<Shell>;
  let root: HTMLElement;
  let router: Router;
  let session: Session;
  let httpMock: HttpTestingController;
  let channel: FakeChannel;
  let clock: FakeClock;
  let ends: SessionEnd[];
  let reload: ReturnType<typeof vi.fn<() => void>>;
  /** Os endereços que o roteador tentou abrir. */
  let attempts: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    BUILDS.clear();
    BROKEN.clear();
    BROKEN_GROUP.clear();
    HELD.clear();
    reload = vi.fn<() => void>();
    attempts = [];
    channel = new FakeChannel();
    clock = new FakeClock();
    TestBed.configureTestingModule({
      // Uma navegação que falha chega ao `ErrorHandler`, como no app: o teste confere o que ficou na tela.
      rethrowApplicationErrors: false,
      providers: [
        { provide: ErrorHandler, useValue: { handleError: () => undefined } },
        { provide: PAGE_RELOAD, useValue: reload },
        provideRouter(DOOR_ROUTES, withComponentInputBinding()),
        provideLocationMocks(),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor, sessionInterceptor, networkRetryInterceptor])),
        provideHttpClientTesting(),
        { provide: SESSION_LOCKS, useValue: new FakeLocks() },
        { provide: SESSION_CHANNEL, useValue: channel },
        { provide: SESSION_CLOCK, useValue: clock },
      ],
    });
  });

  afterEach(() => {
    document.documentElement.classList.remove('rf-veiled');
    vi.useRealTimers();
  });

  /** Deixa promessas, navegação, pedaços lazy e renderização andarem, com pouco tempo passado. */
  async function settle(ms = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    for (let turn = 0; turn < 5; turn++) {
      await vi.dynamicImportSettled();
      await vi.advanceTimersByTimeAsync(5);
    }
  }

  /** Abre o app no endereço, como uma carga de página. */
  async function open(path: string, state?: object): Promise<void> {
    router = TestBed.inject(Router);
    router.resetConfig(lazyRoutes());
    router.events.subscribe((event) => {
      if (event instanceof NavigationStart) attempts.push(event.url);
    });
    TestBed.inject(Location).go(path, '', state);
    fixture = TestBed.createComponent(Shell);
    root = fixture.nativeElement as HTMLElement;
    session = TestBed.inject(Session);
    httpMock = TestBed.inject(HttpTestingController);
    ends = [];
    session.ended.subscribe((end) => ends.push(end));
    router.initialNavigation();
    await settle();
  }

  async function go(url: string): Promise<void> {
    // Como o `routerLink`: a falha de uma navegação é tratada por quem a pediu.
    void router.navigateByUrl(url).catch(() => undefined);
    await settle();
  }

  async function answer(user = USER_A, token = 'token-a'): Promise<void> {
    httpMock.expectOne(REFRESH_URL).flush(authEnvelope(user, token));
    await settle();
  }

  async function refuse(status: number, headers?: Record<string, string>): Promise<void> {
    httpMock.expectOne(REFRESH_URL).flush(errorEnvelope(status, 'Falhou.'), { status, statusText: 'Erro', headers });
    await settle();
  }

  async function openAsA(path: string): Promise<void> {
    await open(path);
    await answer();
  }

  const heading = (): string => root.querySelector('main h1')?.textContent.trim() ?? '';
  const mainText = (): string => root.querySelector('main')?.textContent.trim() ?? '';
  const builds = (name: string): number => BUILDS.get(name) ?? 0;
  const retryButton = (): HTMLButtonElement => {
    const button = Array.from(root.querySelectorAll<HTMLButtonElement>('main button')).find((item) =>
      item.textContent.trim().startsWith('Tentar de novo'),
    );
    if (!button) throw new Error('Sem o botão "Tentar de novo".');
    return button;
  };
  const retry = async (): Promise<void> => {
    retryButton().click();
    await settle();
  };

  async function signOutHere(): Promise<void> {
    void session.signOut();
    await settle();
    httpMock.expectOne('/api/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await settle();
  }

  async function signInAs(user: typeof USER_A): Promise<void> {
    void session.signIn({ email: user.email, password: 'uma senha bem comprida' });
    await settle();
    httpMock.expectOne('/api/auth/login').flush(authEnvelope(user, 'token-novo'));
    await settle();
  }

  /** A API recusa o token e a renovação responde 401: a sessão se perdeu. */
  async function loseSession(): Promise<void> {
    TestBed.inject(HttpClient)
      .get('/api/Assets')
      .subscribe({ error: () => undefined });
    httpMock.expectOne('/api/Assets').flush(null, { status: 401, statusText: 'Unauthorized' });
    await settle();
    await refuse(401);
  }

  describe('retomada (T-371, T-372)', () => {
    it('em / não chama a renovação, e sair dela para uma tela pública chama, sem esperar a resposta', async () => {
      // Arrange
      await open('/');
      httpMock.expectNone(REFRESH_URL);

      // Act
      await go('/cdi-e-inflacao');

      // Assert: a tela já está à vista, e o pedido segue no ar.
      expect(heading()).toBe('CDI e inflação');
      expect(httpMock.match(REFRESH_URL)).toHaveLength(1);
    });

    it('numa tela pública a retomada começa junto com o app, sem segurar a tela', async () => {
      // Arrange / Act
      await open('/cdi-e-inflacao');

      // Assert
      expect(heading()).toBe('CDI e inflação');
      expect(httpMock.match(REFRESH_URL)).toHaveLength(1);
    });

    it.each(['/inicio', '/entrar'])(
      'em %s não mostra a tela pedida nem a de entrada antes da resposta, e só diz "Só um momento…" depois de 300 ms',
      async (path) => {
        // Arrange
        await open(path);
        const early = mainText();

        // Act
        await settle(300);

        // Assert
        expect(early).toBe('');
        expect(root.querySelector('main [role="status"]')?.textContent.trim()).toBe('Só um momento…');
        expect(root.querySelector('main h1')).toBeNull();
        expect(builds('inicio')).toBe(0);
        expect(builds('entrar')).toBe(0);
      },
    );

    it('com a resposta 200, abre a tela protegida, uma vez só, sem roubar o foco', async () => {
      // Arrange
      await open('/inicio?data=2026-11-30');

      // Act
      await answer();

      // Assert
      expect(heading()).toBe('Início');
      expect(root.querySelector('main .data')?.textContent).toBe('2026-11-30');
      expect(builds('inicio')).toBe(1);
      expect(document.activeElement).not.toBe(root.querySelector('main h1'));
    });

    it('com a resposta 401, vai para /entrar com o endereço de volta, sem montar a tela protegida', async () => {
      // Arrange
      await open('/inicio?data=2026-11-30');

      // Act
      await refuse(401);

      // Assert
      expect(router.parseUrl(router.url).queryParams).toEqual({ voltar: '/inicio?data=2026-11-30' });
      expect(router.url.split('?')[0]).toBe('/entrar');
      expect(heading()).toBe('Entre na sua conta');
      expect(builds('inicio')).toBe(0);
    });

    it('perder a sessão em /cdi-e-inflacao não recria a página nem muda o endereço', async () => {
      // Arrange
      await openAsA('/cdi-e-inflacao');

      // Act
      await loseSession();

      // Assert
      expect(router.url).toBe('/cdi-e-inflacao');
      expect(builds('cdi')).toBe(1);
      expect(heading()).toBe('CDI e inflação');
    });
  });

  describe('o outlet', () => {
    it('de uma tela pública para uma protegida, cria a página uma vez só, com a sessão já ativa', async () => {
      // Arrange
      await openAsA('/cdi-e-inflacao');

      // Act
      await go('/inicio');

      // Assert
      expect(builds('inicio')).toBe(1);
    });

    it('de / para uma protegida, com a retomada no caminho, cria a página uma vez só', async () => {
      // Arrange
      await open('/');
      await go('/inicio');

      // Act
      await answer();

      // Assert
      expect(heading()).toBe('Início');
      expect(builds('inicio')).toBe(1);
    });

    it('com a resposta demorando, a tela pública dá lugar ao esqueleto depois de 300 ms e não é destruída', async () => {
      // Arrange
      await open('/');
      await go('/inicio');
      const before = root.querySelector('main')?.classList.contains('rf-shell__main--replaced');

      // Act
      await settle(300);

      // Assert
      expect(before).toBe(false);
      expect(root.querySelector('main')?.classList.contains('rf-shell__main--replaced')).toBe(true);
      expect(root.querySelector('rf-fake-landing')).not.toBeNull();
    });

    it('depois de outra conta ter entrado numa tela pública, a protegida ainda é criada uma vez só', async () => {
      // Arrange
      await openAsA('/cdi-e-inflacao');
      await loseSession();
      await signInAs(USER_B);

      // Act
      await go('/inicio');

      // Assert
      expect(builds('inicio')).toBe(1);
    });

    it('o outlet que volta reativa a rota guardada, com o ?data= no input da página', async () => {
      // Arrange: o guarda deixa passar sem saber, e o outlet não existe na ativação.
      await open('/inicio?data=2026-11-30');
      await refuse(503);
      expect(builds('inicio')).toBe(0);
      await retry();

      // Act
      await answer();

      // Assert
      expect(root.querySelector('main .data')?.textContent).toBe('2026-11-30');
      expect(builds('inicio')).toBe(1);
    });
  });

  describe('a espera', () => {
    it('o "Só um momento…" é uma região viva fora de aria-busy, para o leitor de tela não a descartar', async () => {
      // Arrange
      await open('/inicio');

      // Act
      await settle(300);

      // Assert
      const status = root.querySelector('rf-session-gate [role="status"]');
      expect(status?.textContent.trim()).toBe('Só um momento…');
      expect(status?.closest('[aria-busy="true"]')).toBeNull();
    });
  });

  describe('a tela de entrada que ainda não chegou (QA-W8-05)', () => {
    const main = (): HTMLElement => root.querySelector('main') as HTMLElement;

    /** Segura o pedaço de /entrar até a função devolvida ser chamada. */
    function holdSignIn(): () => void {
      let release = (): void => undefined;
      HELD.set('entrar', new Promise<void>((resolve) => (release = resolve)));
      return release;
    }

    it.each([
      [
        'sem sessão, ao abrir uma tela da conta',
        async () => {
          await open('/inicio');
          await refuse(401);
        },
      ],
      [
        'ao sair',
        async () => {
          await openAsA('/inicio');
          await signOutHere();
        },
      ],
    ])('%s, a área principal mostra a espera, e não fica vazia', async (_case, leave) => {
      // Arrange
      const release = holdSignIn();

      // Act
      await leave();
      await settle(300);
      const held = { text: mainText(), waiting: main().getAttribute('data-rf-waiting') };
      release();
      await settle(300);

      // Assert
      expect(held).toEqual({ text: 'Só um momento…', waiting: '' });
      expect(heading()).toBe('Entre na sua conta');
      expect(mainText()).not.toContain('Só um momento…');
      expect(main().hasAttribute('data-rf-waiting')).toBe(false);
    });

    it('ao sair, o foco vai ao <h1> da entrada quando ela chega', async () => {
      // Arrange
      await openAsA('/inicio');
      const release = holdSignIn();
      await signOutHere();
      await settle(300);

      // Act
      release();
      await settle(300);

      // Assert
      expect(document.activeElement).toBe(root.querySelector('main h1'));
    });
  });

  describe('não deu para conferir a entrada (T-373)', () => {
    it.each(['/inicio', '/entrar', '/criar-conta'])('em %s mantém o endereço e mostra o aviso', async (path) => {
      // Arrange
      await open(path);

      // Act
      await refuse(503);

      // Assert
      expect(router.url).toBe(path);
      expect(heading()).toBe('Não deu para abrir agora');
      expect(root.querySelector('main [role="alert"]')?.textContent.trim()).toBe(UNAVAILABLE_MESSAGE);
      expect(root.querySelectorAll('main h1')).toHaveLength(1);
      expect(builds('inicio') + builds('entrar')).toBe(0);
    });

    it('"Tentar de novo" com 200 abre a tela pedida, com o foco no <h1>', async () => {
      // Arrange
      await open('/inicio');
      await refuse(503);
      await retry();

      // Act
      await answer();

      // Assert
      expect(heading()).toBe('Início');
      expect(document.activeElement).toBe(root.querySelector('main h1'));
    });

    it('"Tentar de novo" com 401 vai para a entrada, com o endereço de volta', async () => {
      // Arrange
      await open('/investimentos');
      await refuse(503);
      await retry();

      // Act
      await refuse(401);

      // Assert
      expect(router.url).toBe('/entrar?voltar=%2Finvestimentos');
      expect(heading()).toBe('Entre na sua conta');
      expect(document.activeElement).toBe(root.querySelector('main h1'));
    });

    it('em /entrar, "Tentar de novo" com 401 mostra o formulário, com o foco no <h1>', async () => {
      // Arrange
      await open('/entrar');
      await refuse(503);
      await retry();

      // Act
      await refuse(401);

      // Assert
      expect(router.url).toBe('/entrar');
      expect(heading()).toBe('Entre na sua conta');
      expect(document.activeElement).toBe(root.querySelector('main h1'));
    });

    it('em /entrar, "Tentar de novo" com 200 leva ao endereço de volta', async () => {
      // Arrange
      await open('/entrar?voltar=%2Finvestimentos');
      await refuse(503);
      await retry();

      // Act
      await answer();

      // Assert
      expect(router.url).toBe('/investimentos');
      expect(heading()).toBe('Meus investimentos');
      expect(builds('entrar')).toBe(0);
    });

    it('enquanto tenta, o botão fica em carregamento, com o foco, e o aviso diz "Só um momento…"', async () => {
      // Arrange
      await open('/inicio');
      await refuse(503);
      retryButton().focus();

      // Act
      await retry();

      // Assert
      expect(retryButton().getAttribute('aria-disabled')).toBe('true');
      expect(document.activeElement).toBe(retryButton());
      expect(root.querySelector('main [role="alert"]')?.textContent.trim()).toBe('Só um momento…');
    });

    it('um "Tentar de novo" que falha na hora (429 com Retry-After) sai do aviso e volta, para ser anunciado de novo', async () => {
      // Arrange
      await open('/inicio');
      await refuse(429, { 'Retry-After': '30' });

      // Act
      await retry();
      const during = root.querySelector('main [role="alert"]')?.textContent.trim();
      await settle(1000);

      // Assert
      httpMock.expectNone(REFRESH_URL);
      expect(during).toBe('Só um momento…');
      expect(root.querySelector('main [role="alert"]')?.textContent.trim()).toBe(UNAVAILABLE_MESSAGE);
      expect(retryButton().getAttribute('aria-disabled')).toBeNull();
    });
  });

  describe('o fim da sessão', () => {
    it('perdida numa tela protegida, vai para /entrar com o endereço de volta', async () => {
      // Arrange
      await openAsA('/investimentos');

      // Act
      await loseSession();

      // Assert
      expect(router.url).toBe('/entrar?voltar=%2Finvestimentos');
      expect(heading()).toBe('Entre na sua conta');
      expect(mainText()).not.toContain('Meus investimentos');
    });

    it('a mesma conta, ao entrar de novo, volta ao endereço', async () => {
      // Arrange
      await openAsA('/investimentos');
      await loseSession();

      // Act
      await signInAs(USER_A);

      // Assert
      expect(router.url).toBe('/investimentos');
    });

    it('T-375 outra conta, depois de uma sessão perdida, vai à Início', async () => {
      // Arrange
      await openAsA('/investimentos');
      await loseSession();

      // Act
      await signInAs(USER_B);

      // Assert
      expect(router.url).toBe('/inicio');
      expect(root.querySelector('main .switched')?.textContent).toBe('');
    });

    it.each(['/investimentos', '/cdi-e-inflacao'])(
      'a saída pedida nesta aba, a partir de %s, leva a /entrar sem endereço de volta',
      async (path) => {
        // Arrange
        await openAsA(path);

        // Act
        await signOutHere();

        // Assert
        expect(router.url).toBe('/entrar');
        expect(heading()).toBe('Entre na sua conta');
      },
    );

    it('a saída em outra aba tira a tela protegida, sem endereço de volta', async () => {
      // Arrange
      await openAsA('/investimentos');

      // Act
      channel.receive({ type: 'ended', userId: USER_A.id, sentAt: clock.now(), reason: 'signed-out' });
      await settle();

      // Assert
      expect(router.url).toBe('/entrar');
    });

    it('a saída em outra aba não tira uma tela pública', async () => {
      // Arrange
      await openAsA('/cdi-e-inflacao');

      // Act
      channel.receive({ type: 'ended', userId: USER_A.id, sentAt: clock.now(), reason: 'signed-out' });
      await settle();

      // Assert
      expect(router.url).toBe('/cdi-e-inflacao');
      expect(builds('cdi')).toBe(1);
    });

    it('T-382 quem entra em outra aba, com esta em /entrar, segue para o app', async () => {
      // Arrange
      await open('/entrar?voltar=%2Fdepositos-x');
      await refuse(401);

      // Act
      channel.receive({ type: 'started', userId: USER_A.id, sentAt: clock.now() });
      await settle();
      await answer();

      // Assert
      expect(router.url).toBe('/inicio');
    });
  });

  describe('o que vale por um fim de sessão só', () => {
    it('o endereço que um fim de sessão trocou não vale para o seguinte', async () => {
      // Arrange
      await openAsA('/investimentos');
      const once = session.ended.subscribe(() => {
        TestBed.inject(EntryDestination).sendBackTo('/inicio');
        once.unsubscribe();
      });
      await loseSession();
      const first = router.url;
      await signInAs(USER_A);
      await go('/investimentos');

      // Act
      await loseSession();

      // Assert
      expect(first).toBe('/entrar?voltar=%2Finicio');
      expect(router.url).toBe('/entrar?voltar=%2Finvestimentos');
    });

    it('o aviso de troca que a Início não chegou a mostrar é esquecido no fim de sessão seguinte', async () => {
      // Arrange: a conta troca, e o pedaço da Início demora
      await openAsA('/investimentos');
      let arrive = (): void => undefined;
      HELD.set('inicio', new Promise<void>((resolve) => (arrive = resolve)));
      channel.receive({ type: 'started', userId: USER_B.id, sentAt: clock.now() });
      await settle();
      await answer(USER_B, 'token-b');

      // Act: a conta nova sai em outra aba antes de a Início chegar, e depois entra aqui
      channel.receive({ type: 'ended', userId: USER_B.id, sentAt: clock.now() + 1, reason: 'signed-out' });
      await settle();
      arrive();
      await settle();
      await signInAs(USER_B);

      // Assert
      expect(router.url).toBe('/inicio');
      expect(root.querySelector('.switched')?.textContent).toBe('');
    });

    it.each([
      {
        name: 'numa tela da conta, /entrar toma o lugar dela no histórico',
        from: '/cdi-e-inflacao',
        at: '/investimentos',
      },
      { name: 'numa tela pública, /entrar empilha', from: '/inicio', at: '/cdi-e-inflacao' },
    ])('ao sair $name', async ({ from, at }) => {
      // Arrange
      await openAsA(from);
      await go(at);
      await signOutHere();
      const signedOutAt = router.url;

      // Act
      TestBed.inject(Location).back();
      const back = TestBed.inject(Location).path();
      await settle();

      // Assert
      expect(signedOutAt).toBe('/entrar');
      expect(back).toBe('/cdi-e-inflacao');
    });
  });

  describe('a conta mudou em outra aba (T-377)', () => {
    async function otherTabSignsInAsB(): Promise<void> {
      channel.receive({ type: 'started', userId: USER_B.id, sentAt: clock.now() });
      await settle();
    }

    it('já em /inicio, tira a conta anterior antes de saber a nova', async () => {
      // Arrange
      await openAsA('/inicio');

      // Act
      await otherTabSignsInAsB();

      // Assert
      expect(root.querySelector('rf-fake-home')).toBeNull();
      expect(builds('inicio')).toBe(1);
    });

    it('recria a Início com a conta nova, com o aviso dela e o foco no <h1>', async () => {
      // Arrange
      await openAsA('/inicio');
      await otherTabSignsInAsB();

      // Act
      await answer(USER_B, 'token-b');

      // Assert
      expect(builds('inicio')).toBe(2);
      expect(root.querySelector('main .switched')?.textContent).toBe(USER_B.email);
      expect(document.activeElement).toBe(root.querySelector('main h1'));
    });

    it('recriar o outlet, quando a renovação descobre a outra conta, não deixa aviso no console', async () => {
      // Arrange
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      await openAsA('/inicio');
      TestBed.inject(HttpClient)
        .get('/api/Assets')
        .subscribe({ error: () => undefined });
      httpMock.expectOne('/api/Assets').flush(null, { status: 401, statusText: 'Unauthorized' });
      await settle();

      // Act
      await answer(USER_B, 'token-b');

      // Assert
      expect(builds('inicio')).toBe(2);
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    it('de outra tela protegida, vai à Início sem montar de novo a tela anterior', async () => {
      // Arrange
      await openAsA('/investimentos');
      await otherTabSignsInAsB();

      // Act
      await answer(USER_B, 'token-b');

      // Assert
      expect(router.url).toBe('/inicio');
      expect(builds('investimentos')).toBe(1);
      expect(builds('inicio')).toBe(1);
      expect(root.querySelector('main .switched')?.textContent).toBe(USER_B.email);
      expect(document.activeElement).toBe(root.querySelector('main h1'));
    });

    it('descoberta pela própria renovação, também vai à Início, sem montar a tela anterior para a conta nova', async () => {
      // Arrange
      await openAsA('/investimentos');
      TestBed.inject(HttpClient)
        .get('/api/Assets')
        .subscribe({ error: () => undefined });
      httpMock.expectOne('/api/Assets').flush(null, { status: 401, statusText: 'Unauthorized' });
      await settle();

      // Act
      await answer(USER_B, 'token-b');

      // Assert
      expect(router.url).toBe('/inicio');
      expect(builds('investimentos')).toBe(1);
      expect(builds('inicio')).toBe(1);
      expect(root.querySelector('main .switched')?.textContent).toBe(USER_B.email);
    });

    it('com a renovação em 429, nada da conta anterior fica à vista, nem no título, e "Tentar de novo" leva à Início', async () => {
      // Arrange
      await openAsA('/investimentos');
      TestBed.inject(Title).setTitle('CDB Banco da conta A — Rende');
      await otherTabSignsInAsB();
      await refuse(429, { 'Retry-After': '30' });
      expect(heading()).toBe('Não deu para abrir agora');
      expect(TestBed.inject(Title).getTitle()).toBe('Meus investimentos — Rende');
      expect(root.querySelector('rf-fake-list')).toBeNull();
      clock.skew += 31_000;
      await retry();

      // Act
      await answer(USER_B, 'token-b');
      await settle(1000);

      // Assert
      expect(router.url).toBe('/inicio');
      expect(root.querySelector('main .switched')?.textContent).toBe(USER_B.email);
    });

    it('com a renovação em 401, vai para /entrar sem o endereço da outra conta', async () => {
      // Arrange
      await openAsA('/investimentos');
      await otherTabSignsInAsB();

      // Act
      await refuse(401);

      // Assert
      expect(router.url).toBe('/entrar');
    });

    it('numa tela pública, a página fica', async () => {
      // Arrange
      await openAsA('/cdi-e-inflacao');
      await otherTabSignsInAsB();

      // Act
      await answer(USER_B, 'token-b');

      // Assert
      expect(router.url).toBe('/cdi-e-inflacao');
      expect(builds('cdi')).toBe(1);
    });
  });

  describe('a página que volta do histórico (T-380)', () => {
    const veiled = (): boolean => document.documentElement.classList.contains('rf-veiled');

    async function pageEvent(type: 'pagehide' | 'pageshow', persisted: boolean): Promise<void> {
      window.dispatchEvent(new PageTransitionEvent(type, { persisted }));
      await settle();
    }

    it('esconde já no pagehide, sem esperar renderização', async () => {
      // Arrange
      await openAsA('/investimentos');

      // Act
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));

      // Assert
      expect(veiled()).toBe(true);
      expect(root.querySelector('main')?.hasAttribute('data-rf-account')).toBe(true);
    });

    it('só mostra depois de renovar, sem recriar a tela', async () => {
      // Arrange
      await openAsA('/investimentos');
      await pageEvent('pagehide', true);
      await pageEvent('pageshow', true);
      const whileChecking = veiled();

      // Act
      await answer(USER_A, 'token-a-2');

      // Assert
      expect(whileChecking).toBe(true);
      expect(veiled()).toBe(false);
      expect(builds('investimentos')).toBe(1);
      expect(root.querySelector('rf-session-gate')).toBeNull();
    });

    it.each([
      { name: '429', fail: () => refuse(429, { 'Retry-After': '30' }) },
      {
        name: 'queda de rede',
        fail: async () => {
          httpMock.expectOne(REFRESH_URL).error(new ProgressEvent('error'));
          await settle();
        },
      },
    ])('com $name continua escondida, sem ser destruída, com o aviso e "Tentar de novo"', async ({ fail }) => {
      // Arrange
      await openAsA('/investimentos');
      await pageEvent('pagehide', true);
      await pageEvent('pageshow', true);

      // Act
      await fail();

      // Assert
      expect(veiled()).toBe(true);
      expect(root.querySelector('rf-fake-list')).not.toBeNull();
      expect(root.querySelector('rf-session-gate h1')?.textContent).toBe('Não deu para abrir agora');
      expect(retryButton()).toBeDefined();
    });

    it('o "Tentar de novo" que dá certo mostra a tela como estava, com o foco no <h1>', async () => {
      // Arrange
      await openAsA('/investimentos');
      await pageEvent('pagehide', true);
      await pageEvent('pageshow', true);
      await refuse(503);
      await retry();

      // Act
      await answer(USER_A, 'token-a-2');

      // Assert
      expect(veiled()).toBe(false);
      expect(builds('investimentos')).toBe(1);
      expect(document.activeElement).toBe(root.querySelector('main h1'));
    });

    it('com 401, encerra, descarta o formulário e vai para a entrada', async () => {
      // Arrange
      await openAsA('/investimentos');
      await pageEvent('pagehide', true);
      await pageEvent('pageshow', true);

      // Act
      await refuse(401);

      // Assert
      expect(ends).toEqual([expect.objectContaining({ reason: 'lost', keepForm: false })]);
      expect(router.url).toBe('/entrar?voltar=%2Finvestimentos');
      expect(veiled()).toBe(false);
      expect(root.querySelector('rf-fake-list')).toBeNull();
    });

    it('um pagehide que descarta a página não esconde nada', async () => {
      // Arrange
      await openAsA('/investimentos');

      // Act
      await pageEvent('pagehide', false);

      // Assert
      expect(veiled()).toBe(false);
    });

    it('um pageshow sem persisted não deixa a tela escondida', async () => {
      // Arrange
      await openAsA('/investimentos');
      await pageEvent('pagehide', true);

      // Act
      await pageEvent('pageshow', false);

      // Assert
      expect(veiled()).toBe(false);
      httpMock.expectNone(REFRESH_URL);
    });

    /** A volta do histórico falha, e a conta segue fora de vista. */
    async function failRestore(): Promise<void> {
      await pageEvent('pagehide', true);
      await pageEvent('pageshow', true);
      await refuse(500);
    }

    /** Uma renovação pedida por outro caminho (o interceptor, outra tela). */
    async function renewElsewhere(user: typeof USER_A): Promise<void> {
      void session.renew();
      await settle();
      await answer(user, 'token-outro');
    }

    it.each(['/cdi-e-inflacao', '/investimentos'])(
      'em %s, depois de uma volta que falhou, a mesma conta confirmada por outro caminho volta à vista',
      async (path) => {
        // Arrange
        await openAsA(path);
        await failRestore();
        const whileUnknown = veiled();

        // Act
        await renewElsewhere(USER_A);

        // Assert
        expect(whileUnknown).toBe(true);
        expect(veiled()).toBe(false);
        expect(root.querySelector('rf-session-gate')).toBeNull();
        expect(builds('investimentos') + builds('cdi')).toBe(1);
      },
    );

    it('confirmada outra conta por outro caminho, segue o caminho da troca', async () => {
      // Arrange
      await openAsA('/investimentos');
      await failRestore();

      // Act
      await renewElsewhere(USER_B);

      // Assert
      expect(ends).toEqual([expect.objectContaining({ reason: 'switched' })]);
      expect(router.url).toBe('/inicio');
      expect(root.querySelector('rf-fake-list')).toBeNull();
      expect(veiled()).toBe(false);
    });

    it('uma renovação que termina antes de a página voltar não a revela', async () => {
      // Arrange
      await openAsA('/investimentos');
      await pageEvent('pagehide', true);

      // Act
      await renewElsewhere(USER_A);

      // Assert
      expect(veiled()).toBe(true);
    });

    it('guardada numa tela pública, também confere a sessão antes de uma tela da conta aparecer', async () => {
      // Arrange
      await openAsA('/cdi-e-inflacao');
      await pageEvent('pagehide', true);
      await pageEvent('pageshow', true);
      await refuse(503);

      // Act
      await go('/inicio');

      // Assert
      expect(veiled()).toBe(true);
      expect(root.querySelector('rf-session-gate h1')?.textContent).toBe('Não deu para abrir agora');
    });
  });

  describe('o texto anunciado', () => {
    it('não sobra, na região do leitor de tela, o que era da conta anterior', async () => {
      // Arrange
      const { LiveAnnouncer } = await import('@angular/cdk/a11y');
      await openAsA('/investimentos');
      void TestBed.inject(LiveAnnouncer).announce('O investimento CDB da conta A foi excluído.');

      // Act
      await loseSession();
      await settle(200);

      // Assert
      expect(document.querySelector('.cdk-live-announcer-element')?.textContent).toBe('');
    });

    const announced = (): string | undefined =>
      document.querySelector('.cdk-live-announcer-element')?.textContent ?? undefined;

    async function announce(message: string): Promise<void> {
      const { LiveAnnouncer } = await import('@angular/cdk/a11y');
      void TestBed.inject(LiveAnnouncer).announce(message);
    }

    it.each([
      ['a mesma conta', USER_A],
      ['outra conta', USER_B],
    ])('ao entrar (%s), a região de anúncios não guarda o aviso da entrada (QA-W8-03)', async (_case, user) => {
      // Arrange: a sessão se perdeu, e o aviso da entrada foi dito depois disso
      await openAsA('/investimentos');
      await loseSession();
      await announce('O que você preencheu em Cadastrar investimento ainda não foi salvo.');
      await settle(200);
      const onSignIn = announced();

      // Act
      await signInAs(user);
      await settle(200);

      // Assert
      expect(onSignIn).toContain('Cadastrar investimento');
      expect(announced()).toBe('');
    });

    it('na primeira entrada da aba, a região também não guarda o aviso da entrada (QA-W8-03)', async () => {
      // Arrange: esta aba nunca esteve dentro
      await open('/entrar');
      await refuse(401);
      await announce('Você já entrou em outra aba.');
      await settle(200);
      const onSignIn = announced();

      // Act
      await signInAs(USER_A);
      await settle(200);

      // Assert
      expect(onSignIn).toBe('Você já entrou em outra aba.');
      expect(announced()).toBe('');
    });

    it('ao entrar, o anúncio da entrada que ainda não tinha saído é cancelado (QA-W8-03)', async () => {
      // Arrange
      await openAsA('/investimentos');
      await loseSession();
      await announce('Você saiu da sua conta.');

      // Act: entra antes dos 100 ms que o anúncio espera
      void session.signIn({ email: USER_A.email, password: 'uma senha bem comprida' });
      await vi.advanceTimersByTimeAsync(0);
      httpMock.expectOne('/api/auth/login').flush(authEnvelope(USER_A, 'token-novo'));
      await settle(200);

      // Assert
      expect(announced()).toBe('');
    });

    it('uma renovação da mesma conta não apaga o que foi anunciado', async () => {
      // Arrange
      await openAsA('/investimentos');
      await announce('3 investimentos na lista.');
      await settle(200);

      // Act
      void session.renew();
      await settle();
      await answer(USER_A, 'token-a-2');
      await settle(200);

      // Assert
      expect(announced()).toBe('3 investimentos na lista.');
    });
  });

  it('a renovação que responde sem conta não monta a tela protegida', async () => {
    // Arrange
    await open('/inicio');

    // Act
    httpMock.expectOne(REFRESH_URL).flush(successEnvelope({}));
    await settle();

    // Assert
    expect(heading()).toBe('Não deu para abrir agora');
  });

  describe('o pedaço da tela que não chega (a imagem do front mudou no ar)', () => {
    const address = (): string => TestBed.inject(Location).path();
    const reloadMark = (): unknown => (TestBed.inject(Location).getState() as { rfReloaded?: unknown }).rfReloaded;
    const attemptsTo = (path: string): number => attempts.filter((url) => url.split('?')[0] === path).length;
    const RELOADED = { rfReloaded: true };

    it('ao sair, carrega /entrar por inteiro uma vez, sem nada da conta à vista e sem repetir a navegação', async () => {
      // Arrange
      await openAsA('/inicio');
      BROKEN.add('entrar');

      // Act
      await signOutHere();
      await settle(2000);

      // Assert
      expect(reload).toHaveBeenCalledTimes(1);
      expect(attemptsTo('/entrar')).toBe(1);
      expect(address()).toBe('/entrar');
      expect(reloadMark()).toBe(true);
      // Nada da conta: só a espera, até o documento novo chegar (QA-W8-05).
      expect(mainText()).toBe('Só um momento…');
    });

    it('ao sair numa tela pública, a recarga empilha /entrar e o "Voltar" continua levando a ela', async () => {
      // Arrange
      await openAsA('/cdi-e-inflacao');
      BROKEN.add('entrar');
      await signOutHere();
      const reloadedAt = address();

      // Act
      TestBed.inject(Location).back();

      // Assert
      expect(reload).toHaveBeenCalledTimes(1);
      expect(reloadedAt).toBe('/entrar');
      expect(address()).toBe('/cdi-e-inflacao');
    });

    it('com a sessão perdida, o endereço de volta segue o que o EntryDestination disser', async () => {
      // Arrange
      await openAsA('/investimentos');
      session.ended.subscribe(() => {
        TestBed.inject(EntryDestination).sendBackTo('/depositos/novo');
      });
      BROKEN.add('entrar');

      // Act
      await loseSession();

      // Assert
      expect(reload).toHaveBeenCalledTimes(1);
      expect(address()).toBe('/entrar?voltar=%2Fdepositos%2Fnovo');
    });

    it('ao entrar, carrega o endereço de volta por inteiro, uma vez', async () => {
      // Arrange
      await open('/entrar?voltar=%2Finvestimentos');
      await refuse(401);
      BROKEN.add('investimentos');

      // Act
      await signInAs(USER_A);
      await settle(2000);

      // Assert
      expect(reload).toHaveBeenCalledTimes(1);
      expect(attemptsTo('/investimentos')).toBe(1);
      expect(address()).toBe('/investimentos');
      expect(reloadMark()).toBe(true);
    });

    it('na troca de conta, carrega /inicio por inteiro uma vez, sem a tela da conta anterior', async () => {
      // Arrange
      await openAsA('/investimentos');
      BROKEN.add('inicio');

      // Act
      channel.receive({ type: 'started', userId: USER_B.id, sentAt: clock.now() });
      await settle();
      await answer(USER_B, 'token-b');
      await settle(2000);

      // Assert
      expect(reload).toHaveBeenCalledTimes(1);
      expect(attemptsTo('/inicio')).toBe(1);
      expect(address()).toBe('/inicio');
      expect(mainText()).toBe('');
    });

    it('se falhar de novo depois da recarga, para no aviso, e "Tentar de novo" carrega o endereço outra vez', async () => {
      // Arrange: o documento que a porta recarregou, com o pedaço ainda faltando
      BROKEN.add('entrar');
      await open('/entrar', RELOADED);

      // Act
      await refuse(401);
      await settle(2000);

      // Assert
      expect(heading()).toBe('Não deu para abrir agora');
      expect(mainText()).toContain(UNAVAILABLE_MESSAGE);
      expect(reload).not.toHaveBeenCalled();
      expect(attemptsTo('/entrar')).toBe(1);
      expect(address()).toBe('/entrar');
      expect(reloadMark()).toBe(true);

      // Act
      retryButton().click();
      retryButton().click();
      await settle();

      // Assert
      expect(reload).toHaveBeenCalledTimes(1);
      expect(address()).toBe('/entrar');
      expect(reloadMark()).toBe(true);
    });

    it('depois da recarga, a falha no destino de quem já está dentro também para no aviso', async () => {
      // Arrange
      BROKEN.add('inicio');
      await open('/inicio', RELOADED);

      // Act
      await answer();
      await settle(2000);

      // Assert
      expect(heading()).toBe('Não deu para abrir agora');
      expect(reload).not.toHaveBeenCalled();
      expect(attemptsTo('/inicio')).toBe(1);
      expect(address()).toBe('/inicio');
    });

    it('depois de a recarga dar certo, uma falha nova pode carregar por inteiro outra vez', async () => {
      // Arrange
      await open('/inicio', RELOADED);
      await answer();
      BROKEN.add('entrar');

      // Act
      await signOutHere();

      // Assert
      expect(reload).toHaveBeenCalledTimes(1);
    });

    describe('com algo que a API gravou antes da recarga (T-472)', () => {
      const SAVED = { ...RELOADED, rfSaved: 'deletion', confirmation: 'Excluído.', accountId: USER_A.id };
      const NOTICE = 'O investimento foi excluído, mas não conseguimos abrir a próxima tela.';
      const historyState = (): unknown => TestBed.inject(Location).getState();

      it('diz o que foi gravado, com o link no lugar de "Tentar de novo", e não recarrega sozinha', async () => {
        // Arrange
        BROKEN.add('investimentos');
        await open('/investimentos', SAVED);

        // Act
        await answer();
        await settle(2000);

        // Assert
        expect(heading()).toBe('Investimento excluído');
        expect(mainText()).toContain(NOTICE);
        expect(root.querySelector('main button')).toBeNull();
        expect(reload).not.toHaveBeenCalled();
        // F5 mostra o mesmo aviso.
        expect(address()).toBe('/investimentos');
        expect(historyState()).toEqual(SAVED);

        // Act
        root.querySelector<HTMLAnchorElement>('main a[href="/investimentos"]')?.click();

        // Assert: a confirmação ainda vai para a tela, se ela abrir agora
        expect(reload).toHaveBeenCalledTimes(1);
        expect(historyState()).toEqual(SAVED);
      });

      it('se a tela abre, o que foi gravado sai do histórico, e a confirmação fica para a tela', async () => {
        // Arrange
        await open('/investimentos', SAVED);

        // Act
        await answer();

        // Assert
        expect(heading()).toBe('Meus investimentos');
        expect(historyState()).toMatchObject({ confirmation: 'Excluído.', accountId: USER_A.id });
        expect(historyState()).not.toHaveProperty('rfSaved');
      });

      it.each([
        ['a conta é outra', { ...SAVED, accountId: USER_B.id }],
        ['não há conta no estado', { ...RELOADED, rfSaved: 'deletion' }],
        ['o tipo não é conhecido', { ...SAVED, rfSaved: 'toString' }],
      ])('mostra só o aviso de sempre quando %s', async (_, state) => {
        // Arrange
        BROKEN.add('investimentos');
        await open('/investimentos', state);

        // Act
        await answer();

        // Assert
        expect(heading()).toBe('Não deu para abrir agora');
        expect(mainText()).toContain(UNAVAILABLE_MESSAGE);
      });

      /** O documento novo de quem excluiu um investimento, com o aviso na tela. */
      async function openWithNotice(): Promise<void> {
        BROKEN.add('investimentos');
        await open('/investimentos', SAVED);
        await answer();
      }

      it('enquanto a sessão é conferida, só espera: nada diz que falhou', async () => {
        // Arrange
        BROKEN_GROUP.add('investimentos');

        // Act
        await open('/investimentos', SAVED);
        await settle(1000);

        // Assert
        expect(mainText()).toBe('Só um momento…');
        expect(root.querySelector('main [role="alert"]')).toBeNull();

        // Act
        await answer();

        // Assert
        expect(heading()).toBe('Investimento excluído');
      });

      it('se não dá para conferir a sessão, mostra o aviso de sempre', async () => {
        // Arrange
        BROKEN_GROUP.add('investimentos');
        await open('/investimentos', SAVED);

        // Act
        await refuse(503);

        // Assert
        expect(heading()).toBe('Não deu para abrir agora');
        expect(mainText()).toContain(UNAVAILABLE_MESSAGE);
      });

      it.each([
        ['quem sai', () => signOutHere(), '/entrar'],
        ['quem perde a sessão', () => loseSession(), '/entrar?voltar=%2Finvestimentos'],
      ])('%s com o aviso na tela vai para a entrada, sem deixar nada da conta no histórico', async (_, end, url) => {
        // Arrange
        await openWithNotice();

        // Act
        await end();

        // Assert
        expect(heading()).toBe('Entre na sua conta');
        expect(address()).toBe(url);
        expect(historyState()).not.toHaveProperty('confirmation');
        expect(historyState()).not.toHaveProperty('accountId');
        expect(historyState()).not.toHaveProperty('rfSaved');
        expect(reload).not.toHaveBeenCalled();
      });

      it('se a entrada também não abre ao sair, para no aviso de sempre, sem laço', async () => {
        // Arrange
        await openWithNotice();
        BROKEN.add('entrar');

        // Act
        await signOutHere();
        await settle(2000);

        // Assert
        expect(heading()).toBe('Não deu para abrir agora');
        expect(reload).not.toHaveBeenCalled();
        expect(attemptsTo('/entrar')).toBe(1);
        expect(historyState()).toEqual(RELOADED);
      });

      it('na troca de conta, vai ao início da outra', async () => {
        // Arrange
        await openWithNotice();

        // Act
        channel.receive({ type: 'started', userId: USER_B.id, sentAt: clock.now() });
        await settle();
        await answer(USER_B, 'token-b');

        // Assert
        expect(heading()).toBe('Início');
        expect(address()).toBe('/inicio');
        expect(mainText()).not.toContain(NOTICE);
      });

      it('um link que também não abre deixa o aviso na tela, e o endereço no do destino', async () => {
        // Arrange
        await openWithNotice();
        BROKEN.add('inicio');

        // Act
        await go('/inicio');

        // Assert
        expect(heading()).toBe('Investimento excluído');
        expect(address()).toBe('/investimentos');
        expect(historyState()).toEqual(SAVED);
        expect(reload).not.toHaveBeenCalled();
      });

      it('na página que volta do histórico, o aviso só aparece depois de conferir a conta', async () => {
        // Arrange
        await openWithNotice();
        const pageEvent = async (type: 'pagehide' | 'pageshow'): Promise<void> => {
          window.dispatchEvent(new PageTransitionEvent(type, { persisted: true }));
          await settle();
        };

        // Act
        await pageEvent('pagehide');
        await pageEvent('pageshow');

        // Assert
        expect(root.querySelector('rf-saved-notice')).toBeNull();
        expect(root.querySelector('main [role="alert"]')).toBeNull();

        // Act
        await answer(USER_A, 'token-a-2');

        // Assert
        expect(heading()).toBe('Investimento excluído');

        // Act
        await pageEvent('pagehide');
        await pageEvent('pageshow');
        await refuse(503);

        // Assert
        expect(root.querySelector('rf-saved-notice')).toBeNull();
        expect(heading()).toBe('Não deu para abrir agora');
      });
    });

    it('um link que a pessoa clica e falha não recarrega nem repete, e a tela fica', async () => {
      // Arrange
      await openAsA('/inicio');
      BROKEN.add('investimentos');

      // Act
      await go('/investimentos');
      await settle(2000);

      // Assert
      expect(reload).not.toHaveBeenCalled();
      expect(attemptsTo('/investimentos')).toBe(1);
      expect(heading()).toBe('Início');
    });

    it('fora da conta, o link "Entrar" que falha não recarrega nem repete', async () => {
      // Arrange
      await open('/cdi-e-inflacao');
      await refuse(401);
      BROKEN.add('entrar');

      // Act
      await go('/entrar');
      await settle(2000);

      // Assert
      expect(reload).not.toHaveBeenCalled();
      expect(attemptsTo('/entrar')).toBe(1);
      expect(heading()).toBe('CDI e inflação');
    });
  });
});
