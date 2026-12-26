import { expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { expectSecurityHeaders } from '../support/cabecalhos';
import { test } from '../support/csp';
import { rawRequest, type RawAnswer } from '../support/raw-http';

// Projeto `imagem-limite` (W8, P9; T-427): o limite de login conta o endereço que o Nginx viu, e não o que o cliente diz.
// Roda só no `npm run smoke`, por último, com o login recriado nos limites padrão dele: cada tentativa aqui gasta o limite
// deste endereço por um minuto. Os números e o texto são os do contrato do login (`docs/API.md`, "Limite de pedidos").

const LOGINS_PER_MINUTE = 10;
const WINDOW_SECONDS = 60;
const TOO_MANY_LOGINS = 'Foram muitas tentativas de entrar em pouco tempo. Espere um minuto e tente de novo.';
/** Uma conta que não existe: tentar várias vezes não bloqueia a de ninguém. */
const ATTEMPT = JSON.stringify({ email: 'limite@example.com', password: 'uma senha que ninguem tem' });

/** Um endereço da faixa reservada para documentação (RFC 5737), um diferente a cada `n`. */
const forged = (n: number): string => `203.0.113.${String(n)}`;

function logIn(forwardedFor?: string): Promise<RawAnswer> {
  return rawRequest({
    method: 'POST',
    path: '/api/auth/login',
    headers: {
      'Content-Type': 'application/json',
      ...(forwardedFor === undefined ? {} : { 'X-Forwarded-For': forwardedFor }),
    },
    body: ATTEMPT,
  });
}

/**
 * A mesma tentativa feita de dentro do contêiner do `web`, que o Nginx vê com outro endereço (o dele mesmo). Só mexe no
 * projeto do smoke, que o `scripts/smoke.mjs` informa.
 */
function logInFromAnotherAddress(): number {
  const project = process.env['RENDE_COMPOSE_PROJECT'] ?? '';
  if (project !== 'rende-smoke') {
    throw new Error(`T-427 precisa de RENDE_COMPOSE_PROJECT=rende-smoke (veio "${project}"): rode npm run smoke.`);
  }
  const root = dirname(test.info().config.configFile ?? '');
  const compose = ['compose', '--project-directory', root, '-f', join(root, 'docker-compose.yml'), '-p', project];
  const curl = ['curl', '--silent', '--output', '/dev/null', '--write-out', '%{http_code}'];
  const status = execFileSync(
    'docker',
    [
      ...compose,
      'exec',
      '-T',
      'web',
      ...curl,
      '--header',
      'Content-Type: application/json',
      '--data',
      ATTEMPT,
      'http://127.0.0.1:8080/api/auth/login',
    ],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  return Number(status.trim());
}

test('T-427 trocar o X-Forwarded-For a cada pedido não escapa do limite de login', async () => {
  // Arrange e Act: o limite inteiro, cada tentativa dizendo vir de um endereço diferente
  const allowed: number[] = [];
  for (let attempt = 1; attempt <= LOGINS_PER_MINUTE; attempt++) {
    allowed.push((await logIn(forged(attempt))).status);
  }
  const blocked = await logIn(forged(LOGINS_PER_MINUTE + 1));

  // Assert: a senha é conferida até o limite, e a tentativa seguinte é recusada
  expect(allowed).toEqual(Array<number>(LOGINS_PER_MINUTE).fill(401));
  expect(blocked.status).toBe(429);
  expect(JSON.parse(blocked.body)).toEqual({
    statusCode: 429,
    success: false,
    message: TOO_MANY_LOGINS,
    data: null,
    fields: [],
  });
  expect(blocked.headers['retry-after']).toMatch(/^\d+$/);
  expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  expect(Number(blocked.headers['retry-after'])).toBeLessThanOrEqual(WINDOW_SECONDS);
  expect(blocked.headers['cache-control']).toContain('no-store');
  expect(blocked.headers['set-cookie']).toBeUndefined();
  expectSecurityHeaders(blocked.headers, 'o 429 do login');

  // Sem o cabeçalho, com uma cadeia de endereços e com o do próprio Nginx: continua recusado
  for (const forwardedFor of [undefined, `${forged(100)}, ${forged(101)}`, '127.0.0.1']) {
    expect((await logIn(forwardedFor)).status, `X-Forwarded-For: ${String(forwardedFor)}`).toBe(429);
  }

  // Quem chega de outro endereço tem o próprio limite: o login conta o endereço que o Nginx viu, e não o do Nginx
  expect(logInFromAnotherAddress()).toBe(401);
});
