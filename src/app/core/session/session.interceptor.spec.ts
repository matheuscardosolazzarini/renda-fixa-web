import { TestRequest } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
// O snapshot do contrato não é uma camada do app; o teste o lê para conferir a lista de permissão (T-354).
// eslint-disable-next-line boundaries/no-unknown-dependencies
import contract from '../../../../openapi/renda-fixa-api.json';
import { ApiError, toApiError } from '../http/api-error';
import { successEnvelope } from '../http/testing/envelopes';
import { WriteOperation, writeErrorMessage } from '../http/write-error-message';
import { USER_A, USER_B } from './testing/session-fakes';
import { REFRESH_URL, setUpSession, track } from './testing/session-harness';
import { isWalletUrl, WALLET_PATHS } from './wallet-url';

const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const ASSET_URL = `/api/Assets/${ASSET_ID}`;
const SUMMARY_URL = '/api/Portfolio/summary';
const ORIGIN = 'http://localhost:4200';
const DEPOSIT = { assetId: ASSET_ID, investedAmount: '1000.00', applicationDate: '2026-12-01' };
const ACCESS_READ = 'Não conseguimos confirmar o seu acesso agora. Espere um pouco e tente de novo.';
const NOTHING_SAVED = 'Não conseguimos confirmar o seu acesso agora. Nada foi salvo: espere um pouco e tente de novo.';

describe('sessionInterceptor', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  async function setUpActive() {
    const context = setUpSession(advance);
    await context.enter(USER_A, 'token-a-1');
    return context;
  }

  const bearer = (request: TestRequest) => request.request.headers.get('Authorization');
  const unauthorized = (request: TestRequest) => {
    request.flush(null, { status: 401, statusText: 'Unauthorized' });
  };

  describe('T-354 a quem o token vai', () => {
    type Operation = { security?: unknown };
    const operations = Object.entries(contract.paths).flatMap(([path, methods]) =>
      Object.values(methods as Record<string, Operation>).map((operation) => ({
        url: path.replace(/\{[^}]+\}/g, ASSET_ID),
        bearer: operation.security !== undefined,
      })),
    );

    it('a lista de permissão é a das operações Bearer do contrato da API', () => {
      // Arrange
      const protectedUrls = operations.filter(({ bearer }) => bearer).map(({ url }) => url);
      const publicUrls = operations.filter(({ bearer }) => !bearer).map(({ url }) => url);

      // Act
      const allowed = (url: string) => isWalletUrl(url, ORIGIN);

      // Assert
      expect(protectedUrls.length).toBeGreaterThan(0);
      expect(publicUrls.length).toBeGreaterThan(0);
      expect(protectedUrls.filter((url) => !allowed(url))).toEqual([]);
      expect(publicUrls.filter(allowed)).toEqual([]);
      expect(WALLET_PATHS.filter((path) => !protectedUrls.some((url) => url.startsWith(path)))).toEqual([]);
    });

    it.each([
      '/api/Assets',
      ASSET_URL,
      `${ASSET_URL}/projection`,
      '/api/Positions',
      `${SUMMARY_URL}?referenceDate=2026-12-01`,
    ])('anexa o token a %s', async (url) => {
      // Arrange
      const { http, httpMock } = await setUpActive();

      // Act
      void firstValueFrom(http.get(url));

      // Assert
      expect(bearer(httpMock.expectOne(url))).toBe('Bearer token-a-1');
    });

    it.each([
      '/api/AssetsX',
      '/api/assets',
      '/api/auth/login',
      '/api/auth/refresh',
      '/api/Indexes/Cdi',
      '/api/Indexes/Cdi?from=/api/Assets',
      '/health',
      '/api/Assets/../auth/refresh',
      '/api/Assets/%2e%2e/Indexes/Cdi',
      'api/Assets',
      'https://exemplo.invalido/api/Assets',
      '//exemplo.invalido/api/Assets',
      '/\\exemplo.invalido/api/Assets',
      '/\t/exemplo.invalido/api/Assets',
      `${location.origin}/api/Assets`,
    ])('não anexa o token a %j', async (url) => {
      // Arrange
      const { http, httpMock } = await setUpActive();

      // Act
      void firstValueFrom(http.get(url));

      // Assert
      expect(bearer(httpMock.expectOne(() => true))).toBeNull();
    });

    it('sem sessão, o pedido da carteira sai sem o cabeçalho', () => {
      // Arrange
      const { http, httpMock } = setUpSession(advance);

      // Act
      void firstValueFrom(http.get('/api/Assets'));

      // Assert
      expect(httpMock.expectOne('/api/Assets').request.headers.has('Authorization')).toBe(false);
    });
  });

  describe('401 da API', () => {
    it('T-355 dez 401 simultâneos geram uma renovação e dez repetições', async () => {
      // Arrange
      const { http, httpMock, locks, answerRefresh, settle } = await setUpActive();
      const urls = Array.from({ length: 10 }, (_, index) => `/api/Assets/${String(index)}`);
      const results = urls.map((url) => track(firstValueFrom(http.get(url))));
      const lockRequests = locks.requests.length;

      // Act
      urls.forEach((url) => {
        unauthorized(httpMock.expectOne(url));
      });
      await answerRefresh(USER_A, 'token-a-2');
      const repeated = urls.map((url) => httpMock.expectOne(url));
      repeated.forEach((request) => {
        request.flush(successEnvelope('ok'));
      });
      await settle();

      // Assert
      expect(locks.requests).toHaveLength(lockRequests + 1);
      expect(repeated.map(bearer)).toEqual(Array(10).fill('Bearer token-a-2'));
      expect(results.map(({ value }) => value)).toEqual(Array(10).fill('ok'));
      httpMock.verify();
    });

    it('T-356 o 401 de um token já trocado repete com o atual, sem renovar', async () => {
      // Arrange
      const { http, httpMock, answerRefresh, settle } = await setUpActive();
      void firstValueFrom(http.get(ASSET_URL));
      const late = track(firstValueFrom(http.get('/api/Positions')));
      const slow = httpMock.expectOne('/api/Positions');
      unauthorized(httpMock.expectOne(ASSET_URL));
      await answerRefresh(USER_A, 'token-a-2');
      httpMock.expectOne(ASSET_URL).flush(successEnvelope('ok'));

      // Act
      unauthorized(slow);
      await settle();
      const repeated = httpMock.expectOne('/api/Positions');
      repeated.flush(successEnvelope('lista'));
      await settle();

      // Assert
      httpMock.verify();
      expect(bearer(repeated)).toBe('Bearer token-a-2');
      expect(late.value).toBe('lista');
    });

    it('T-357 um segundo 401 depois de renovar é erro do pedido, com a sessão ativa', async () => {
      // Arrange
      const { session, http, httpMock, ends, answerRefresh, settle } = await setUpActive();
      const result = track(firstValueFrom(http.get(ASSET_URL)));
      unauthorized(httpMock.expectOne(ASSET_URL));
      await answerRefresh();

      // Act
      unauthorized(httpMock.expectOne(ASSET_URL));
      await settle();

      // Assert
      httpMock.verify();
      expect(result.error).toBeInstanceOf(ApiError);
      expect(result.error).toMatchObject({ status: 401, access: true, connection: false, message: ACCESS_READ });
      expect(session.status()).toBe('active');
      expect(ends).toEqual([]);
    });

    it('T-358 repete um POST uma vez, com o mesmo corpo', async () => {
      // Arrange
      const { http, httpMock, answerRefresh, settle } = await setUpActive();
      const result = track(firstValueFrom(http.post('/api/Positions', DEPOSIT)));
      unauthorized(httpMock.expectOne('/api/Positions'));
      await answerRefresh(USER_A, 'token-a-2');

      // Act
      const repeated = httpMock.expectOne('/api/Positions');
      repeated.flush(successEnvelope('registrado', 201), { status: 201, statusText: 'Created' });
      await settle();

      // Assert
      expect(repeated.request.method).toBe('POST');
      expect(repeated.request.body).toEqual(DEPOSIT);
      expect(bearer(repeated)).toBe('Bearer token-a-2');
      expect(result.value).toBe('registrado');
      httpMock.verify();
    });

    it('T-358 se a renovação trouxe outra conta, o POST não é repetido', async () => {
      // Arrange
      const { session, http, httpMock, answerRefresh } = await setUpActive();
      const result = track(firstValueFrom(http.post('/api/Positions', DEPOSIT)));
      unauthorized(httpMock.expectOne('/api/Positions'));

      // Act
      await answerRefresh(USER_B, 'token-b-1');
      await advance(60_000);

      // Assert
      httpMock.verify();
      expect(session.user()).toEqual(USER_B);
      expect(result.settled).toBe(false);
    });

    it.each([500, 429])('com a renovação em %i, o pedido falha por acesso e não é repetido', async (status) => {
      // Arrange
      const { http, httpMock, expectRequest, fail, settle } = await setUpActive();
      const result = track(firstValueFrom(http.post('/api/Positions', DEPOSIT)));
      unauthorized(httpMock.expectOne('/api/Positions'));

      // Act
      fail(await expectRequest(REFRESH_URL), status);
      await settle();

      // Assert
      httpMock.verify();
      expect(result.error).toMatchObject({ status: 401, access: true });
    });

    it('a repetição volta a passar pelo prazo e pela repetição de rede', async () => {
      // Arrange
      const { http, httpMock, answerRefresh, settle } = await setUpActive();
      const result = track(firstValueFrom(http.get(ASSET_URL)));
      unauthorized(httpMock.expectOne(ASSET_URL));
      await answerRefresh();

      // Act
      httpMock.expectOne(ASSET_URL).error(new ProgressEvent('error'));
      await advance(500);
      httpMock.expectOne(ASSET_URL).flush(successEnvelope('ok'));
      await settle();

      // Assert
      expect(result.value).toBe('ok');
    });
  });

  describe('T-366 pedidos de uma geração anterior', () => {
    const endElsewhere = { type: 'ended', userId: USER_A.id, reason: 'lost' } as const;

    it('cancela os da carteira, que nunca emitem dado, erro nem fim, e não toca no de /api/Indexes', async () => {
      // Arrange
      const { http, httpMock, channel, settle } = await setUpActive();
      const completed = vi.fn();
      const read = track(firstValueFrom(http.get(ASSET_URL)));
      const write = track(firstValueFrom(http.post('/api/Positions', DEPOSIT)));
      http.get(SUMMARY_URL).subscribe({ next: completed, error: completed, complete: completed });
      const indexes = track(firstValueFrom(http.get('/api/Indexes/Cdi')));
      const wallet = [ASSET_URL, '/api/Positions', SUMMARY_URL].map((url) => httpMock.expectOne(url));
      const open = httpMock.expectOne('/api/Indexes/Cdi');

      // Act
      channel.receive({ ...endElsewhere, sentAt: Date.now() });
      open.flush(successEnvelope('cotações'));
      await advance(60_000);

      // Assert
      expect(wallet.map((request) => request.cancelled)).toEqual([true, true, true]);
      expect([read.settled, write.settled]).toEqual([false, false]);
      expect(completed).not.toHaveBeenCalled();
      expect(indexes.value).toBe('cotações');
      await settle();
    });

    it('não emite o pedido que esperava a renovação quando ela encerra a sessão', async () => {
      // Arrange
      const { http, httpMock, expectRequest, fail } = await setUpActive();
      const write = track(firstValueFrom(http.post('/api/Positions', DEPOSIT)));
      unauthorized(httpMock.expectOne('/api/Positions'));

      // Act
      fail(await expectRequest(REFRESH_URL), 401);
      await advance(60_000);

      // Assert
      httpMock.verify();
      expect(write.settled).toBe(false);
    });

    it('um pedido concluído na geração atual termina normalmente', async () => {
      // Arrange
      const { http, httpMock } = await setUpActive();
      const completed = vi.fn();
      http.get(ASSET_URL).subscribe({ complete: completed });

      // Act
      httpMock.expectOne(ASSET_URL).flush(successEnvelope('ok'));

      // Assert
      expect(completed).toHaveBeenCalledOnce();
    });
  });

  describe('o destino da última escrita quando a sessão acaba', () => {
    async function endByRefresh(context: Awaited<ReturnType<typeof setUpActive>>) {
      void context.session.renew();
      context.fail(await context.expectRequest(REFRESH_URL), 401);
      await context.settle();
    }

    const deposit = { method: 'POST', url: '/api/Positions' };

    it('recusada com 401: nada foi gravado', async () => {
      // Arrange
      const context = await setUpActive();
      void firstValueFrom(context.http.post('/api/Positions', DEPOSIT));
      unauthorized(context.httpMock.expectOne('/api/Positions'));

      // Act
      context.fail(await context.expectRequest(REFRESH_URL), 401);
      await context.settle();

      // Assert
      expect(context.ends[0].write).toEqual({ ...deposit, outcome: 'refused' });
    });

    it('a caminho: sem resposta', async () => {
      // Arrange
      const context = await setUpActive();
      void firstValueFrom(context.http.post('/api/Positions', DEPOSIT));
      context.httpMock.expectOne('/api/Positions');

      // Act
      await endByRefresh(context);

      // Assert
      expect(context.ends[0].write).toEqual({ ...deposit, outcome: 'unanswered' });
    });

    it('repetida depois do 401 e ainda a caminho: sem resposta', async () => {
      // Arrange
      const context = await setUpActive();
      void firstValueFrom(context.http.post('/api/Positions', DEPOSIT));
      unauthorized(context.httpMock.expectOne('/api/Positions'));
      await context.answerRefresh();
      context.httpMock.expectOne('/api/Positions');

      // Act
      await endByRefresh(context);

      // Assert
      expect(context.ends[0].write).toEqual({ ...deposit, outcome: 'unanswered' });
    });

    it.each([
      {
        name: 'queda de rede',
        fails: (request: TestRequest) => {
          request.error(new ProgressEvent('error'));
        },
      },
      {
        name: 'proxy fora',
        fails: (request: TestRequest) => {
          request.flush('', { status: 504, statusText: 'x' });
        },
      },
    ])('que falhou por $name continua sem resposta', async ({ fails }) => {
      // Arrange
      const context = await setUpActive();
      track(firstValueFrom(context.http.put(ASSET_URL, {})));
      fails(context.httpMock.expectOne(ASSET_URL));

      // Act
      await endByRefresh(context);

      // Assert
      expect(context.ends[0].write).toEqual({ method: 'PUT', url: ASSET_URL, outcome: 'unanswered' });
    });

    it.each([200, 400, 404, 500])('respondida com %i não fica registrada', async (status) => {
      // Arrange
      const context = await setUpActive();
      track(firstValueFrom(context.http.post('/api/Positions', DEPOSIT)));
      context.httpMock.expectOne('/api/Positions').flush(successEnvelope(null, status), { status, statusText: 'x' });

      // Act
      await endByRefresh(context);

      // Assert
      expect(context.ends[0].write).toBeNull();
    });

    it('não conta leitura', async () => {
      // Arrange
      const context = await setUpActive();
      void firstValueFrom(context.http.get(ASSET_URL));
      context.httpMock.expectOne(ASSET_URL);

      // Act
      await endByRefresh(context);

      // Assert
      expect(context.ends[0].write).toBeNull();
    });
  });

  describe('T-369 503 e falha passageira', () => {
    const API_MESSAGE = 'Não conseguimos confirmar o seu acesso agora. Espere um pouco e tente de novo.';
    const writes: { operation: WriteOperation; method: string; url: string; accessText: string }[] = [
      { operation: 'create-investment', method: 'POST', url: '/api/Assets', accessText: NOTHING_SAVED },
      { operation: 'edit-investment', method: 'PUT', url: ASSET_URL, accessText: NOTHING_SAVED },
      {
        operation: 'delete-investment',
        method: 'DELETE',
        url: ASSET_URL,
        accessText:
          'Não conseguimos confirmar o seu acesso agora. O investimento não foi excluído: espere um pouco e tente de novo.',
      },
      { operation: 'create-deposit', method: 'POST', url: '/api/Positions', accessText: NOTHING_SAVED },
      {
        operation: 'partial-deposit',
        method: 'POST',
        url: '/api/Positions',
        accessText: 'Não conseguimos confirmar o seu acesso agora. Espere um pouco.',
      },
    ];

    it.each(writes)(
      'na escrita $operation, a falha passageira tem o texto próprio e a sessão continua',
      async ({ operation, method, url, accessText }) => {
        // Arrange
        const { session, http, httpMock, expectRequest, fail, settle } = await setUpActive();
        const result = track(firstValueFrom(http.request(method, url, { body: {} })));
        unauthorized(httpMock.expectOne(url));

        // Act
        fail(await expectRequest(REFRESH_URL), 502);
        await settle();

        // Assert
        expect(writeErrorMessage(toApiError(result.error), operation)).toBe(accessText);
        expect(session.status()).toBe('active');
      },
    );

    it.each(writes)(
      'na escrita $operation, o 503 mostra a mensagem da API e a sessão continua',
      async ({ operation, method, url }) => {
        // Arrange
        const { session, http, httpMock, ends, fail, settle } = await setUpActive();
        const result = track(firstValueFrom(http.request(method, url, { body: {} })));

        // Act
        fail(httpMock.expectOne(url), 503, API_MESSAGE);
        await settle();

        // Assert
        httpMock.verify();
        expect(writeErrorMessage(toApiError(result.error), operation)).toBe(API_MESSAGE);
        expect(session.status()).toBe('active');
        expect(ends).toEqual([]);
      },
    );

    it.each(['/api/Assets', ASSET_URL, '/api/Positions', SUMMARY_URL])(
      'na leitura de %s, a falha passageira tem o texto de leitura e a sessão continua',
      async (url) => {
        // Arrange
        const { session, http, httpMock, expectRequest, fail, settle } = await setUpActive();
        const result = track(firstValueFrom(http.get(url)));
        unauthorized(httpMock.expectOne(url));

        // Act
        fail(await expectRequest(REFRESH_URL), 500);
        await settle();

        // Assert
        expect(result.error).toMatchObject({ message: ACCESS_READ, connection: false });
        expect(session.status()).toBe('active');
      },
    );

    it('na leitura, o 503 mostra a mensagem da API depois das repetições, e a sessão continua', async () => {
      // Arrange
      const { session, http, httpMock, fail, settle } = await setUpActive();
      const result = track(firstValueFrom(http.get(SUMMARY_URL)));

      // Act
      fail(httpMock.expectOne(SUMMARY_URL), 503, API_MESSAGE);
      await advance(500);
      fail(httpMock.expectOne(SUMMARY_URL), 503, API_MESSAGE);
      await advance(1500);
      fail(httpMock.expectOne(SUMMARY_URL), 503, API_MESSAGE);
      await settle();

      // Assert
      expect(result.error).toMatchObject({ status: 503, message: API_MESSAGE, connection: false });
      expect(session.status()).toBe('active');
    });
  });
});
