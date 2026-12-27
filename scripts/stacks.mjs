// A rede e a porta de cada projeto do Compose deste repositório (W8, P2; SPEC-W8-EXECUCAO, tabela do P2). A API e o login
// só confiam no `X-Forwarded-For` que vem do IP do `web`, então esse IP é fixo, e cada projeto tem a sua sub-rede para duas
// stacks poderem ficar no ar. Os scripts passam as variáveis daqui; o `rende` é o de quem usa o app, com os valores que já
// são os padrões do `docker-compose.yml`, e nenhum script mexe nele. Só módulos nativos do Node.
import { setTimeout as sleep } from 'node:timers/promises';

export const STACKS = {
  rende: { subnet: '10.213.98.0/28', ipRange: '10.213.98.0/29', webIp: '10.213.98.10', port: 8090 },
  'rende-smoke': { subnet: '10.213.98.16/28', ipRange: '10.213.98.16/29', webIp: '10.213.98.26', port: 18090 },
  'rende-e2e': { subnet: '10.213.98.32/28', ipRange: '10.213.98.32/29', webIp: '10.213.98.42', port: 18080 },
  'rende-e2e-rnf05': { subnet: '10.213.98.48/28', ipRange: '10.213.98.48/29', webIp: '10.213.98.58', port: 18080 },
  'rende-dev': { subnet: '10.213.98.64/28', ipRange: '10.213.98.64/29', webIp: '10.213.98.74', port: 18082 },
};

/** As variáveis que um script passa ao Compose. Falha com qualquer projeto que não seja de teste, inclusive o `rende`. */
export function testStackEnv(project) {
  if (project === 'rende' || !Object.hasOwn(STACKS, project)) {
    throw new Error(`"${project}" não é um projeto de teste deste repositório.`);
  }
  const { subnet, ipRange, webIp, port } = STACKS[project];
  return { RENDE_SUBNET: subnet, RENDE_IP_RANGE: ipRange, RENDE_WEB_IP: webIp, RENDE_WEB_PORT: String(port) };
}

export function appUrl(project) {
  return `http://127.0.0.1:${String(STACKS[project].port)}`;
}

/** Espera o endereço responder com o status; a API e o login demoram um pouco depois do `up`. */
export async function waitForStatus(url, { method = 'GET', status = 200, timeoutMs }) {
  const deadline = Date.now() + timeoutMs;
  let last = 'sem resposta';
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { method, signal: AbortSignal.timeout(5000) });
      if (response.status === status) {
        return;
      }
      last = `status ${String(response.status)}`;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await sleep(1000);
  }
  throw new Error(`${method} ${url} não respondeu ${String(status)} em ${String(timeoutMs / 1000)} s (${last}).`);
}

/** A API atende o `/health` e o login, um `logout` sem cookie, que não grava nada. */
export async function waitForApiAndAuth(url, timeoutMs) {
  await waitForStatus(`${url}/health`, { timeoutMs });
  await waitForStatus(`${url}/api/auth/logout`, { method: 'POST', status: 204, timeoutMs });
}
