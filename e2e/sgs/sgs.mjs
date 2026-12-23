// Servidor falso do SGS do Banco Central, só para as stacks de teste (W7, L-06): a resposta é uma função pura do caminho e
// da consulta, sem ler o relógio. O "hoje" é o `dataFinal` do pedido, então o servidor vale em qualquer data.
//
// As cotações são reais, gravadas uma vez em `quotes.json` (o CDI em degraus, o IPCA por mês); depois do último valor
// gravado, ele se repete.
// - CDI (série 12): todo dia de semana a partir de `dataInicial` e anterior ao último dia de semana que não passa de
//   `dataFinal`, porque o CDI de um dia só sai no dia útil seguinte. Feriado vai junto, e a API o descarta.
// - IPCA (série 433): o dia 1 de cada mês anterior ao mês de `dataFinal`.
//
// Só módulos nativos do Node.
import { readFileSync } from 'node:fs';

const quotes = JSON.parse(readFileSync(new URL('./quotes.json', import.meta.url), 'utf8'));
const DAY_MS = 86_400_000;
const SERIES = { 12: cdi, 433: ipca };
const SERIES_PATH = /^\/dados\/serie\/bcdata\.sgs\.(\d+)\/dados$/;

/** `aaaa-mm-dd` de um instante em UTC: as contas de data daqui não passam por fuso. */
const isoOf = (time) => new Date(time).toISOString().slice(0, 10);

const isWeekend = (time) => [0, 6].includes(new Date(time).getUTCDay());

/** `dd/MM/aaaa` para o instante em UTC; `null` se faltar, vier em outro formato ou não existir no calendário. */
function parseDate(text) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text ?? '');
  if (!match) {
    return null;
  }
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  const time = Date.parse(iso);
  return !Number.isNaN(time) && isoOf(time) === iso ? time : null;
}

/** Uma cotação no formato do SGS. */
function quote(time, value) {
  const [year, month, day] = isoOf(time).split('-');
  return { data: `${day}/${month}/${year}`, valor: value };
}

function cdi(from, to) {
  let notYetPublished = to;
  while (isWeekend(notYetPublished)) {
    notYetPublished -= DAY_MS;
  }
  const rows = [];
  for (let time = from; time < notYetPublished; time += DAY_MS) {
    const day = isoOf(time);
    const step = quotes.cdi.findLast((item) => item.from <= day);
    if (!isWeekend(time) && step) {
      rows.push(quote(time, step.value));
    }
  }
  return rows;
}

function ipca(from, to) {
  const start = new Date(from);
  const currentMonth = isoOf(to).slice(0, 7);
  const rows = [];
  for (let offset = 0; ; offset += 1) {
    const time = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1);
    const month = isoOf(time).slice(0, 7);
    if (month >= currentMonth) {
      return rows;
    }
    const recorded = quotes.ipca.findLast((item) => item.month <= month);
    if (time >= from && recorded) {
      rows.push(quote(time, recorded.value));
    }
  }
}

const json = (status, body) => ({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) });
const text = (status, body) => ({ status, contentType: 'text/plain; charset=utf-8', body });

/** A resposta `{ status, contentType, body }` para o caminho com a consulta, como o `request.url` do `node:http`. */
export function respond(requestUrl) {
  const url = new URL(requestUrl, 'http://sgs');
  const series = SERIES[SERIES_PATH.exec(url.pathname)?.[1]];
  if (!series) {
    return text(404, 'Série ou caminho desconhecido.');
  }
  const from = parseDate(url.searchParams.get('dataInicial'));
  const to = parseDate(url.searchParams.get('dataFinal'));
  if (from === null || to === null) {
    return text(400, 'Informe dataInicial e dataFinal como dd/MM/aaaa.');
  }
  const rows = series(from, to);
  return rows.length > 0 ? json(200, rows) : json(404, { erro: { statusCode: 404, detail: 'Value(s) not found' } });
}
