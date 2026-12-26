// Testes dos contratos (W8, P1): são dois snapshots do OpenAPI, o da API e o do login, e um arquivo de tipos gerado de
// cada um (D-05). Rodam com `node --test` (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { contracts, findStaleContracts, generateSchema } from './api-schema.mjs';
import { readSnapshotArgs } from './api-snapshot.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fromRoot = (path) => relative(root, path).split(sep).join('/');

async function readSnapshot(name) {
  return JSON.parse(await readFile(join(root, 'openapi', name), 'utf8'));
}

function operations(snapshot) {
  return Object.entries(snapshot.paths).flatMap(([path, item]) =>
    Object.entries(item).map(([method, operation]) => ({ path, method, operation })),
  );
}

describe('contratos', () => {
  it('são dois, cada um com o seu snapshot e o seu arquivo de tipos', () => {
    const found = contracts.map(({ snapshotPath, schemaPath }) => [fromRoot(snapshotPath), fromRoot(schemaPath)]);

    assert.deepEqual(found, [
      ['openapi/renda-fixa-api.json', 'src/app/api/schema.ts'],
      ['openapi/renda-fixa-auth.json', 'src/app/api/auth-schema.ts'],
    ]);
  });

  it('os dois arquivos de tipos versionados correspondem aos snapshots', async () => {
    assert.deepEqual(await findStaleContracts(contracts), []);
  });

  it('o snapshot da API exige Bearer, com 401 e 503, só nas dez operações da carteira', async () => {
    const snapshot = await readSnapshot('renda-fixa-api.json');

    const secured = operations(snapshot).filter(({ operation }) => operation.security !== undefined);

    assert.equal(secured.length, 10);
    for (const { path, method, operation } of secured) {
      assert.match(path, /^\/api\/(Assets|Positions|Portfolio)(\/|$)/);
      assert.deepEqual(operation.security, [{ Bearer: [] }], `${method} ${path}`);
      assert.ok(operation.responses['401'], `${method} ${path} sem 401`);
      assert.ok(operation.responses['503'], `${method} ${path} sem 503`);
    }
  });

  it('o snapshot do login traz as rotas de criar conta, entrar, renovar e sair', async () => {
    const snapshot = await readSnapshot('renda-fixa-auth.json');

    const found = operations(snapshot)
      .filter(({ path }) => path.startsWith('/api/auth/'))
      .map(({ path, method }) => `${method} ${path}`)
      .sort();

    assert.deepEqual(found, [
      'post /api/auth/login',
      'post /api/auth/logout',
      'post /api/auth/refresh',
      'post /api/auth/register',
    ]);
  });
});

describe('findStaleContracts', () => {
  let folder;
  let pair;

  before(async () => {
    folder = await mkdtemp(join(tmpdir(), 'rende-contratos-'));
    pair = [];
    for (const name of ['um', 'dois']) {
      const snapshotPath = join(folder, `${name}.json`);
      const snapshot = {
        openapi: '3.0.1',
        info: { title: name, version: '1' },
        paths: { [`/api/${name}`]: { get: { responses: { 200: { description: 'ok' } } } } },
      };
      await writeFile(snapshotPath, JSON.stringify(snapshot), 'utf8');
      pair.push({ snapshotPath, schemaPath: join(folder, `${name}.ts`) });
    }
  });

  after(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  async function writeSchemas() {
    for (const { snapshotPath, schemaPath } of pair) {
      await writeFile(schemaPath, await generateSchema(snapshotPath), 'utf8');
    }
  }

  it('não aponta nada quando os dois estão em dia', async () => {
    await writeSchemas();

    assert.deepEqual(await findStaleContracts(pair), []);
  });

  it('aceita o arquivo com fim de linha do Windows', async () => {
    await writeSchemas();
    const text = await readFile(pair[0].schemaPath, 'utf8');
    await writeFile(pair[0].schemaPath, text.replaceAll('\n', '\r\n'), 'utf8');

    assert.deepEqual(await findStaleContracts(pair), []);
  });

  it('aponta o segundo quando só ele foi editado à mão', async () => {
    await writeSchemas();
    await writeFile(pair[1].schemaPath, '// editado\n', 'utf8');

    assert.deepEqual(await findStaleContracts(pair), [pair[1]]);
  });

  it('aponta o contrato cujo arquivo de tipos não existe', async () => {
    await writeSchemas();
    await rm(pair[0].schemaPath);

    assert.deepEqual(await findStaleContracts(pair), [pair[0]]);
  });
});

describe('readSnapshotArgs', () => {
  it('sem argumento, baixa da API local para o snapshot da API', () => {
    const { url, outputPath } = readSnapshotArgs([]);

    assert.equal(url, 'http://localhost:8080/swagger/v1/swagger.json');
    assert.equal(fromRoot(outputPath), 'openapi/renda-fixa-api.json');
  });

  it('só com o endereço, o destino continua sendo o snapshot da API', () => {
    const { url, outputPath } = readSnapshotArgs(['http://127.0.0.1:18081/swagger/v1/swagger.json']);

    assert.equal(url, 'http://127.0.0.1:18081/swagger/v1/swagger.json');
    assert.equal(fromRoot(outputPath), 'openapi/renda-fixa-api.json');
  });

  it('o segundo argumento é o destino, a partir da raiz do repositório', () => {
    const { url, outputPath } = readSnapshotArgs([
      'http://127.0.0.1:18083/openapi/v1.json',
      'openapi/renda-fixa-auth.json',
    ]);

    assert.equal(url, 'http://127.0.0.1:18083/openapi/v1.json');
    assert.equal(fromRoot(outputPath), 'openapi/renda-fixa-auth.json');
  });
});
