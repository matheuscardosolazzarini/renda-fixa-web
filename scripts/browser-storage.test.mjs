// T-381 (W8, D-18): o app não grava nada em `localStorage`, `sessionStorage` nem `IndexedDB`. A regra do ESLint impede, e
// aqui se confere que ela vale para o código do app e que ele não usa nenhum dos três.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { ESLint, Linter } from 'eslint';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STORAGES = ['localStorage', 'sessionStorage', 'indexedDB'];
const RULES = ['no-restricted-globals', 'no-restricted-properties'];

test('T-381 o ESLint recusa os três armazenamentos, por qualquer caminho, no código do app', async () => {
  const config = await new ESLint({ cwd: root }).calculateConfigForFile(join(root, 'src/app/app.ts'));
  const rules = Object.fromEntries(RULES.map((name) => [name, config.rules[name]]));
  const linter = new Linter();
  const refused = (code) =>
    linter.verify(code, {
      rules,
      languageOptions: { globals: Object.fromEntries(STORAGES.map((n) => [n, 'readonly'])) },
    }).length > 0;

  for (const storage of STORAGES) {
    assert.ok(refused(`${storage}.clear();`), storage);
    assert.ok(refused(`window.${storage}.clear();`), `window.${storage}`);
    assert.ok(refused(`this.document.defaultView?.${storage};`), `defaultView.${storage}`);
    assert.ok(refused(`const { ${storage}: store } = window;`), `desestruturar ${storage}`);
  }
  assert.ok(!refused('window.history.state;'));
});

function sources(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === 'testing' ? [] : sources(path);
    return /(?<!\.spec)\.ts$/.test(entry.name) ? [path] : [];
  });
}

test('T-381 nenhum arquivo do app usa os três armazenamentos', () => {
  const offenders = sources(join(root, 'src')).filter((path) =>
    new RegExp(`\\b(?:${STORAGES.join('|')})\\s*(?:\\??\\.|\\[)`).test(readFileSync(path, 'utf8')),
  );

  assert.deepEqual(offenders, []);
});
