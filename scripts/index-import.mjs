// Espera a importação do CDI e do IPCA do Banco Central antes dos testes que dependem dela (L-06), em `e2e-api.mjs` e
// `smoke.mjs`. A API importa ao subir e só tenta de novo 6 horas depois: se o Banco Central não respondeu, esperar mais
// não resolve, e o que resolve é reiniciar a API. A série que já chegou fica no banco, e a tentativa nova busca o resto.
//
// Provisório: sai quando o ponta a ponta usar um servidor falso do SGS (F16 da API, `Sgs:BaseUrl`).
import { setTimeout as delay } from 'node:timers/promises';

export const MAX_ATTEMPTS = 5;
export const ATTEMPT_MS = 45_000;
const POLL_MS = 2000;
const REQUEST_TIMEOUT_MS = 5000;

/** O mesmo que o projeto `api-pronta` exige (`to` é a `FIXED_DATE`); o teste falha se as datas de lá mudarem. */
export const REQUIRED = { from: '2025-01-01', to: '2026-09-01', cdiMonth: '2025-02', ipcaMonth: '2026-08-01' };

/** O que ainda falta das cotações, em texto; vazio quando a importação terminou. */
export function findMissing(cdi, ipca) {
  const missing = [];
  if (!cdi.some((rate) => rate.referenceDate.startsWith(REQUIRED.cdiMonth))) {
    missing.push(`CDI de ${REQUIRED.cdiMonth}`);
  }
  if (!cdi.some((rate) => rate.referenceDate === REQUIRED.to)) {
    missing.push(`CDI de ${REQUIRED.to}`);
  }
  if (!ipca.some((rate) => rate.referenceDate === REQUIRED.ipcaMonth)) {
    missing.push(`IPCA de ${REQUIRED.ipcaMonth}`);
  }
  return missing;
}

/** Pergunta à API em `baseUrl` o que falta. A API fora do ar conta como pendência: ela pode estar subindo. */
export async function readMissing(baseUrl, fetchFn = fetch) {
  const read = async (indexType) => {
    const response = await fetchFn(`${baseUrl}/api/Indexes/${indexType}?from=${REQUIRED.from}&to=${REQUIRED.to}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.status !== 200) {
      throw new Error(`status ${String(response.status)}`);
    }
    return (await response.json()).data;
  };
  try {
    const [cdi, ipca] = await Promise.all([read('Cdi'), read('Ipca')]);
    return findMissing(cdi, ipca);
  } catch (error) {
    return [`a API não respondeu (${error instanceof Error ? error.message : String(error)})`];
  }
}

/**
 * Espera até 45 s por tentativa e chama `restartApi` entre uma e outra, no máximo 5 tentativas (4 reinícios). Depois da
 * última, falha dizendo o que faltou. `now` e `sleep` só mudam nos testes.
 */
export async function waitForIndexImport({
  readMissing: read,
  restartApi,
  log = console.log,
  now = Date.now,
  sleep = delay,
}) {
  const seconds = (ms) => `${String(Math.round(ms / 1000))} s`;
  let missing = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const label = `Importação do Banco Central, tentativa ${String(attempt)} de ${String(MAX_ATTEMPTS)}`;
    const start = now();
    log(`${label}: esperando o CDI e o IPCA por até ${seconds(ATTEMPT_MS)}...`);

    for (;;) {
      missing = await read();
      if (missing.length === 0) {
        log(`${label}: terminou em ${seconds(now() - start)}.`);
        return;
      }
      if (now() - start >= ATTEMPT_MS) {
        break;
      }
      await sleep(POLL_MS);
    }

    const last = attempt === MAX_ATTEMPTS;
    log(
      `${label}: não terminou em ${seconds(ATTEMPT_MS)} (falta: ${missing.join(', ')}).${last ? '' : ' Reiniciando a API...'}`,
    );
    if (!last) {
      restartApi();
    }
  }

  throw new Error(
    `A importação do Banco Central não terminou em ${String(MAX_ATTEMPTS)} tentativas de ${seconds(ATTEMPT_MS)}, com a API reiniciada entre elas. Falta: ${missing.join(', ')}. É uma dependência externa (L-06): confira nos logs da API se o Banco Central respondeu e rode de novo.`,
  );
}
