// Lê os logs de uma stack do Compose antes do `down -v`, que os apaga. Usado por `e2e-api.mjs` e `smoke.mjs`: os pedidos ao
// servidor falso do SGS vão para a saída, e os logs inteiros viram arquivo na falha, que o CI publica.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const TAIL_LINES = 60;

/**
 * Imprime os pedidos que o serviço `sgs` recebeu, sem os do `healthcheck`: é a prova de que a importação veio do servidor
 * falso. Nunca lança, para não esconder o resultado do teste.
 */
export function printSgsRequests(compose) {
  try {
    const logs = compose(['logs', '--no-color', '--no-log-prefix', 'sgs'], { encoding: 'utf8' });
    if (logs.error || logs.status !== 0) {
      const reason = logs.error
        ? String(logs.error)
        : `o docker compose saiu com ${String(logs.status)}. ${(logs.stderr ?? '').trim()}`;
      console.error(`Não consegui ler os pedidos do serviço sgs: ${reason}`);
      return;
    }
    const requests = (logs.stdout ?? '')
      .split('\n')
      .filter((line) => line.startsWith('GET ') && !line.startsWith('GET /health '));
    console.log(`\nPedidos que o serviço sgs recebeu (${String(requests.length)}):\n${requests.join('\n')}`);
  } catch (error) {
    console.error(`Não consegui ler os pedidos do serviço sgs: ${String(error)}`);
  }
}

/** `compose(args, options)` roda o `docker compose` da stack. Nunca lança: a falha a mostrar é a do teste. */
export function saveComposeLogs(compose, logFile) {
  try {
    const logs = compose(['logs', '--no-color', '--timestamps'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const text = `${logs.stdout ?? ''}${logs.stderr ?? ''}`;
    mkdirSync(dirname(logFile), { recursive: true });
    writeFileSync(logFile, text);
    console.error(`\nÚltimas linhas dos logs da stack (inteiros em ${logFile}):\n`);
    console.error(text.split('\n').slice(-TAIL_LINES).join('\n'));
  } catch (error) {
    console.error(`Não consegui gravar os logs da stack em ${logFile}: ${String(error)}`);
  }
}
