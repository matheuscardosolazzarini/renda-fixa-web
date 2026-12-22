// Testes do servidor estático (QA-W5-B10). Rodam com `node --test` (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'serve-static.mjs');

async function freePort() {
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

/** Pede o caminho exatamente como veio, sem deixar o cliente reescrever `//`. */
function get(port, path) {
  return new Promise((resolve, reject) => {
    const pending = request({ host: '127.0.0.1', port, path, method: 'GET' }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    pending.on('error', reject);
    pending.end();
  });
}

describe('serve-static', () => {
  let directory;
  let port;
  let server;
  let exited = false;

  before(async () => {
    directory = mkdtempSync(join(tmpdir(), 'rende-static-'));
    writeFileSync(join(directory, 'index.html'), '<h1>raiz</h1>');
    port = await freePort();
    server = spawn(process.execPath, [SCRIPT, directory, String(port), '--spa'], { stdio: ['ignore', 'pipe', 'pipe'] });
    server.on('exit', () => {
      exited = true;
    });
    await new Promise((resolve, reject) => {
      server.stdout.once('data', resolve);
      server.once('error', reject);
    });
  });

  after(() => {
    server.kill();
    rmSync(directory, { recursive: true, force: true });
  });

  it('serve o index.html na raiz', async () => {
    const answer = await get(port, '/');

    assert.equal(answer.status, 200);
    assert.equal(answer.body, '<h1>raiz</h1>');
  });

  it('responde 400 a um pedido a // sem encerrar o servidor', async () => {
    const answer = await get(port, '//');

    assert.equal(answer.status, 400);
    assert.equal(exited, false);
    assert.equal((await get(port, '/')).status, 200);
  });

  it('responde 400 a um caminho que começa com // e tem host', async () => {
    const answer = await get(port, '//exemplo.com/x');

    assert.equal(answer.status, 400);
    assert.equal(exited, false);
  });
});
