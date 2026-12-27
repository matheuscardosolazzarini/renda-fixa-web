import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Title } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { isNotFound } from './core/layout/not-found-data';
import { Session } from './core/session/session';
import { SESSION_LOCKS } from './core/session/session-lock';
import { FakeLocks, USER_A } from './core/session/testing/session-fakes';

const ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';

/** Rotas da D-09: URL, `<h1>` da página e título da aba. */
const ROUTES: readonly { url: string; h1: string; title: string }[] = [
  { url: '/', h1: 'Saiba quanto o seu dinheiro rende de verdade.', title: 'Rende' },
  { url: '/inicio', h1: 'Início', title: 'Início — Rende' },
  { url: '/investimentos', h1: 'Meus investimentos', title: 'Meus investimentos — Rende' },
  { url: '/investimentos/novo', h1: 'Cadastrar investimento', title: 'Cadastrar investimento — Rende' },
  // O Detalhe real (P9): o <h1> e o título da aba começam genéricos e viram o nome do investimento quando a API responde.
  { url: `/investimentos/${ID}`, h1: 'Investimento', title: 'Investimento — Rende' },
  { url: `/investimentos/${ID}/editar`, h1: 'Editar investimento', title: 'Editar investimento — Rende' },
  { url: '/depositos', h1: 'Depósitos', title: 'Depósitos — Rende' },
  { url: '/depositos/novo', h1: 'Registrar depósito', title: 'Registrar depósito — Rende' },
  { url: '/cdi-e-inflacao', h1: 'CDI e inflação', title: 'CDI e inflação — Rende' },
  { url: '/sobre-o-projeto', h1: 'Como o Rende foi feito', title: 'Sobre o projeto — Rende' },
  // P10: qualquer URL sem rota cai na página não encontrada (T-158).
  { url: '/rota-que-nao-existe', h1: 'Página não encontrada', title: 'Página não encontrada — Rende' },
];

describe('rotas do app (D-09)', () => {
  // As rotas são lazy: carregar os pedaços aqui tira esse custo (só da primeira vez) de dentro do primeiro teste.
  beforeAll(async () => {
    for (const route of routes) {
      await (route.loadChildren?.() ?? route.loadComponent?.());
    }
  });

  beforeEach(async () => {
    // Como no `app.config`: o `:id` e o `?data=` chegam às páginas por input de rota. A Início, o Detalhe e a lista falam
    // com a API ao abrir: o `HttpClient` de teste segura os pedidos, nenhum sai para a rede.
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SESSION_LOCKS, useValue: new FakeLocks() },
      ],
    });
    // As telas da conta só abrem com sessão (W8): a retomada responde a conta de teste antes de cada navegação.
    const resumed = TestBed.inject(Session).resume();
    const refresh = await vi.waitFor(() => TestBed.inject(HttpTestingController).expectOne('/api/auth/refresh'));
    refresh.flush({ accessToken: 'token-a', expiresAt: '2026-12-24T12:15:00+00:00', user: USER_A });
    await resumed;
  });

  afterEach(() => {
    // Os pedidos que as páginas fazem ao abrir são só leituras da API; nada além disso pode ter sido pedido.
    const http = TestBed.inject(HttpTestingController);
    const opened = http.match(() => true);
    expect(opened.every((request) => request.request.method === 'GET' && request.request.url.startsWith('/api/'))).toBe(
      true,
    );
    http.verify();
  });

  it.each([
    { url: '/inicio', api: '/api/Portfolio/summary' },
    { url: `/investimentos/${ID}`, api: `/api/Assets/${ID}` },
  ])(
    'a página de $url pede $api ao abrir, e o pedido fica no HttpClient de teste, não na rede',
    async ({ url, api }) => {
      // Arrange
      const harness = await RouterTestingHarness.create();

      // Act
      await harness.navigateByUrl(url);
      harness.detectChanges();

      // Assert
      const requests = TestBed.inject(HttpTestingController).match(api);
      expect(requests.length).toBeGreaterThan(0);
    },
  );

  it('mostra a Apresentação na raiz, sem redirecionar (T-20)', async () => {
    // Arrange
    const harness = await RouterTestingHarness.create();

    // Act
    await harness.navigateByUrl('/');

    // Assert
    expect(TestBed.inject(Router).url).toBe('/');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(
      'Saiba quanto o seu dinheiro rende de verdade.',
    );
  });

  it('mantém a URL desconhecida, sem redirecionar (T-158)', async () => {
    // Arrange
    const harness = await RouterTestingHarness.create();

    // Act
    await harness.navigateByUrl('/rota/que/nao/existe');

    // Assert
    expect(TestBed.inject(Router).url).toBe('/rota/que/nao/existe');
  });

  it.each(['/rota-que-nao-existe', '/cdi-e-inflacao/x', '/sobre-o-projeto/x', '/investimentos/x/y/z'])(
    'marca %s como página não encontrada, para o shell não deixar nenhuma aba como atual (QA-W5-B09)',
    async (url) => {
      // Arrange
      const harness = await RouterTestingHarness.create();

      // Act
      await harness.navigateByUrl(url);

      // Assert
      expect(isNotFound(TestBed.inject(Router).routerState.snapshot.root)).toBe(true);
    },
  );

  it('não marca como página não encontrada uma rota que existe (QA-W5-B09)', async () => {
    // Arrange
    const harness = await RouterTestingHarness.create();

    // Act
    await harness.navigateByUrl('/cdi-e-inflacao');

    // Assert
    expect(isNotFound(TestBed.inject(Router).routerState.snapshot.root)).toBe(false);
  });

  it.each(ROUTES)('carrega a página de $url com um único <h1> "$h1" (T-21)', async ({ url, h1 }) => {
    // Arrange
    const harness = await RouterTestingHarness.create();

    // Act
    await harness.navigateByUrl(url);

    // Assert
    const headings = harness.routeNativeElement?.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings?.[0].textContent).toBe(h1);
  });

  it.each(ROUTES)('define o título "$title" em $url (T-30)', async ({ url, title }) => {
    // Arrange
    const harness = await RouterTestingHarness.create();

    // Act
    await harness.navigateByUrl(url);

    // Assert
    expect(TestBed.inject(Title).getTitle()).toBe(title);
  });
});
