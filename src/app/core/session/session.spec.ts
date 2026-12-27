import { TestBed } from '@angular/core/testing';
import { successEnvelope } from '../http/testing/envelopes';
import { Session } from './session';
import type { SessionMessage } from './session-channel';
import { authEnvelope, USER_A, USER_B } from './testing/session-fakes';
import { LOGIN_URL, LOGOUT_URL, REFRESH_URL, REGISTER_URL, setUpSession, track } from './testing/session-harness';

const NOW = 1_000_000;
const CREDENTIALS = { email: USER_A.email, password: 'uma senha com 15 ou mais' };
const WRONG_PASSWORD_MESSAGE =
  'E-mail ou senha incorretos. Depois de várias tentativas seguidas, a entrada fica bloqueada por alguns minutos.';

describe('Session', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  function setUp(options?: Parameters<typeof setUpSession>[1]) {
    return setUpSession(advance, options);
  }

  describe('retomada', () => {
    it('começa conferindo, sem conta, e entra quando a renovação responde 200', async () => {
      // Arrange
      const { session, answerRefresh } = setUp();
      expect(session.status()).toBe('resuming');

      // Act
      const resumed = track(session.resume());
      await answerRefresh(USER_A, 'token-a-1');

      // Assert
      expect(resumed.settled).toBe(true);
      expect(session.status()).toBe('active');
      expect(session.user()).toEqual(USER_A);
    });

    it('não renova de novo quando já se sabe quem é', async () => {
      // Arrange
      const { session, enter, settle, httpMock } = setUp();
      await enter();

      // Act
      await session.resume();
      await settle();

      // Assert
      httpMock.expectNone(REFRESH_URL);
    });

    it('fica sem poder confirmar quando a renovação falha, e a nova tentativa volta a conferir', async () => {
      // Arrange
      const { session, expectRequest, fail, answerRefresh, settle } = setUp();
      void session.resume();
      fail(await expectRequest(REFRESH_URL), 500);
      await settle();
      expect(session.status()).toBe('unavailable');

      // Act
      void session.renew();
      expect(session.status()).toBe('resuming');
      await answerRefresh();

      // Assert
      expect(session.status()).toBe('active');
    });

    it('trata como falha passageira um 200 sem a conta no corpo', async () => {
      // Arrange
      const { session, expectRequest, settle } = setUp();
      const outcome = track(session.renew());

      // Act
      (await expectRequest(REFRESH_URL)).flush(successEnvelope({ accessToken: 'token-a-1' }));
      await settle();

      // Assert
      expect(outcome.value).toBe('failed');
      expect(session.status()).toBe('unavailable');
    });

    it('sem Web Locks não envia nada, dá a pessoa como fora e diz que não há suporte', async () => {
      // Arrange
      const { session, httpMock, settle } = setUp({ withoutLocks: true });

      // Act
      void session.resume();
      const entry = track(session.signIn(CREDENTIALS));
      await settle();

      // Assert
      expect(session.supported).toBe(false);
      expect(session.status()).toBe('signed-out');
      expect(entry.value).toEqual({ kind: 'not-sent' });
      httpMock.verify();
    });
  });

  describe('409 na renovação', () => {
    const CONFLICT = 'Sua sessão acabou de ser renovada em outra aba. Tente de novo.';

    it('T-359 repete depois de 500 ms e fica dentro quando a segunda responde 200', async () => {
      // Arrange
      const { session, httpMock, expectRequest, fail, answerRefresh } = setUp();
      void session.resume();
      fail(await expectRequest(REFRESH_URL), 409, CONFLICT);

      // Act
      await advance(499);
      httpMock.expectNone(REFRESH_URL);
      await advance(1);
      await answerRefresh();

      // Assert
      expect(session.status()).toBe('active');
    });

    it('T-359 espera 500, 1000, 1500 e 2000 ms, mais a parte aleatória de até 250 ms', async () => {
      // Arrange
      const { session, httpMock, clock, expectRequest, fail } = setUp();
      clock.randomValue = 0.9999;
      void session.renew();
      let request = await expectRequest(REFRESH_URL);

      for (const base of [500, 1000, 1500, 2000]) {
        // Act
        fail(request, 409, CONFLICT);
        await advance(base + 248);
        httpMock.expectNone(REFRESH_URL);
        await advance(1);

        // Assert
        request = httpMock.expectOne(REFRESH_URL);
      }
    });

    it('T-359 com respostas lentas, nenhuma tentativa começa depois de 8 s do primeiro envio', async () => {
      // Arrange
      const { session, httpMock, expectRequest, fail } = setUp();
      const outcome = track(session.renew());
      fail(await expectAfter(3000), 409, CONFLICT); // 1ª: sai em 0 s e responde em 3 s
      await advance(500);
      fail(await expectAfter(3000), 409, CONFLICT); // 2ª: sai em 3,5 s e responde em 6,5 s
      await advance(1000);
      fail(await expectAfter(3000), 409, CONFLICT); // 3ª: sai em 7,5 s e responde em 10,5 s

      // Act
      await advance(4000);

      // Assert
      httpMock.expectNone(REFRESH_URL);
      expect(outcome.value).toBe('failed');

      async function expectAfter(ms: number) {
        const request = await expectRequest(REFRESH_URL);
        await advance(ms);
        return request;
      }
    });

    it.each([
      { firstResponseAt: 7500, attempts: 1 },
      { firstResponseAt: 7501, attempts: 0 },
    ])(
      'T-359 com a resposta em $firstResponseAt ms, sai mais $attempts tentativa',
      async ({ firstResponseAt, attempts }) => {
        // Arrange
        const { session, httpMock, expectRequest, fail } = setUp();
        void session.renew();
        const first = await expectRequest(REFRESH_URL);
        await advance(firstResponseAt);

        // Act
        fail(first, 409, CONFLICT);
        await advance(500);

        // Assert
        expect(httpMock.match(REFRESH_URL)).toHaveLength(attempts);
      },
    );

    it('T-359 conta o tempo do relógio, e não a soma das esperas', async () => {
      // Arrange
      const { session, httpMock, clock, expectRequest, fail } = setUp();
      const outcome = track(session.renew());
      fail(await expectRequest(REFRESH_URL), 409, CONFLICT);

      // Act: o timer de uma aba em segundo plano só dispara um minuto depois
      clock.skew = 60_000;
      await advance(500);

      // Assert
      httpMock.expectNone(REFRESH_URL);
      expect(outcome.value).toBe('failed');
    });

    it('T-360 cinco 409 são falha passageira, e a sessão continua ativa', async () => {
      // Arrange
      const { session, httpMock, ends, enter, expectRequest, fail, settle } = setUp();
      await enter();
      const outcome = track(session.renew());
      fail(await expectRequest(REFRESH_URL), 409, CONFLICT);
      for (const delay of [500, 1000, 1500, 2000]) {
        await advance(delay);
        fail(httpMock.expectOne(REFRESH_URL), 409, CONFLICT);
      }

      // Act
      await settle();
      await advance(20_000);

      // Assert
      httpMock.expectNone(REFRESH_URL);
      expect(outcome.value).toBe('failed');
      expect(session.status()).toBe('active');
      expect(ends).toEqual([]);
    });
  });

  describe('falhas passageiras da renovação', () => {
    it.each([500, 502, 503, 504, 403, 429])(
      'T-361 com %i sai um pedido só e a sessão continua ativa',
      async (status) => {
        // Arrange
        const { session, httpMock, ends, enter, expectRequest, fail } = setUp();
        await enter();
        const outcome = track(session.renew());

        // Act
        fail(await expectRequest(REFRESH_URL), status);
        await advance(30_000);

        // Assert
        httpMock.expectNone(REFRESH_URL);
        expect(outcome.value).toBe('failed');
        expect(session.status()).toBe('active');
        expect(session.user()).toEqual(USER_A);
        expect(ends).toEqual([]);
      },
    );

    it('T-361 sem resposta de rede sai um pedido só e a sessão continua ativa', async () => {
      // Arrange
      const { session, httpMock, enter, expectRequest } = setUp();
      await enter();
      const outcome = track(session.renew());

      // Act
      (await expectRequest(REFRESH_URL)).error(new ProgressEvent('error'));
      await advance(30_000);

      // Assert
      httpMock.expectNone(REFRESH_URL);
      expect(outcome.value).toBe('failed');
      expect(session.status()).toBe('active');
    });

    it('T-361 depois de um 429 só renova de novo quando o Retry-After passa', async () => {
      // Arrange
      const { session, httpMock, enter, expectRequest, fail, answerRefresh, settle } = setUp();
      await enter();
      void session.renew();
      fail(await expectRequest(REFRESH_URL), 429, 'Muitos pedidos.', { 'Retry-After': '42' });
      await settle();

      // Act
      await advance(41_999);
      const early = track(session.renew());
      await settle();
      httpMock.expectNone(REFRESH_URL);
      await advance(1);
      const late = track(session.renew());
      await answerRefresh();

      // Assert
      expect(early.value).toBe('failed');
      expect(late.value).toBe('renewed');
    });
  });

  describe('401 da renovação', () => {
    it('T-362 encerra a sessão, avisa as outras abas e diz que ela se perdeu', async () => {
      // Arrange
      const { session, channel, ends, enter, expectRequest, fail, settle } = setUp();
      await enter();
      const generation = session.generation();
      const outcome = track(session.renew());

      // Act
      fail(await expectRequest(REFRESH_URL), 401, 'Sua sessão terminou. Entre de novo.');
      await settle();

      // Assert
      expect(outcome.value).toBe('ended');
      expect(session.status()).toBe('signed-out');
      expect(session.user()).toBeNull();
      expect(session.generation()).toBe(generation + 1);
      expect(ends).toEqual([{ reason: 'lost', elsewhere: false, keepForm: true, userId: USER_A.id, write: null }]);
      expect(channel.sent).toEqual([{ type: 'ended', userId: USER_A.id, sentAt: NOW, reason: 'lost' }]);
    });

    it('T-362 numa aba que nunca esteve dentro, não avisa ninguém', async () => {
      // Arrange
      const { session, channel, ends, expectRequest, fail, settle } = setUp();
      void session.resume();

      // Act
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      expect(session.status()).toBe('signed-out');
      expect(session.generation()).toBe(0);
      expect(ends).toEqual([]);
      expect(channel.sent).toEqual([]);
    });

    it('depois de voltar do histórico, encerra sem guardar o formulário, mesmo após uma falha passageira', async () => {
      // Arrange
      const { session, ends, enter, expectRequest, fail, settle } = setUp();
      await enter();
      const first = track(session.renewAfterRestore());
      fail(await expectRequest(REFRESH_URL), 502);
      await settle();
      expect(first.value).toBe('failed');

      // Act
      void session.renewAfterRestore();
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      expect(ends).toMatchObject([{ reason: 'lost', keepForm: false }]);
    });

    it('depois de uma volta do histórico que deu certo, uma perda posterior volta a guardar o formulário', async () => {
      // Arrange
      const { session, ends, enter, expectRequest, answerRefresh, fail, settle } = setUp();
      await enter();
      void session.renewAfterRestore();
      await answerRefresh();

      // Act
      void session.renew();
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      expect(ends).toMatchObject([{ reason: 'lost', keepForm: true }]);
    });
  });

  describe('resposta que demora', () => {
    it('T-363 a tela desiste em 15 s sem abortar o pedido, e a resposta tardia vale', async () => {
      // Arrange
      const { session, expectRequest, settle } = setUp();
      const outcome = track(session.renew());
      const request = await expectRequest(REFRESH_URL);
      await advance(14_999);
      expect(outcome.settled).toBe(false);

      // Act
      await advance(1);
      expect(outcome.value).toBe('failed');
      expect(session.status()).toBe('unavailable');
      await advance(30_000);
      expect(request.cancelled).toBe(false);
      request.flush(authEnvelope(USER_A, 'token-a-1'));
      await settle();

      // Assert
      expect(session.status()).toBe('active');
    });

    it('T-363 a trava só é solta quando o pedido termina', async () => {
      // Arrange
      const { session, httpMock, expectRequest, settle } = setUp();
      void session.renew();
      const request = await expectRequest(REFRESH_URL);
      await advance(15_000);

      // Act
      void session.signIn(CREDENTIALS);
      await settle();
      httpMock.expectNone(LOGIN_URL);
      request.flush(authEnvelope(USER_A, 'token-a-1'));

      // Assert
      await expectRequest(LOGIN_URL);
    });

    it('T-363 a saída sem resposta fica sem confirmação, e o 204 tardio encerra', async () => {
      // Arrange
      const { session, ends, enter, expectRequest, settle } = setUp();
      await enter();
      const outcome = track(session.signOut());
      const request = await expectRequest(LOGOUT_URL);

      // Act
      await advance(15_000);
      expect(outcome.value).toBe('unconfirmed');
      expect(session.status()).toBe('active');
      expect(request.cancelled).toBe(false);
      request.flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      // Assert
      expect(session.status()).toBe('signed-out');
      expect(ends).toMatchObject([{ reason: 'signed-out' }]);
    });

    it('entrar espera a resposta, por mais que demore', async () => {
      // Arrange
      const { session, expectRequest, settle } = setUp();
      const outcome = track(session.signIn(CREDENTIALS));
      const request = await expectRequest(LOGIN_URL);

      // Act
      await advance(40_000);
      expect(outcome.settled).toBe(false);
      request.flush(authEnvelope(USER_A, 'token-a-1'));
      await settle();

      // Assert
      expect(outcome.value).toEqual({ kind: 'entered' });
    });
  });

  describe('trava', () => {
    it('T-364 entrar, criar conta, renovar e sair pedem a mesma trava exclusiva', async () => {
      // Arrange
      const { session, locks, expectRequest, fail, settle } = setUp();
      const operations = [
        { url: LOGIN_URL, run: () => session.signIn(CREDENTIALS) },
        { url: REGISTER_URL, run: () => session.register(CREDENTIALS) },
        { url: REFRESH_URL, run: () => session.renew() },
        { url: LOGOUT_URL, run: () => session.signOut() },
      ];

      // Act
      for (const { url, run } of operations) {
        void run();
        fail(await expectRequest(url), 500);
        await settle();
      }

      // Assert
      expect(locks.requests).toEqual(Array(4).fill({ name: 'rende-sessao', mode: 'exclusive' }));
    });

    it('T-364 quem espera a trava por 15 s desiste sem ter enviado nada', async () => {
      // Arrange
      const { session, locks, httpMock, settle } = setUp();
      const release = locks.holdElsewhere();
      const renewal = track(session.renew());
      const signIn = track(session.signIn(CREDENTIALS));
      const register = track(session.register(CREDENTIALS));
      const signOut = track(session.signOut());
      await advance(14_999);
      expect([renewal, signIn, register, signOut].map(({ settled }) => settled)).toEqual([false, false, false, false]);

      // Act
      await advance(1);
      release();
      await settle();

      // Assert
      httpMock.verify();
      expect(renewal.value).toBe('failed');
      expect(signIn.value).toEqual({ kind: 'not-sent' });
      expect(register.value).toEqual({ kind: 'not-sent' });
      expect(signOut.value).toBe('unconfirmed');
    });

    it('T-364 pedidos simultâneos de renovação na mesma aba dividem um só', async () => {
      // Arrange
      const { session, locks, answerRefresh } = setUp();
      const first = track(session.renew());
      const second = track(session.renew());

      // Act
      await answerRefresh();

      // Assert
      expect(locks.requests).toHaveLength(1);
      expect([first.value, second.value]).toEqual(['renewed', 'renewed']);
    });
  });

  describe('transporte', () => {
    it('T-365 renovar e sair vão com keepalive', async () => {
      // Arrange
      const { session, expectRequest, answerRefresh } = setUp();
      void session.renew();
      const refresh = await answerRefresh();

      // Act
      void session.signOut();
      const logout = await expectRequest(LOGOUT_URL);

      // Assert
      expect(refresh.request.keepalive).toBe(true);
      expect(logout.request.keepalive).toBe(true);
    });

    it.each([
      { name: 'entrar', url: LOGIN_URL, run: (session: Session) => session.signIn(CREDENTIALS) },
      { name: 'criar conta', url: REGISTER_URL, run: (session: Session) => session.register(CREDENTIALS) },
      { name: 'renovar', url: REFRESH_URL, run: (session: Session) => session.renew() },
      { name: 'sair', url: LOGOUT_URL, run: (session: Session) => session.signOut() },
    ])('T-365 $name não passa pelo prazo nem pela repetição de rede', async ({ url, run }) => {
      // Arrange
      const { session, httpMock, expectRequest } = setUp();
      void run(session);
      const request = await expectRequest(url);

      // Act
      await advance(20_000);
      expect(request.cancelled).toBe(false);
      request.flush('proxy', { status: 503, statusText: 'Service Unavailable' });
      await advance(20_000);

      // Assert
      httpMock.expectNone(url);
    });
  });

  describe('entrar e criar conta', () => {
    it.each([
      { name: 'entrar', url: LOGIN_URL, status: 200, run: (session: Session) => session.signIn(CREDENTIALS) },
      { name: 'criar conta', url: REGISTER_URL, status: 201, run: (session: Session) => session.register(CREDENTIALS) },
    ])('$name leva o e-mail e a senha, entra e avisa as outras abas', async ({ url, status, run }) => {
      // Arrange
      const { session, channel, locks, expectRequest, settle } = setUp();
      const heldWhenSent: boolean[] = [];
      const post = channel.post.bind(channel);
      channel.post = (message: SessionMessage) => {
        heldWhenSent.push(locks.busy);
        post(message);
      };
      const outcome = track(run(session));
      const request = await expectRequest(url);

      // Act
      request.flush(authEnvelope(USER_A, 'token-a-1', status), { status, statusText: 'OK' });
      await settle();

      // Assert
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual(CREDENTIALS);
      expect(outcome.value).toEqual({ kind: 'entered' });
      expect(session.status()).toBe('active');
      expect(session.user()).toEqual(USER_A);
      expect(channel.sent).toEqual([{ type: 'started', userId: USER_A.id, sentAt: NOW }]);
      expect(heldWhenSent).toEqual([true]);
    });

    it('entrega o erro do serviço, sem entrar nem avisar', async () => {
      // Arrange
      const { session, channel, expectRequest, fail, settle } = setUp();
      const outcome = track(session.signIn(CREDENTIALS));

      // Act
      fail(await expectRequest(LOGIN_URL), 401, WRONG_PASSWORD_MESSAGE);
      await settle();

      // Assert
      expect(outcome.value).toMatchObject({ kind: 'failed', error: { status: 401, message: WRONG_PASSWORD_MESSAGE } });
      expect(session.status()).toBe('resuming');
      expect(channel.sent).toEqual([]);
    });
  });

  describe('sair', () => {
    it('com 204 encerra, esquece a conta e avisa as outras abas', async () => {
      // Arrange
      const { session, channel, ends, enter, expectRequest, settle } = setUp();
      await enter();
      const outcome = track(session.signOut());

      // Act
      (await expectRequest(LOGOUT_URL)).flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      // Assert
      expect(outcome.value).toBe('signed-out');
      expect(session.status()).toBe('signed-out');
      expect(ends).toEqual([
        { reason: 'signed-out', elsewhere: false, keepForm: false, userId: USER_A.id, write: null },
      ]);
      expect(channel.sent).toEqual([{ type: 'ended', userId: USER_A.id, sentAt: NOW, reason: 'signed-out' }]);
    });

    it.each([
      { status: 429, expected: 'rate-limited' },
      { status: 500, expected: 'unconfirmed' },
      { status: 403, expected: 'unconfirmed' },
      { status: 401, expected: 'unconfirmed' },
    ])('com $status a pessoa continua dentro', async ({ status, expected }) => {
      // Arrange
      const { session, channel, ends, enter, expectRequest, fail, settle } = setUp();
      await enter();
      const outcome = track(session.signOut());

      // Act
      fail(await expectRequest(LOGOUT_URL), status);
      await settle();

      // Assert
      expect(outcome.value).toBe(expected);
      expect(session.status()).toBe('active');
      expect(ends).toEqual([]);
      expect(channel.sent).toEqual([]);
    });
  });

  it('T-367 uma renovação que volta com outro user.id troca de conta e não avisa ninguém', async () => {
    // Arrange
    const { session, channel, ends, enter, answerRefresh } = setUp();
    await enter(USER_A);
    const generation = session.generation();
    const outcome = track(session.renew());

    // Act
    await answerRefresh(USER_B, 'token-b-1');

    // Assert
    expect(outcome.value).toBe('renewed');
    expect(session.status()).toBe('active');
    expect(session.user()).toEqual(USER_B);
    expect(session.generation()).toBe(generation + 1);
    expect(ends).toEqual([{ reason: 'switched', elsewhere: true, keepForm: false, userId: USER_A.id, write: null }]);
    expect(channel.sent).toEqual([]);
  });

  describe('T-368 entre abas', () => {
    const started = (userId: string, sentAt = NOW + 1): SessionMessage => ({ type: 'started', userId, sentAt });
    const ended = (userId: string, reason: 'signed-out' | 'lost', sentAt = NOW + 1): SessionMessage => ({
      type: 'ended',
      userId,
      sentAt,
      reason,
    });

    it('dentro, com a mesma conta, um started não muda nada', async () => {
      // Arrange
      const { session, channel, ends, httpMock, enter, settle } = setUp();
      await enter(USER_A);

      // Act
      channel.receive(started(USER_A.id));
      await settle();

      // Assert
      httpMock.verify();
      expect(session.status()).toBe('active');
      expect(ends).toEqual([]);
    });

    it.each([
      { reason: 'lost', keepForm: true },
      { reason: 'signed-out', keepForm: false },
    ] as const)(
      'dentro, com a mesma conta, um ended $reason encerra com o mesmo motivo e não é repetido',
      async ({ reason, keepForm }) => {
        // Arrange
        const { session, channel, ends, enter } = setUp();
        await enter(USER_A);

        // Act
        channel.receive(ended(USER_A.id, reason));

        // Assert
        expect(session.status()).toBe('signed-out');
        expect(session.user()).toBeNull();
        expect(ends).toEqual([{ reason, elsewhere: true, keepForm, userId: USER_A.id, write: null }]);
        expect(channel.sent).toEqual([]);
      },
    );

    it('dentro, ignora um ended anterior ao começo da sessão dela, mesmo depois de renovar', async () => {
      // Arrange
      const { session, channel, ends, enter, answerRefresh } = setUp();
      await enter(USER_A);
      await advance(1000);
      void session.renew();
      await answerRefresh(USER_A);

      // Act
      channel.receive(ended(USER_A.id, 'signed-out', NOW - 1));
      expect(session.status()).toBe('active');
      channel.receive(ended(USER_A.id, 'signed-out', NOW + 500));

      // Assert
      expect(session.status()).toBe('signed-out');
      expect(ends).toHaveLength(1);
    });

    it('dentro, com outra conta, um started limpa tudo antes de renovar e abre a conta nova', async () => {
      // Arrange
      const { session, channel, ends, enter, answerRefresh } = setUp();
      await enter(USER_A);

      // Act
      channel.receive(started(USER_B.id));
      expect(session.user()).toBeNull();
      expect(session.status()).toBe('resuming');
      expect(ends).toEqual([{ reason: 'switched', elsewhere: true, keepForm: false, userId: USER_A.id, write: null }]);
      await answerRefresh(USER_B, 'token-b-1');

      // Assert
      expect(session.status()).toBe('active');
      expect(session.user()).toEqual(USER_B);
      expect(ends).toHaveLength(1);
      expect(channel.sent).toEqual([]);
    });

    it('dentro, com outra conta, se a renovação falha fica sem poder confirmar e sem conta', async () => {
      // Arrange
      const { session, channel, enter, expectRequest, fail, settle } = setUp();
      await enter(USER_A);
      channel.receive(started(USER_B.id));

      // Act
      fail(await expectRequest(REFRESH_URL), 429);
      await settle();

      // Assert
      expect(session.status()).toBe('unavailable');
      expect(session.user()).toBeNull();
    });

    it('dentro, um ended de outra conta é ignorado', async () => {
      // Arrange
      const { session, channel, ends, enter } = setUp();
      await enter(USER_A);

      // Act
      channel.receive(ended(USER_B.id, 'signed-out'));

      // Assert
      expect(session.status()).toBe('active');
      expect(ends).toEqual([]);
    });

    async function setUpSignedOut() {
      const context = setUp();
      void context.session.resume();
      context.fail(await context.expectRequest(REFRESH_URL), 401);
      await context.settle();
      return context;
    }

    it('fora, um started retoma a sessão e entra, sem repetir o aviso', async () => {
      // Arrange
      const { session, channel, answerRefresh } = await setUpSignedOut();

      // Act
      channel.receive(started(USER_A.id));
      await answerRefresh(USER_A);

      // Assert
      expect(session.status()).toBe('active');
      expect(session.signedInElsewhere()).toBe(false);
      expect(channel.sent).toEqual([]);
    });

    it('fora, com algo digitado, um started só avisa que já houve a entrada', async () => {
      // Arrange
      const { session, channel, httpMock, settle, answerRefresh } = await setUpSignedOut();
      const release = session.holdEntryWhile(() => true);

      // Act
      channel.receive(started(USER_A.id));
      await settle();

      // Assert
      httpMock.verify();
      expect(session.status()).toBe('signed-out');
      expect(session.signedInElsewhere()).toBe(true);
      void session.renew();
      await answerRefresh(USER_A);
      expect(session.signedInElsewhere()).toBe(false);
      release();
    });

    it('fora, um ended não muda nada', async () => {
      // Arrange
      const { session, channel, ends, httpMock, settle } = await setUpSignedOut();

      // Act
      channel.receive(ended(USER_A.id, 'signed-out'));
      await settle();

      // Assert
      httpMock.verify();
      expect(session.status()).toBe('signed-out');
      expect(ends).toEqual([]);
    });

    it('conferindo, started e ended não mudam nada', async () => {
      // Arrange
      const { session, channel, ends, httpMock, expectRequest } = setUp();
      void session.resume();
      const request = await expectRequest(REFRESH_URL);

      // Act
      channel.receive(started(USER_A.id));
      channel.receive(ended(USER_A.id, 'lost'));

      // Assert
      httpMock.verify();
      expect(request.cancelled).toBe(false);
      expect(session.status()).toBe('resuming');
      expect(ends).toEqual([]);
    });

    async function setUpUnavailable() {
      const context = setUp();
      void context.session.resume();
      context.fail(await context.expectRequest(REFRESH_URL), 500);
      await context.settle();
      return context;
    }

    it('sem poder confirmar, um started tenta de novo', async () => {
      // Arrange
      const { session, channel, answerRefresh } = await setUpUnavailable();

      // Act
      channel.receive(started(USER_A.id));
      await answerRefresh(USER_A);

      // Assert
      expect(session.status()).toBe('active');
    });

    it('sem poder confirmar, um ended não muda nada', async () => {
      // Arrange
      const { session, channel, httpMock, settle } = await setUpUnavailable();

      // Act
      channel.receive(ended(USER_A.id, 'signed-out'));
      await settle();

      // Assert
      httpMock.verify();
      expect(session.status()).toBe('unavailable');
    });

    it('as mensagens levam só o id da conta, a hora e o motivo', async () => {
      // Arrange
      const { session, channel, expectRequest, fail, settle } = setUp();
      void session.signIn(CREDENTIALS);
      (await expectRequest(LOGIN_URL)).flush(authEnvelope(USER_A, 'token-secreto'));
      await settle();

      // Act
      void session.renew();
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      expect(channel.sent.map((message) => Object.keys(message).sort())).toEqual([
        ['sentAt', 'type', 'userId'],
        ['reason', 'sentAt', 'type', 'userId'],
      ]);
      expect(JSON.stringify(channel.sent)).not.toMatch(/token-secreto|example\.com|senha/);
    });
  });

  it('não guarda o token em propriedade nem em signal que se possa ler', async () => {
    // Arrange
    const { session, enter } = setUp();

    // Act
    await enter(USER_A, 'token-secreto');

    // Assert
    expect(Object.values(session)).not.toContain('token-secreto');
    expect(Object.keys(session)).not.toContain('token');
  });

  it('não grava nada no console', async () => {
    // Arrange
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    const { session, enter, expectRequest, fail, settle } = setUp();
    await enter(USER_A, 'token-secreto');

    // Act
    void session.renew();
    fail(await expectRequest(REFRESH_URL), 401);
    await settle();

    // Assert
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });

  describe('o aviso de que outra aba entrou (QA-W8-01)', () => {
    /** Aba fora, com algo digitado, que já soube que outra entrou na conta A. */
    async function setUpWarned() {
      const context = setUp();
      void context.session.resume();
      context.fail(await context.expectRequest(REFRESH_URL), 401);
      await context.settle();
      context.session.holdEntryWhile(() => true);
      context.channel.receive({ type: 'started', userId: USER_A.id, sentAt: NOW + 10 });
      expect(context.session.signedInElsewhere()).toBe(true);
      return context;
    }

    it.each(['signed-out', 'lost'] as const)(
      'o aviso de que outra aba entrou some quando ela sai ou perde a sessão (%s)',
      async (reason) => {
        // Arrange
        const { session, channel, httpMock, settle } = await setUpWarned();
        const signedOut: string[] = [];
        session.signedOutElsewhere.subscribe((userId) => signedOut.push(userId));

        // Act
        channel.receive({ type: 'ended', userId: USER_A.id, sentAt: NOW + 10, reason });
        await settle();

        // Assert
        expect(session.signedInElsewhere()).toBe(false);
        expect(session.status()).toBe('signed-out');
        expect(signedOut).toEqual(reason === 'signed-out' ? [USER_A.id] : []);
        httpMock.verify();
      },
    );

    it('um ended anterior à entrada que ligou o aviso, atrasado, não o tira', async () => {
      // Arrange
      const { session, channel } = await setUpWarned();

      // Act
      channel.receive({ type: 'ended', userId: USER_A.id, sentAt: NOW + 9, reason: 'signed-out' });

      // Assert
      expect(session.signedInElsewhere()).toBe(true);
    });

    it('o ended de outra conta não tira o aviso', async () => {
      // Arrange
      const { session, channel } = await setUpWarned();

      // Act
      channel.receive({ type: 'ended', userId: USER_B.id, sentAt: NOW + 20, reason: 'lost' });

      // Assert
      expect(session.signedInElsewhere()).toBe(true);
    });
  });

  describe('a marca da sessão desta aba (QA-W8-02)', () => {
    it('não há marca sem conta', () => {
      // Arrange
      const { session } = setUp();

      // Act / Assert
      expect(session.sessionMark()).toBeNull();
    });

    it('continua a mesma numa renovação da mesma conta', async () => {
      // Arrange
      const { session, enter, answerRefresh } = setUp();
      await enter(USER_A, 'token-secreto');
      const mark = session.sessionMark();

      // Act
      void session.renew();
      await answerRefresh(USER_A);

      // Assert
      expect(mark).not.toBeNull();
      expect(session.sessionMark()).toBe(mark);
      expect(mark).not.toContain('token-secreto');
      expect(mark).not.toContain('example.com');
    });

    it.each(['lost', 'signed-out'] as const)(
      'muda quando a sessão acaba (%s) e a mesma conta volta',
      async (reason) => {
        // Arrange
        const { session, channel, enter, answerRefresh } = setUp();
        await enter();
        const before = session.sessionMark();

        // Act
        channel.receive({ type: 'ended', userId: USER_A.id, sentAt: NOW + 1, reason });
        const out = session.sessionMark();
        void session.renew();
        await answerRefresh();

        // Assert
        expect(out).toBeNull();
        expect(session.sessionMark()).not.toBeNull();
        expect(session.sessionMark()).not.toBe(before);
      },
    );

    it('não se repete num documento novo, mesmo com a geração recomeçando do zero', async () => {
      // Arrange
      const first = setUp();
      await first.enter();
      const before = first.session.sessionMark();
      TestBed.resetTestingModule();

      // Act: a recarga
      const second = setUp();
      await second.enter();

      // Assert
      expect(second.session.generation()).toBe(0);
      expect(second.session.sessionMark()).not.toBe(before);
    });
  });

  describe('como acabou a última sessão desta aba', () => {
    it('fica sem resposta numa aba que nunca esteve dentro', async () => {
      // Arrange
      const { session, expectRequest, fail, settle } = setUp();
      void session.resume();

      // Act
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      expect(session.lastEnd()).toBeNull();
    });

    it.each(['lost', 'signed-out'] as const)('guarda o motivo %s até a próxima sessão começar', async (reason) => {
      // Arrange
      const { session, enter, channel, settle, answerRefresh } = setUp();
      await enter();

      // Act
      channel.receive({ type: 'ended', userId: USER_A.id, sentAt: NOW + 1, reason });
      await settle();
      const ended = session.lastEnd();
      void session.renew();
      await answerRefresh();

      // Assert
      expect(ended).toBe(reason);
      expect(session.lastEnd()).toBeNull();
    });

    it('o 401 depois de outra aba entrar tira o aviso de que ela entrou', async () => {
      // Arrange
      const { session, channel, settle, expectRequest, fail } = setUp();
      void session.resume();
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();
      session.holdEntryWhile(() => true);
      channel.receive({ type: 'started', userId: USER_A.id, sentAt: NOW + 1 });
      const warned = session.signedInElsewhere();

      // Act
      void session.renew();
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      expect(warned).toBe(true);
      expect(session.signedInElsewhere()).toBe(false);
    });
  });
});
