// Grava os logs de uma stack do Compose antes do `down -v`, que os apaga. Usado por `e2e-api.mjs` e `smoke.mjs`; o CI
// publica o arquivo quando o passo falha.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const TAIL_LINES = 60;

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
