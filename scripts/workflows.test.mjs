// Testes do que os workflows precisam por causa do login (W8, P9). Os YAML são lidos como texto, sem dependência nova; o
// `actionlint` e o `zizmor` conferem a sintaxe e a segurança. Rodam com `node --test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { PARTS } from './e2e-parts.mjs';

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

describe('ci.yml', () => {
  const ci = read('ci.yml');
  /** O texto de cada job, pelo nome dele no arquivo. */
  const jobs = Object.fromEntries(
    ci
      .slice(ci.indexOf('\njobs:\n') + '\njobs:\n'.length)
      .split(/^(?= {2}[\w-]+:$)/m)
      .map((text) => [/^ {2}([\w-]+):$/m.exec(text)?.[1], text])
      .filter(([name]) => name !== undefined),
  );
  const heavy = Object.keys(jobs).filter((name) => !['rapido', 'completo'].includes(name));
  const ONLY_PR_AND_MAIN = "github.event_name != 'push' || github.ref == 'refs/heads/main'";

  it('os nomes dos dois checks do ruleset da main não mudam', () => {
    assert.match(jobs.rapido, /^ {4}name: Verificações rápidas$/m);
    assert.match(jobs.completo, /^ {4}name: \$\{\{ .* && 'Build e testes' \|\| 'Build e testes \(só no PR\)' \}\}$/m);
  });

  it('no push de branch, em que o job final é pulado, o nome não é o do check exigido', () => {
    const name = /^ {4}name: \$\{\{ \((.*)\) && /m.exec(jobs.completo)?.[1];
    const condition = /^ {4}if: always\(\) && \((.*)\)$/m.exec(jobs.completo)?.[1];

    assert.equal(name, ONLY_PR_AND_MAIN);
    assert.equal(condition, ONLY_PR_AND_MAIN);
  });

  it('o job final depende de todos os jobs pesados', () => {
    const needs = /^ {4}needs: \[(.*)\]$/m.exec(jobs.completo)?.[1].split(', ');

    assert.deepEqual(needs?.sort(), heavy.sort());
    assert.ok(heavy.length > 0);
    assert.match(jobs.completo, /NEEDS: \$\{\{ toJSON\(needs\) \}\}\n\s+run: node scripts\/check-job-results\.mjs$/m);
  });

  it('os jobs pesados não dependem de nenhum outro, não cancelam uns aos outros e ficam fora do push de branch', () => {
    for (const name of heavy) {
      assert.doesNotMatch(jobs[name], /^ {4}needs:/m, name);
      assert.ok(jobs[name].includes(`\n    if: ${ONLY_PR_AND_MAIN}\n`), name);
      assert.doesNotMatch(jobs[name], /continue-on-error/, name);
      if (jobs[name].includes('matrix:')) assert.match(jobs[name], /fail-fast: false/, name);
    }
  });

  it('as partes sem API somam o --shard inteiro', () => {
    assert.match(jobs['e2e-sem-api'], /parte: \[1, 2\]/);
    assert.match(jobs['e2e-sem-api'], /run: npm run test:e2e -- --shard="\$PARTE\/2"/);
  });

  it('as partes com API são todas as do e2e-parts.mjs', () => {
    const parts = /parte: \[(.*)\]/.exec(jobs['e2e-com-api'])?.[1].split(', ');

    assert.deepEqual(parts, Object.keys(PARTS));
    assert.match(jobs['e2e-com-api'], /run: npm run e2e:api -- --parte="\$PARTE"/);
  });

  it('cada relatório tem um nome só dele, por job e por parte', () => {
    const names = [...ci.matchAll(/^ {10}name: (playwright-report.*)$/gm)].map((match) => match[1]);

    assert.equal(names.length, heavy.length);
    assert.equal(new Set(names).size, names.length);
    for (const name of heavy.filter((job) => jobs[job].includes('matrix:'))) {
      assert.match(jobs[name], /name: playwright-report-.*\$\{\{ matrix\.parte \}\}/, name);
    }
  });

  it('o push na main não o dispara: quem o chama é o release.yml, e a imagem só sai depois dele', () => {
    assert.match(ci, /\n {2}push:\n {4}branches-ignore: \[main\]\n/);
    assert.match(ci, /\n {2}workflow_call:\n/);
    assert.match(read('release.yml'), /uses: \.\/\.github\/workflows\/ci\.yml/);
    assert.match(read('release.yml'), /name: Publicar a imagem\n {4}needs: ci\n/);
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

describe('instalação dos navegadores', () => {
  // O script tem prazo e nova tentativa. Um `playwright install` solto trava o job até o limite dele.
  for (const [workflow, times] of [
    ['ci.yml', 3],
    ['release.yml', 1],
    ['e2e-latest.yml', 1],
  ]) {
    it(`o ${workflow} só instala navegador pelo script`, () => {
      const text = read(workflow);

      assert.doesNotMatch(text, /playwright install/);
      assert.equal(
        [...text.matchAll(/node scripts\/install-browsers\.mjs (?:chromium|"\$\{navegadores\[@\]\}")/g)].length,
        times,
      );
    });
  }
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
