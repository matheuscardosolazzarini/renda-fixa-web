// As partes do `npm run e2e:api` (D-16). Rodam com `node --test`.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PARTS, projectsOf, readPart } from './e2e-parts.mjs';

describe('partes do e2e:api', () => {
  it('sem --parte, roda os projetos de sempre, na ordem de sempre', () => {
    assert.equal(readPart([]), undefined);
    assert.deepEqual(projectsOf(undefined), [
      'chromium-api',
      'firefox',
      'escritas',
      'conta',
      'conta-firefox',
      'conta-login-parado',
    ]);
  });

  it('nenhum projeto está em duas partes', () => {
    const all = Object.values(PARTS).flat();

    assert.equal(new Set(all).size, all.length);
  });

  it('lê a parte pedida, e só antes do `--`, que separa o que vai para o Playwright', () => {
    assert.equal(readPart(['--parte=contas']), 'contas');
    assert.equal(readPart(['--parte=carteira', '--', '--grep', 'T-1']), 'carteira');
    assert.equal(readPart(['--', '--parte=contas']), undefined);
  });

  for (const args of [
    ['--parte=outra'],
    ['--parte'],
    ['--parte='],
    ['--parte=toString'],
    ['--parte=contas', '--parte=carteira'],
  ]) {
    it(`recusa ${args.join(' ')}`, () => {
      assert.throws(() => readPart(args), /Use --parte=carteira ou --parte=contas/);
    });
  }
});
