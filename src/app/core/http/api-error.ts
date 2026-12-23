import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import type { components } from '../../api/schema';

export type ApiEnvelope = components['schemas']['ObjectApiResponse'];

// Texto das telas de leitura da carteira (W3). Escritas usam writeErrorMessage.
export const CONNECTION_ERROR_MESSAGE = 'Não conseguimos carregar seus investimentos. Seus dados continuam salvos.';
export const GENERIC_ERROR_MESSAGE = 'Ocorreu um erro inesperado. Tente de novo.';

/**
 * Erro de chamada à API. `status` 0 significa sem status HTTP (rede, falha local ou corpo inválido): quem trata o erro
 * usa a `message`, que já é texto para o usuário, e não decide pelo status. `fields` são os campos do pedido que causaram
 * um 4xx, com o nome que têm no JSON (RN-21); quem decide onde mostrar o erro lê `fields`, nunca o texto.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly connection = false,
    readonly fields: readonly string[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** O corpo é um envelope `{ statusCode, success, message, data }` da API? */
export function isApiEnvelope(body: unknown): body is ApiEnvelope {
  return typeof body === 'object' && body !== null && typeof (body as ApiEnvelope).success === 'boolean';
}

const PROXY_UNAVAILABLE_STATUSES: readonly number[] = [502, 503, 504];

/** O `fields` do envelope; nulo, ausente ou fora do formato (uma lista de textos) vira lista vazia. */
function envelopeFields(value: unknown): readonly string[] {
  return Array.isArray(value) && value.every((field): field is string => typeof field === 'string') ? value : [];
}

/** Converte qualquer erro da chamada num `ApiError`, sem repassar texto técnico ao usuário. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (error instanceof TimeoutError) {
    return new ApiError(0, CONNECTION_ERROR_MESSAGE, true);
  }
  if (!(error instanceof HttpErrorResponse)) {
    return new ApiError(0, GENERIC_ERROR_MESSAGE);
  }

  const { status } = error;
  const envelope = isApiEnvelope(error.error) ? error.error : undefined;

  if (status === 0) {
    return new ApiError(0, CONNECTION_ERROR_MESSAGE, true);
  }
  if (envelope === undefined && PROXY_UNAVAILABLE_STATUSES.includes(status)) {
    return new ApiError(status, CONNECTION_ERROR_MESSAGE, true);
  }
  if (status >= 400 && status < 500 && typeof envelope?.message === 'string' && envelope.message.trim() !== '') {
    return new ApiError(status, envelope.message, false, envelopeFields(envelope.fields));
  }
  return new ApiError(status, GENERIC_ERROR_MESSAGE);
}
