// Testes da espera pela importação do Banco Central (L-06): `npm run e2e:api` e `npm run smoke` reiniciam a API quando o
// CDI e o IPCA não chegam. O relógio é falso: nenhum teste espera de verdade. Rodam com `node --test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { ATTEMPT_MS, MAX_ATTEMPTS, REQUIRED, findMissing, readMissing, waitForIndexImport } from './index-import.mjs';

const CDI = [{ referenceDate: '2025-02-03' }, { referenceDate: REQUIRED.to }];
const IPCA = [{ referenceDate: REQUIRED.ipcaMonth }];

/** Uma API de mentira: `readyOnAttempt` diz em qual tentativa a importação termina (0 = nunca). */
function fakeStack({ readyOnAttempt, readyAfterMs = 0, restart = () => undefined }) {
  let clock = 0;
  let attempt = 1;
  let attemptStart = 0;
  const lines = [];
  const restarts = [];
  return {
    lines,
    restarts,
    options: {
      readMissing: async () =>
        attempt === readyOnAttempt && clock - attemptStart >= readyAfterMs ? [] : ['CDI de 2026-09-01'],
      restartApi: () => {
        restarts.push(clock);
        restart();
        attempt += 1;
        attemptStart = clock;
      },
      log: (line) => lines.push(line),
      now: () => clock,
      sleep: async (ms) => {
        clock += ms;
      },
    },
  };
}

describe('waitForIndexImport', () => {
  it('não reinicia a API quando a importação termina na primeira tentativa', async () => {
    const stack = fakeStack({ readyOnAttempt: 1, readyAfterMs: 10_000 });

    await waitForIndexImport(stack.options);

    assert.equal(stack.restarts.length, 0);
    assert.match(stack.lines.at(-1), /tentativa 1 de 5.*terminou em 10 s/);
  });

  it('reinicia a API depois de 45 s e termina na tentativa seguinte', async () => {
    const stack = fakeStack({ readyOnAttempt: 2, readyAfterMs: 4000 });

    await waitForIndexImport(stack.options);

    assert.equal(ATTEMPT_MS, 45_000);
    assert.equal(stack.restarts.length, 1);
    assert.ok(stack.restarts[0] >= ATTEMPT_MS && stack.restarts[0] < ATTEMPT_MS + 5000);
    assert.match(stack.lines.at(-1), /tentativa 2 de 5.*terminou em 4 s/);
  });

  it('aceita a importação que só termina na última tentativa', async () => {
    const stack = fakeStack({ readyOnAttempt: MAX_ATTEMPTS });

    await waitForIndexImport(stack.options);

    assert.equal(stack.restarts.length, MAX_ATTEMPTS - 1);
  });

  it('falha depois de 5 tentativas, sem reiniciar de novo, dizendo o que faltou', async () => {
    const stack = fakeStack({ readyOnAttempt: 0 });

    await assert.rejects(waitForIndexImport(stack.options), (error) => {
      assert.match(error.message, /Banco Central/);
      assert.match(error.message, /5 tentativas de 45 s/);
      assert.match(error.message, /CDI de 2026-09-01/);
      assert.match(error.message, /L-06/);
      return true;
    });

    assert.equal(MAX_ATTEMPTS, 5);
    assert.equal(stack.restarts.length, 4);
  });

  it('registra cada tentativa no log, com o que faltou', async () => {
    const stack = fakeStack({ readyOnAttempt: 0 });

    await assert.rejects(waitForIndexImport(stack.options));

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const lines = stack.lines.filter((line) => line.includes(`tentativa ${String(attempt)} de 5`));
      assert.equal(lines.length, 2, `tentativa ${String(attempt)}: começo e fim`);
      assert.match(lines[1], /não terminou em 45 s.*CDI de 2026-09-01/);
    }
  });

  it('para na hora se o reinício falhar', async () => {
    const stack = fakeStack({
      readyOnAttempt: 0,
      restart: () => {
        throw new Error('docker compose restart falhou.');
      },
    });

    await assert.rejects(waitForIndexImport(stack.options), /restart falhou/);

    assert.equal(stack.restarts.length, 1);
  });
});

describe('findMissing', () => {
  it('não falta nada com o CDI e o IPCA do período', () => {
    assert.deepEqual(findMissing(CDI, IPCA), []);
  });

  it('aponta cada cotação que falta', () => {
    assert.equal(findMissing([], []).length, 3);
    assert.deepEqual(findMissing(CDI, []), [`IPCA de ${REQUIRED.ipcaMonth}`]);
    assert.deepEqual(findMissing([CDI[0]], IPCA), [`CDI de ${REQUIRED.to}`]);
    assert.deepEqual(findMissing([CDI[1]], IPCA), [`CDI de ${REQUIRED.cdiMonth}`]);
  });

  it('exige as mesmas datas do api-pronta', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..');
    const spec = readFileSync(join(root, 'e2e', 'api-pronta', 'api-pronta.spec.ts'), 'utf8');
    const data = readFileSync(join(root, 'e2e', 'support', 'e2e-data.ts'), 'utf8');
    const literals = new Set([...spec.matchAll(/'(\d{4}-\d{2}(?:-\d{2})?)'/g)].map(([, date]) => date));

    assert.deepEqual(literals, new Set([REQUIRED.from, REQUIRED.cdiMonth, REQUIRED.ipcaMonth]));
    assert.match(spec, /import \{ FIXED_DATE \} from '\.\.\/support\/e2e-data'/);
    assert.equal(/export const FIXED_DATE = '([^']+)'/.exec(data)?.[1], REQUIRED.to);
  });
});

describe('readMissing', () => {
  const respond = (status, body) => new Response(JSON.stringify(body), { status });

  it('lê o CDI e o IPCA do período pela API', async () => {
    const urls = [];
    const fetchFn = async (url) => {
      urls.push(url);
      return respond(200, { data: url.includes('/Cdi?') ? CDI : IPCA });
    };

    assert.deepEqual(await readMissing('http://api', fetchFn), []);
    assert.deepEqual(urls, [
      `http://api/api/Indexes/Cdi?from=${REQUIRED.from}&to=${REQUIRED.to}`,
      `http://api/api/Indexes/Ipca?from=${REQUIRED.from}&to=${REQUIRED.to}`,
    ]);
  });

  it('trata a API fora do ar e a resposta de erro como importação pendente', async () => {
    const refused = async () => {
      throw new Error('fetch failed');
    };

    assert.deepEqual(await readMissing('http://api', refused), ['a API não respondeu (fetch failed)']);
    assert.deepEqual(await readMissing('http://api', async () => respond(502, {})), [
      'a API não respondeu (status 502)',
    ]);
  });
});
