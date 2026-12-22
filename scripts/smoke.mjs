// Smoke da imagem (W6): recomeça a stack do `docker-compose.yml` do zero, no projeto `rende-smoke`, roda o Playwright
// contra o Nginx e derruba tudo no fim, com ou sem falha.
//
// Uso: RENDE_WEB_IMAGE=<imagem> node scripts/smoke.mjs          (comportamento da imagem e as três jornadas)
//      RENDE_WEB_IMAGE=<imagem> node scripts/smoke.mjs --http   (sem as jornadas, que dependem do Banco Central: o do PR)
//
// O `-p rende-smoke` é fixo: o `down -v` daqui nunca alcança o volume do projeto `rende`, que guarda os dados de quem usa
// o Compose. Só módulos nativos do Node.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const composeFile = join(root, 'docker-compose.yml');
const PROJECT = 'rende-smoke';
const PORT = 18090;
const APP_URL = `http://127.0.0.1:${String(PORT)}`;
const logFile = join(root, 'test-results', 'smoke-compose.log');
const httpOnly = process.argv.includes('--http');

if (!process.env.RENDE_WEB_IMAGE) {
  console.error('Diga qual imagem testar em RENDE_WEB_IMAGE, como RENDE_WEB_IMAGE=rende-web:w6 npm run smoke.');
  process.exit(1);
}

// O limite de escritas sobe porque as jornadas e os dados `E2E-` cadastram muito em poucos segundos.
const env = {
  ...process.env,
  RENDE_WEB_PORT: String(PORT),
  RENDE_WRITES_PER_MINUTE: '1000',
  RENDE_APP_URL: APP_URL,
};

function compose(args, options = { stdio: 'inherit' }) {
  return spawnSync('docker', ['compose', '-f', composeFile, '-p', PROJECT, ...args], {
    cwd: root,
    env,
    ...options,
  });
}

function mustCompose(...args) {
  if (compose(args).status !== 0) {
    throw new Error(`docker compose ${args.join(' ')} falhou.`);
  }
}

function playwright(...args) {
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  const run = spawnSync(process.execPath, [cli, 'test', ...args], { cwd: root, env, stdio: 'inherit' });
  if (run.status !== 0) {
    throw new Error(`playwright test ${args.join(' ')} falhou.`);
  }
}

/** Espera o `/health` da API responder 200 pelo `web`. */
async function waitForHealth(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let last = 'sem resposta';
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${APP_URL}/health`, { signal: AbortSignal.timeout(5000) });
      if (response.status === 200) {
        return;
      }
      last = `status ${String(response.status)}`;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await sleep(1000);
  }
  throw new Error(`/health não respondeu 200 em ${String(timeoutMs / 1000)} s (${last}).`);
}

/** Grava os logs da stack antes do `down -v`, que os apaga. */
function saveLogs() {
  const logs = compose(['logs', '--no-color', '--timestamps'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const text = `${logs.stdout ?? ''}${logs.stderr ?? ''}`;
  mkdirSync(dirname(logFile), { recursive: true });
  writeFileSync(logFile, text);
  console.error(`\nÚltimas linhas dos logs da stack (inteiros em ${logFile}):\n`);
  console.error(text.split('\n').slice(-60).join('\n'));
}

let exitCode = 1;
let tornDown = false;

function tearDown() {
  if (tornDown) {
    return;
  }
  tornDown = true;
  console.log(`\nDerrubando a stack ${PROJECT} (down -v)...`);
  compose(['down', '-v', '--remove-orphans']);
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    tearDown();
    process.exit(130);
  });
}

try {
  console.log(`Recomeçando a stack ${PROJECT} do zero, com a imagem ${env.RENDE_WEB_IMAGE}...`);
  mustCompose('down', '-v', '--remove-orphans');
  mustCompose('up', '-d');
  await waitForHealth(120_000);

  playwright('--project=imagem');
  if (!httpOnly) {
    // `jornadas` filtra o `chromium-api`; as dependências dele (`api-pronta`, `api-vazia`, `j01`, `api-dados`) rodam
    // inteiras, porque o filtro de arquivo não vale para elas.
    playwright('--project=chromium-api', 'jornadas');
  }

  mustCompose('stop', 'api');
  playwright('--project=imagem-sem-api');

  // T-318: a API recriada é reencontrada sem reiniciar o `web`.
  mustCompose('up', '-d', '--force-recreate', 'api');
  await waitForHealth(60_000);
  console.log('\nT-318: a API foi recriada e o /health voltou a responder 200 sem reiniciar o web.');
  exitCode = 0;
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  saveLogs();
} finally {
  tearDown();
}
process.exit(exitCode);
