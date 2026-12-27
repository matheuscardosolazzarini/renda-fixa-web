import { Location } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { networkRetryInterceptor } from '../../../core/http/network-retry.interceptor';
import { errorEnvelope } from '../../../core/http/testing/envelopes';
import { Session } from '../../../core/session/session';
import { SESSION_CHANNEL } from '../../../core/session/session-channel';
import { SESSION_CLOCK } from '../../../core/session/session-clock';
import { sessionInterceptor } from '../../../core/session/session.interceptor';
import { SESSION_LOCKS } from '../../../core/session/session-lock';
import { authEnvelope, FakeChannel, FakeClock, FakeLocks, USER_A } from '../../../core/session/testing/session-fakes';
import { SignInPage } from '../pages/sign-in-page';
import { SignUpPage } from '../pages/sign-up-page';

export const LOGIN_URL = '/api/auth/login';
export const REGISTER_URL = '/api/auth/register';
export const REFRESH_URL = '/api/auth/refresh';

/** A senha dos testes, com o mínimo de 15 caracteres do cadastro. */
export const PASSWORD = 'uma senha com 15 ou mais';

@Component({ selector: 'rf-fake-elsewhere', template: '<h1>Outra tela</h1>' })
class Elsewhere {}

/**
 * As telas de entrar e de criar conta com a sessão e os interceptors de verdade, sem a porta do shell: aqui ninguém
 * navega sozinho depois de entrar. Os timers são os do Vitest (`vi.useFakeTimers()`), ligados pelo teste, que passa em `advance` como fazê-los andar.
 */
export function setUpAccountScreens(
  advance: (ms: number) => Promise<unknown>,
  options: { withoutLocks?: boolean } = {},
) {
  const locks = new FakeLocks();
  const channel = new FakeChannel();
  const clock = new FakeClock();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'entrar', component: SignInPage },
        { path: 'criar-conta', component: SignUpPage },
        { path: '**', component: Elsewhere },
      ]),
      provideHttpClient(withInterceptors([apiEnvelopeInterceptor, sessionInterceptor, networkRetryInterceptor])),
      provideHttpClientTesting(),
      { provide: SESSION_LOCKS, useValue: options.withoutLocks ? null : locks },
      { provide: SESSION_CHANNEL, useValue: channel },
      { provide: SESSION_CLOCK, useValue: clock },
    ],
  });
  const session = TestBed.inject(Session);
  const httpMock = TestBed.inject(HttpTestingController);
  let harness: RouterTestingHarness;

  const settle = async (ms = 0): Promise<void> => {
    await advance(ms);
    harness.detectChanges();
    await advance(5);
    harness.detectChanges();
  };

  /** Sem `signedIn`, a aba chega à tela como na vida real: a retomada já respondeu que está fora. */
  const open = async (url: string, { resume = true } = {}): Promise<void> => {
    if (resume) {
      void session.resume();
      await advance(0);
      for (const pending of httpMock.match(REFRESH_URL)) {
        pending.flush(errorEnvelope(401, 'Sua sessão terminou. Entre de novo.'), { status: 401, statusText: 'Erro' });
      }
      await advance(0);
    }
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await settle();
  };

  const go = async (url: string): Promise<void> => {
    await harness.navigateByUrl(url);
    await settle();
  };

  const root = (): HTMLElement => harness.routeNativeElement as HTMLElement;

  const input = (name: 'email' | 'password'): HTMLInputElement => {
    const found = root().querySelector<HTMLInputElement>(`input[name="${name}"]`);
    if (!found) throw new Error(`Sem o campo ${name}.`);
    return found;
  };

  const type = async (name: 'email' | 'password', value: string): Promise<void> => {
    const field = input(name);
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  };

  const fill = async (email = USER_A.email, password = PASSWORD): Promise<void> => {
    await type('email', email);
    await type('password', password);
  };

  const submitButton = (): HTMLButtonElement => {
    const found = root().querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!found) throw new Error('Sem o botão de envio.');
    return found;
  };

  /** Envia pelo botão, como a pessoa: o foco vai a ele. */
  const submit = async (): Promise<void> => {
    submitButton().focus();
    submitButton().click();
    await settle();
  };

  const button = (name: string): HTMLButtonElement => {
    const found = Array.from(root().querySelectorAll('button')).find((item) => item.textContent.includes(name));
    if (!found) throw new Error(`Sem o botão "${name}".`);
    return found;
  };

  const links = (name: string): HTMLAnchorElement[] =>
    Array.from(root().querySelectorAll('a')).filter((item) => item.textContent.trim() === name);

  const clickLink = async (name: string): Promise<void> => {
    const [link] = links(name);
    link.click();
    await settle();
  };

  const text = (): string => root().textContent.replace(/\s+/g, ' ');

  /** O texto do aviso de erro do alto, ou `null`. */
  const alert = (): HTMLElement | null => root().querySelector<HTMLElement>('[role="alert"]');

  /** A mensagem ligada ao campo, se ele estiver marcado. */
  const fieldError = (name: 'email' | 'password'): string | null => {
    const field = input(name);
    if (field.getAttribute('aria-invalid') !== 'true') return null;
    return field.closest('rf-field')?.querySelector('.rf-field__error')?.textContent.trim() ?? null;
  };

  const request = (url: string): TestRequest => httpMock.expectOne(url);

  const reply = async (pending: TestRequest, status: number, message: string, fields: readonly string[] = []) => {
    pending.flush({ ...errorEnvelope(status, message), fields }, { status, statusText: 'Erro' });
    await settle();
  };

  const succeed = async (pending: TestRequest, user = USER_A, status = 200): Promise<void> => {
    pending.flush(authEnvelope(user, 'token-a', status), { status, statusText: 'OK' });
    await settle();
  };

  return {
    session,
    httpMock,
    locks,
    channel,
    clock,
    settle,
    open,
    go,
    root,
    input,
    type,
    fill,
    submit,
    submitButton,
    button,
    links,
    clickLink,
    text,
    alert,
    fieldError,
    request,
    reply,
    succeed,
    url: (): string => TestBed.inject(Router).url,
    location: (): string => TestBed.inject(Location).path(),
  };
}

export type AccountScreens = ReturnType<typeof setUpAccountScreens>;
