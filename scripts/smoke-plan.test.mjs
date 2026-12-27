// Testes do que o smoke roda (W8, P9): as três jornadas contra a imagem (T-428) e o passo do limite de login, com o login
// recriado nos limites padrão (T-427). Rodam com `node --test`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { JOURNEY_ARGS, LIMIT_VARIABLES, withDefaultLimits } from './smoke-plan.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...parts) => readFileSync(join(ROOT, ...parts), 'utf8').replaceAll('\r\n', '\n');
const smoke = () => read('scripts', 'smoke.mjs').replace(/^\s*\/\/.*$/gm, '');

/** Os testes que o Playwright escolheria, sem rodar nenhum: `projeto › título`. */
function listed(args) {
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  const run = spawnSync(process.execPath, [cli, 'test', ...args, '--list', '--reporter=list'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, RENDE_APP_URL: 'http://127.0.0.1:1', FORCE_COLOR: '0' },
  });
  assert.equal(run.status, 0, `${run.stdout}${run.stderr}`);
  return run.stdout.split('\n').filter((line) => /^\s*\[/.test(line));
}

describe('as três jornadas do smoke (T-428)', () => {
  it('J-01, J-02 e J-03 estão no que o smoke roda, uma vez cada', () => {
    const journeys = listed(JOURNEY_ARGS).filter((line) => line.includes('jornadas'));

    const found = journeys.map((line) => /(J-0\d)/.exec(line)?.[1] ?? line).sort();

    assert.deepEqual(found, ['J-01', 'J-02', 'J-03']);
  });

  it('o smoke roda essa seleção, menos no --http', () => {
    assert.match(smoke(), /if \(!httpOnly\) \{\s*playwright\(\.\.\.JOURNEY_ARGS\);\s*\}/);
  });
});

describe('o passo do limite de login do smoke (T-427)', () => {
  const raised = () => {
    const block = /const env = \{([\s\S]*?)\n\};/.exec(read('scripts', 'smoke.mjs'))[1];
    return [...block.matchAll(/(RENDE_\w+_PER_MINUTE): /g)].map((match) => match[1]);
  };

  it('tira do ambiente os limites altos do login, e nada mais', () => {
    const env = {
      RENDE_LOGINS_PER_MINUTE: '1000',
      RENDE_REGISTRATIONS_PER_MINUTE: '1000',
      RENDE_AUTH_REQUESTS_PER_MINUTE: '10000',
      RENDE_WRITES_PER_MINUTE: '1000',
      RENDE_WEB_PORT: '18090',
    };

    assert.deepEqual(withDefaultLimits(env), { RENDE_WRITES_PER_MINUTE: '1000', RENDE_WEB_PORT: '18090' });
    assert.equal(env.RENDE_LOGINS_PER_MINUTE, '1000', 'o ambiente dos outros passos não muda');
  });

  // Um limite do login que o smoke subisse e esta lista não tirasse faria o passo provar um número que não é o padrão.
  it('são todos os limites do login que o smoke sobe e que o Compose lê', () => {
    const auth = /^ {2}auth:\n((?:(?: {4,}.*)?\n)*)/m.exec(read('docker-compose.yml'))[1];
    const read_ = [...auth.matchAll(/\$\{(RENDE_\w+_PER_MINUTE):-/g)].map((match) => match[1]);

    assert.deepEqual([...LIMIT_VARIABLES].sort(), read_.sort());
    for (const variable of LIMIT_VARIABLES) assert.ok(raised().includes(variable), variable);
  });

  it('recria só o login, com os limites padrão, e roda o projeto depois de todos os outros passos, também no --http', () => {
    const text = smoke();
    const step = text.indexOf("playwright('--project=imagem-limite')");
    const recreate =
      /compose\(\['up', '-d', '--no-deps', '--force-recreate', 'auth'\], \{\s*env: withDefaultLimits\(env\)/;

    assert.ok(step > 0, 'o smoke não roda o projeto imagem-limite');
    assert.match(text, recreate);
    assert.ok(text.search(recreate) < step);
    assert.ok(step > text.indexOf("'--force-recreate', 'api'"), 'o passo vem depois do T-318');
    assert.doesNotMatch(text.slice(step + 1, text.indexOf('exitCode = 0')), /playwright\(|compose/);
    // Fora do `if` das jornadas.
    assert.doesNotMatch(/if \(!httpOnly\) \{[\s\S]*?\n {2}\}/.exec(text)[0], /imagem-limite/);
  });
});
