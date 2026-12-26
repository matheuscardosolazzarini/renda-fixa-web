// Testes do que os workflows precisam por causa do login (W8, P9). Os YAML são lidos como texto, sem dependência nova; o
// `actionlint` e o `zizmor` conferem a sintaxe e a segurança. Rodam com `node --test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(ROOT, '.github', 'workflows', name), 'utf8').replaceAll('\r\n', '\n');

describe('release.yml', () => {
  // O smoke roda depois do `docker logout`: o que faltar no `pull` seria baixado sem credencial.
  it('baixa a imagem do front e as da API e do login, com as migrações', () => {
    const pulls = [...read('release.yml').matchAll(/docker compose .* pull (.*)$/gm)].map((match) =>
      match[1].trim().split(/\s+/).sort(),
    );

    assert.deepEqual(pulls, [['api', 'auth', 'auth-migrator', 'migrator', 'web']]);
  });
});

describe('e2e-latest.yml', () => {
  it('roda o e2e:api com a API e o login na latest', () => {
    const step = /run: npm run e2e:api\n\s+env:\n((?:\s+RENDE_\w+: .*\n)+)/.exec(read('e2e-latest.yml'));

    assert.ok(step, 'não achei o passo do e2e:api com env');
    assert.deepEqual(
      step[1]
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .sort(),
      ['RENDE_API_TAG: latest', 'RENDE_AUTH_TAG: latest'],
    );
  });
});

describe('logs das stacks na falha', () => {
  for (const [workflow, logs] of [
    ['ci.yml', ['smoke-compose.log', 'e2e-api-compose.log']],
    ['release.yml', ['smoke-compose.log']],
    ['e2e-latest.yml', ['e2e-api-compose.log']],
  ]) {
    it(`o ${workflow} publica ${logs.join(' e ')}`, () => {
      for (const log of logs) assert.ok(read(workflow).includes(`test-results/${log}`), log);
    });
  }
});
