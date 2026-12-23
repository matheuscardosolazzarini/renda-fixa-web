import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ApiError } from './api-error';
import { apiEnvelopeInterceptor } from './api-envelope.interceptor';
import { networkRetryInterceptor } from './network-retry.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from './testing/envelopes';

const CONNECTION_MESSAGE = 'Não conseguimos carregar seus investimentos. Seus dados continuam salvos.';
const URL = '/api/Assets';

describe('networkRetryInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor, networkRetryInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  /** Guarda o desfecho da requisição sem deixar uma rejeição solta enquanto o relógio é avançado. */
  function track<T>(result: Promise<T>): { outcome: () => { value?: T; error?: unknown; settled: boolean } } {
    const state: { value?: T; error?: unknown; settled: boolean } = { settled: false };
    result.then(
      (value) => {
        state.value = value;
        state.settled = true;
      },
      (error: unknown) => {
        state.error = error;
        state.settled = true;
      },
    );
    return { outcome: () => state };
  }

  function failNetwork(): void {
    httpMock.expectOne(URL).error(new ProgressEvent('error'));
  }

  it('repete o GET com falha de rede duas vezes, esperando 500 e 1.500 ms, e entrega a mensagem de conexão', async () => {
    // Arrange
    const request = track(firstValueFrom(http.get(URL)));

    // Act / Assert
    failNetwork();
    await vi.advanceTimersByTimeAsync(499);
    httpMock.expectNone(URL);
    await vi.advanceTimersByTimeAsync(1);

    failNetwork();
    await vi.advanceTimersByTimeAsync(1499);
    httpMock.expectNone(URL);
    await vi.advanceTimersByTimeAsync(1);

    failNetwork();
    await vi.advanceTimersByTimeAsync(0);

    const { error, settled } = request.outcome();
    expect(settled).toBe(true);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, message: CONNECTION_MESSAGE });
  });

  it('entrega os dados quando o GET recebe 503 e responde 200 na segunda tentativa', async () => {
    // Arrange
    const asset = exampleAsset();
    const request = track(firstValueFrom(http.get(URL)));

    // Act
    httpMock.expectOne(URL).flush('indisponível', { status: 503, statusText: 'Service Unavailable' });
    await vi.advanceTimersByTimeAsync(500);
    httpMock.expectOne(URL).flush(successEnvelope(asset));
    await vi.advanceTimersByTimeAsync(0);

    // Assert
    expect(request.outcome()).toEqual({ value: asset, settled: true });
  });

  it.each([502, 504])('repete o GET que recebe %i', async (status) => {
    // Arrange
    const asset = exampleAsset();
    const request = track(firstValueFrom(http.get(URL)));

    // Act
    httpMock.expectOne(URL).flush('proxy', { status, statusText: 'Proxy' });
    await vi.advanceTimersByTimeAsync(500);
    httpMock.expectOne(URL).flush(successEnvelope(asset));
    await vi.advanceTimersByTimeAsync(0);

    // Assert
    expect(request.outcome().value).toEqual(asset);
  });

  it.each([
    { status: 400, statusText: 'Bad Request', body: errorEnvelope(400, 'Dados inválidos.') },
    { status: 404, statusText: 'Not Found', body: errorEnvelope(404, 'Não encontramos este investimento.') },
    { status: 500, statusText: 'Internal Server Error', body: errorEnvelope(500, 'Erro interno.') },
  ])('não repete o GET que recebe $status', async ({ status, statusText, body }) => {
    // Arrange
    const request = track(firstValueFrom(http.get(URL)));

    // Act
    httpMock.expectOne(URL).flush(body, { status, statusText });
    await vi.advanceTimersByTimeAsync(5000);

    // Assert
    httpMock.expectNone(URL);
    expect(request.outcome().error).toMatchObject({ status });
  });

  it('não repete o POST com falha de rede', async () => {
    // Arrange
    const request = track(firstValueFrom(http.post(URL, { name: 'CDB' })));

    // Act
    failNetwork();
    await vi.advanceTimersByTimeAsync(5000);

    // Assert
    httpMock.expectNone(URL);
    expect(request.outcome().error).toMatchObject({ status: 0, message: CONNECTION_MESSAGE });
  });

  it.each(['put', 'delete'] as const)('não repete o %s com 503', async (method) => {
    // Arrange
    const request = track(firstValueFrom(http.request(method, URL)));

    // Act
    httpMock.expectOne(URL).flush('indisponível', { status: 503, statusText: 'Service Unavailable' });
    await vi.advanceTimersByTimeAsync(5000);

    // Assert
    httpMock.expectNone(URL);
    expect(request.outcome().error).toBeInstanceOf(ApiError);
  });

  it('não repete o GET fora de /api/', async () => {
    // Arrange
    const request = track(firstValueFrom(http.get('/health', { responseType: 'text' })));

    // Act
    httpMock.expectOne('/health').error(new ProgressEvent('error'));
    await vi.advanceTimersByTimeAsync(5000);

    // Assert
    httpMock.expectNone('/health');
    expect(request.outcome().settled).toBe(true);
  });

  it('converte o GET sem resposta em 15 s num ApiError de conexão, sem repetir', async () => {
    // Arrange
    const request = track(firstValueFrom(http.get(URL)));
    httpMock.expectOne(URL);

    // Act
    await vi.advanceTimersByTimeAsync(14999);
    expect(request.outcome().settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    // Assert
    const { error } = request.outcome();
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: CONNECTION_MESSAGE });
    await vi.advanceTimersByTimeAsync(5000);
    httpMock.expectNone(URL);
  });

  it('converte o POST sem resposta em 15 s num ApiError de conexão', async () => {
    // Arrange
    const request = track(firstValueFrom(http.post(URL, { name: 'CDB' })));
    httpMock.expectOne(URL);

    // Act
    await vi.advanceTimersByTimeAsync(15000);

    // Assert
    expect(request.outcome().error).toMatchObject({ message: CONNECTION_MESSAGE });
  });

  it('mantém o limite de 15 s somando as repetições', async () => {
    // Arrange
    const request = track(firstValueFrom(http.get(URL)));
    failNetwork();
    await vi.advanceTimersByTimeAsync(500);
    httpMock.expectOne(URL);

    // Act
    await vi.advanceTimersByTimeAsync(14499);
    expect(request.outcome().settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    // Assert
    expect(request.outcome().error).toMatchObject({ message: CONNECTION_MESSAGE });
  });

  it('entrega o 400 com envelope como ApiError com a mensagem da API, sem repetir (ordem dos interceptors)', async () => {
    // Arrange
    const message = 'Este investimento tem depósitos e não pode ser excluído.';
    const request = track(firstValueFrom(http.get(URL)));

    // Act
    httpMock.expectOne(URL).flush(errorEnvelope(400, message), { status: 400, statusText: 'Bad Request' });
    await vi.advanceTimersByTimeAsync(5000);

    // Assert
    httpMock.expectNone(URL);
    const { error } = request.outcome();
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, message });
  });
});
