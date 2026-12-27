// Testes do que tira senha, token e cookie da saída do Playwright (W8, P9). As formas vêm da saída real: o `Call log` de um
// pedido que falha traz os cabeçalhos, e o de um `fill`, o texto digitado. Rodam com `node --test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import RedactingReporter, { redact } from './redacting-reporter.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...parts) => readFileSync(join(ROOT, ...parts), 'utf8');

const JWT = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiI3YzFmMGU1MiJ9.c2lnbmF0dXJhLWRlLW1lbnRpcmE';
const COOKIE = '__Secure-rende-refresh=Zm9vYmFyLXRva2VuLWRlLXJlbm92YWNhbw';
const PASSWORD = 'rende-1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';
const DIM = '\u001b[2m';
const END = '\u001b[22m';

const callLog = [
  'apiRequestContext.post: connect ECONNREFUSED 127.0.0.1:18080',
  'Call log:',
  `${DIM}  - → POST http://127.0.0.1:18080/api/Assets${END}`,
  `${DIM}    - user-agent: Playwright/1.66.0${END}`,
  `${DIM}    - Authorization: Bearer ${JWT}${END}`,
  `${DIM}    - cookie: ${COOKIE}${END}`,
  `${DIM}    - set-cookie: ${COOKIE}; max-age=604799; path=/api/auth; secure; httponly${END}`,
  `${DIM}    - content-type: application/json${END}`,
].join('\n');

describe('o que sai da saída do Playwright', () => {
  it('o token e o cookie dos cabeçalhos do Call log', () => {
    const text = redact(callLog);

    assert.ok(!text.includes(JWT), text);
    assert.ok(!text.includes('Zm9vYmFy'), text);
    assert.match(text, /- Authorization: \[omitido\]/);
    assert.match(text, /- cookie: \[omitido\]/);
    assert.match(text, /- set-cookie: \[omitido\]/);
    assert.match(text, /user-agent: Playwright\/1\.66\.0/);
    assert.match(text, /content-type: application\/json/);
    assert.ok(text.includes(END), 'as cores do texto continuam');
  });

  for (const [name, input, secret] of [
    ['um JWT solto', `esperava outro, veio ${JWT} no corpo`, JWT],
    ['o cookie num texto', `cookies: ${COOKIE}, e mais nada`, 'Zm9vYmFy'],
    ['um token que não é JWT depois de Bearer', 'headers: Bearer token-opaco-de-teste-123', 'token-opaco-de-teste-123'],
    ['a senha sorteada, no Call log de um fill', `  - fill("${PASSWORD}")`, PASSWORD],
    ['a senha da conta A', `value: "rende-e2e-senha-da-conta-a"`, 'rende-e2e-senha-da-conta-a'],
    ['a senha da conta B', `fill("rende-e2e-senha-da-conta-b")`, 'rende-e2e-senha-da-conta-b'],
    ['a senha no corpo de um pedido', `{"email":"a@b.c","password":"qualquer coisa"}`, 'qualquer coisa'],
    ['o token no corpo de uma resposta', `{"data":{"accessToken":"opaco123456"}}`, 'opaco123456'],
  ]) {
    it(name, () => {
      const text = redact(input);

      assert.ok(!text.includes(secret), text);
      assert.match(text, /\[omitido\]/);
    });
  }

  // O texto das falhas precisa continuar explicando: nada disto é segredo.
  it('o resto fica como está', () => {
    for (const text of [
      'www-authenticate: Bearer',
      "expect(response.headers['www-authenticate']).toBe('Bearer')",
      'Expected: 401\nReceived: 429',
      'e-mail e2e-j01-1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed@example.com',
      'Digite a sua senha.',
      'set-cookie não veio',
    ]) {
      assert.equal(redact(text), text);
    }
  });
});

describe('o reporter', () => {
  const error = () => ({
    message: callLog,
    stack: `Error: ${callLog}\n    at e2e/x.spec.ts:1:1`,
    snippet: `> 1 | fill('${PASSWORD}')`,
    value: JWT,
    cause: { message: `Authorization: Bearer ${JWT}` },
  });
  const leaks = (value) => [JWT, 'Zm9vYmFy', PASSWORD].filter((secret) => JSON.stringify(value).includes(secret));

  // O `list` e o `html` leem os mesmos objetos depois: a troca é no próprio objeto.
  it('limpa os erros do teste, os dos passos e os de fora dos testes', () => {
    const reporter = new RedactingReporter();
    const failure = error();
    const step = { title: `Fill "${PASSWORD}"`, error: error() };
    const result = { error: failure, errors: [failure, error()] };
    const global = error();

    reporter.onStepEnd({}, result, step);
    reporter.onTestEnd({}, result);
    reporter.onError(global);

    assert.deepEqual(leaks([result, step, global]), []);
    assert.match(failure.message, /ECONNREFUSED/);
  });

  it('não escreve nada por conta própria', () => {
    assert.equal(new RedactingReporter().printsToStdio(), false);
  });

  // A ordem importa: quem vem antes na lista recebe o erro antes.
  it('é o primeiro reporter do playwright.config.ts', () => {
    assert.match(
      read('playwright.config.ts'),
      /reporter: \[\s*\['\.\/scripts\/redacting-reporter\.mjs'\],\s*\['list'\]/,
    );
  });

  // Se uma senha de teste mudar de forma, a regra deixa de pegar.
  it('pega as senhas que os testes usam', () => {
    const session = read('e2e', 'support', 'session.ts');
    const passwords = [...session.matchAll(/password: '([^']+)'/g)].map((match) => match[1]);

    assert.equal(passwords.length, 2);
    for (const password of passwords) assert.equal(redact(password), '[omitido]');
    assert.match(session, /password: `rende-\$\{randomUUID\(\)\}`/);
    assert.match(read('e2e', 'support', 'conta-de-teste.ts'), /password: `rende-\$\{randomUUID\(\)\}`/);
  });
});
