// T-381 (W8, D-18): o app não grava nada em `localStorage`, `sessionStorage` nem `IndexedDB`. A regra do ESLint impede, e
// aqui se confere que ela vale para o código do app e que ele não usa nenhum dos três. A única exceção (W9) é a preferência
// "Esconder valores", num arquivo só, e só com o `localStorage` (T-447).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { ESLint, Linter } from 'eslint';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STORAGES = ['localStorage', 'sessionStorage', 'indexedDB'];
const RULES = ['no-restricted-globals', 'no-restricted-properties'];
const PREFERENCE_FILE = 'src/app/core/preferences/hidden-amounts.ts';

/** Diz se o ESLint, com a configuração calculada para o arquivo, recusa um trecho de código. */
async function refusalsFor(file) {
  const config = await new ESLint({ cwd: root }).calculateConfigForFile(join(root, file));
  const rules = Object.fromEntries(RULES.map((name) => [name, config.rules[name]]));
  const linter = new Linter();
  return (code) =>
    linter.verify(code, {
      rules,
      languageOptions: { globals: Object.fromEntries(STORAGES.map((n) => [n, 'readonly'])) },
    });
}

/** Os quatro caminhos até um armazenamento. */
const waysTo = (storage) => [
  `${storage}.clear();`,
  `window.${storage}.clear();`,
  `this.document.defaultView?.${storage};`,
  `const { ${storage}: store } = window;`,
];

test('T-381 o ESLint recusa os três armazenamentos, por qualquer caminho, no código do app', async () => {
  const refusals = await refusalsFor('src/app/app.ts');

  for (const code of STORAGES.flatMap(waysTo)) {
    assert.ok(refusals(code).length > 0, code);
  }
  assert.equal(refusals('window.history.state;').length, 0);
  // Quem esbarra na regra fica sabendo onde está a exceção.
  assert.match(refusals('localStorage.clear();')[0].message, /D-18.*core\/preferences\/hidden-amounts\.ts/);
});

test('T-447 no arquivo da preferência, só o localStorage passa', async () => {
  const refusals = await refusalsFor(PREFERENCE_FILE);

  for (const code of waysTo('localStorage')) {
    assert.deepEqual(refusals(code), [], code);
  }
  for (const code of ['sessionStorage', 'indexedDB'].flatMap(waysTo)) {
    assert.ok(refusals(code).length > 0, code);
  }
});

test('T-447 a exceção não alcança outro arquivo da mesma pasta', async () => {
  const refusals = await refusalsFor('src/app/core/preferences/provide-hidden-amounts.ts');

  for (const code of STORAGES.flatMap(waysTo)) {
    assert.ok(refusals(code).length > 0, code);
  }
});

function sources(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === 'testing' ? [] : sources(path);
    return /(?<!\.spec)\.ts$/.test(entry.name) ? [path] : [];
  });
}

test('T-381 nenhum arquivo do app usa os três armazenamentos, menos o da preferência', () => {
  const offenders = sources(join(root, 'src')).filter((path) =>
    new RegExp(`\\b(?:${STORAGES.join('|')})\\s*(?:\\??\\.|\\[)`).test(readFileSync(path, 'utf8')),
  );

  assert.deepEqual(
    offenders.map((path) => relative(root, path).replaceAll('\\', '/')),
    [PREFERENCE_FILE],
  );
});
