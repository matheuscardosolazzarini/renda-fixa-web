// Testes da resolução da imagem de migração para uma tag que anda, como a `latest` (W8, P9; T-429): ela só existe como
// `<sha>-migrator`, e o SHA sai do rótulo `org.opencontainers.image.revision` da própria imagem, na API e no login. Sem
// Docker: a consulta ao registro é um dublê. Rodam com `node --test` (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveMigratorTags } from './migrator-tags.mjs';

const API_IMAGE = 'ghcr.io/matheuscardosolazzarini/renda-fixa-api';
const AUTH_IMAGE = 'ghcr.io/matheuscardosolazzarini/renda-fixa-auth';
const API_SHA = '6236c39b627e8d74e5c734925675c68429af0536';
const AUTH_SHA = '3764ab4adb2431aeadfa6afaa70ede52a4a607da';
const BOTH_LATEST = { RENDE_API_TAG: 'latest', RENDE_AUTH_TAG: 'latest' };

/** Um `docker buildx imagetools inspect` de mentira, que anota o que foi pedido. */
function registry(answers) {
  const asked = [];
  const inspect = (reference) => {
    asked.push(reference);
    return { status: 0, stdout: '', stderr: '', ...answers[reference] };
  };
  return { asked, inspect };
}

const published = () =>
  registry({
    [`${API_IMAGE}:latest`]: { stdout: `${API_SHA}\n` },
    [`${AUTH_IMAGE}:latest`]: { stdout: `${AUTH_SHA}\n` },
  });

describe('imagem de migração de uma tag que anda (T-429)', () => {
  it('com as duas latest, a migração de cada um sai do rótulo da imagem dele', () => {
    const { asked, inspect } = published();

    const resolved = resolveMigratorTags(BOTH_LATEST, inspect);

    assert.deepEqual(resolved.variables, {
      RENDE_API_MIGRATOR_TAG: `${API_SHA}-migrator`,
      RENDE_AUTH_MIGRATOR_TAG: `${AUTH_SHA}-migrator`,
    });
    assert.deepEqual(asked, [`${API_IMAGE}:latest`, `${AUTH_IMAGE}:latest`]);
  });

  // Sem o `pull`, o Compose usaria a `latest` que já estivesse na máquina, de outro commit que o da migração.
  it('pede para baixar de novo a imagem de cada tag consultada', () => {
    const resolved = resolveMigratorTags(BOTH_LATEST, published().inspect);

    assert.deepEqual(resolved.pull, ['api', 'auth']);
  });

  it('a mensagem de cada um diz o commit e a migração usada', () => {
    const { messages } = resolveMigratorTags(BOTH_LATEST, published().inspect);

    assert.equal(messages.length, 2);
    assert.match(messages[0], new RegExp(`da API.*${API_SHA}.*${API_SHA}-migrator`));
    assert.match(messages[1], new RegExp(`do login.*${AUTH_SHA}.*${AUTH_SHA}-migrator`));
  });

  it('com só o login na latest, a API fica com o SHA do compose', () => {
    const { asked, inspect } = published();

    const resolved = resolveMigratorTags({ RENDE_AUTH_TAG: 'latest' }, inspect);

    assert.deepEqual(resolved.variables, { RENDE_AUTH_MIGRATOR_TAG: `${AUTH_SHA}-migrator` });
    assert.deepEqual(resolved.pull, ['auth']);
    assert.deepEqual(asked, [`${AUTH_IMAGE}:latest`]);
  });

  for (const [name, env] of [
    ['sem tag, o compose resolve sozinho', {}],
    ['com a tag vazia, vale o padrão do compose', { RENDE_API_TAG: '', RENDE_AUTH_TAG: '' }],
    ['com um SHA, o compose resolve sozinho', { RENDE_API_TAG: API_SHA, RENDE_AUTH_TAG: AUTH_SHA }],
    [
      'com a migração já dada, ela vale',
      { ...BOTH_LATEST, RENDE_API_MIGRATOR_TAG: 'x-migrator', RENDE_AUTH_MIGRATOR_TAG: 'y-migrator' },
    ],
  ]) {
    it(`${name}: nada é consultado nem mudado`, () => {
      const { asked, inspect } = published();

      const resolved = resolveMigratorTags(env, inspect);

      assert.deepEqual(resolved, { variables: {}, pull: [], messages: [] });
      assert.deepEqual(asked, []);
    });
  }

  for (const [name, label] of [
    ['ausente', ''],
    ['ausente, no texto do Go', '<no value>'],
    ['curto', '6236c39'],
    ['com um caractere a mais', `${API_SHA}a`],
    ['em maiúsculas', API_SHA.toUpperCase()],
    ['com uma segunda linha', `${API_SHA}\noutra coisa`],
    ['com texto que entraria no nome da imagem', `${API_SHA}-migrator`],
  ]) {
    for (const [service, tag, image] of [
      ['da API', 'RENDE_API_TAG', API_IMAGE],
      ['do login', 'RENDE_AUTH_TAG', AUTH_IMAGE],
    ]) {
      it(`com o rótulo ${name} na imagem ${service}, para com erro`, () => {
        const { inspect } = registry({ [`${image}:latest`]: { stdout: label } });

        assert.throws(
          () => resolveMigratorTags({ [tag]: 'latest' }, inspect),
          (error) => error.message.includes(`${image}:latest`) && /rótulo/.test(error.message),
        );
      });
    }
  }

  it('se a consulta ao registro falha, para com o motivo dela, mesmo que a saída pareça um SHA', () => {
    const { inspect } = registry({
      [`${AUTH_IMAGE}:latest`]: { status: 1, stdout: AUTH_SHA, stderr: 'ERROR: manifest unknown' },
    });

    assert.throws(() => resolveMigratorTags({ RENDE_AUTH_TAG: 'latest' }, inspect), /manifest unknown/);
  });

  it('se o docker nem roda, diz isso', () => {
    const inspect = () => ({ status: null, stdout: null, stderr: null, error: new Error('spawnSync docker ENOENT') });

    assert.throws(() => resolveMigratorTags(BOTH_LATEST, inspect), /ENOENT/);
  });
});
