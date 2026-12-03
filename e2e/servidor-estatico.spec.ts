import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

// O proxy de `scripts/serve-static.mjs --proxy` (P11, D-15): `/api` e `/health` vão para a API, o resto é estático.
// O teste sobe uma "API" de mentira só para ver o que chega nela; os testes contra a API de verdade são os do P11.

interface Seen {
  method: string | undefined;
  url: string | undefined;
  headers: IncomingHttpHeaders;
  body: string;
}

async function freePort(): Promise<number> {
  const probe = createNetServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const address = probe.address();
  await new Promise<void>((resolve) =>
    probe.close(() => {
      resolve();
    }),
  );
  if (address === null || typeof address === 'string') {
    throw new Error('Sem porta livre.');
  }
  return address.port;
}

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('Sem porta.');
  }
  return address.port;
}

async function waitUntilServing(url: string): Promise<void> {
  await expect
    .poll(
      async () =>
        fetch(url).then(
          () => true,
          () => false,
        ),
      { timeout: 15_000, message: `${url} não subiu` },
    )
    .toBe(true);
}

/** Uma pasta de mentira com um `index.html` e um `dados.json`. */
function staticFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), 'rende-static-'));
  writeFileSync(join(folder, 'index.html'), '<h1>spa</h1>');
  writeFileSync(join(folder, 'dados.json'), '{}');
  return folder;
}

function startStatic(port: number, args: string[]): ChildProcess {
  return spawn(process.execPath, ['scripts/serve-static.mjs', staticFolder(), String(port), '--spa', ...args], {
    stdio: 'ignore',
  });
}

test.describe('scripts/serve-static.mjs --proxy', () => {
  let upstream: Server;
  let upstreamPort: number;
  let seen: Seen[];
  let child: ChildProcess;
  let base: string;

  test.beforeEach(async () => {
    seen = [];
    upstream = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        seen.push({
          method: request.method,
          url: request.url,
          headers: request.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
        response.writeHead(request.url?.startsWith('/api/Teste') ? 418 : 200, {
          'Content-Type': 'application/json',
          'X-Da-Api': 'sim',
        });
        response.end(JSON.stringify({ veioDa: 'api' }));
      });
    });
    upstreamPort = await listen(upstream);
    const port = await freePort();
    base = `http://127.0.0.1:${String(port)}`;
    child = startStatic(port, ['--proxy', `http://127.0.0.1:${String(upstreamPort)}`]);
    await waitUntilServing(`${base}/`);
  });

  test.afterEach(async () => {
    child.kill();
    await new Promise<void>((resolve) =>
      upstream.close(() => {
        resolve();
      }),
    );
  });

  test('manda /api para a API com o método, o caminho, a consulta e o corpo, e devolve o status e o corpo dela', async () => {
    // Arrange
    const body = JSON.stringify({ name: 'E2E-x' });

    // Act
    const response = await fetch(`${base}/api/Teste/1?data=2026-09-01`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });

    // Assert
    expect(response.status).toBe(418);
    expect(response.headers.get('x-da-api')).toBe('sim');
    expect(await response.json()).toEqual({ veioDa: 'api' });
    expect(seen).toHaveLength(1);
    expect(seen[0]?.method).toBe('POST');
    expect(seen[0]?.url).toBe('/api/Teste/1?data=2026-09-01');
    expect(seen[0]?.body).toBe(body);
    expect(seen[0]?.headers['content-type']).toBe('application/json');
    expect(seen[0]?.headers.host).toBe(`127.0.0.1:${String(upstreamPort)}`);
  });

  test('manda /health para a API', async () => {
    // Act
    const response = await fetch(`${base}/health`);

    // Assert
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ veioDa: 'api' });
    expect(seen.map((item) => item.url)).toEqual(['/health']);
  });

  test('o que não é /api nem /health continua estático, com a volta para o index nas rotas do Angular', async () => {
    // Act
    const file = await fetch(`${base}/dados.json`);
    const route = await fetch(`${base}/investimentos/abc`);
    const apiLike = await fetch(`${base}/apiary`);

    // Assert
    expect(file.status).toBe(200);
    expect(file.headers.get('content-type')).toContain('application/json');
    expect(await route.text()).toBe('<h1>spa</h1>');
    expect(await apiLike.text()).toBe('<h1>spa</h1>');
    expect(seen).toEqual([]);
  });

  test('com a API fora do ar responde 502 com uma mensagem, sem derrubar o servidor', async () => {
    // Arrange
    await new Promise<void>((resolve) =>
      upstream.close(() => {
        resolve();
      }),
    );
    upstream = createServer();

    // Act
    const response = await fetch(`${base}/api/Assets`);
    const again = await fetch(`${base}/health`);

    // Assert
    expect(response.status).toBe(502);
    expect(await response.text()).toContain('API');
    expect(again.status).toBe(502);
  });
});

test.describe('scripts/serve-static.mjs sem --proxy', () => {
  test('/api continua caindo no index do modo SPA: sem --proxy nada vai para a API', async () => {
    // Arrange
    const port = await freePort();
    const child = startStatic(port, []);
    const base = `http://127.0.0.1:${String(port)}`;

    try {
      await waitUntilServing(`${base}/`);

      // Act
      const response = await fetch(`${base}/api/Assets`);

      // Assert
      expect(await response.text()).toBe('<h1>spa</h1>');
    } finally {
      child.kill();
    }
  });

  test('recusa um --proxy que não é uma URL http', async () => {
    // Arrange
    const port = await freePort();

    // Act
    const child = startStatic(port, ['--proxy', 'ftp://x']);
    const code = await new Promise<number | null>((resolve) => child.on('exit', resolve));

    // Assert
    expect(code).toBe(1);
  });
});
