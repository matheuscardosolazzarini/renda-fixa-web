// A instalação dos navegadores no CI, com um instalador falso que trava, falha ou funciona. Roda com `node --test`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { installBrowsers, installSteps } from './install-browsers.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FAKE = join(HERE, 'fixtures', 'fake-installer.mjs');
/** Prazo de uma tentativa que trava. As que funcionam terminam muito antes. */
const SHORT_MS = 2500;

let dir;
let logs;
let port;

/** Uma etapa do instalador falso: o que ele faz em cada chamada, e na última para sempre. */
const step = (name, ...plan) => ({
  name,
  command: [process.execPath, FAKE, join(dir, `${name}.log`), String(port), ...plan],
});
const calls = (name) => {
  const file = join(dir, `${name}.log`);
  return existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n') : [];
};
const install = (steps, options = {}) =>
  installBrowsers(steps, { attemptMs: SHORT_MS, graceMs: 2000, log: (line) => logs.push(line), ...options });

/** Uma porta livre agora: é a trava do instalador falso, como a do apt. */
async function freePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port: found } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return found;
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'rende-navegadores-'));
  logs = [];
  port = await freePort();
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('instalação dos navegadores', () => {
  it('que funciona de primeira roda cada etapa uma vez', async () => {
    await install([step('sistema', 'ok'), step('download', 'ok')]);

    assert.deepEqual(calls('sistema'), ['ok']);
    assert.deepEqual(calls('download'), ['ok']);
    assert.ok(!logs.some((line) => line.startsWith('::')));
  });

  it('que falha é repetida, e só a etapa que faltou', async () => {
    await install([step('sistema', 'ok'), step('download', 'falha', 'ok')], { attemptMs: 60_000 });

    assert.deepEqual(calls('sistema'), ['ok']);
    assert.deepEqual(calls('download'), ['falha', 'ok']);
    assert.match(logs.join('\n'), /::warning::A tentativa 1 .*download: saiu com 7/);
  });

  // O neto do instalador segura a trava, como o dpkg sob o apt e o sudo. A segunda tentativa sai com erro se ela sobrar.
  it('que trava é interrompida no prazo, sem deixar processo nem trava para a seguinte', async () => {
    const start = Date.now();

    await install([step('sistema', 'trava', 'ok')]);

    assert.ok(Date.now() - start >= SHORT_MS);
    assert.deepEqual(calls('sistema'), ['trava', 'ok']);
    assert.match(logs.join('\n'), /::warning::A tentativa 1 .*passou do prazo/);
  });

  it('que trava ignorando o SIGTERM é morta', async () => {
    await install([step('sistema', 'teima', 'ok')], { graceMs: 1000 });

    assert.deepEqual(calls('sistema'), ['teima', 'ok']);
  });

  it('que falha sempre para na terceira tentativa, dizendo a etapa e o motivo', async () => {
    await assert.rejects(install([step('sistema', 'ok'), step('download', 'falha')], { attemptMs: 60_000 }), {
      message: /em 3 tentativas .*Última falha: download: saiu com 7\. Nenhum teste rodou\./,
    });

    assert.deepEqual(calls('download'), ['falha', 'falha', 'falha']);
  });

  it('conserta o que ficou pela metade só antes de repetir, e o conserto que falha não conta', async () => {
    const repair = step('conserto', 'falha').command;

    await install([{ ...step('sistema', 'falha', 'ok'), repair }], { attemptMs: 60_000 });

    assert.deepEqual(calls('conserto'), ['falha']);
    assert.deepEqual(calls('sistema'), ['falha', 'ok']);
  });
});

describe('etapas do Playwright', () => {
  it('no Linux, as bibliotecas do sistema vêm separadas do download', () => {
    const commands = installSteps(['chromium', 'firefox'], true).map(({ command }) => command.slice(2));

    assert.deepEqual(commands, [
      ['install-deps', 'chromium', 'firefox'],
      ['install', 'chromium', 'firefox'],
    ]);
  });

  it('fora dele, só o download', () => {
    assert.deepEqual(
      installSteps(['chromium'], false).map(({ command }) => command.slice(2)),
      [['install', 'chromium']],
    );
  });

  for (const args of [[], ['webkit'], ['chromium', '--force']]) {
    it(`"${args.join(' ')}" é recusado sem instalar nada`, () => {
      const { status, stdout } = spawnSync(process.execPath, [join(HERE, 'install-browsers.mjs'), ...args], {
        encoding: 'utf8',
      });

      assert.equal(status, 1);
      assert.match(stdout, /^::error::Diga quais navegadores instalar/);
    });
  }
});
