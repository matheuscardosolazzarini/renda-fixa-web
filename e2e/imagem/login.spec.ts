import { expect } from '@playwright/test';
import { expectSecurityHeaders } from '../support/cabecalhos';
import { rawRequest, type RawAnswer } from '../support/raw-http';
import { test } from '../support/csp';

// Projeto `imagem` (W8, T-346 a T-348): o Nginx leva `/api/auth` ao login e o resto de `/api` à API. Os textos esperados são
// os do contrato de cada um (`docs/API.md` do renda-fixa-auth e da renda-fixa-api). Os caminhos vão crus, porque um
// cliente que normaliza a URL mandaria outra coisa.

const API_401 = 'Entre na sua conta para continuar.';
const REFRESH_401 = 'Sua sessão terminou. Entre de novo.';
const LOGIN_401 =
  'E-mail ou senha incorretos. Depois de várias tentativas seguidas, a entrada fica bloqueada por alguns minutos.';

/** O `message` do envelope; a resposta que o Nginx dá sozinho não tem envelope. */
function message(answer: RawAnswer): unknown {
  return (JSON.parse(answer.body) as { message: unknown }).message;
}

/** Nem a chave pública nem o contrato do login. */
function expectNoInternalDocument(answer: RawAnswer, path: string): void {
  expect(answer.body, path).not.toContain('"keys"');
  expect(answer.body, path).not.toContain('"openapi"');
}

test('T-346 /api/auth/login chega ao login', async () => {
  // Act
  const response = await rawRequest({
    method: 'POST',
    path: '/api/auth/login',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ninguem@example.com', password: 'uma senha que ninguem tem' }),
  });

  // Assert
  expect(response.status).toBe(401);
  expect(message(response)).toBe(LOGIN_401);
  expectSecurityHeaders(response.headers, 'o 401 do login');
});

test('T-346 /api/Assets chega à API', async () => {
  // Act
  const response = await rawRequest({ path: '/api/Assets' });

  // Assert
  expect(response.status).toBe(401);
  expect(message(response)).toBe(API_401);
  expect(response.headers['www-authenticate']).toBe('Bearer');
  expectSecurityHeaders(response.headers, 'o 401 da API');
});

// Sem um `location` próprio, o Nginx redirecionaria para `/api/auth/` com a porta do contêiner.
test('T-346 /api/auth sem barra vai para o login, sem redirecionar para a porta interna', async () => {
  // Act
  const response = await rawRequest({ path: '/api/auth' });

  // Assert: só o login manda `no-store` num 404.
  expect(response.status).toBe(404);
  expect(response.headers.location).toBeUndefined();
  expect(response.headers['cache-control']).toContain('no-store');
  expectSecurityHeaders(response.headers, '/api/auth');
});

// Nenhum destes pode entregar o documento, seja qual for a recusa: 400 nas rotas de `/api`, 404 fora delas.
for (const path of [
  '/.well-known/jwks.json',
  '/openapi/v1.json',
  '/%2ewell-known/jwks.json',
  '/api/auth/../../.well-known/jwks.json',
  '/api/%2e%2e/openapi/v1.json',
  '/api/..%2f.well-known/jwks.json',
  '/api/auth/..%2f..%2fopenapi/v1.json',
  '/api/auth/a%2fb%2fc/../../../.well-known/jwks.json',
  '/api/auth/a%2Fb%2Fc/../../../openapi/v1.json',
]) {
  test(`T-347 ${path} não entrega a chave nem o contrato do login`, async () => {
    // Act
    const response = await rawRequest({ path });

    // Assert
    expect([400, 404]).toContain(response.status);
    expectNoInternalDocument(response, path);
  });
}

// O Nginx escolhe a rota pelo caminho decodificado e normalizado, mas repassa o original: nas rotas de `/api`, um caminho
// que os dois lados leriam de formas diferentes é recusado.
for (const path of [
  '/api/auth/a%2fb%2fc/../../../.well-known/jwks.json',
  '/api/auth/a%2Fb%2Fc/../../../openapi/v1.json',
  '/api/auth/..%5c..%5c.well-known/jwks.json',
  '/api/auth/x/%2e%2e/login',
  '/api/auth/x/%2E./login',
  '/api/auth/x/../login',
  '/api/auth/./login',
  '/api/auth/login/.',
  '/api/auth/x/..',
  '/api/Assets%2fx',
  '/api%2FAssets',
  '/api/Assets/%5C',
  '/api/%2e/Assets',
  '/api/./Assets',
  '/api/x/../Assets',
  '/api/Assets/..',
  '/api/.',
  '/x/../api',
  '/x/%2e%2e/api/auth',
  '/x%2f..%2fapi/auth/refresh',
  '/api/a%2f..%2f..%2fhealth',
  '/x/../health',
]) {
  test(`T-347 ${path} é recusado com 400, sem chegar a ninguém`, async () => {
    // Act
    const [read, write] = await Promise.all([rawRequest({ path }), rawRequest({ method: 'POST', path })]);

    // Assert: o envelope só vem da API e do login.
    for (const response of [read, write]) {
      expect(response.status).toBe(400);
      expect(response.body).not.toContain('statusCode');
      expectNoInternalDocument(response, path);
      expectSecurityHeaders(response.headers, path);
    }
  });
}

const SUSPICIOUS = '%2f..%2F%5c%2e%2e/../.';

for (const { method, path, status, text } of [
  { method: 'GET', path: `/api/Assets?x=${SUSPICIOUS}`, status: 401, text: API_401 },
  { method: 'GET', path: `/api?x=/../${SUSPICIOUS}`, status: 401, text: API_401 },
  { method: 'POST', path: `/api/auth/refresh?x=${SUSPICIOUS}`, status: 401, text: REFRESH_401 },
]) {
  test(`T-347 na consulta, a mesma sequência passa: ${method} ${path}`, async () => {
    // Act
    const response = await rawRequest({ method, path });

    // Assert
    expect(response.status).toBe(status);
    expect(message(response)).toBe(text);
  });
}

test('T-347 na consulta de /api/auth sem barra, a mesma sequência passa', async () => {
  // Act
  const response = await rawRequest({ path: `/api/auth?x=${SUSPICIOUS}` });

  // Assert
  expect(response.status).toBe(404);
  expect(response.headers['cache-control']).toContain('no-store');
});

// Pontos e percentuais que não mudam de sentido no caminho continuam passando.
for (const path of ['/api/x.json', '/api/..x', '/api/a..', '/api/...', '/api/a%20b', '/api/a%252fb']) {
  test(`T-347 ${path} não é recusado: chega à API`, async () => {
    // Act
    const response = await rawRequest({ path });

    // Assert
    expect(response.status).toBe(401);
    expect(message(response)).toBe(API_401);
  });
}

const AUTH_REQUESTS = [
  { method: 'POST', path: '/api/auth/register' },
  { method: 'POST', path: '/api/auth/login' },
  { method: 'POST', path: '/api/auth/refresh' },
  { method: 'POST', path: '/api/auth/logout' },
  { method: 'GET', path: '/api/auth/' },
  { method: 'GET', path: '/api/auth' },
];

for (const site of ['cross-site', 'same-site']) {
  for (const { method, path } of AUTH_REQUESTS) {
    test(`T-348 recusa ${method} ${path} com Sec-Fetch-Site ${site}, sem chamar o login`, async () => {
      // Act
      const response = await rawRequest({
        method,
        path,
        headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': site },
      });

      // Assert: o envelope só vem do login.
      expect(response.status).toBe(403);
      expect(response.body).not.toContain('statusCode');
      expect(response.headers['set-cookie']).toBeUndefined();
      expectSecurityHeaders(response.headers, path);
    });
  }
}

for (const site of ['same-origin', 'none', undefined]) {
  test(`T-348 com Sec-Fetch-Site ${site ?? 'ausente'}, renovar e sair chegam ao login`, async () => {
    // Arrange
    const headers = site === undefined ? {} : { 'Sec-Fetch-Site': site };

    // Act
    const refresh = await rawRequest({ method: 'POST', path: '/api/auth/refresh', headers });
    const logout = await rawRequest({ method: 'POST', path: '/api/auth/logout', headers });

    // Assert
    expect(refresh.status).toBe(401);
    expect(message(refresh)).toBe(REFRESH_401);
    expect(logout.status).toBe(204);
  });
}
