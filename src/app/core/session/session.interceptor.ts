import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { DOCUMENT, inject } from '@angular/core';
import { catchError, concat, concatMap, defer, EMPTY, from, NEVER, Observable, takeUntil, tap, throwError } from 'rxjs';
import { accessError, toApiError } from '../http/api-error';
import { SESSION_REQUEST } from '../http/session-request';
import { Session } from './session';
import { isWalletUrl } from './wallet-url';

const READ_METHODS: readonly string[] = ['GET', 'HEAD', 'OPTIONS'];

/**
 * Nos pedidos da carteira: anexa o token, resolve o 401 renovando uma vez e repetindo, e cala o que é de uma sessão que
 * acabou. Fica entre o envelope e a repetição de rede: vê o 401 cru, e cada repetição passa de novo pelo prazo.
 */
export const sessionInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(SESSION_REQUEST) || !isWalletUrl(req.url, inject(DOCUMENT).location.origin)) {
    return next(req);
  }

  const session = inject(Session);
  const write = READ_METHODS.includes(req.method) ? null : session.trackWrite(req.method, req.url);

  const send = (repeated: boolean): Observable<HttpEvent<unknown>> => {
    const { request, tokenVersion } = session.authorize(req);
    return next(request).pipe(
      catchError((error: unknown) => {
        if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
          return throwError(() => error);
        }
        write?.refused();
        if (repeated) {
          return throwError(accessError);
        }
        // Token já trocado por outro pedido: repete com o atual. Senão, renova uma vez.
        const renewed = session.isCurrentToken(tokenVersion)
          ? session.renew().then((outcome) => outcome === 'renewed')
          : Promise.resolve(true);
        return from(renewed).pipe(
          concatMap((canRepeat) => {
            if (!canRepeat) return throwError(accessError);
            write?.resent();
            return send(true);
          }),
        );
      }),
    );
  };

  let superseded = false;
  const current = send(false).pipe(
    tap({
      next: (event) => {
        if (event instanceof HttpResponse) write?.answered();
      },
      // Sem resposta, a escrita continua sem resultado conhecido.
      error: (error: unknown) => {
        if (!toApiError(error).connection) write?.answered();
      },
    }),
    takeUntil(session.generationOver.pipe(tap(() => (superseded = true)))),
  );
  // Um `EMPTY` faria o `firstValueFrom` rejeitar, e a tela da conta anterior reagir.
  return concat(
    current,
    defer(() => (superseded ? NEVER : EMPTY)),
  );
};
