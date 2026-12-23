// Testes de como o servidor falso do SGS entra nas stacks (W7, T-326): só nas de teste, nunca na de quem usa o app. Os
// Composes são lidos como texto, sem dependência nova. Rodam com `node --test` (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...parts) => readFileSync(join(ROOT, ...parts), 'utf8');

/** Um compose sem os comentários, para um comentário não satisfazer nem reprovar o teste. */
const compose = (...parts) => read(...parts).replace(/^\s*#.*$/gm, '');

describe('servidor falso do SGS nos Composes (T-326)', () => {
  for (const file of [['docker-compose.yml'], ['e2e', 'compose.yml']]) {
    it(`o ${file.join('/')} não cita o servidor falso: sozinho, continua com o Banco Central`, () => {
      const text = compose(...file);

      assert.doesNotMatch(text, /sgs/i);
      assert.doesNotMatch(text, /api\.bcb\.gov\.br/);
    });
  }

  it('o compose.sgs.yml aponta a API para o servidor falso e bloqueia o Banco Central', () => {
    const text = compose('e2e', 'compose.sgs.yml');

    assert.match(text, /^\s+Sgs__BaseUrl: http:\/\/sgs:8080\/$/m);
    assert.match(text, /extra_hosts:\s*\n\s+- ['"]?api\.bcb\.gov\.br:127\.0\.0\.1/);
    assert.match(text, /sgs:\s*\n\s+condition: service_healthy/);
  });

  it('o servidor falso usa a mesma imagem do Dockerfile, só lê a pasta dele e não publica porta', () => {
    const text = compose('e2e', 'compose.sgs.yml');
    const [, buildImage] = /^FROM\s+(\S+)\s+AS build$/m.exec(read('Dockerfile'));

    assert.ok(text.includes(`image: ${buildImage}\n`), `O serviço sgs precisa usar ${buildImage}.`);
    assert.match(text, /- \.\/e2e\/sgs:\/sgs:ro$/m);
    assert.doesNotMatch(text, /ports:/);
  });

  for (const script of ['e2e-api.mjs', 'smoke.mjs']) {
    it(`o ${script} junta o compose.sgs.yml, com as pastas relativas à raiz`, () => {
      const text = read('scripts', script);

      assert.match(text, /'compose\.sgs\.yml'/);
      assert.match(text, /'--project-directory',\s*root/);
    });
  }
});
