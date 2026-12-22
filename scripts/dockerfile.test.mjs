// Testes do Dockerfile da imagem (W6, T-321). Rodam com `node --test` (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(root, name), 'utf8');

/** As imagens das linhas `FROM`, na ordem. */
function baseImages() {
  return [...read('Dockerfile').matchAll(/^FROM\s+(?:--\S+\s+)*(\S+)/gm)].map((match) => match[1]);
}

describe('Dockerfile (T-321)', () => {
  // O Dependabot não sobe o `node` (decisão da W6): é este teste que acusa a diferença para o `.nvmrc`.
  it('constrói o app com a mesma versão do Node do .nvmrc', () => {
    const version = read('.nvmrc').trim();

    const [build] = baseImages();

    assert.ok(build.startsWith(`node:${version}-`), `A base de build é ${build}; o .nvmrc pede o Node ${version}.`);
  });

  it('fixa as duas imagens base pelo digest', () => {
    const images = baseImages();

    assert.equal(images.length, 2);
    for (const image of images) {
      assert.match(image, /@sha256:[0-9a-f]{64}$/);
    }
  });
});
