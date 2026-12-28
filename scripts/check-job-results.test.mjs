// A regra do job final do CI, "Build e testes" (D-16): só passa com todos os jobs em `success`. Rodam com `node --test`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'check-job-results.mjs');

/** Roda como no workflow: o `toJSON(needs)` chega por variável de ambiente. */
function run(needs) {
  const env = { ...process.env, NEEDS: needs };
  if (needs === undefined) delete env.NEEDS;
  return spawnSync(process.execPath, [SCRIPT], { env, encoding: 'utf8' });
}

const needs = (...results) =>
  JSON.stringify(Object.fromEntries(results.map((result, index) => [`job-${String(index)}`, { result, outputs: {} }])));

describe('resultado dos jobs do CI', () => {
  it('passa quando todos terminam em success', () => {
    const { status, stdout } = run(needs('success', 'success', 'success'));

    assert.equal(status, 0);
    assert.match(stdout, /job-2: success/);
  });

  for (const result of ['failure', 'cancelled', 'skipped', 'neutral', '']) {
    it(`reprova com um "${result}" no meio de success, e diz qual job foi`, () => {
      const { status, stdout, stderr } = run(needs('success', result, 'success'));

      assert.equal(status, 1);
      assert.match(`${stdout}${stderr}`, /::error::.*job-1/);
    });
  }

  it('mostra todos os que falharam, e não só o primeiro', () => {
    const { status, stdout, stderr } = run(needs('failure', 'success', 'skipped'));

    assert.equal(status, 1);
    assert.match(`${stdout}${stderr}`, /job-0 \(failure\), job-2 \(skipped\)/);
  });

  for (const [name, value] of [
    ['sem a variável', undefined],
    ['com a variável vazia', ''],
    ['sem job nenhum', '{}'],
    ['com um JSON quebrado', '{"imagem":'],
    ['com um job sem resultado', '{"imagem":{}}'],
    ['com null', 'null'],
  ]) {
    it(`reprova ${name}`, () => {
      assert.equal(run(value).status, 1);
    });
  }
});
