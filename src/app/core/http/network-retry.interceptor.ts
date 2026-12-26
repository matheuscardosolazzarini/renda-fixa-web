import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { filter, retry, throwError, timeout, timer } from 'rxjs';
import { SESSION_REQUEST } from './session-request';

const API_PREFIX = '/api/';
const REQUEST_TIMEOUT_MS = 15_000;
/** Espera antes da 1ª e da 2ª repetição. */
const RETRY_DELAYS_MS: readonly number[] = [500, 1_500];
const RETRYABLE_STATUSES: readonly number[] = [0, 502, 503, 504];

function isTransientFailure(error: unknown): boolean {
  return error instanceof HttpErrorResponse && RETRYABLE_STATUSES.includes(error.status);
}

/**
 * Repete `GET` de `/api/` que falham por rede (status 0) ou por proxy fora do ar (502, 503, 504), até 2 vezes, e limita
 * cada requisição a 15 s. Nunca repete 4xx, 500, escrita nem o tempo esgotado. Os pedidos da sessão passam direto.
 *
 * Fica **depois** do `apiEnvelopeInterceptor` na lista: assim é interno a ele, vê o `HttpErrorResponse` bruto, e o
 * `catchError` do envelope converte tudo em `ApiError`, inclusive o `TimeoutError`. O `timeout` envolve as repetições,
 * então 15 s é o pior caso de espera da chamada inteira.
 */
export const networkRetryInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_PREFIX) || req.context.get(SESSION_REQUEST)) {
    return next(req);
  }

  const request$ =
    req.method === 'GET'
      ? next(req).pipe(
          retry({
            count: RETRY_DELAYS_MS.length,
            delay: (error: unknown, retryCount: number) =>
              isTransientFailure(error) ? timer(RETRY_DELAYS_MS[retryCount - 1]) : throwError(() => error),
          }),
        )
      : next(req);

  // O `timeout` do rxjs reinicia a cada evento emitido (o `HttpSentEvent` de cada tentativa, por exemplo). Só a
  // resposta final interessa aqui, então ela é o único evento: o prazo vale para a chamada inteira.
  // Atenção: o `filter` descarta todo evento que não é a resposta final, inclusive o de progresso (`reportProgress`).
  // Hoje nenhuma chamada da API usa progresso. Um upload com barra de progresso precisaria de outro caminho (por
  // exemplo, deixar esse pedido fora do prefixo `/api/` tratado aqui, ou deixar passar o `HttpProgressEvent`).
  return request$.pipe(
    filter((event) => event instanceof HttpResponse),
    timeout(REQUEST_TIMEOUT_MS),
  );
};
