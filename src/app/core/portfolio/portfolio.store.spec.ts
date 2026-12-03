import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiEnvelopeInterceptor } from '../http/api-envelope.interceptor';
import { ApiError, GENERIC_ERROR_MESSAGE } from '../http/api-error';
import { errorEnvelope, successEnvelope } from '../http/testing/envelopes';
import { PortfolioStore } from './portfolio.store';
import { examplePortfolioSummary, examplePortfolioSummaryWithTwoAssets } from './testing/portfolio-fixtures';

const SUMMARY_PATH = '/api/Portfolio/summary';
const CDB_ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const TREASURY_ASSET_ID = '9c1d7a52-3b64-4e08-a1f5-6d2b8e0c4f37';

describe('PortfolioStore', () => {
  let store: InstanceType<typeof PortfolioStore>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([apiEnvelopeInterceptor])), provideHttpClientTesting()],
    });
    store = TestBed.inject(PortfolioStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function expectSummaryRequest(referenceDate: string | null): TestRequest {
    return httpMock.expectOne(
      (request) =>
        request.url === SUMMARY_PATH &&
        (referenceDate === null
          ? !request.params.has('referenceDate')
          : request.params.get('referenceDate') === referenceDate),
    );
  }

  it('começa parado, sem resumo e sem erro', () => {
    // Assert
    expect(store.status()).toBe('idle');
    expect(store.summary()).toBeNull();
    expect(store.error()).toBeNull();
    expect(store.referenceDate()).toBeNull();
    expect(store.investments()).toEqual([]);
    expect(store.usedDate()).toBeNull();
    expect(store.isProjected()).toBe(false);
    expect(store.isEstimated()).toBe(false);
  });

  it('pede o consolidado sem referenceDate quando load recebe null', () => {
    // Act
    store.load(null);

    // Assert
    const request = expectSummaryRequest(null);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys()).toEqual([]);
    expect(store.status()).toBe('loading');
    request.flush(successEnvelope(examplePortfolioSummary()));
    expect(store.status()).toBe('loaded');
  });

  it('pede o consolidado com referenceDate=2026-10-30 quando load recebe a data', () => {
    // Act
    store.load('2026-10-30');

    // Assert
    const request = expectSummaryRequest('2026-10-30');
    expect(store.referenceDate()).toBe('2026-10-30');
    request.flush(successEnvelope({ ...examplePortfolioSummary(), referenceDate: '2026-10-30' }));
    expect(store.usedDate()).toBe('2026-10-30');
  });

  it('guarda só a resposta da última chamada quando duas chamadas seguem uma à outra', () => {
    // Arrange
    store.load('2026-10-01');
    const older = expectSummaryRequest('2026-10-01');

    // Act
    store.load('2026-10-30');
    const newer = expectSummaryRequest('2026-10-30');
    newer.flush(successEnvelope({ ...examplePortfolioSummary(), referenceDate: '2026-10-30' }));

    // Assert
    expect(older.cancelled).toBe(true);
    expect(store.usedDate()).toBe('2026-10-30');
    expect(store.referenceDate()).toBe('2026-10-30');
    expect(store.status()).toBe('loaded');
  });

  it('mantém o resumo anterior enquanto carrega outra data', () => {
    // Arrange
    store.load(null);
    expectSummaryRequest(null).flush(successEnvelope(examplePortfolioSummary()));

    // Act
    store.load('2026-10-30');

    // Assert
    expect(store.status()).toBe('loading');
    expect(store.summary()?.totalNetAmount).toBe(1085.39);
    expect(store.investments()).toHaveLength(1);
    expectSummaryRequest('2026-10-30').flush(successEnvelope(examplePortfolioSummary()));
  });

  it('guarda a data pedida que gerou o resumo e só a troca quando a nova resposta chega', () => {
    // Arrange
    store.load('2018-01-02');
    expectSummaryRequest('2018-01-02').flush(
      successEnvelope({ ...examplePortfolioSummary(), referenceDate: '2018-01-02' }),
    );

    // Act
    store.load(null);

    // Assert
    expect(store.referenceDate()).toBeNull();
    expect(store.summaryRequestedDate()).toBe('2018-01-02');
    expectSummaryRequest(null).flush(successEnvelope(examplePortfolioSummary()));
    expect(store.summaryRequestedDate()).toBeNull();
  });

  it('zera a data pedida do resumo quando a chamada falha', () => {
    // Arrange
    store.load('2018-01-02');

    // Act
    expectSummaryRequest('2018-01-02').flush(errorEnvelope(400, 'Sem cotação.'), {
      status: 400,
      statusText: 'Bad Request',
    });

    // Assert
    expect(store.summary()).toBeNull();
    expect(store.summaryRequestedDate()).toBeNull();
  });

  it('monta um investimento por byAsset, na ordem dele, com os totais dele e o título certo', () => {
    // Arrange
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope(examplePortfolioSummaryWithTwoAssets()));

    // Assert
    const [first, second] = store.investments();
    expect(store.investments()).toHaveLength(2);
    expect(first.asset.id).toBe(TREASURY_ASSET_ID);
    expect(first.asset.name).toBe('Tesouro IPCA+ 2035');
    expect(first.asset.assetType).toBe('TreasuryBond');
    expect(first.asset.indexType).toBe('Ipca');
    expect(first.asset.rate).toBe(6);
    expect(first.asset.maturityDate).toBe('2035-05-15');
    expect(first.totalNetAmount).toBe(2124.61);
    expect(first.totalNetYield).toBe(124.61);
    expect(second.asset.id).toBe(CDB_ASSET_ID);
    expect(second.asset.name).toBe('QA-01 CDB XYZ 100% CDI');
    expect(second.asset.maturityDate).toBe('2027-06-01');
    expect(second.totalNetAmount).toBe(1085.39);
  });

  it('deixa o status em error, sem investimento incompleto, quando byAsset cita um título ausente de positions', () => {
    // Arrange
    const summary = examplePortfolioSummary();
    const orphan = { ...(summary.byAsset?.[0] ?? {}), assetId: 'ffffffff-0000-4000-8000-000000000000' };
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope({ ...summary, byAsset: [orphan] }));

    // Assert
    expect(store.status()).toBe('error');
    expect(store.error()).toBeInstanceOf(ApiError);
    expect(store.error()?.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(store.investments()).toEqual([]);
    expect(() => store.isEstimated()).not.toThrow();
    expect(() => store.estimatedNames()).not.toThrow();
    expect(() => store.isEmpty()).not.toThrow();
  });

  it('trata positions nulo e byAsset nulo como carteira vazia', () => {
    // Arrange
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope({ ...examplePortfolioSummary(), positions: null, byAsset: null }));

    // Assert
    expect(store.status()).toBe('loaded');
    expect(store.investments()).toEqual([]);
    expect(store.isEmpty()).toBe(true);
  });

  it('marca isEstimated com um único investimento estimado e lista os nomes na ordem de investments', () => {
    // Arrange
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope(examplePortfolioSummaryWithTwoAssets()));

    // Assert
    expect(store.isEstimated()).toBe(true);
    expect(store.estimatedNames()).toEqual(['Tesouro IPCA+ 2035']);
    expect(store.investments().map((item) => item.isEstimated)).toEqual([true, false]);
  });

  it('lista todos os nomes estimados na ordem de investments', () => {
    // Arrange
    const summary = examplePortfolioSummaryWithTwoAssets();
    const positions = (summary.positions ?? []).map((position) => ({
      ...position,
      projection: { ...position.projection, isEstimated: true },
    }));
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope({ ...summary, positions }));

    // Assert
    expect(store.estimatedNames()).toEqual(['Tesouro IPCA+ 2035', 'QA-01 CDB XYZ 100% CDI']);
  });

  it('não marca isEstimated quando nenhum investimento é estimado', () => {
    // Arrange
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope(examplePortfolioSummary()));

    // Assert
    expect(store.isEstimated()).toBe(false);
    expect(store.estimatedNames()).toEqual([]);
  });

  it('expõe isProjected da raiz e isProjected por investimento', () => {
    // Arrange
    const summary = examplePortfolioSummary();
    const positions = (summary.positions ?? []).map((position) => ({
      ...position,
      projection: { ...position.projection, isProjected: true },
    }));
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope({ ...summary, positions, isProjected: true }));

    // Assert
    expect(store.isProjected()).toBe(true);
    expect(store.investments()[0]?.isProjected).toBe(true);
  });

  it('marca isEmpty com positions vazio e deixa false com o resumo nulo', () => {
    // Assert
    expect(store.isEmpty()).toBe(false);

    // Arrange
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope({ ...examplePortfolioSummary(), positions: [], byAsset: [] }));

    // Assert
    expect(store.isEmpty()).toBe(true);
    expect(store.usedDate()).toBe('2026-11-30');
  });

  it('não marca isEmpty quando a carteira tem posições', () => {
    // Arrange
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope(examplePortfolioSummary()));

    // Assert
    expect(store.isEmpty()).toBe(false);
    expect(store.isProjected()).toBe(false);
  });

  it('deixa o status em error com o ApiError da API e repete com a mesma data em reload', () => {
    // Arrange
    store.load('2026-10-30');
    expectSummaryRequest('2026-10-30').flush(errorEnvelope(400, 'A data não pode ser futura.'), {
      status: 400,
      statusText: 'Bad Request',
    });
    expect(store.status()).toBe('error');
    expect(store.error()).toBeInstanceOf(ApiError);
    expect(store.error()?.message).toBe('A data não pode ser futura.');
    expect(store.error()?.status).toBe(400);

    // Act
    store.reload();

    // Assert
    expect(store.status()).toBe('loading');
    expect(store.error()).toBeNull();
    expectSummaryRequest('2026-10-30').flush(
      successEnvelope({ ...examplePortfolioSummary(), referenceDate: '2026-10-30' }),
    );
    expect(store.status()).toBe('loaded');
  });

  it('continua aceitando chamadas depois de um erro', () => {
    // Arrange
    store.load(null);
    expectSummaryRequest(null).flush(errorEnvelope(500, 'x'), { status: 500, statusText: 'Server Error' });

    // Act
    store.load('2026-10-30');
    expectSummaryRequest('2026-10-30').flush(successEnvelope(examplePortfolioSummary()));

    // Assert
    expect(store.status()).toBe('loaded');
  });

  it('recusa um consolidado sem byAsset como erro genérico', () => {
    // Arrange
    const withoutByAsset: Partial<ReturnType<typeof examplePortfolioSummary>> = {
      ...examplePortfolioSummary(),
      byAsset: undefined,
    };
    store.load(null);

    // Act
    expectSummaryRequest(null).flush(successEnvelope(withoutByAsset));

    // Assert
    expect(store.status()).toBe('error');
    expect(store.error()?.message).toBe(GENERIC_ERROR_MESSAGE);
  });
});
