// A prova de que a importação veio do servidor falso são os pedidos no log do serviço `sgs` (W7). Se o log não puder ser
// lido, a saída precisa dizer isso: "(0)" pareceria que ninguém pediu nada. Roda com `node --test`.
import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';

import { printSgsRequests } from './compose-logs.mjs';

const REQUEST = 'GET /dados/serie/bcdata.sgs.12/dados?formato=json 200';

/** Roda `printSgsRequests` com um `compose` falso e devolve o que foi para a saída e para o erro. */
function print(compose) {
  const out = [];
  const errors = [];
  const log = mock.method(console, 'log', (text) => out.push(String(text)));
  const error = mock.method(console, 'error', (text) => errors.push(String(text)));
  try {
    printSgsRequests(compose);
  } finally {
    log.mock.restore();
    error.mock.restore();
  }
  return { out: out.join('\n'), errors: errors.join('\n') };
}

describe('pedidos ao servidor falso do SGS', () => {
  it('conta os pedidos do log, sem os do healthcheck', () => {
    const result = print(() => ({ status: 0, stdout: `GET /health 200\n${REQUEST}\n`, stderr: '' }));

    assert.match(result.out, /Pedidos que o serviço sgs recebeu \(1\)/);
    assert.ok(result.out.includes(REQUEST));
    assert.equal(result.errors, '');
  });

  it('com o compose terminando em erro, diz que não conseguiu ler e não conta nada', () => {
    const result = print(() => ({ status: 1, stdout: '', stderr: 'no such service: sgs' }));

    assert.match(result.errors, /Não consegui ler os pedidos do serviço sgs.*no such service: sgs/);
    assert.equal(result.out, '');
  });

  it('com o compose sem rodar (error), diz o motivo e não conta nada', () => {
    const result = print(() => ({ status: null, error: new Error('spawnSync docker ENOENT'), stdout: null }));

    assert.match(result.errors, /Não consegui ler os pedidos do serviço sgs.*ENOENT/);
    assert.equal(result.out, '');
  });
});
