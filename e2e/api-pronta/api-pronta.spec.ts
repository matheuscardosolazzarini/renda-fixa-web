import { expect } from '@playwright/test';
import { getRates, register } from '../support/api';
import { FIXED_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';
import { ACCOUNT_A, ACCOUNT_B } from '../support/session';
import { test } from '../support/csp';

// Projeto `api-pronta` (P11): a stack (a do `e2e/compose.yml` ou, no smoke, a do `docker-compose.yml`, as duas com o
// `e2e/compose.sgs.yml`) só serve para os testes depois que a API responde e terminou de importar o CDI e o IPCA do período
// do servidor falso do SGS. Sem isso, os testes seguintes falhariam com um erro de cálculo que não é deles; aqui a falha
// diz o que faltou.

const WAIT_MS = 60_000;

// As contas só podem ser criadas depois que a stack responde.
test.describe.configure({ mode: 'serial' });

test('a API responde em /health pelo servidor do app e importou o CDI e o IPCA do período', async ({ request }) => {
  // Arrange
  // Duas esperas em sequência (/health e a importação), com folga para os pedidos.
  test.setTimeout(2 * WAIT_MS + 30_000);
  const failure = `A API não importou o CDI e o IPCA (até ${FIXED_DATE}) do servidor falso do SGS em ${String(WAIT_MS / 1000)} s. Confira os logs dos serviços \`sgs\` e \`api\` em \`test-results/e2e-api-compose.log\` ou, no smoke, \`test-results/smoke-compose.log\`.`;

  // Act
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

  // Assert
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
      { timeout: WAIT_MS, intervals: [1000, 2000, 5000], message: failure },
    )
    .toEqual({ cdiTemAData: true, cdiDesde2025: true, ipcaTemAgosto: true });
});

test('cria as contas A e B, que os testes seguintes usam para entrar (W8)', async ({ request }) => {
  // Act e Assert: o 201 é conferido por `register`.
  await register(request, ACCOUNT_A);
  await register(request, ACCOUNT_B);
});
