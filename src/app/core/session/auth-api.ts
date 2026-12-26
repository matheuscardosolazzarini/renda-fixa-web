import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import type { components } from '../../api/auth-schema';
import { ApiError, GENERIC_ERROR_MESSAGE } from '../http/api-error';
import { requireFields } from '../http/require-fields';
import { sessionRequestContext } from '../http/session-request';

export type Credentials = components['schemas']['LoginRequest'];
export type AuthResponse = components['schemas']['AuthResponse'];
export type SessionUser = components['schemas']['UserResponse'];

/** Confere o corpo de entrar, criar conta e renovar: sem token ou sem a conta, é uma falha, e não uma sessão. */
function readAuth(body: unknown): AuthResponse {
  const auth = requireFields<AuthResponse>(body, ['accessToken', 'user']);
  const user = requireFields<SessionUser>(auth.user, ['id', 'email']);
  if (typeof auth.accessToken !== 'string' || auth.accessToken === '' || typeof user.id !== 'string') {
    throw new ApiError(0, GENERIC_ERROR_MESSAGE);
  }
  return auth;
}

/**
 * As quatro chamadas do `renda-fixa-auth`. O token de renovação vai e volta num cookie que o script não lê. Renovar e
 * sair usam `keepalive`: uma recarga no meio não pode descartar a resposta que troca o cookie.
 */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  register(credentials: Credentials): Observable<AuthResponse> {
    return this.post('/api/auth/register', credentials);
  }

  login(credentials: Credentials): Observable<AuthResponse> {
    return this.post('/api/auth/login', credentials);
  }

  refresh(): Observable<AuthResponse> {
    return this.post('/api/auth/refresh', null, true);
  }

  /** Devolve o status da resposta: só o 204 encerra a sessão. */
  logout(): Observable<number> {
    return this.http
      .post('/api/auth/logout', null, { context: sessionRequestContext(), keepalive: true, observe: 'response' })
      .pipe(map((response) => response.status));
  }

  private post(url: string, body: Credentials | null, keepalive = false): Observable<AuthResponse> {
    return this.http.post<unknown>(url, body, { context: sessionRequestContext(), keepalive }).pipe(map(readAuth));
  }
}
