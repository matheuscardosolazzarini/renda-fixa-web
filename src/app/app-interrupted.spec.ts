import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Location } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { apiEnvelopeInterceptor } from './core/http/api-envelope.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from './core/http/testing/envelopes';
import { Shell } from './core/layout/shell/shell';
import { SESSION_CHANNEL } from './core/session/session-channel';
import { sessionInterceptor } from './core/session/session.interceptor';
import { SESSION_LOCKS } from './core/session/session-lock';
import { authEnvelope, FakeChannel, FakeLocks, USER_A, USER_B } from './core/session/testing/session-fakes';

/** O formulário interrompido no app montado: rotas, shell, porta e telas de verdade (T-397 a T-402 e T-404). */

const ASSET = exampleAsset();
const ASSET_ID = ASSET.id as string;
const HALF_HOUR = 30 * 60 * 1000;
const ENDED = 'Sua sessão terminou. Entre de novo para continuar.';
const LEFT = 'Você saiu da sua conta.';
const RECOVERED = 'Recuperamos o que você tinha preenchido. Confira e salve.';
const UNANSWERED = 'Recuperamos o que você tinha preenchido. O envio anterior ficou sem resposta: ';
const held = (screen: string): string =>
  `${ENDED} O que você preencheu em ${screen} ainda não foi salvo. Entre com a mesma conta em até 30 minutos, sem recarregar a página, para continuar de onde parou.`;
const heldUnanswered = (screen: string): string =>
  `${ENDED} Não sabemos se o que você enviou em ${screen} foi salvo. Entre com a mesma conta para conferir.`;
/** Os textos da entrada quando o investimento do cadastro já foi salvo (decisão 12). */
const SAVED_HELD = 'Sua sessão terminou. O investimento foi salvo, mas o depósito não. Entre para registrá-lo.';
const SAVED_HELD_UNANSWERED = 'Sua sessão terminou. O investimento foi salvo. Entre para conferir o depósito.';
const SAVED_EXPIRED = 'O investimento foi salvo, mas o depósito não. Entre para registrá-lo de novo.';
const SAVED_EXPIRED_UNANSWERED = 'O investimento foi salvo. Entre e confira em Depósitos antes de registrar de novo.';
const SAVED_LEFT = 'Você saiu da sua conta. O investimento foi salvo, mas o depósito não.';
const SAVED_LEFT_UNANSWERED =
  'Você saiu da sua conta. O investimento foi salvo. Confira em Depósitos antes de registrar de novo.';

describe('formulário interrompido no app (W8)', () => {
  let fixture: ComponentFixture<Shell>;
  let root: HTMLElement;
  let httpMock: HttpTestingController;
  let channel: FakeChannel;
  let announced: string[];
  /** Os POST e PUT que saíram, para provar que nada é reenviado sozinho. */
  let writes: string[];

  beforeAll(async () => {
    for (const route of routes) {
      await (route.loadChildren?.() ?? route.loadComponent?.());
    }
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-30T15:00:00Z'));
    channel = new FakeChannel();
    announced = [];
    writes = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideLocationMocks(),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor, sessionInterceptor])),
        provideHttpClientTesting(),
        { provide: SESSION_LOCKS, useValue: new FakeLocks() },
        { provide: SESSION_CHANNEL, useValue: channel },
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

  const url = (): string => TestBed.inject(Router).url;
  const text = (element: Element | null | undefined): string =>
    (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const heading = (): HTMLElement | null => root.querySelector('main h1');
  /** O texto de cada aviso, sem a ação dele (o link ou o botão, que os testes conferem à parte). */
  const notices = (): string[] =>
    Array.from(root.querySelectorAll('main rf-notice .rf-notice__message')).map((message) => text(message));
  const field = (name: string): HTMLInputElement => {
    const found = root.querySelector<HTMLInputElement>(`[data-field="${name}"]`);
    if (found === null) throw new Error(`Campo não encontrado: ${name}`);
    return found;
  };

  function type(name: string, value: string): void {
    const input: HTMLInputElement | HTMLSelectElement = field(name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (input instanceof HTMLSelectElement) input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function choose(label: string): void {
    const option = Array.from(root.querySelectorAll<HTMLLabelElement>('rf-choice label')).find(
      (candidate) => text(candidate) === label,
    );
    if (!option) throw new Error(`Opção não encontrada: ${label}`);
    option.click();
  }

  const checked = (): string[] =>
    Array.from(root.querySelectorAll<HTMLInputElement>('rf-choice input:checked')).map((input) => input.value);

  async function request(method: string, path: string): Promise<TestRequest> {
    await settle();
    const found = httpMock.expectOne((candidate) => candidate.method === method && candidate.url === path);
    if (method === 'POST' || method === 'PUT') writes.push(`${method} ${path}`);
    return found;
  }

  async function answer(method: string, path: string, data: unknown, status = 200): Promise<void> {
    (await request(method, path)).flush(successEnvelope(data, status), { status, statusText: 'OK' });
    await settle();
  }

  async function refuse(method: string, path: string, status: number): Promise<void> {
    (await request(method, path)).flush(errorEnvelope(status, 'Recusado.'), { status, statusText: 'Erro' });
    await settle();
  }

  async function lose(method: string, path: string): Promise<void> {
    (await request(method, path)).error(new ProgressEvent('error'), { status: 0 });
    await settle();
  }

  async function open(path: string): Promise<void> {
    TestBed.inject(Location).go(path);
    fixture = TestBed.createComponent(Shell);
    root = fixture.nativeElement as HTMLElement;
    TestBed.inject(Router).initialNavigation();
    (await request('POST', '/api/auth/refresh')).flush(authEnvelope(USER_A, 'token-a'));
    writes.length = 0;
    await settle();
  }

  async function navigate(path: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(path);
    await settle();
  }

  /** Outra aba encerra a sessão desta conta. */
  async function endElsewhere(reason: 'lost' | 'signed-out'): Promise<void> {
    channel.receive({ type: 'ended', userId: USER_A.id, sentAt: Date.now() + 1, reason });
    await settle();
  }

  async function signInAs(user = USER_A): Promise<void> {
    for (const [name, value] of [
      ['email', user.email],
      ['password', 'uma senha com 15 ou mais'],
    ]) {
      const input = root.querySelector<HTMLInputElement>(`input[name="${name}"]`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    root.querySelector<HTMLButtonElement>('main button[type="submit"]')?.click();
    (await request('POST', '/api/auth/login')).flush(authEnvelope(user, `token-${user.id}`));
    writes.pop();
    await settle();
  }

  const submit = async (): Promise<void> => {
    root.querySelector<HTMLButtonElement>('main form button[type="submit"]')?.click();
    await settle();
  };

  async function fillInvestment(): Promise<void> {
    choose('CDB');
    choose('Uma porcentagem do CDI');
    await settle();
    type('name', 'Reserva');
    type('issuer', 'Banco XYZ');
    type('rate', '110');
    type('issueDate', '2026-01-01');
    type('maturityDate', '2027-01-01');
    type('investedAmount', '8.000,00');
    type('applicationDate', '2026-11-30');
    await settle();
  }

  const investmentValues = (): string[] =>
    ['name', 'issuer', 'rate', 'issueDate', 'maturityDate', 'investedAmount', 'applicationDate'].map(
      (name) => field(name).value,
    );
  const FILLED = ['Reserva', 'Banco XYZ', '110', '2026-01-01', '2027-01-01', '8.000,00', '2026-11-30'];
  const BLANK = ['', '', '', '', '', '', ''];

  async function openEdit(): Promise<void> {
    await open(`/investimentos/${ASSET_ID}/editar`);
    await answer('GET', `/api/Assets/${ASSET_ID}`, ASSET);
  }

  async function openDeposit(path = '/depositos/novo'): Promise<void> {
    await open(path);
    await answer('GET', '/api/Assets', [ASSET]);
  }

  async function fillDeposit(): Promise<void> {
    type('assetId', ASSET_ID);
    type('investedAmount', '1.500,00');
    type('applicationDate', '2026-11-30');
    await settle();
  }

  const depositValues = (): string[] => ['assetId', 'investedAmount', 'applicationDate'].map((n) => field(n).value);

  describe('a volta à mesma conta (T-397)', () => {
    it('no cadastro, devolve o preenchido uma vez, sem enviar nada', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();

      // Act
      await endElsewhere('lost');
      const onSignIn = { url: url(), notices: notices() };
      await signInAs();

      // Assert
      expect(onSignIn).toEqual({
        url: '/entrar?voltar=%2Finvestimentos%2Fnovo',
        notices: [held('Cadastrar investimento')],
      });
      expect(url()).toBe('/investimentos/novo');
      expect(investmentValues()).toEqual(FILLED);
      expect(checked()).toEqual(['Cdb', 'Cdi']);
      expect(notices()).toEqual([RECOVERED]);
      expect(writes).toEqual([]);

      // Act: saindo e voltando à tela, ela está em branco.
      await navigate('/sobre-o-projeto');
      await navigate('/investimentos/novo');

      // Assert
      expect(investmentValues()).toEqual(BLANK);
      expect(notices()).toEqual([]);
    });

    it('na edição, devolve só o que foi mudado, sobre o que a API tem agora', async () => {
      // Arrange
      await openEdit();
      type('name', 'Viagem');
      await settle();

      // Act
      await endElsewhere('lost');
      const onSignIn = notices();
      await signInAs();
      await answer('GET', `/api/Assets/${ASSET_ID}`, { ...ASSET, rate: 112 });

      // Assert
      expect(onSignIn).toEqual([held('Editar investimento')]);
      expect(url()).toBe(`/investimentos/${ASSET_ID}/editar`);
      expect(field('name').value).toBe('Viagem');
      expect(field('rate').value).toBe('112');
      expect(notices()).toEqual([RECOVERED]);
      expect(writes).toEqual([]);
    });

    it('no depósito, devolve o investimento escolhido, o valor e a data', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();

      // Act
      await endElsewhere('lost');
      const onSignIn = notices();
      await signInAs();
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(onSignIn).toEqual([held('Registrar depósito')]);
      expect(url()).toBe('/depositos/novo');
      expect(depositValues()).toEqual([ASSET_ID, '1.500,00', '2026-11-30']);
      expect(notices()).toEqual([RECOVERED]);
      expect(writes).toEqual([]);
    });

    it('uma escrita recusada com 401 volta sem o aviso de conferir', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();
      await submit();
      await refuse('POST', '/api/Positions', 401);

      // Act: a renovação diz que a sessão acabou.
      await refuse('POST', '/api/auth/refresh', 401);
      const onSignIn = notices();
      await signInAs();
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(onSignIn).toEqual([held('Registrar depósito')]);
      expect(notices()).toEqual([RECOVERED]);
      expect(writes.filter((write) => write === 'POST /api/Positions')).toHaveLength(1);
    });

    it('sem nada preenchido, o aviso é só o da sessão', async () => {
      // Arrange
      await open('/investimentos/novo');

      // Act
      await endElsewhere('lost');

      // Assert
      expect(notices()).toEqual([ENDED]);
    });
  });

  describe('o aviso de recuperado sai quando um envio sai de verdade', () => {
    /** Perde a sessão com a tela aberta e volta a ela pela mesma conta. */
    async function loseAndReturn(): Promise<void> {
      await endElsewhere('lost');
      await signInAs();
    }

    const noticeElements = (): Element[] => Array.from(root.querySelectorAll('main rf-notice'));

    /** Sobra só o aviso novo, com o foco nele. */
    function expectOnlyTheErrorNotice(): void {
      expect(noticeElements()).toHaveLength(1);
      expect(notices()[0]).not.toContain('Recuperamos');
      expect(document.activeElement).toBe(noticeElements()[0]?.querySelector('[role="alert"]'));
    }

    const link = (): HTMLAnchorElement | null => root.querySelector<HTMLAnchorElement>('main rf-notice a');

    /** Envia sem resposta, perde a sessão e volta: o aviso recuperado vem com o link. */
    async function leaveUnanswered(method: string, path: string): Promise<void> {
      await submit();
      await request(method, path);
      await loseAndReturn();
    }

    it('no cadastro barrado pela validação, o aviso e o link ficam, e saem com o envio', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();
      await leaveUnanswered('POST', '/api/Assets');
      type('name', '');
      const before = notices();

      // Act
      await submit();
      const afterBlocked = { notices: notices(), link: link() !== null, focus: document.activeElement };
      type('name', 'Reserva');
      await settle();
      await submit();
      await request('POST', '/api/Assets');

      // Assert
      expect(before).toHaveLength(1);
      expect(afterBlocked).toEqual({ notices: before, link: true, focus: field('name') });
      expect(notices()).toEqual([]);
    });

    it('na edição barrada pela validação, o aviso e o link ficam, e saem com o envio', async () => {
      // Arrange
      await openEdit();
      type('name', 'Viagem');
      await leaveUnanswered('PUT', `/api/Assets/${ASSET_ID}`);
      await answer('GET', `/api/Assets/${ASSET_ID}`, ASSET);
      type('name', '');
      const before = notices();

      // Act
      await submit();
      const afterBlocked = { notices: notices(), link: link() !== null, focus: document.activeElement };
      type('name', 'Viagem');
      await settle();
      await submit();
      await request('PUT', `/api/Assets/${ASSET_ID}`);

      // Assert
      expect(before).toHaveLength(1);
      expect(afterBlocked).toEqual({ notices: before, link: true, focus: field('name') });
      expect(notices()).toEqual([]);
    });

    it('no depósito barrado pela validação, o aviso e o link ficam, e saem com o envio', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();
      await leaveUnanswered('POST', '/api/Positions');
      await answer('GET', '/api/Assets', [ASSET]);
      type('investedAmount', '');
      await settle();
      const before = notices();

      // Act
      await submit();
      const afterBlocked = { notices: notices(), link: link() !== null, focus: document.activeElement };
      type('investedAmount', '1.500,00');
      await settle();
      await submit();
      await request('POST', '/api/Positions');

      // Assert
      expect(before).toHaveLength(1);
      expect(afterBlocked).toEqual({ notices: before, link: true, focus: field('investedAmount') });
      expect(notices()).toEqual([]);
    });

    it('no cadastro recusado pela API, fica só o aviso do erro, com o foco', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();
      await loseAndReturn();

      // Act
      await submit();
      await refuse('POST', '/api/Assets', 500);

      // Assert
      expectOnlyTheErrorNotice();
    });

    it('na edição, fica só o aviso do erro, com o foco', async () => {
      // Arrange
      await openEdit();
      type('name', 'Viagem');
      await settle();
      await loseAndReturn();
      await answer('GET', `/api/Assets/${ASSET_ID}`, ASSET);
      const before = notices();

      // Act
      await submit();
      await refuse('PUT', `/api/Assets/${ASSET_ID}`, 500);

      // Assert
      expect(before).toEqual([RECOVERED]);
      expectOnlyTheErrorNotice();
    });

    it('no depósito, fica só o aviso do erro, com o foco', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();
      await loseAndReturn();
      await answer('GET', '/api/Assets', [ASSET]);
      const before = notices();

      // Act
      await submit();
      await refuse('POST', '/api/Positions', 500);

      // Assert
      expect(before).toEqual([RECOVERED]);
      expectOnlyTheErrorNotice();
    });
  });

  describe('o descarte (T-398)', () => {
    it('outra conta cai na Início, sem aviso, e encontra o formulário em branco', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();
      await endElsewhere('lost');

      // Act
      await signInAs(USER_B);
      const home = url();
      const homeText = text(root.querySelector('main'));
      await navigate('/investimentos/novo');

      // Assert
      expect(home).toBe('/inicio');
      expect(homeText).not.toContain('outra conta');
      expect(homeText).not.toContain('preenchido');
      expect(investmentValues()).toEqual(BLANK);
      expect(notices()).toEqual([]);
    });

    it('vencidos os 30 minutos, o aviso troca sozinho, é anunciado, e o formulário volta em branco', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();
      await endElsewhere('lost');
      announced.length = 0;

      // Act
      await vi.advanceTimersByTimeAsync(HALF_HOUR);
      await settle();
      const expired = 'O que você tinha preenchido em Cadastrar investimento foi descartado depois de 30 minutos.';

      // Assert
      expect(notices()).toEqual([expired]);
      expect(announced).toContain(expired);

      // Act
      await signInAs();

      // Assert
      expect(investmentValues()).toEqual(BLANK);
      expect(notices()).toEqual([]);
    });

    it('vencido o prazo sem o temporizador disparar, preencher a entrada mostra o aviso, sem perder o digitado nem o foco (QA-W8-04)', async () => {
      // Arrange: a aba ficou parada, e o relógio pulou 31 minutos sem disparar nada
      await open('/investimentos/novo');
      await fillInvestment();
      await endElsewhere('lost');
      const promised = notices();
      announced.length = 0;
      vi.setSystemTime(Date.now() + HALF_HOUR + 60_000);
      const expired = 'O que você tinha preenchido em Cadastrar investimento foi descartado depois de 30 minutos.';
      const email = root.querySelector<HTMLInputElement>('input[name="email"]') as HTMLInputElement;
      document.body.appendChild(root);

      // Act: quem volta começa a preencher
      email.focus();
      email.value = 'pes';
      email.dispatchEvent(new Event('input', { bubbles: true }));
      await settle();

      // Assert
      expect(promised).toEqual([held('Cadastrar investimento')]);
      expect(notices()).toEqual([expired]);
      expect(announced).toContain(expired);
      expect(email.value).toBe('pes');
      expect(root.querySelector('input[name="email"]')).toBe(email);
      expect(document.activeElement).toBe(email);
      root.remove();
    });

    it('depois de sair nesta aba, nada volta', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();

      // Act
      root.querySelector<HTMLButtonElement>('header button[aria-expanded]')?.click();
      await settle();
      Array.from(root.querySelectorAll<HTMLButtonElement>('header button'))
        .find((button) => text(button) === 'Sair')
        ?.click();
      (await request('POST', '/api/auth/logout')).flush(null, { status: 204, statusText: 'No Content' });
      writes.pop();
      await settle();
      const onSignIn = { url: url(), notices: notices() };
      await signInAs();
      await navigate('/depositos/novo');
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(onSignIn).toEqual({ url: '/entrar', notices: [LEFT] });
      expect(depositValues()).toEqual(['', '', '']);
      expect(notices()).toEqual([]);
      expect(JSON.stringify(TestBed.inject(Location).getState())).not.toContain('1.500');
      expect(url()).not.toContain('1.500');
    });
  });

  describe('o que a tela nova anuncia ao entrar não é apagado junto com o anúncio antigo (QA-W8-03)', () => {
    it('o aviso de que a Início mostra outra conta', async () => {
      // Arrange
      await open('/investimentos');
      announced.length = 0;

      // Act
      channel.receive({ type: 'started', userId: USER_B.id, sentAt: Date.now() + 1 });
      (await request('POST', '/api/auth/refresh')).flush(authEnvelope(USER_B, 'token-b'));
      await settle();

      // Assert: a região é apagada antes, e o aviso novo é a última coisa nela
      expect(announced).toContain('');
      expect(announced.at(-1)).toContain('Você entrou com outra conta em outra aba.');
    });

    it('o "Recuperamos…" do formulário', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();
      await endElsewhere('lost');
      announced.length = 0;

      // Act
      await signInAs();

      // Assert
      expect(announced.at(-1)).toBe(RECOVERED);
    });
  });

  describe('o cadastro que parou no meio (T-399)', () => {
    const DEPOSIT_URL = `/depositos/novo?investimento=${ASSET_ID}`;

    async function saveOnlyTheInvestment(): Promise<void> {
      await open('/investimentos/novo');
      await fillInvestment();
      await submit();
      await answer('POST', '/api/Assets', ASSET, 201);
    }

    it('com o depósito recusado com 401, volta só o depósito daquele investimento', async () => {
      // Arrange
      await saveOnlyTheInvestment();
      await refuse('POST', '/api/Positions', 401);

      // Act
      await refuse('POST', '/api/auth/refresh', 401);
      const onSignIn = { url: url(), notices: notices() };
      await signInAs();
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(onSignIn).toEqual({
        url: `/entrar?voltar=${encodeURIComponent(DEPOSIT_URL)}`,
        notices: [SAVED_HELD],
      });
      expect(url()).toBe(DEPOSIT_URL);
      expect(depositValues()).toEqual([ASSET_ID, '8.000,00', '2026-11-30']);
      expect(notices()).toEqual(['O investimento foi salvo. Falta registrar o depósito.']);
      expect(writes.filter((write) => write === 'POST /api/Assets')).toHaveLength(1);
      expect(writes.filter((write) => write === 'POST /api/Positions')).toHaveLength(1);
    });

    it('com o depósito sem resposta, na tela "Investimento salvo", a volta manda conferir em Depósitos', async () => {
      // Arrange
      await saveOnlyTheInvestment();
      await lose('POST', '/api/Positions');
      expect(text(heading())).toBe('Investimento salvo');

      // Act
      await endElsewhere('lost');
      const onSignIn = notices();
      await signInAs();
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(onSignIn).toEqual([SAVED_HELD_UNANSWERED]);
      expect(url()).toBe(DEPOSIT_URL);
      expect(notices()).toEqual([`${UNANSWERED}confira em Depósitos se ele já aparece antes de registrar de novo.`]);
      expect(depositValues()).toEqual([ASSET_ID, '8.000,00', '2026-11-30']);
    });

    it('com o depósito recusado por outro motivo, a perda da sessão também não traz o cadastro de volta', async () => {
      // Arrange
      await saveOnlyTheInvestment();
      await refuse('POST', '/api/Positions', 409);

      // Act
      await endElsewhere('lost');
      await signInAs();

      // Assert
      expect(url()).toBe(DEPOSIT_URL);
    });

    it('com o investimento excluído em outra aba, a volta é à lista, nunca ao cadastro', async () => {
      // Arrange
      await saveOnlyTheInvestment();
      await refuse('POST', '/api/Positions', 404);

      // Act
      await endElsewhere('lost');
      const onSignIn = notices();
      await signInAs();

      // Assert
      expect(onSignIn).toEqual([ENDED]);
      expect(url()).toBe('/investimentos');
    });
  });

  describe('a sessão encerrada durante uma escrita (T-400)', () => {
    it('no cadastro, manda conferir em Meus investimentos', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();
      await submit();
      await request('POST', '/api/Assets');

      // Act
      await endElsewhere('lost');
      const onSignIn = notices();
      await signInAs();

      // Assert
      expect(onSignIn).toEqual([heldUnanswered('Cadastrar investimento')]);
      expect(notices()).toEqual([
        `${UNANSWERED}confira em Meus investimentos se ele já aparece antes de salvar de novo.`,
      ]);
      expect(writes).toEqual(['POST /api/Assets']);
    });

    it('na edição, manda conferir o investimento', async () => {
      // Arrange
      await openEdit();
      type('name', 'Viagem');
      await submit();
      await request('PUT', `/api/Assets/${ASSET_ID}`);

      // Act
      await endElsewhere('lost');
      const onSignIn = notices();
      await signInAs();
      await answer('GET', `/api/Assets/${ASSET_ID}`, ASSET);

      // Assert
      expect(onSignIn).toEqual([heldUnanswered('Editar investimento')]);
      expect(notices()).toEqual([`${UNANSWERED}confira o investimento antes de salvar de novo.`]);
      expect(field('name').value).toBe('Viagem');
      expect(writes).toEqual([`PUT /api/Assets/${ASSET_ID}`]);
    });

    it('no depósito, manda conferir em Depósitos', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();
      await submit();
      await request('POST', '/api/Positions');

      // Act
      await endElsewhere('lost');
      const onSignIn = notices();
      await signInAs();
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(onSignIn).toEqual([heldUnanswered('Registrar depósito')]);
      expect(notices()).toEqual([`${UNANSWERED}confira em Depósitos se ele já aparece antes de registrar de novo.`]);
      expect(writes).toEqual(['POST /api/Positions']);
    });

    it('entre o investimento salvo e a resposta do depósito, volta só o depósito, para conferir', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();
      await submit();
      await answer('POST', '/api/Assets', ASSET, 201);
      await request('POST', '/api/Positions');

      // Act
      await endElsewhere('lost');
      const onSignIn = notices();
      await signInAs();
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(onSignIn).toEqual([SAVED_HELD_UNANSWERED]);
      expect(url()).toBe(`/depositos/novo?investimento=${ASSET_ID}`);
      expect(notices()).toEqual([`${UNANSWERED}confira em Depósitos se ele já aparece antes de registrar de novo.`]);
    });
  });

  describe('a saída (T-401)', () => {
    it('em outra aba, com o formulário aberto, diz o que foi descartado', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();

      // Act
      await endElsewhere('signed-out');

      // Assert
      expect(url()).toBe('/entrar');
      expect(notices()).toEqual([`${LEFT} O que você tinha preenchido em Cadastrar investimento foi descartado.`]);
      await signInAs();
      await navigate('/investimentos/novo');
      expect(investmentValues()).toEqual(BLANK);
    });

    it('em outra aba, com um envio sem resposta, manda conferir antes de repetir', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();
      await submit();
      await request('POST', '/api/Positions');

      // Act
      await endElsewhere('signed-out');

      // Assert
      expect(notices()).toEqual([
        `${LEFT} Não sabemos se o que você enviou em Registrar depósito foi salvo. Confira em Depósitos antes de registrar de novo.`,
      ]);
    });

    it('nesta aba, com um envio sem resposta, também manda conferir', async () => {
      // Arrange
      await openEdit();
      type('name', 'Viagem');
      await submit();
      await lose('PUT', `/api/Assets/${ASSET_ID}`);

      // Act
      root.querySelector<HTMLButtonElement>('header button[aria-expanded]')?.click();
      await settle();
      Array.from(root.querySelectorAll<HTMLButtonElement>('header button'))
        .find((button) => text(button) === 'Sair')
        ?.click();
      (await request('POST', '/api/auth/logout')).flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      // Assert
      expect(notices()).toEqual([
        `${LEFT} Não sabemos se o que você enviou em Editar investimento foi salvo. Confira o investimento antes de salvar de novo.`,
      ]);
    });
  });

  describe('os avisos de fim (T-402 e T-404)', () => {
    it('numa aba que nunca esteve dentro, a tela de entrada não diz que a sessão terminou', async () => {
      // Arrange
      TestBed.inject(Location).go('/inicio');
      fixture = TestBed.createComponent(Shell);
      root = fixture.nativeElement as HTMLElement;
      TestBed.inject(Router).initialNavigation();

      // Act
      await refuse('POST', '/api/auth/refresh', 401);

      // Assert
      expect(url()).toBe('/entrar?voltar=%2Finicio');
      expect(notices()).toEqual([]);
    });

    it.each([
      ['lost', ENDED],
      ['signed-out', LEFT],
    ] as const)('no fim "%s", o aviso é anunciado e o foco fica no título', async (reason, expected) => {
      // Arrange
      await open('/investimentos/novo');
      announced.length = 0;

      // Act
      await endElsewhere(reason);

      // Assert
      expect(notices()).toEqual([expected]);
      expect(announced).toContain(expected);
      expect(document.activeElement).toBe(heading());
      expect(text(heading())).toBe('Entre na sua conta');
    });
  });

  describe('a entrada, com o investimento do cadastro já salvo (T-431)', () => {
    const DEPOSIT_URL = `/depositos/novo?investimento=${ASSET_ID}`;

    /** O investimento é salvo e o depósito é recusado (409) ou fica sem resposta. */
    async function stopHalfway(deposit: 'recusado' | 'sem resposta'): Promise<void> {
      await open('/investimentos/novo');
      await fillInvestment();
      await submit();
      await answer('POST', '/api/Assets', ASSET, 201);
      if (deposit === 'recusado') await refuse('POST', '/api/Positions', 409);
      else await lose('POST', '/api/Positions');
    }

    async function signOutHere(): Promise<void> {
      root.querySelector<HTMLButtonElement>('header button[aria-expanded]')?.click();
      await settle();
      Array.from(root.querySelectorAll<HTMLButtonElement>('header button'))
        .find((button) => text(button) === 'Sair')
        ?.click();
      (await request('POST', '/api/auth/logout')).flush(null, { status: 204, statusText: 'No Content' });
      await settle();
    }

    it.each([
      ['recusado', SAVED_EXPIRED],
      ['sem resposta', SAVED_EXPIRED_UNANSWERED],
    ] as const)('vencido o prazo, com o depósito %s, o aviso troca e é anunciado', async (deposit, expected) => {
      // Arrange
      await stopHalfway(deposit);
      await endElsewhere('lost');
      announced.length = 0;

      // Act
      await vi.advanceTimersByTimeAsync(HALF_HOUR);
      await settle();

      // Assert
      expect(notices()).toEqual([expected]);
      expect(announced).toContain(expected);
    });

    it.each([
      ['recusado', SAVED_LEFT],
      ['sem resposta', SAVED_LEFT_UNANSWERED],
    ] as const)('ao sair nesta aba, com o depósito %s, diz que o investimento foi salvo', async (deposit, expected) => {
      // Arrange
      await stopHalfway(deposit);

      // Act
      await signOutHere();

      // Assert
      expect(url()).toBe('/entrar');
      expect(notices()).toEqual([expected]);
      expect(announced).toContain(expected);
    });

    it.each([
      ['recusado', SAVED_LEFT],
      ['sem resposta', SAVED_LEFT_UNANSWERED],
    ] as const)('na saída em outra aba, com o depósito %s', async (deposit, expected) => {
      // Arrange
      await stopHalfway(deposit);

      // Act
      await endElsewhere('signed-out');

      // Assert
      expect(notices()).toEqual([expected]);
    });

    it.each([
      ['recusado', SAVED_LEFT],
      ['sem resposta', SAVED_LEFT_UNANSWERED],
    ] as const)('a sessão termina e depois há saída em outra aba (depósito %s)', async (deposit, expected) => {
      // Arrange
      await stopHalfway(deposit);
      await endElsewhere('lost');

      // Act
      await endElsewhere('signed-out');

      // Assert
      expect(notices()).toEqual([expected]);
    });

    it.each([
      ['recusado', SAVED_HELD],
      ['sem resposta', SAVED_HELD_UNANSWERED],
    ] as const)('numa segunda perda, já no depósito recuperado (%s), diz o mesmo', async (deposit, expected) => {
      // Arrange
      await stopHalfway(deposit);
      await endElsewhere('lost');
      await signInAs();
      await answer('GET', '/api/Assets', [ASSET]);
      const onDeposit = url();

      // Act
      await endElsewhere('lost');

      // Assert
      expect(onDeposit).toBe(DEPOSIT_URL);
      expect(notices()).toEqual([expected]);
    });

    it('na troca de conta, o aviso da Início continua como era', async () => {
      // Arrange
      await stopHalfway('recusado');

      // Act
      channel.receive({ type: 'started', userId: USER_B.id, sentAt: Date.now() + 1 });
      (await request('POST', '/api/auth/refresh')).flush(authEnvelope(USER_B, 'token-b'));
      writes.pop();
      await settle();

      // Assert
      expect(notices()[0]).toBe(
        `Você entrou com outra conta em outra aba. Esta aba agora mostra a conta ${USER_B.email}. O que você tinha preenchido em Registrar depósito, na outra conta, foi descartado.`,
      );
    });
  });

  describe('o link do aviso recuperado, com um envio sem resposta (T-432)', () => {
    const link = (): HTMLAnchorElement | null => root.querySelector<HTMLAnchorElement>('main rf-notice a');
    const linkData = () => ({
      label: text(link()),
      href: link()?.getAttribute('href'),
      target: link()?.getAttribute('target'),
      rel: link()?.getAttribute('rel'),
      outsideTheMessage: link()?.closest('.rf-notice__action') !== null,
    });
    const opening = (label: string, href: string) => ({
      label,
      href,
      target: '_blank',
      rel: 'noopener',
      outsideTheMessage: true,
    });

    async function loseAndReturn(): Promise<void> {
      await endElsewhere('lost');
      announced.length = 0;
      await signInAs();
    }

    it('no cadastro, abre Meus investimentos, e o aviso é anunciado sem o texto do link', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();
      await submit();
      await request('POST', '/api/Assets');
      const message = `${UNANSWERED}confira em Meus investimentos se ele já aparece antes de salvar de novo.`;

      // Act
      await loseAndReturn();

      // Assert
      expect(linkData()).toEqual(opening('Abrir Meus investimentos em outra aba', '/investimentos'));
      expect(announced).toContain(message);
      expect(investmentValues()).toEqual(FILLED);
    });

    it('na edição, abre o investimento editado', async () => {
      // Arrange
      await openEdit();
      type('name', 'Viagem');
      await submit();
      await request('PUT', `/api/Assets/${ASSET_ID}`);

      // Act
      await loseAndReturn();
      await answer('GET', `/api/Assets/${ASSET_ID}`, ASSET);

      // Assert
      expect(linkData()).toEqual(opening('Abrir o investimento em outra aba', `/investimentos/${ASSET_ID}`));
    });

    it('no depósito, abre Depósitos', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();
      await submit();
      await request('POST', '/api/Positions');

      // Act
      await loseAndReturn();
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(linkData()).toEqual(opening('Abrir Depósitos em outra aba', '/depositos'));
    });

    it('no depósito do cadastro que parou no meio, sem resposta, abre Depósitos', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();
      await submit();
      await answer('POST', '/api/Assets', ASSET, 201);
      await lose('POST', '/api/Positions');

      // Act
      await loseAndReturn();
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(linkData()).toEqual(opening('Abrir Depósitos em outra aba', '/depositos'));
    });

    it('sem envio pendente, o aviso não tem link', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();

      // Act
      await loseAndReturn();
      await answer('GET', '/api/Assets', [ASSET]);

      // Assert
      expect(notices()).toEqual([RECOVERED]);
      expect(link()).toBeNull();
    });
  });

  describe('a conta que mudou em outra aba', () => {
    const SWITCHED = `Você entrou com outra conta em outra aba. Esta aba agora mostra a conta ${USER_B.email}.`;

    async function switchTo(): Promise<void> {
      channel.receive({ type: 'started', userId: USER_B.id, sentAt: Date.now() + 1 });
      (await request('POST', '/api/auth/refresh')).flush(authEnvelope(USER_B, 'token-b'));
      writes.pop();
      await settle();
    }

    it('com formulário preenchido, a Início diz o que foi descartado, e nada volta', async () => {
      // Arrange
      await open('/investimentos/novo');
      await fillInvestment();

      // Act
      await switchTo();
      const home = { url: url(), notice: notices()[0] };
      await navigate('/investimentos/novo');

      // Assert
      expect(home).toEqual({
        url: '/inicio',
        notice: `${SWITCHED} O que você tinha preenchido em Cadastrar investimento, na outra conta, foi descartado.`,
      });
      expect(investmentValues()).toEqual(BLANK);
    });

    it('com um envio sem resposta, diz que não sabe se foi salvo', async () => {
      // Arrange
      await openDeposit();
      await fillDeposit();
      await submit();
      await request('POST', '/api/Positions');

      // Act
      await switchTo();

      // Assert
      expect(notices()[0]).toBe(
        `${SWITCHED} Não sabemos se o que você enviou em Registrar depósito, na outra conta, foi salvo.`,
      );
    });

    it('sem nada preenchido, só diz que a conta mudou', async () => {
      // Arrange
      await open('/investimentos/novo');

      // Act
      await switchTo();

      // Assert
      expect(notices()[0]).toBe(SWITCHED);
    });
  });
});
