// Testes da leitura do SHA da API no `e2e/compose.yml` (W5, P2). Rodam com `node --test` (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { readApiSha } from './api-sha.mjs';

const SHA = '4a78c1924e4f7742b2d4b613d4d1dc92fce30b08';
const OUTRO_SHA = '0123456789abcdef0123456789abcdef01234567';

const COMPOSE = `services:
  migrator:
    image: ghcr.io/matheuscardosolazzarini/renda-fixa-api:\${RENDE_API_MIGRATOR_TAG:-\${RENDE_API_TAG:-${SHA}}-migrator}
  api:
    image: ghcr.io/matheuscardosolazzarini/renda-fixa-api:\${RENDE_API_TAG:-${SHA}}
`;

describe('readApiSha', () => {
  it('lê o SHA padrão das imagens da API e da migração', () => {
    assert.equal(readApiSha(COMPOSE), SHA);
  });

  it('lê o SHA do e2e/compose.yml do repositório', () => {
    const compose = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'e2e', 'compose.yml'), 'utf8');

    assert.match(readApiSha(compose), /^[0-9a-f]{40}$/);
  });

  it('falha se o compose não traz nenhum SHA padrão', () => {
    assert.throws(() => readApiSha('services: {}\n'), /SHA da API/);
  });

  it('falha se a API e a migração apontam para SHAs diferentes', () => {
    const divergente = COMPOSE.replace(`RENDE_API_TAG:-${SHA}}-migrator`, `RENDE_API_TAG:-${OUTRO_SHA}}-migrator`);

    assert.throws(() => readApiSha(divergente), /diferentes/);
  });
});
