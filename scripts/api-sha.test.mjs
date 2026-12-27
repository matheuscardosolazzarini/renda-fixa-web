// Testes da leitura do SHA da API (W5, P2; W6, T-320): ele mora no `e2e/compose.yml` e no `docker-compose.yml`, e os dois
// têm de fixar o mesmo. Rodam com `node --test` (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { readApiSha, readAuthSha, readSharedApiSha, readSharedAuthSha } from './api-sha.mjs';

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

describe('readSharedApiSha (T-320)', () => {
  const pontaAPonta = { name: 'e2e/compose.yml', text: COMPOSE };

  it('devolve o SHA quando os dois composes fixam o mesmo', () => {
    assert.equal(readSharedApiSha([pontaAPonta, { name: 'docker-compose.yml', text: COMPOSE }]), SHA);
  });

  it('falha se o docker-compose.yml fixa um SHA diferente do e2e/compose.yml', () => {
    const outro = { name: 'docker-compose.yml', text: COMPOSE.replaceAll(SHA, OUTRO_SHA) };

    assert.throws(() => readSharedApiSha([pontaAPonta, outro]), /diferentes.*e2e\/compose\.yml.*docker-compose\.yml/s);
  });

  it('falha dizendo qual compose não traz o SHA', () => {
    const vazio = { name: 'docker-compose.yml', text: 'services: {}\n' };

    assert.throws(() => readSharedApiSha([pontaAPonta, vazio]), /no docker-compose\.yml/);
  });

  it('o docker-compose.yml do repositório fixa o mesmo SHA do e2e/compose.yml', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..');
    const composes = ['e2e/compose.yml', 'docker-compose.yml'].map((name) => ({
      name,
      text: readFileSync(join(root, name), 'utf8'),
    }));

    assert.match(readSharedApiSha(composes), /^[0-9a-f]{40}$/);
  });
});

const AUTH_SHA = '3764ab4adb2431aeadfa6afaa70ede52a4a607da';
const AUTH_IMAGE = 'ghcr.io/matheuscardosolazzarini/renda-fixa-auth';

const AUTH_COMPOSE = `${COMPOSE}  auth-migrator:
    image: ${AUTH_IMAGE}:\${RENDE_AUTH_MIGRATOR_TAG:-\${RENDE_AUTH_TAG:-${AUTH_SHA}}-migrator}
  auth:
    image: ${AUTH_IMAGE}:\${RENDE_AUTH_TAG:-${AUTH_SHA}}
`;

describe('SHA do login (T-352)', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const composes = ['e2e/compose.yml', 'docker-compose.yml'].map((name) => ({
    name,
    text: readFileSync(join(root, name), 'utf8'),
  }));

  it('lê o SHA padrão das imagens do login e da migração dele, sem confundir com o da API', () => {
    assert.equal(readAuthSha(AUTH_COMPOSE), AUTH_SHA);
    assert.equal(readApiSha(AUTH_COMPOSE), SHA);
  });

  it('falha se o login e a migração dele apontam para SHAs diferentes', () => {
    const divergente = AUTH_COMPOSE.replace(
      `RENDE_AUTH_TAG:-${AUTH_SHA}}-migrator`,
      `RENDE_AUTH_TAG:-${OUTRO_SHA}}-migrator`,
    );

    assert.throws(() => readAuthSha(divergente), /diferentes/);
  });

  it('falha se os dois composes fixam logins diferentes', () => {
    const outro = { name: 'docker-compose.yml', text: AUTH_COMPOSE.replaceAll(AUTH_SHA, OUTRO_SHA) };

    assert.throws(
      () => readSharedAuthSha([{ name: 'e2e/compose.yml', text: AUTH_COMPOSE }, outro]),
      /login.*e2e\/compose\.yml.*docker-compose\.yml/s,
    );
  });

  it('os dois composes do repositório fixam os mesmos SHAs da API e do login', () => {
    assert.match(readSharedApiSha(composes), /^[0-9a-f]{40}$/);
    assert.match(readSharedAuthSha(composes), /^[0-9a-f]{40}$/);
    assert.notEqual(readSharedAuthSha(composes), readSharedApiSha(composes));
  });

  // Os workflows usam a saída inteira como o SHA da API.
  it('a saída do script é só o SHA da API', () => {
    const run = spawnSync(process.execPath, [join(root, 'scripts', 'api-sha.mjs')], { encoding: 'utf8' });

    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, `${readSharedApiSha(composes)}\n`);
  });
});
