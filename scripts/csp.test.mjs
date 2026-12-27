// O que o código precisa respeitar por causa da Content-Security-Policy (W8, P8). Rodam com `node --test`
// (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function files(folder, matches) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return files(path, matches);
    return matches(entry.name) ? [path] : [];
  });
}

const read = (path) => readFileSync(path, 'utf8');
const name = (path) => relative(root, path).replaceAll('\\', '/');

// Sem `'unsafe-inline'`, o navegador recusa o atributo `style` que o Angular copia do template. `[style.x]` e `[style]`
// passam, porque o Angular os grava pelo CSSOM; `[attr.style]` é o atributo de novo.
const STYLE_ATTRIBUTE = /(?<![\w.\-[])style\s*=\s*["'{]|\[attr\.style(?:\.[\w-]+)?\]/;
/** `host: { style: '…' }` de um componente ou diretiva: também vira o atributo. */
const HOST_STYLE = /\bhost\s*:\s*\{[^{}]*?(?:(?<![\w.'"[-])style|['"](?:attr\.)?style['"]|\[attr\.style\])\s*:/;

describe('nenhum template com o atributo style (T-425)', () => {
  const app = join(root, 'src', 'app');

  it('a regra pega o atributo e deixa passar o que vai pelo CSSOM', () => {
    for (const template of ['<p style="a: b">', "<p style='a: b'>", '<p [attr.style]="x()">', '<p style="{{ x }}">']) {
      assert.match(template, STYLE_ATTRIBUTE, template);
    }
    for (const template of [
      '<p [style.--i]="$index">',
      '<p [style.top]="y">',
      '<p [style]="x()">',
      '<p data-style="a">',
    ]) {
      assert.doesNotMatch(template, STYLE_ATTRIBUTE, template);
    }
    assert.match("host: { class: 'a', style: 'b: c' }", HOST_STYLE);
    assert.doesNotMatch("host: { '[style.--n]': 'count()' }", HOST_STYLE);
  });

  it('os arquivos .html e os templates escritos no .ts', () => {
    const templates = files(app, (file) => /(?<!\.spec)\.(html|ts)$/.test(file));
    assert.ok(templates.length > 50, 'não achei os templates');

    const offenders = templates.filter((path) => STYLE_ATTRIBUTE.test(read(path)) || HOST_STYLE.test(read(path)));

    assert.deepEqual(offenders.map(name), []);
  });

  it('o index.html', () => {
    assert.doesNotMatch(read(join(root, 'src', 'index.html')), STYLE_ATTRIBUTE);
  });
});

/** As pastas dos projetos que rodam contra o Nginx com a CSP: o `e2e:api` e o smoke. */
const WITH_CSP = [
  'api',
  'api-dados',
  'api-pronta',
  'api-vazia',
  'conta',
  'conta-login-parado',
  'escritas',
  'imagem',
  'imagem-limite',
  'imagem-sem-api',
  'jornadas',
  'rnf-05',
];

describe('os testes de ponta a ponta com a CSP (T-423)', () => {
  const specs = WITH_CSP.flatMap((folder) => files(join(root, 'e2e', folder), (file) => file.endsWith('.spec.ts')));

  it('nenhum teste desliga a CSP nem injeta estilo ou script que ela recusa', () => {
    const offenders = files(join(root, 'e2e'), (file) => file.endsWith('.ts')).filter((path) =>
      /\b(bypassCSP|addStyleTag|addScriptTag)\b/.test(read(path)),
    );

    assert.deepEqual(offenders.map(name), []);
  });

  // O `test` do Playwright puro não tem o fixture que reprova em `securitypolicyviolation`.
  it('todo spec contra o Nginx usa um test com o fixture de violação', () => {
    assert.ok(specs.length > 40, 'não achei os specs');

    const offenders = specs.filter((path) => {
      const imports = [...read(path).matchAll(/^import (?!type\b)\{([^}]*)\} from '([^']+)';/gms)];
      return imports.some(([, names, from]) => {
        const values = names.split(',').map((value) => value.trim().split(/\s+as\s+/)[0]);
        if (from === '@playwright/test') return values.includes('test');
        return from.endsWith('/sessao-simulada') && values.includes('test');
      });
    });

    assert.deepEqual(offenders.map(name), []);
  });

  it('os test com conta partem do que tem o fixture', () => {
    const session = read(join(root, 'e2e', 'support', 'session.ts'));
    const font = read(join(root, 'e2e', 'support', 'fonte-do-navegador.ts'));

    assert.match(session, /import \{[^}]*\btest as base\b[^}]*\} from '\.\/csp';/);
    assert.match(font, /export const apiTest = accountTest\.extend/);
    // Os dois contextos que o fixture da fonte abre fora do navegador do teste.
    assert.equal(font.match(/await watchCsp\(context\);/g)?.length, 2);
  });
});
