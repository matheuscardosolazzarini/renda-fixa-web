import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiEnvelopeInterceptor } from '../../http/api-envelope.interceptor';
import { networkRetryInterceptor } from '../../http/network-retry.interceptor';
import { errorEnvelope } from '../../http/testing/envelopes';
import { Session, SessionEnd } from '../session';
import { SESSION_CHANNEL } from '../session-channel';
import { SESSION_CLOCK } from '../session-clock';
import { sessionInterceptor } from '../session.interceptor';
import { SESSION_LOCKS } from '../session-lock';
import { authEnvelope, FakeChannel, FakeClock, FakeLocks, USER_A } from './session-fakes';

export const REFRESH_URL = '/api/auth/refresh';
export const LOGIN_URL = '/api/auth/login';
export const REGISTER_URL = '/api/auth/register';
export const LOGOUT_URL = '/api/auth/logout';

/** O desfecho de uma promessa ou observable, sem deixar rejeição solta enquanto o relógio anda. */
export interface Tracked<T> {
  settled: boolean;
  value?: T;
  error?: unknown;
}

export function track<T>(result: Promise<T>): Tracked<T> {
  const state: Tracked<T> = { settled: false };
  result.then(
    (value) => Object.assign(state, { settled: true, value }),
    (error: unknown) => Object.assign(state, { settled: true, error }),
  );
  return state;
}

/**
 * Sessão com os interceptors do app na ordem real, trava, canal e relógio falsos. Os timers são os do Vitest
 * (`vi.useFakeTimers()`), ligados pelo teste.
 */
export function setUpSession(
  advance: (ms: number) => Promise<unknown>,
  options: { withoutLocks?: boolean; locks?: FakeLocks } = {},
) {
  const locks = options.locks ?? new FakeLocks();
  const channel = new FakeChannel();
  const clock = new FakeClock();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiEnvelopeInterceptor, sessionInterceptor, networkRetryInterceptor])),
      provideHttpClientTesting(),
      { provide: SESSION_LOCKS, useValue: options.withoutLocks ? null : locks },
      { provide: SESSION_CHANNEL, useValue: channel },
      { provide: SESSION_CLOCK, useValue: clock },
    ],
  });
  const session = TestBed.inject(Session);
  const http = TestBed.inject(HttpClient);
  const httpMock = TestBed.inject(HttpTestingController);
  const ends: SessionEnd[] = [];
  session.ended.subscribe((end) => ends.push(end));

  /** Deixa as promessas e a trava andarem, sem passar tempo. */
  const settle = async (): Promise<void> => {
    await advance(0);
  };

  /** O único pedido esperando nessa URL, depois de a trava ser concedida. */
  const expectRequest = async (url: string): Promise<TestRequest> => {
    await settle();
    return httpMock.expectOne(url);
  };

  const fail = (request: TestRequest, status: number, message = 'Falhou.', headers?: Record<string, string>) => {
    request.flush(errorEnvelope(status, message), { status, statusText: 'Erro', headers });
  };

  const answerRefresh = async (user = USER_A, token = 'token-a-2'): Promise<TestRequest> => {
    const request = await expectRequest(REFRESH_URL);
    request.flush(authEnvelope(user, token));
    await settle();
    return request;
  };

  /** Deixa a aba dentro da conta, pela retomada. */
  const enter = async (user = USER_A, token = 'token-a-1'): Promise<void> => {
    void session.resume();
    await answerRefresh(user, token);
  };

  return { session, http, httpMock, locks, channel, clock, ends, settle, expectRequest, fail, answerRefresh, enter };
}
