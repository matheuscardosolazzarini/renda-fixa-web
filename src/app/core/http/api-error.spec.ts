import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { NEVER, firstValueFrom, timeout } from 'rxjs';
import { ApiError, CONNECTION_ERROR_MESSAGE, GENERIC_ERROR_MESSAGE, toApiError } from './api-error';
import { errorEnvelope } from './testing/envelopes';

describe('toApiError', () => {
  it('devolve o mesmo ApiError que recebeu', () => {
    // Arrange
    const original = new ApiError(404, 'Não encontramos este investimento.');

    // Act
    const result = toApiError(original);

    // Assert
    expect(result).toBe(original);
  });

  it('entrega a mensagem genérica para um erro desconhecido', () => {
    // Arrange
    const unknownError = new TypeError('falha qualquer');

    // Act
    const result = toApiError(unknownError);

    // Assert
    expect(result).toBeInstanceOf(ApiError);
    expect(result.message).toBe('Ocorreu um erro inesperado. Tente de novo.');
  });

  it('T-175 entrega a mensagem de conexão para o TimeoutError do rxjs', async () => {
    // Arrange
    vi.useFakeTimers();
    const pending = firstValueFrom(NEVER.pipe(timeout(1))).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(1);
    vi.useRealTimers();
    const timeoutError = await pending;

    // Act
    const result = toApiError(timeoutError);

    // Assert
    expect(result).toBeInstanceOf(ApiError);
    expect(result).toMatchObject({ status: 0, message: CONNECTION_ERROR_MESSAGE, connection: true });
  });

  it('T-169 marca como conexão o status 0 e 503 sem envelope, mas não os outros erros HTTP', () => {
    // Arrange
    const errors = [
      new HttpErrorResponse({ status: 0 }),
      new HttpErrorResponse({ status: 503 }),
      new HttpErrorResponse({ status: 400, error: errorEnvelope(400, 'Inválido.') }),
      new HttpErrorResponse({ status: 409, error: errorEnvelope(409, 'Conflito.') }),
      new HttpErrorResponse({ status: 500 }),
    ];

    // Act
    const results = errors.map(toApiError);

    // Assert
    expect(results.map(({ connection }) => connection)).toEqual([true, true, false, false, false]);
  });

  it('mantém a mensagem da API sem alteração para um 4xx com envelope', () => {
    // Arrange
    const message = 'Este investimento tem depósitos e não pode ser excluído.';
    const httpError = new HttpErrorResponse({ status: 400, error: errorEnvelope(400, message) });

    // Act
    const result = toApiError(httpError);

    // Assert
    expect(result).toMatchObject({ status: 400, message });
  });

  it.each(['', '   ', '\t\n', '\u00a0\u00a0'])(
    'QA-W5-B07 usa o texto genérico quando a mensagem de um 400 é vazia ou só tem espaços (%j)',
    (message) => {
      // Arrange
      const httpError = new HttpErrorResponse({ status: 400, error: errorEnvelope(400, message) });

      // Act
      const result = toApiError(httpError);

      // Assert
      expect(result).toMatchObject({ status: 400, message: GENERIC_ERROR_MESSAGE, connection: false });
    },
  );

  it('T-328 entrega os campos do envelope num 4xx', () => {
    // Arrange
    const body = errorEnvelope(400, 'Confira e tente de novo.', ['issueDate', 'maturityDate']);
    const httpError = new HttpErrorResponse({ status: 400, error: body });

    // Act
    const result = toApiError(httpError);

    // Assert
    expect(result).toMatchObject({ status: 400, fields: ['issueDate', 'maturityDate'] });
  });

  it.each([
    ['nulo', { fields: null }],
    ['ausente', {}],
    ['um texto', { fields: 'rate' }],
    ['um objeto', { fields: { rate: true } }],
    ['uma lista com algo que não é texto', { fields: ['rate', 1] }],
  ])('T-328 usa uma lista vazia quando fields é %s', (_case, override) => {
    // Arrange
    const body = { statusCode: 400, success: false, message: 'Confira e tente de novo.', data: null, ...override };
    const httpError = new HttpErrorResponse({ status: 400, error: body });

    // Act
    const result = toApiError(httpError);

    // Assert
    expect(result).toMatchObject({ status: 400, fields: [] });
  });

  it('T-328 nasce sem campos quando o erro não é um 4xx com envelope', () => {
    // Arrange
    const errors = [
      new ApiError(400, 'Confira e tente de novo.'),
      new HttpErrorResponse({ status: 500, error: errorEnvelope(500, 'Falha.', ['rate']) }),
      new HttpErrorResponse({ status: 0 }),
      new TypeError('falha qualquer'),
    ];

    // Act
    const results = errors.map(toApiError);

    // Assert
    expect(results).toMatchObject([{ fields: [] }, { fields: [] }, { fields: [] }, { fields: [] }]);
  });
});

describe('toApiError: acesso (W8)', () => {
  const ACCESS_MESSAGE = 'Não conseguimos confirmar o seu acesso agora. Espere um pouco e tente de novo.';

  it('T-369 mostra a mensagem do envelope num 503', () => {
    // Arrange
    const httpError = new HttpErrorResponse({ status: 503, error: errorEnvelope(503, ACCESS_MESSAGE) });

    // Act
    const result = toApiError(httpError);

    // Assert
    expect(result).toMatchObject({ status: 503, message: ACCESS_MESSAGE, connection: false, access: false });
  });

  it.each([500, 501, 502, 504])('T-369 continua genérico num %i com envelope', (status) => {
    // Arrange
    const httpError = new HttpErrorResponse({ status, error: errorEnvelope(status, 'Detalhe do servidor.') });

    // Act
    const result = toApiError(httpError);

    // Assert
    expect(result.message).toBe(GENERIC_ERROR_MESSAGE);
  });

  it.each([
    { header: '42', expected: 42 },
    { header: '0', expected: 0 },
    { header: 'Fri, 25 Dec 2026 12:00:00 GMT', expected: null },
    { header: '', expected: null },
  ])('lê o Retry-After em segundos ($header)', ({ header, expected }) => {
    // Arrange
    const httpError = new HttpErrorResponse({ status: 429, headers: new HttpHeaders({ 'Retry-After': header }) });

    // Act
    const result = toApiError(httpError);

    // Assert
    expect(result.retryAfterSeconds).toBe(expected);
  });
});
