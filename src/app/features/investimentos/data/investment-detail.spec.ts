import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { ApiError } from '../../../core/http/api-error';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { InvestmentDetail } from './investment-detail';
import {
  exampleAssetProjectionWithTwoDeposits,
  exampleChartProjection,
  exampleMaturityProjection,
} from './testing/projection-fixtures';

const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const ASSET_URL = `/api/Assets/${ASSET_ID}`;
const PROJECTION_URL = `/api/Assets/${ASSET_ID}/projection`;
const MATURITY_DATE = '2027-06-01';
/**
 * As datas lidas para o gráfico com os dois depósitos da carteira de exemplo (2026-06-01 e 2026-11-18) e vencimento em
 * 2027-06-01: o mais antigo, a véspera e o dia do seguinte e os 11 meses no meio (14 datas, sem o vencimento).
 */
const CHART_DATES = [
  '2026-06-01',
  '2026-07-01',
  '2026-08-01',
  '2026-09-01',
  '2026-10-01',
  '2026-11-01',
  '2026-11-17',
  '2026-11-18',
  '2026-12-01',
  '2027-01-01',
  '2027-02-01',
  '2027-03-01',
  '2027-04-01',
  '2027-05-01',
];

describe('InvestmentDetail', () => {
  let httpMock: HttpTestingController;
  let detail: InvestmentDetail;
  const query = signal<{ id: string; referenceDate: string | null }>({ id: ASSET_ID, referenceDate: null });

  beforeEach(() => {
    query.set({ id: ASSET_ID, referenceDate: null });
    TestBed.configureTestingModule({
      providers: [
        InvestmentDetail,
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    detail = TestBed.inject(InvestmentDetail);
  });

  afterEach(() => {
    // As leituras do gráfico (uma por data, com `referenceDate` diferente das de hoje e do vencimento) não interessam aos
    // testes de hoje e do vencimento: `match` as tira da fila sem responder. Os testes do gráfico as conferem à parte.
    httpMock.match(isChartPointRequest);
    httpMock.verify();
  });

  /** Uma leitura do gráfico: a projeção numa data que não é a de hoje (da URL) nem a do vencimento. */
  function isChartPointRequest(req: { url: string; params: { get(name: string): string | null } }): boolean {
    const date = req.params.get('referenceDate');
    return req.url === PROJECTION_URL && date !== null && date !== MATURITY_DATE && date !== query().referenceDate;
  }

  /** Deixa os recursos reagirem: roda os efeitos e espera a resposta ser entregue, sem esperar pedidos pendentes. */
  async function settle(): Promise<void> {
    TestBed.tick();
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
    TestBed.tick();
  }

  function projectionRequest(referenceDate: string | null): TestRequest {
    return httpMock.expectOne(
      (req) => req.url === PROJECTION_URL && (req.params.get('referenceDate') ?? null) === referenceDate,
    );
  }

  /** Responde a projeção do vencimento que o serviço pede sozinho assim que o investimento chega. */
  function flushMaturity(): void {
    httpMock
      .match((req) => req.url === PROJECTION_URL && req.params.get('referenceDate') === '2027-06-01')
      .forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
  }

  function connect(): void {
    detail.connect(query);
    TestBed.tick();
  }

  it('não pede nada antes de a página dizer qual investimento e qual data', () => {
    // Arrange e Act
    TestBed.tick();

    // Assert
    httpMock.expectNone(() => true);
  });

  it.each(['abc', '0', '-1', ' ', 'a'.repeat(500), '\u0000'])(
    'não pede nada à API quando o id %j não é um GUID, e marca o id como inválido (QA-W3-01)',
    async (id) => {
      // Arrange
      query.set({ id, referenceDate: null });

      // Act
      connect();
      await settle();

      // Assert
      httpMock.expectNone(() => true);
      expect(detail.invalidId()).toBe(true);
      expect(detail.asset.status()).toBe('idle');
      expect(detail.today.status()).toBe('idle');
      expect(detail.maturity.status()).toBe('idle');
    },
  );

  it('um GUID em maiúsculas é um id válido e vai para a API como veio', () => {
    // Arrange
    const upper = ASSET_ID.toUpperCase();
    query.set({ id: upper, referenceDate: null });

    // Act
    connect();

    // Assert
    expect(detail.invalidId()).toBe(false);
    httpMock.expectOne(`/api/Assets/${upper}`);
    httpMock.expectOne(`/api/Assets/${upper}/projection`);
  });

  it('pede o investimento e a projeção sem data quando a URL não tem data', async () => {
    // Arrange e Act
    connect();
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle();
    flushMaturity();

    // Assert
    expect(detail.assetValue()?.name).toBe('QA-01 CDB XYZ 100% CDI');
    expect(detail.todayValue()?.referenceDate).toBe('2026-11-30');
  });

  it('pede a projeção de hoje com a data da URL (CA-04, UI-08)', async () => {
    // Arrange
    query.set({ id: ASSET_ID, referenceDate: '2026-10-30' });

    // Act
    connect();
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    const today = projectionRequest('2026-10-30');
    today.flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle();
    flushMaturity();

    // Assert
    expect(detail.todayValue()).not.toBeNull();
  });

  it('pede a projeção do vencimento com referenceDate igual ao maturityDate assim que o investimento chega, sem esperar a de hoje (T-141)', async () => {
    // Arrange
    connect();
    const asset = httpMock.expectOne(ASSET_URL);
    const today = projectionRequest(null);

    // Assert: antes de o investimento chegar não há como saber o vencimento
    expect(httpMock.match((req) => req.params.get('referenceDate') === '2027-06-01')).toHaveLength(0);

    // Act
    asset.flush(successEnvelope(exampleAsset()));
    await settle();

    // Assert: a de hoje segue sem resposta e a do vencimento já foi pedida
    const maturity = projectionRequest('2027-06-01');
    maturity.flush(successEnvelope(exampleMaturityProjection()));
    await settle();
    expect(detail.maturityValue()?.referenceDate).toBe('2027-06-01');
    expect(detail.todayValue()).toBeNull();
    today.flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
  });

  it('não pede a projeção do vencimento quando o investimento falha', async () => {
    // Arrange e Act
    connect();
    httpMock
      .expectOne(ASSET_URL)
      .flush(errorEnvelope(404, 'Não encontramos este investimento.'), { status: 404, statusText: 'Not Found' });
    await settle();

    // Assert
    expect(detail.asset.error()).toBeInstanceOf(ApiError);
    httpMock.expectNone((req) => req.params.get('referenceDate') === '2027-06-01');
    httpMock.match(() => true);
  });

  it('deixa a projeção do vencimento ociosa, sem erro, quando o investimento falha (guarda de hasValue)', async () => {
    // Arrange e Act
    connect();
    httpMock
      .expectOne(ASSET_URL)
      .flush(errorEnvelope(404, 'Não encontramos este investimento.'), { status: 404, statusText: 'Not Found' });
    await settle();

    // Assert: sem investimento não há vencimento a pedir, e a falta dele não vira um erro do cartão do vencimento
    expect(detail.asset.status()).toBe('error');
    expect(detail.maturity.status()).toBe('idle');
    expect(detail.maturity.error()).toBeUndefined();
    expect(detail.maturityValue()).toBeNull();
    httpMock.match(() => true);
  });

  it('mantém a projeção anterior enquanto a nova data carrega (troca de data sem esqueleto)', async () => {
    // Arrange
    connect();
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle();
    flushMaturity();
    expect(detail.todayValue()?.referenceDate).toBe('2026-11-30'); // a página lê o sinal o tempo todo

    // Act
    query.set({ id: ASSET_ID, referenceDate: '2026-10-30' });
    TestBed.tick();

    // Assert: só a projeção de hoje é refeita; o investimento e o vencimento não dependem da data
    httpMock.expectNone(ASSET_URL);
    httpMock.expectNone((req) => req.params.get('referenceDate') === '2027-06-01');
    expect(detail.today.isLoading()).toBe(true);
    expect(detail.todayValue()?.referenceDate).toBe('2026-11-30');

    // Act
    projectionRequest('2026-10-30').flush(
      successEnvelope({ ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-10-30' }),
    );
    await settle();

    // Assert
    expect(detail.todayValue()?.referenceDate).toBe('2026-10-30');
  });

  it('descarta a projeção anterior quando a nova data falha (o erro não convive com valores velhos)', async () => {
    // Arrange
    connect();
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle();
    flushMaturity();
    expect(detail.todayValue()?.referenceDate).toBe('2026-11-30'); // a página lê o sinal o tempo todo

    // Act
    query.set({ id: ASSET_ID, referenceDate: '2026-10-31' });
    TestBed.tick();
    projectionRequest('2026-10-31').flush(
      errorEnvelope(
        400,
        'Não foi possível calcular o investimento "Reserva". Não temos a cotação do CDI de 30/10/2026. Escolha uma data até esse dia.',
      ),
      {
        status: 400,
        statusText: 'Bad Request',
      },
    );
    await settle();

    // Assert
    expect(detail.todayValue()).toBeNull();
    expect(detail.today.error()).toMatchObject({
      status: 400,
      message:
        'Não foi possível calcular o investimento "Reserva". Não temos a cotação do CDI de 30/10/2026. Escolha uma data até esse dia.',
    });
  });

  it('descarta a projeção de outro investimento quando o id muda', async () => {
    // Arrange
    connect();
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle();
    flushMaturity();
    expect(detail.todayValue()?.referenceDate).toBe('2026-11-30'); // a página lê o sinal o tempo todo

    // Act
    query.set({ id: 'outro-id', referenceDate: null });
    TestBed.tick();

    // Assert
    expect(detail.todayValue()).toBeNull();
    httpMock.match(() => true);
  });

  it('recarrega o investimento e a projeção de hoje em reload() (T-145)', async () => {
    // Arrange
    connect();
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle();
    flushMaturity();

    // Act
    detail.reload();
    TestBed.tick();

    // Assert
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle();
    expect(detail.todayValue()).not.toBeNull();
  });

  it('recarrega só a projeção do vencimento em reloadMaturity() (T-144)', async () => {
    // Arrange
    connect();
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle();
    projectionRequest('2027-06-01').flush(errorEnvelope(400, 'Sem cotação.'), {
      status: 400,
      statusText: 'Bad Request',
    });
    await settle();

    // Act
    detail.reloadMaturity();
    TestBed.tick();

    // Assert
    httpMock.expectNone(ASSET_URL);
    projectionRequest('2027-06-01').flush(successEnvelope(exampleMaturityProjection()));
    await settle();
    expect(detail.maturityValue()?.totalNetAmount).toBe(1673.4);
  });

  describe('pontos do gráfico da projeção (decisão 1, T-292, T-297, T-298)', () => {
    /** As leituras do gráfico que ainda esperam resposta. */
    function pointRequests(): TestRequest[] {
      return httpMock.match(isChartPointRequest);
    }

    /** O valor líquido de cada data do gráfico nestes testes: 1000 e de 10 em 10, da data mais antiga à mais nova. */
    function netAmountOf(date: string): number {
      return 1000 + CHART_DATES.indexOf(date) * 10;
    }

    function flushPoints(requests: TestRequest[], flags: { projected?: boolean; estimated?: boolean } = {}): void {
      for (const request of requests) {
        const date = request.request.params.get('referenceDate') ?? '';
        request.flush(successEnvelope(exampleChartProjection(date, netAmountOf(date), flags)));
      }
    }

    /** Conecta, responde o investimento, hoje e o vencimento, e devolve as leituras do gráfico a caminho. */
    async function openUntilPoints(): Promise<TestRequest[]> {
      connect();
      httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle();
      flushMaturity();
      await settle();
      return pointRequests();
    }

    it('T-292 pede uma leitura para cada data do gráfico, só depois de o vencimento chegar, e nenhuma delas é a de hoje ou a do vencimento', async () => {
      // Arrange
      connect();
      httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle();

      // Assert: com o vencimento ainda a caminho não há data a pedir
      expect(pointRequests()).toHaveLength(0);
      expect(detail.chart()).toEqual({ status: 'loading' });

      // Act
      flushMaturity();
      await settle();
      const requests = pointRequests();

      // Assert
      expect(requests.map((request) => request.request.params.get('referenceDate'))).toEqual(CHART_DATES);
      expect(detail.chart()).toEqual({ status: 'loading' });
    });

    it('T-292 com menos de 14 datas (2 vagas), pede exatamente 2 leituras e o gráfico fecha com elas e o vencimento', async () => {
      // Arrange: um depósito em 2026-06-01 e vencimento em 2026-07-15, o que dá só a data do depósito e o dia 1 do mês
      connect();
      httpMock.expectOne(ASSET_URL).flush(successEnvelope({ ...exampleAsset(), maturityDate: '2026-07-15' }));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle();
      const oldest = (exampleMaturityProjection().positions ?? []).find(
        (position) => position.applicationDate === '2026-06-01',
      );

      // Act
      projectionRequest('2026-07-15').flush(
        successEnvelope({
          ...exampleMaturityProjection(),
          referenceDate: '2026-07-15',
          positions: oldest === undefined ? [] : [oldest],
        }),
      );
      await settle();
      const requests = pointRequests();

      // Assert
      expect(requests.map((request) => request.request.params.get('referenceDate'))).toEqual([
        '2026-06-01',
        '2026-07-01',
      ]);
      for (const request of requests) {
        request.flush(successEnvelope(exampleChartProjection(request.request.params.get('referenceDate') ?? '', 1000)));
      }
      await settle();
      const chart = detail.chart();
      expect(chart.status).toBe('ready');
      if (chart.status === 'ready') {
        expect(chart.points.map((point) => point.date)).toEqual(['2026-06-01', '2026-07-01', '2026-07-15']);
      }
    });

    it('T-297 com todas as leituras respondidas, entrega os pontos em ordem, com o vencimento no fim e o valor líquido da API', async () => {
      // Arrange e Act
      const requests = await openUntilPoints();
      flushPoints(requests);
      await settle();

      // Assert
      const chart = detail.chart();
      expect(chart.status).toBe('ready');
      if (chart.status !== 'ready') {
        return;
      }
      expect(chart.plan.first).toBe('2026-06-01');
      expect(chart.plan.maturity).toBe('2027-06-01');
      expect(chart.points.map((point) => point.date)).toEqual([...CHART_DATES, '2027-06-01']);
      expect(chart.points.map((point) => point.netAmount)).toEqual([
        1000, 1010, 1020, 1030, 1040, 1050, 1060, 1070, 1080, 1090, 1100, 1110, 1120, 1130, 1673.4,
      ]);
    });

    it('T-294 as flags da API decidem projetado e estimado, e o vencimento da carteira de exemplo vem projetado', async () => {
      // Arrange e Act
      const requests = await openUntilPoints();
      flushPoints(requests.slice(0, 7));
      flushPoints(requests.slice(7), { projected: true, estimated: true });
      await settle();

      // Assert
      const chart = detail.chart();
      if (chart.status !== 'ready') {
        throw new Error('O gráfico devia estar pronto.');
      }
      expect(chart.points.map((point) => point.projected)).toEqual([
        ...Array<boolean>(7).fill(false),
        ...Array<boolean>(7).fill(true),
        true, // o vencimento da fixture tem isProjected nos dois depósitos
      ]);
      expect(chart.points.map((point) => point.estimated)).toEqual([
        ...Array<boolean>(7).fill(false),
        ...Array<boolean>(7).fill(true),
        false,
      ]);
    });

    it('T-297 uma leitura que falha põe o gráfico em erro; reloadPoints() repete só as leituras em erro e o gráfico fica pronto', async () => {
      // Arrange
      const requests = await openUntilPoints();
      const failing = requests[3];
      flushPoints(requests.filter((request) => request !== failing));
      failing.flush(errorEnvelope(500, 'Falha.'), { status: 500, statusText: 'Server Error' });
      await settle();

      // Assert
      expect(detail.chart()).toEqual({ status: 'error', rateLimited: false });

      // Act
      detail.reloadPoints();
      TestBed.tick();
      const retried = pointRequests();

      // Assert: só a leitura que tinha falhado foi repetida, com a mesma data
      expect(retried).toHaveLength(1);
      expect(retried[0].request.params.get('referenceDate')).toBe('2026-09-01');
      httpMock.expectNone(ASSET_URL);
      flushPoints(retried);
      await settle();
      expect(detail.chart().status).toBe('ready');
    });

    it('T-339 uma leitura recusada com 429 marca o limite, mesmo com outra falha antes dela, e a repetição o limpa', async () => {
      // Arrange
      const requests = await openUntilPoints();
      const [failing, limited] = [requests[2], requests[5]];
      flushPoints(requests.filter((request) => request !== failing && request !== limited));
      failing.flush(errorEnvelope(500, 'Falha.'), { status: 500, statusText: 'Server Error' });

      // Act
      limited.flush(errorEnvelope(429, 'Foram muitas consultas em pouco tempo. Espere um minuto e tente de novo.'), {
        status: 429,
        statusText: 'Too Many Requests',
      });
      await settle();

      // Assert
      expect(detail.chart()).toEqual({ status: 'error', rateLimited: true });
      detail.reloadPoints();
      TestBed.tick();
      flushPoints(pointRequests());
      await settle();
      expect(detail.chart().status).toBe('ready');
    });

    it('T-297 reloadPoints() sem nenhuma leitura em erro não pede nada', async () => {
      // Arrange
      const requests = await openUntilPoints();
      flushPoints(requests);
      await settle();

      // Act
      detail.reloadPoints();
      TestBed.tick();

      // Assert
      expect(pointRequests()).toHaveLength(0);
    });

    it('T-297 erro na projeção do vencimento: nenhuma leitura do gráfico e o gráfico some', async () => {
      // Arrange
      connect();
      httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle();

      // Act
      projectionRequest(MATURITY_DATE).flush(errorEnvelope(400, 'Sem cotação.'), {
        status: 400,
        statusText: 'Bad Request',
      });
      await settle();

      // Assert
      expect(pointRequests()).toHaveLength(0);
      expect(detail.chart()).toEqual({ status: 'hidden' });
    });

    it('T-292 sem depósito na projeção do vencimento, não há gráfico nem leitura', async () => {
      // Arrange
      connect();
      httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle();

      // Act
      projectionRequest(MATURITY_DATE).flush(
        successEnvelope({ ...exampleMaturityProjection(), positionCount: 0, positions: [] }),
      );
      await settle();

      // Assert
      expect(pointRequests()).toHaveLength(0);
      expect(detail.chart()).toEqual({ status: 'hidden' });
    });

    it('T-298 trocar a data do Detalhe não refaz nenhuma leitura do gráfico: só a projeção de hoje é pedida', async () => {
      // Arrange
      const requests = await openUntilPoints();
      flushPoints(requests);
      await settle();
      const before = detail.chart();

      // Act
      query.set({ id: ASSET_ID, referenceDate: '2026-10-30' });
      TestBed.tick();

      // Assert
      expect(pointRequests()).toHaveLength(0);
      expect(detail.chart()).toBe(before);
      projectionRequest('2026-10-30').flush(
        successEnvelope({ ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-10-30' }),
      );
      await settle();
      expect(pointRequests()).toHaveLength(0);
      expect(detail.chart()).toBe(before);
    });

    it('T-297 recarregar o vencimento com o mesmo resultado não refaz as leituras do gráfico', async () => {
      // Arrange
      const requests = await openUntilPoints();
      flushPoints(requests);
      await settle();

      // Act
      detail.reloadMaturity();
      TestBed.tick();
      flushMaturity();
      await settle();

      // Assert
      expect(pointRequests()).toHaveLength(0);
      expect(detail.chart().status).toBe('ready');
    });

    it('com o investimento ainda a caminho, o gráfico não existe', () => {
      // Arrange e Act
      connect();

      // Assert
      expect(detail.chart()).toEqual({ status: 'hidden' });
      httpMock.match(() => true);
    });
  });
});
