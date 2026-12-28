import { expect, type APIRequestContext } from '@playwright/test';
import { getRates, register } from './api';
import { FIXED_DATE } from './e2e-data';
import { APP_URL } from './servers';
import { ACCOUNT_A, ACCOUNT_B } from './session';

// O que uma stack recém-criada precisa antes dos testes: a API no ar, as cotações importadas e as contas A e B. Usado pelos
// testes do projeto `api-pronta` e, na parte `contas` do CI, pelo `preparo-das-contas.ts`.

export const WAIT_MS = 60_000;

const NOT_IMPORTED = `A API não importou o CDI e o IPCA (até ${FIXED_DATE}) do servidor falso do SGS em ${String(WAIT_MS / 1000)} s. Confira os logs dos serviços \`sgs\` e \`api\` em \`test-results/e2e-api-compose.log\` ou, no smoke, \`test-results/smoke-compose.log\`.`;

/** Espera o `/health` pelo servidor do app. */
export async function expectApiUp(request: APIRequestContext): Promise<void> {
  await expect
    .poll(
      async () =>
        request.get(`${APP_URL}/health`).then(
          (response) => response.status(),
          () => 0,
        ),
      {
        timeout: WAIT_MS,
        message: 'A API não respondeu 200 em /health (o proxy do servidor do app ou a stack não subiu).',
      },
    )
    .toBe(200);
}

/** Espera a importação do CDI e do IPCA do período. */
export async function expectRatesImported(request: APIRequestContext): Promise<void> {
  await expect
    .poll(
      async () => {
        const [cdi, ipca] = await Promise.all([
          getRates(request, 'Cdi', '2025-01-01', FIXED_DATE),
          getRates(request, 'Ipca', '2025-01-01', FIXED_DATE),
        ]);
        return {
          cdiTemAData: cdi.some((rate) => rate.referenceDate === FIXED_DATE),
          cdiDesde2025: cdi.some((rate) => rate.referenceDate.startsWith('2025-02')),
          ipcaTemAgosto: ipca.some((rate) => rate.referenceDate === '2026-08-01'),
        };
      },
      { timeout: WAIT_MS, intervals: [1000, 2000, 5000], message: NOT_IMPORTED },
    )
    .toEqual({ cdiTemAData: true, cdiDesde2025: true, ipcaTemAgosto: true });
}

/** Cria as contas A e B. O 201 é conferido por `register`. */
export async function createSharedAccounts(request: APIRequestContext): Promise<void> {
  await register(request, ACCOUNT_A);
  await register(request, ACCOUNT_B);
}
