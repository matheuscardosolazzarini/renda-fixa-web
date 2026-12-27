import { formatNumber } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { appConfig } from './app.config';
import { exampleAsset, successEnvelope } from './core/http/testing/envelopes';
import { HiddenAmounts } from './core/preferences/hidden-amounts';
import { Session } from './core/session/session';
import { SESSION_LOCKS } from './core/session/session-lock';
import { FakeLocks, USER_A } from './core/session/testing/session-fakes';

describe('appConfig', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        provideHttpClientTesting(),
        { provide: SESSION_LOCKS, useValue: new FakeLocks() },
      ],
    });
  });

  it('fornece o LOCALE_ID pt-BR', () => {
    // Arrange / Act
    const locale = TestBed.inject(LOCALE_ID);

    // Assert
    expect(locale).toBe('pt-BR');
  });

  it('registra o interceptor do envelope: uma requisição a /api/ chega desembrulhada', async () => {
    // Arrange
    const http = TestBed.inject(HttpClient);
    const httpMock = TestBed.inject(HttpTestingController);
    const asset = exampleAsset();

    // Act
    const result = firstValueFrom(http.get<unknown>('/api/Assets'));
    httpMock.expectOne('/api/Assets').flush(successEnvelope([asset]));

    // Assert
    expect(await result).toEqual([asset]);
    httpMock.verify();
  });

  it('registra o interceptor da sessão: um 401 da carteira renova pela rota do login', async () => {
    // Arrange
    const http = TestBed.inject(HttpClient);
    const httpMock = TestBed.inject(HttpTestingController);

    // Act
    void firstValueFrom(http.get('/api/Assets')).catch(() => undefined);
    httpMock.expectOne('/api/Assets').flush(null, { status: 401, statusText: 'Unauthorized' });

    // Assert
    await vi.waitFor(() => {
      expect(httpMock.match('/api/auth/refresh')).toHaveLength(1);
    });
  });

  it('T-365 usa o backend que entrega o keepalive ao fetch, ao renovar e ao sair', async () => {
    // Arrange
    const auth = successEnvelope({ accessToken: 'token-a-1', expiresAt: '2026-12-24T12:15:00+00:00', user: USER_A });
    const fetch = vi.fn((url: string, init: RequestInit) =>
      Promise.resolve(
        url === '/api/auth/logout' && init.method === 'POST'
          ? new Response(null, { status: 204 })
          : new Response(JSON.stringify(auth), { status: 200 }),
      ),
    );
    vi.stubGlobal('fetch', fetch);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, { provide: SESSION_LOCKS, useValue: new FakeLocks() }],
    });
    const session = TestBed.inject(Session);

    // Act
    await session.renew();
    await session.signOut();

    // Assert
    expect(fetch.mock.calls.map(([url, init]) => [url, init.method, init.keepalive])).toEqual([
      ['/api/auth/refresh', 'POST', true],
      ['/api/auth/logout', 'POST', true],
    ]);
    expect(session.status()).toBe('signed-out');
    vi.unstubAllGlobals();
  });

  it('T-447 lê a preferência "Esconder valores" no início do app, antes de alguém pedir um valor', () => {
    // Arrange
    const storage = (document.defaultView as Window).localStorage;
    storage.setItem('rende-esconder-valores', '1');

    // Act: o app nasce, e só depois a escolha some do navegador
    TestBed.inject(Router);
    storage.clear();

    // Assert
    expect(TestBed.inject(HiddenAmounts).hidden()).toBe(true);
  });

  it('registra os dados de locale pt-BR: formatNumber usa ponto no milhar e vírgula nos decimais', () => {
    // Arrange
    const value = 1003.15;

    // Act
    const formatted = formatNumber(value, 'pt-BR', '1.2-2');

    // Assert
    expect(formatted).toBe('1.003,15');
  });

  it.each(['/cdi-e-inflacao?y=%', '/sobre-o-projeto?y=%', '/sobre-o-projeto?y=%E0%A4%A'])(
    'QA-W5-B03 abre a rota pedida, sem aviso no console, com um porcento malformado na query: %s',
    async (url) => {
      // Arrange
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const router = TestBed.inject(Router);
      const path = url.split('?')[0];

      // Act
      await router.navigateByUrl(url);

      // Assert
      expect(router.url.split('?')[0]).toBe(path);
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    },
  );

  it('QA-W5-B03 um % malformado no caminho abre a página não encontrada, na rota que a pessoa digitou (a barra mostra `/cdi%25`)', async () => {
    // Arrange
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const router = TestBed.inject(Router);

    // Act
    await router.navigateByUrl('/cdi%');

    // Assert
    expect(router.url).toBe('/cdi%25');
    expect(router.routerState.snapshot.root.firstChild?.data['notFound']).toBe(true);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
