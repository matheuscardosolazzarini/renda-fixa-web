// Testes do servidor falso do SGS das stacks de teste (W7, T-323 a T-325). Os valores esperados são os do Banco Central
// (séries 12 e 433), e as datas vêm da regra da spec: o "hoje" é o `dataFinal` do pedido. Rodam com `node --test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { respond } from '../e2e/sgs/sgs.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CDI = 12;
const IPCA = 433;

const path = (series, from, to) =>
  `/dados/serie/bcdata.sgs.${String(series)}/dados?formato=json&dataInicial=${from}&dataFinal=${to}`;

/** As cotações de um pedido que tem dado, como `[{ data, valor }]`. */
function quotes(series, from, to) {
  const response = respond(path(series, from, to));
  assert.equal(response.status, 200, `${String(series)} de ${from} a ${to}: ${response.body}`);
  return JSON.parse(response.body);
}

const dates = (series, from, to) => quotes(series, from, to).map((item) => item.data);
const valueOn = (series, day, to) => quotes(series, day, to).find((item) => item.data === day)?.valor;

describe('CDI do SGS falso (T-323)', () => {
  // 22/12/2026 é uma terça-feira; o Natal (25/12) é uma sexta, e o servidor o devolve: quem o descarta é a API.
  for (const [day, dataFinal, last] of [
    ['numa terça', '22/12/2026', '21/12/2026'],
    ['numa segunda', '28/12/2026', '25/12/2026'],
    ['num sábado', '26/12/2026', '24/12/2026'],
    ['num domingo', '27/12/2026', '24/12/2026'],
  ]) {
    it(`com dataFinal ${day}, o último CDI é o de ${last}`, () => {
      assert.equal(dates(CDI, '14/12/2026', dataFinal).at(-1), last);
    });
  }

  it('traz todo dia de semana a partir de dataInicial, sem sábado nem domingo', () => {
    assert.deepEqual(dates(CDI, '17/12/2026', '24/12/2026'), [
      '17/12/2026',
      '18/12/2026',
      '21/12/2026',
      '22/12/2026',
      '23/12/2026',
    ]);
  });

  it('usa o valor do degrau certo na virada', () => {
    // O CDI mudou em 06/02/2020 e em 17/09/2026.
    assert.equal(valueOn(CDI, '05/02/2020', '31/03/2020'), '0.017089');
    assert.equal(valueOn(CDI, '06/02/2020', '31/03/2020'), '0.016137');
    assert.equal(valueOn(CDI, '16/09/2026', '30/09/2026'), '0.051660');
    assert.equal(valueOn(CDI, '17/09/2026', '30/09/2026'), '0.050788');
  });

  it('repete o último valor gravado depois da gravação', () => {
    const after = quotes(CDI, '01/03/2027', '10/03/2027');

    assert.equal(after.at(-1).data, '09/03/2027');
    assert.deepEqual(new Set(after.map((item) => item.valor)), new Set(['0.050788']));
  });

  it('começa na primeira cotação gravada, 02/01/2020, mesmo que o pedido comece antes', () => {
    assert.equal(dates(CDI, '01/01/2020', '10/01/2020')[0], '02/01/2020');
  });

  it('grava os 37 degraus, o primeiro de 02/01/2020 e o último de 17/09/2026', () => {
    const recorded = JSON.parse(readFileSync(join(ROOT, 'e2e', 'sgs', 'quotes.json'), 'utf8'));

    assert.equal(recorded.cdi.length, 37);
    assert.equal(recorded.cdi[0].from, '2020-01-02');
    assert.equal(recorded.cdi.at(-1).from, '2026-09-17');
    assert.match(recorded.source, /SGS/);
    assert.equal(recorded.recordedAt, '2026-12-22');
  });
});

describe('IPCA do SGS falso (T-324)', () => {
  it('traz o dia 1 de cada mês até o anterior ao de dataFinal, nunca o mês corrente', () => {
    assert.deepEqual(dates(IPCA, '01/08/2026', '22/12/2026'), ['01/08/2026', '01/09/2026', '01/10/2026', '01/11/2026']);
    assert.equal(dates(IPCA, '01/08/2026', '01/12/2026').at(-1), '01/11/2026');
    assert.equal(dates(IPCA, '01/08/2026', '30/11/2026').at(-1), '01/10/2026');
  });

  it('traz os valores do IBGE, inclusive os negativos', () => {
    assert.deepEqual(quotes(IPCA, '01/03/2020', '01/06/2020'), [
      { data: '01/03/2020', valor: '0.07' },
      { data: '01/04/2020', valor: '-0.31' },
      { data: '01/05/2020', valor: '-0.38' },
    ]);
  });

  it('grava os 83 meses, de 01/2020 a 11/2026, e repete o último depois', () => {
    const recorded = JSON.parse(readFileSync(join(ROOT, 'e2e', 'sgs', 'quotes.json'), 'utf8'));
    const last = recorded.ipca.at(-1);

    assert.equal(recorded.ipca.length, 83);
    assert.equal(recorded.ipca[0].month, '2020-01');
    assert.equal(last.month, '2026-11');
    assert.deepEqual(quotes(IPCA, '01/11/2026', '15/03/2027'), [
      { data: '01/11/2026', valor: last.value },
      { data: '01/12/2026', valor: last.value },
      { data: '01/01/2027', valor: last.value },
      { data: '01/02/2027', valor: last.value },
    ]);
  });
});

describe('respostas do SGS falso (T-325)', () => {
  it('responde 200 em JSON, no formato do SGS', () => {
    const response = respond(path(CDI, '02/01/2020', '07/01/2020'));

    assert.equal(response.status, 200);
    assert.match(response.contentType, /^application\/json/);
    assert.equal(
      response.body,
      '[{"data":"02/01/2020","valor":"0.017089"},{"data":"03/01/2020","valor":"0.017089"},{"data":"06/01/2020","valor":"0.017089"}]',
    );
  });

  for (const [name, url] of [
    ['CDI de um dia só, que ainda não saiu', path(CDI, '22/12/2026', '22/12/2026')],
    ['IPCA sem nenhum dia 1 no período', path(IPCA, '02/12/2026', '22/12/2026')],
    ['período antes da primeira cotação', path(CDI, '01/06/2019', '28/06/2019')],
  ]) {
    it(`responde 404 com o erro do SGS quando não há dado: ${name}`, () => {
      const response = respond(url);

      assert.equal(response.status, 404);
      assert.equal(JSON.parse(response.body).erro.statusCode, 404);
    });
  }

  for (const [name, url] of [
    ['outra série', path(11, '02/01/2020', '10/01/2020')],
    ['outro caminho', '/dados/serie/bcdata.sgs.12/outros?formato=json&dataInicial=02/01/2020&dataFinal=10/01/2020'],
    ['a raiz', '/'],
  ]) {
    it(`responde 404 em texto para ${name}`, () => {
      const response = respond(url);

      assert.equal(response.status, 404);
      assert.match(response.contentType, /^text\/plain/);
    });
  }

  for (const [name, url] of [
    ['sem data nenhuma', '/dados/serie/bcdata.sgs.12/dados?formato=json'],
    ['sem dataFinal', '/dados/serie/bcdata.sgs.433/dados?formato=json&dataInicial=01/01/2026'],
    ['dia que não existe', path(CDI, '31/02/2026', '10/03/2026')],
    ['data em outro formato', path(CDI, '2026-03-02', '10/03/2026')],
  ]) {
    it(`responde 400 para data ausente ou inválida: ${name}`, () => {
      assert.equal(respond(url).status, 400);
    });
  }
});
