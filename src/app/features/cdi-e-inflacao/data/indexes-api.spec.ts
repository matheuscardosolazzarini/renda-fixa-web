import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { ApiError, GENERIC_ERROR_MESSAGE } from '../../../core/http/api-error';
import { errorEnvelope, successEnvelope } from '../../../core/http/testing/envelopes';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import type { IndexKind } from './index.models';
import { IndexesApi } from './indexes-api';
import { customPeriod, thisYearPeriod, twelveMonthsPeriod, type IndexPeriod } from './period';
import {
  CDI_WITHOUT_QUOTES_MESSAGE,
  exampleCdiAccumulation,
  exampleCdiAccumulationThisYear,
  exampleCdiMonthly,
  exampleCdiMonthlyThisYear,
  exampleCdiMonthlyWithoutQuotes,
  exampleIpcaAccumulation,
  exampleIpcaAccumulationThisYear,
  exampleIpcaMonthly,
  exampleIpcaMonthlyThisYear,
} from './testing/index-fixtures';

const TODAY_VALUE = '2026-12-15';
const BAD_REQUEST = { status: 400, statusText: 'Bad Request' };
const SERVER_ERROR = { status: 500, statusText: 'Internal Server Error' };

type Route = 'monthly' | 'accumulated';

describe('IndexesApi', () => {
  let httpMock: HttpTestingController;
  let indexes: IndexesApi;
  const period = signal<IndexPeriod>(twelveMonthsPeriod(TODAY_VALUE));

  beforeEach(() => {
    period.set(twelveMonthsPeriod(TODAY_VALUE));
    TestBed.configureTestingModule({
      providers: [
        IndexesApi,
        { provide: TODAY, useValue: () => TODAY_VALUE },
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    indexes = TestBed.inject(IndexesApi);
  });

  afterEach(() => {
    // Pedidos que o teste não precisou responder ficam em aberto: descarta antes da conferência final.
    httpMock.match(() => true);
    httpMock.verify();
  });

  /** Deixa os recursos reagirem: roda os efeitos e espera a resposta ser entregue, sem esperar pedidos pendentes. */
  async function settle(): Promise<void> {
    TestBed.tick();
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
    TestBed.tick();
  }

  function connect(): void {
    indexes.connect(period);
    TestBed.tick();
  }

  function request(kind: IndexKind, route: Route, from: string, to: string): TestRequest {
    return httpMock.expectOne(
      (req) =>
        req.url === `/api/Indexes/${kind}/${route}` && req.params.get('from') === from && req.params.get('to') === to,
    );
  }

  /** Pedidos do período corrente de "12 meses" (de 15/12/2025 a 15/12/2026). */
  function twelveMonths(kind: IndexKind, route: Route): TestRequest {
    return request(kind, route, '2025-12-15', '2026-12-15');
  }

  /** Pedidos do período "Este ano" (de 01/01/2026 a 15/12/2026). */
  function thisYear(kind: IndexKind, route: Route): TestRequest {
    return request(kind, route, '2026-01-01', '2026-12-15');
  }

  async function flushTwelveMonths(): Promise<void> {
    twelveMonths('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthly()));
    twelveMonths('Cdi', 'accumulated').flush(successEnvelope(exampleCdiAccumulation()));
    twelveMonths('Ipca', 'monthly').flush(successEnvelope(exampleIpcaMonthly()));
    twelveMonths('Ipca', 'accumulated').flush(successEnvelope(exampleIpcaAccumulation()));
    await settle();
  }

  describe('as leituras do período (T-280)', () => {
    it('não pede nada antes de a página dizer qual período, e os indicadores ficam carregando', () => {
      // Arrange e Act
      TestBed.tick();

      // Assert
      httpMock.expectNone(() => true);
      expect(indexes.cdi().status).toBe('loading');
      expect(indexes.inflation().status).toBe('loading');
    });

    it('T-280 pede o mês a mês e o acumulado do CDI e do IPCA com from e to do período', () => {
      // Arrange e Act
      connect();

      // Assert
      for (const kind of ['Cdi', 'Ipca'] as const) {
        for (const route of ['monthly', 'accumulated'] as const) {
          const pending = twelveMonths(kind, route);
          expect(pending.request.method).toBe('GET');
          expect(pending.request.params.keys().sort()).toEqual(['from', 'to']);
        }
      }
    });

    it('T-280 entrega o que a API mandou, sem conta: acumulado do CDI 14,100037 e do IPCA 4,81635', async () => {
      // Arrange
      connect();

      // Act
      await flushTwelveMonths();

      // Assert
      expect(indexes.cdi().accumulation?.accumulatedPercentage).toBe(14.100037);
      expect(indexes.cdi().monthly?.months).toHaveLength(13);
      expect(indexes.inflation().accumulation?.accumulatedPercentage).toBe(4.81635);
      expect(indexes.inflation().accumulation?.effectiveTo).toBe('2026-11-30');
      expect(indexes.inflation().monthly?.months).toHaveLength(12);
    });

    it('T-280 pede o período escolhido da URL com as datas dele', () => {
      // Arrange
      period.set(customPeriod('2020-03-01', '2024-03-01'));

      // Act
      connect();

      // Assert
      for (const kind of ['Cdi', 'Ipca'] as const) {
        request(kind, 'monthly', '2020-03-01', '2024-03-01');
        request(kind, 'accumulated', '2020-03-01', '2024-03-01');
      }
    });

    it('T-280 "Este ano" em 1º de janeiro não pede nada e deixa os dois indicadores vazios', async () => {
      // Arrange
      period.set(thisYearPeriod('2027-01-01'));

      // Act
      connect();
      await settle();

      // Assert
      httpMock.expectNone(() => true);
      expect(indexes.cdi()).toMatchObject({ status: 'empty', monthly: null, accumulation: null, error: null });
      expect(indexes.inflation().status).toBe('empty');
      expect(indexes.cdi().busy).toBe(false);
    });

    it('T-280 o mesmo período devolvido de novo pela página não refaz os pedidos', async () => {
      // Arrange
      connect();
      await flushTwelveMonths();

      // Act
      period.set({ ...twelveMonthsPeriod(TODAY_VALUE) });
      await settle();

      // Assert
      httpMock.expectNone(() => true);
      expect(indexes.cdi().status).toBe('data');
    });
  });

  describe('o estado de cada indicador (T-281)', () => {
    it('T-281 carregando na primeira leitura, sem dados e sem ocupado', () => {
      // Arrange e Act
      connect();

      // Assert
      expect(indexes.cdi()).toEqual({ status: 'loading', monthly: null, accumulation: null, error: null, busy: false });
      expect(indexes.inflation().status).toBe('loading');
    });

    it('T-281 ainda carregando quando só o mês a mês chegou', async () => {
      // Arrange
      connect();

      // Act
      twelveMonths('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthly()));
      await settle();

      // Assert
      expect(indexes.cdi().status).toBe('loading');
    });

    it('T-281 dados com o par do mesmo período quando os dois chegaram', async () => {
      // Arrange
      connect();

      // Act
      await flushTwelveMonths();

      // Assert
      expect(indexes.cdi().status).toBe('data');
      expect(indexes.cdi().busy).toBe(false);
      expect(indexes.cdi().monthly?.months[0]?.variationPercentage).toBe(0.663582);
      expect(indexes.inflation().status).toBe('data');
      expect(indexes.inflation().monthly?.months[8]?.variationPercentage).toBe(-0.32);
    });

    describe('período sem cotação (CA-23)', () => {
      beforeEach(() => {
        period.set(customPeriod('2026-12-20', '2026-12-30'));
      });

      function withoutQuotes(kind: IndexKind, route: Route): TestRequest {
        return request(kind, route, '2026-12-20', '2026-12-30');
      }

      function flushIpcaWithoutQuotes(): void {
        withoutQuotes('Ipca', 'monthly').flush(
          successEnvelope({ ...exampleCdiMonthlyWithoutQuotes(), indexType: 'Ipca' }),
        );
        withoutQuotes('Ipca', 'accumulated').flush(errorEnvelope(400, 'Sem cotação de IPCA.'), BAD_REQUEST);
      }

      it('T-281 vazio assim que o mês a mês chega sem meses, antes de o acumulado responder', async () => {
        // Arrange
        connect();

        // Act
        withoutQuotes('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthlyWithoutQuotes()));
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('empty');
        expect(indexes.cdi().error).toBeNull();
        expect(indexes.cdi().accumulation).toBeNull();
        expect(indexes.cdi().monthly?.months).toEqual([]);
        expect(indexes.cdi().busy).toBe(false);
      });

      it('T-281 continua vazio, sem mostrar o erro, quando o acumulado responde 400 depois', async () => {
        // Arrange
        connect();
        withoutQuotes('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthlyWithoutQuotes()));
        await settle();

        // Act
        withoutQuotes('Cdi', 'accumulated').flush(errorEnvelope(400, CDI_WITHOUT_QUOTES_MESSAGE), BAD_REQUEST);
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('empty');
        expect(indexes.cdi().error).toBeNull();
      });

      it('T-281 não mostra o 400 do acumulado enquanto o mês a mês não chegou, e vira vazio quando ele chega', async () => {
        // Arrange
        connect();

        // Act
        withoutQuotes('Cdi', 'accumulated').flush(errorEnvelope(400, CDI_WITHOUT_QUOTES_MESSAGE), BAD_REQUEST);
        await settle();
        const before = indexes.cdi().status;
        withoutQuotes('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthlyWithoutQuotes()));
        await settle();

        // Assert
        expect(before).toBe('loading');
        expect(indexes.cdi().status).toBe('empty');
        expect(indexes.cdi().error).toBeNull();
      });

      it('T-281 months nulo também vale como vazio', async () => {
        // Arrange
        connect();

        // Act
        withoutQuotes('Cdi', 'monthly').flush(successEnvelope({ ...exampleCdiMonthlyWithoutQuotes(), months: null }));
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('empty');
      });

      it('T-281 um indicador vazio não afeta o outro', async () => {
        // Arrange
        connect();

        // Act
        withoutQuotes('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthlyWithoutQuotes()));
        withoutQuotes('Cdi', 'accumulated').flush(errorEnvelope(400, CDI_WITHOUT_QUOTES_MESSAGE), BAD_REQUEST);
        flushIpcaWithoutQuotes();
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('empty');
        expect(indexes.inflation().status).toBe('empty');
        expect(indexes.noResponse()).toBe(false);
      });
    });

    describe('erro', () => {
      it('T-281 erro quando o mês a mês falha com 400, com a mensagem da API', async () => {
        // Arrange
        connect();

        // Act
        twelveMonths('Cdi', 'monthly').flush(
          errorEnvelope(
            400,
            'O período pode ter no máximo 10 anos. Começando em 01/01/2016, a data final vai até 01/01/2026.',
          ),
          BAD_REQUEST,
        );
        await settle();

        // Assert
        const view = indexes.cdi();
        expect(view.status).toBe('error');
        expect(view.error).toBeInstanceOf(ApiError);
        expect(view.error).toMatchObject({
          status: 400,
          message: 'O período pode ter no máximo 10 anos. Começando em 01/01/2016, a data final vai até 01/01/2026.',
          connection: false,
        });
        expect(view.monthly).toBeNull();
        expect(view.accumulation).toBeNull();
        expect(view.busy).toBe(false);
      });

      it('T-281 erro quando o mês a mês falha com 500, com a mensagem genérica', async () => {
        // Arrange
        connect();

        // Act
        twelveMonths('Cdi', 'monthly').flush(errorEnvelope(500, 'Detalhe técnico.'), SERVER_ERROR);
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('error');
        expect(indexes.cdi().error).toMatchObject({ status: 500, message: GENERIC_ERROR_MESSAGE, connection: false });
      });

      it('T-281 erro de conexão quando o mês a mês fica sem resposta', async () => {
        // Arrange
        connect();

        // Act
        twelveMonths('Cdi', 'monthly').error(new ProgressEvent('error'));
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('error');
        expect(indexes.cdi().error?.connection).toBe(true);
      });

      it('T-281 erro quando o mês a mês traz meses e o acumulado falha, chegue qual chegar primeiro', async () => {
        // Arrange
        connect();

        // Act
        twelveMonths('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthly()));
        twelveMonths('Cdi', 'accumulated').flush(
          errorEnvelope(400, 'Não temos a cotação do CDI de 02/01/2026. Escolha outro período.'),
          BAD_REQUEST,
        );
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('error');
        expect(indexes.cdi().error).toMatchObject({
          status: 400,
          message: 'Não temos a cotação do CDI de 02/01/2026. Escolha outro período.',
        });
      });

      it('T-281 o acumulado que falha primeiro não vira erro até o mês a mês dizer que há meses', async () => {
        // Arrange
        connect();
        twelveMonths('Cdi', 'accumulated').error(new ProgressEvent('error'));
        await settle();
        const before = indexes.cdi().status;

        // Act
        twelveMonths('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthly()));
        await settle();

        // Assert
        expect(before).toBe('loading');
        expect(indexes.cdi().status).toBe('error');
        expect(indexes.cdi().error?.connection).toBe(true);
      });

      it('T-281 um indicador em erro não afeta o outro, e um só com erro não é "os dois sem resposta"', async () => {
        // Arrange
        connect();

        // Act
        twelveMonths('Cdi', 'monthly').error(new ProgressEvent('error'));
        twelveMonths('Cdi', 'accumulated').error(new ProgressEvent('error'));
        twelveMonths('Ipca', 'monthly').flush(successEnvelope(exampleIpcaMonthly()));
        twelveMonths('Ipca', 'accumulated').flush(successEnvelope(exampleIpcaAccumulation()));
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('error');
        expect(indexes.inflation().status).toBe('data');
        expect(indexes.noResponse()).toBe(false);
      });

      it('T-281 os dois indicadores sem resposta ligam o sinal do aviso único', async () => {
        // Arrange
        connect();

        // Act
        for (const kind of ['Cdi', 'Ipca'] as const) {
          twelveMonths(kind, 'monthly').error(new ProgressEvent('error'));
          twelveMonths(kind, 'accumulated').error(new ProgressEvent('error'));
        }
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('error');
        expect(indexes.inflation().status).toBe('error');
        expect(indexes.noResponse()).toBe(true);
      });

      it('T-281 os dois em erro, mas um deles 400, não é "os dois sem resposta"', async () => {
        // Arrange
        connect();

        // Act
        twelveMonths('Cdi', 'monthly').error(new ProgressEvent('error'));
        twelveMonths('Cdi', 'accumulated').error(new ProgressEvent('error'));
        twelveMonths('Ipca', 'monthly').flush(
          errorEnvelope(400, 'Só temos a inflação (IPCA) a partir de janeiro de 2020.'),
          BAD_REQUEST,
        );
        twelveMonths('Ipca', 'accumulated').flush(
          errorEnvelope(400, 'Só temos a inflação (IPCA) a partir de janeiro de 2020.'),
          BAD_REQUEST,
        );
        await settle();

        // Assert
        expect(indexes.inflation().error?.status).toBe(400);
        expect(indexes.noResponse()).toBe(false);
      });

      it('T-281 uma resposta sem campo obrigatório vira erro genérico (D-06)', async () => {
        // Arrange
        connect();

        // Act
        twelveMonths('Cdi', 'monthly').flush(successEnvelope({ ...exampleCdiMonthly(), months: undefined }));
        await settle();

        // Assert
        expect(indexes.cdi().status).toBe('error');
        expect(indexes.cdi().error?.message).toBe(GENERIC_ERROR_MESSAGE);
      });
    });
  });

  describe('a troca de período (T-282)', () => {
    async function connectWithTwelveMonths(): Promise<void> {
      connect();
      await flushTwelveMonths();
    }

    it('T-282 na troca, os pedidos novos saem e o par anterior continua, com o sinal de ocupado', async () => {
      // Arrange
      await connectWithTwelveMonths();

      // Act
      period.set(thisYearPeriod(TODAY_VALUE));
      await settle();

      // Assert
      thisYear('Cdi', 'monthly');
      thisYear('Cdi', 'accumulated');
      thisYear('Ipca', 'monthly');
      thisYear('Ipca', 'accumulated');
      const view = indexes.cdi();
      expect(view.status).toBe('data');
      expect(view.busy).toBe(true);
      expect(view.accumulation?.accumulatedPercentage).toBe(14.100037);
      expect(view.monthly?.from).toBe('2025-12-15');
      expect(indexes.inflation().busy).toBe(true);
    });

    it('T-282 o mês a mês novo chega primeiro: o par anterior inteiro continua, nenhuma barra nova com o acumulado velho', async () => {
      // Arrange
      await connectWithTwelveMonths();
      period.set(thisYearPeriod(TODAY_VALUE));
      await settle();

      // Act
      thisYear('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthlyThisYear()));
      await settle();

      // Assert
      const view = indexes.cdi();
      expect(view.busy).toBe(true);
      expect(view.monthly?.from).toBe('2025-12-15');
      expect(view.monthly?.months).toHaveLength(13);
      expect(view.accumulation?.from).toBe('2025-12-15');
      thisYear('Cdi', 'accumulated');
      thisYear('Ipca', 'monthly');
      thisYear('Ipca', 'accumulated');
    });

    it('T-282 o acumulado novo chega primeiro: o par anterior inteiro continua, nenhum acumulado novo com as barras velhas', async () => {
      // Arrange
      await connectWithTwelveMonths();
      period.set(thisYearPeriod(TODAY_VALUE));
      await settle();

      // Act
      thisYear('Cdi', 'accumulated').flush(successEnvelope(exampleCdiAccumulationThisYear()));
      await settle();

      // Assert
      const view = indexes.cdi();
      expect(view.busy).toBe(true);
      expect(view.accumulation?.accumulatedPercentage).toBe(14.100037);
      expect(view.monthly?.months).toHaveLength(13);
      thisYear('Cdi', 'monthly');
      thisYear('Ipca', 'monthly');
      thisYear('Ipca', 'accumulated');
    });

    it('T-282 só troca para o par novo quando os dois chegaram, e o ocupado desliga', async () => {
      // Arrange
      await connectWithTwelveMonths();
      period.set(thisYearPeriod(TODAY_VALUE));
      await settle();

      // Act
      thisYear('Cdi', 'accumulated').flush(successEnvelope(exampleCdiAccumulationThisYear()));
      thisYear('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthlyThisYear()));
      await settle();

      // Assert
      const view = indexes.cdi();
      expect(view.status).toBe('data');
      expect(view.busy).toBe(false);
      expect(view.accumulation?.accumulatedPercentage).toBe(13.347881);
      expect(view.monthly?.from).toBe('2026-01-01');
      expect(view.monthly?.months).toHaveLength(12);
      expect(indexes.inflation().busy).toBe(true);
      thisYear('Ipca', 'monthly');
      thisYear('Ipca', 'accumulated');
    });

    it('T-282 cada indicador troca no seu tempo: o CDI novo não espera a inflação', async () => {
      // Arrange
      await connectWithTwelveMonths();
      period.set(thisYearPeriod(TODAY_VALUE));
      await settle();

      // Act
      thisYear('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthlyThisYear()));
      thisYear('Cdi', 'accumulated').flush(successEnvelope(exampleCdiAccumulationThisYear()));
      thisYear('Ipca', 'monthly').flush(successEnvelope(exampleIpcaMonthlyThisYear()));
      await settle();

      // Assert
      expect(indexes.cdi().busy).toBe(false);
      expect(indexes.inflation().busy).toBe(true);
      expect(indexes.inflation().accumulation?.accumulatedPercentage).toBe(4.81635);
      thisYear('Ipca', 'accumulated').flush(successEnvelope(exampleIpcaAccumulationThisYear()));
      await settle();
      expect(indexes.inflation().busy).toBe(false);
      expect(indexes.inflation().accumulation?.accumulatedPercentage).toBe(4.4716);
    });

    it('T-282 a troca para um período sem cotação vira vazio assim que o mês a mês chega, sem esperar o acumulado', async () => {
      // Arrange
      await connectWithTwelveMonths();
      period.set(customPeriod('2026-12-20', '2026-12-30'));
      await settle();

      // Act
      request('Cdi', 'monthly', '2026-12-20', '2026-12-30').flush(successEnvelope(exampleCdiMonthlyWithoutQuotes()));
      await settle();

      // Assert
      expect(indexes.cdi().status).toBe('empty');
      expect(indexes.cdi().busy).toBe(false);
      expect(indexes.cdi().accumulation).toBeNull();
      request('Cdi', 'accumulated', '2026-12-20', '2026-12-30');
      request('Ipca', 'monthly', '2026-12-20', '2026-12-30');
      request('Ipca', 'accumulated', '2026-12-20', '2026-12-30');
    });

    it('T-282 a troca para um período em erro mostra o erro, e o par anterior sai', async () => {
      // Arrange
      await connectWithTwelveMonths();
      period.set(thisYearPeriod(TODAY_VALUE));
      await settle();

      // Act
      thisYear('Cdi', 'monthly').flush(
        errorEnvelope(400, 'Não temos a cotação do CDI de 02/01/2026. Escolha outro período.'),
        BAD_REQUEST,
      );
      await settle();

      // Assert
      expect(indexes.cdi().status).toBe('error');
      expect(indexes.cdi().monthly).toBeNull();
      expect(indexes.cdi().busy).toBe(false);
      thisYear('Cdi', 'accumulated');
      thisYear('Ipca', 'monthly');
      thisYear('Ipca', 'accumulated');
    });

    it('T-282 depois de um erro ou de um vazio, o período seguinte carrega do zero, sem reviver o par antigo', async () => {
      // Arrange
      await connectWithTwelveMonths();
      period.set(thisYearPeriod(TODAY_VALUE));
      await settle();
      thisYear('Cdi', 'monthly').flush(
        errorEnvelope(400, 'Não temos a cotação do CDI de 02/01/2026. Escolha outro período.'),
        BAD_REQUEST,
      );
      thisYear('Cdi', 'accumulated').flush(
        errorEnvelope(400, 'Não temos a cotação do CDI de 02/01/2026. Escolha outro período.'),
        BAD_REQUEST,
      );
      thisYear('Ipca', 'monthly').flush(successEnvelope(exampleIpcaMonthlyThisYear()));
      thisYear('Ipca', 'accumulated').flush(successEnvelope(exampleIpcaAccumulationThisYear()));
      await settle();
      expect(indexes.cdi().status).toBe('error');

      // Act
      period.set(customPeriod('2020-03-01', '2024-03-01'));
      await settle();

      // Assert
      expect(indexes.cdi()).toEqual({ status: 'loading', monthly: null, accumulation: null, error: null, busy: false });
      expect(indexes.inflation().busy).toBe(true);
      expect(indexes.inflation().accumulation?.from).toBe('2026-01-01');
      for (const kind of ['Cdi', 'Ipca'] as const) {
        request(kind, 'monthly', '2020-03-01', '2024-03-01');
        request(kind, 'accumulated', '2020-03-01', '2024-03-01');
      }
    });

    it('T-282 uma troca para "Este ano" em 1º de janeiro mostra vazio, sem pedir nada', async () => {
      // Arrange
      await connectWithTwelveMonths();

      // Act
      period.set(thisYearPeriod('2027-01-01'));
      await settle();

      // Assert
      httpMock.expectNone(() => true);
      expect(indexes.cdi().status).toBe('empty');
      expect(indexes.inflation().status).toBe('empty');
    });
  });

  describe('recarregar (T-283)', () => {
    it('T-283 reload("Cdi") repete só as duas leituras do CDI', async () => {
      // Arrange
      connect();
      await flushTwelveMonths();

      // Act
      indexes.reload('Cdi');
      TestBed.tick();

      // Assert
      twelveMonths('Cdi', 'monthly');
      twelveMonths('Cdi', 'accumulated');
      httpMock.expectNone((req) => req.url.includes('/Ipca/'));
    });

    it('T-283 reload("Ipca") repete só as duas leituras da inflação', async () => {
      // Arrange
      connect();
      await flushTwelveMonths();

      // Act
      indexes.reload('Ipca');
      TestBed.tick();

      // Assert
      twelveMonths('Ipca', 'monthly');
      twelveMonths('Ipca', 'accumulated');
      httpMock.expectNone((req) => req.url.includes('/Cdi/'));
    });

    it('T-283 reloadAll() repete as quatro leituras', async () => {
      // Arrange
      connect();
      await flushTwelveMonths();

      // Act
      indexes.reloadAll();
      TestBed.tick();

      // Assert
      twelveMonths('Cdi', 'monthly');
      twelveMonths('Cdi', 'accumulated');
      twelveMonths('Ipca', 'monthly');
      twelveMonths('Ipca', 'accumulated');
    });

    it('T-283 depois de um erro, "tentar de novo" volta a carregar e chega nos dados', async () => {
      // Arrange
      connect();
      twelveMonths('Cdi', 'monthly').error(new ProgressEvent('error'));
      twelveMonths('Cdi', 'accumulated').error(new ProgressEvent('error'));
      twelveMonths('Ipca', 'monthly').flush(successEnvelope(exampleIpcaMonthly()));
      twelveMonths('Ipca', 'accumulated').flush(successEnvelope(exampleIpcaAccumulation()));
      await settle();

      // Act
      indexes.reload('Cdi');
      TestBed.tick();
      const whileLoading = indexes.cdi().status;
      twelveMonths('Cdi', 'monthly').flush(successEnvelope(exampleCdiMonthly()));
      twelveMonths('Cdi', 'accumulated').flush(successEnvelope(exampleCdiAccumulation()));
      await settle();

      // Assert
      expect(whileLoading).toBe('loading');
      expect(indexes.cdi().status).toBe('data');
      expect(indexes.cdi().accumulation?.accumulatedPercentage).toBe(14.100037);
    });

    it('T-283 durante a releitura de um indicador com dados, o par continua e fica ocupado', async () => {
      // Arrange
      connect();
      await flushTwelveMonths();

      // Act
      indexes.reload('Cdi');
      TestBed.tick();

      // Assert
      expect(indexes.cdi().status).toBe('data');
      expect(indexes.cdi().busy).toBe(true);
      expect(indexes.inflation().busy).toBe(false);
      twelveMonths('Cdi', 'monthly');
      twelveMonths('Cdi', 'accumulated');
    });

    it('T-283 reloadAll() com os dois indicadores sem resposta traz os dois de volta', async () => {
      // Arrange
      connect();
      for (const kind of ['Cdi', 'Ipca'] as const) {
        twelveMonths(kind, 'monthly').error(new ProgressEvent('error'));
        twelveMonths(kind, 'accumulated').error(new ProgressEvent('error'));
      }
      await settle();

      // Act
      indexes.reloadAll();
      TestBed.tick();
      await flushTwelveMonths();

      // Assert
      expect(indexes.noResponse()).toBe(false);
      expect(indexes.cdi().status).toBe('data');
      expect(indexes.inflation().status).toBe('data');
    });
  });
});
