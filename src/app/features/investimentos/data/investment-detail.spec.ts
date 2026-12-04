import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { ApiError } from '../../../core/http/api-error';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { InvestmentDetail } from './investment-detail';
import { exampleAssetProjectionWithTwoDeposits, exampleMaturityProjection } from './testing/projection-fixtures';

const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const ASSET_URL = `/api/Assets/${ASSET_ID}`;
const PROJECTION_URL = `/api/Assets/${ASSET_ID}/projection`;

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
      .flush(errorEnvelope(404, 'Título não encontrado.'), { status: 404, statusText: 'Not Found' });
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
      .flush(errorEnvelope(404, 'Título não encontrado.'), { status: 404, statusText: 'Not Found' });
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
    projectionRequest('2026-10-31').flush(errorEnvelope(400, 'Não há cotação para 31/10/2026.'), {
      status: 400,
      statusText: 'Bad Request',
    });
    await settle();

    // Assert
    expect(detail.todayValue()).toBeNull();
    expect(detail.today.error()).toMatchObject({ status: 400, message: 'Não há cotação para 31/10/2026.' });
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
});
