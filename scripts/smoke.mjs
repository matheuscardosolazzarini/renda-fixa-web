// Smoke da imagem (W6): recomeça a stack do `docker-compose.yml` do zero, no projeto `rende-smoke`, roda o Playwright
// contra o Nginx e derruba tudo no fim, com ou sem falha.
//
// Uso: RENDE_WEB_IMAGE=<imagem> node scripts/smoke.mjs          (comportamento da imagem e as três jornadas)
//      RENDE_WEB_IMAGE=<imagem> node scripts/smoke.mjs --http   (sem as jornadas: o do PR)
//
// Nos dois modos, o último passo recria o login com os limites padrão dele e prova o 429 pelo Nginx (W8, T-427).
//
// O `e2e/compose.sgs.yml` vai junto: a API importa o CDI e o IPCA de um servidor falso do SGS, e não do Banco Central
// (L-06). Antes de derrubar a stack, o script imprime os pedidos que o servidor falso recebeu.
//
// O `-p rende-smoke` é fixo: o `down -v` daqui nunca alcança o volume do projeto `rende`, que guarda os dados de quem usa
// o Compose. Só módulos nativos do Node.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { printSgsRequests, saveComposeLogs } from './compose-logs.mjs';
import { JOURNEY_ARGS, withDefaultLimits } from './smoke-plan.mjs';
import { appUrl, testStackEnv, waitForApiAndAuth, waitForStatus } from './stacks.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const composeFiles = [join(root, 'docker-compose.yml'), join(root, 'e2e', 'compose.sgs.yml')];
const PROJECT = 'rende-smoke';
const APP_URL = appUrl(PROJECT);
const logFile = join(root, 'test-results', 'smoke-compose.log');
const httpOnly = process.argv.includes('--http');

if (!process.env.RENDE_WEB_IMAGE) {
  console.error('Diga qual imagem testar em RENDE_WEB_IMAGE, como RENDE_WEB_IMAGE=rende-web:w6 npm run smoke.');
  process.exit(1);
}

// Os limites de escritas e do login sobem porque as jornadas, os dados `E2E-` e as contas de teste são muitos em poucos
// segundos.
const env = {
  ...process.env,
  ...testStackEnv(PROJECT),
  RENDE_WRITES_PER_MINUTE: '1000',
  RENDE_LOGINS_PER_MINUTE: '1000',
  RENDE_REGISTRATIONS_PER_MINUTE: '1000',
  RENDE_AUTH_REQUESTS_PER_MINUTE: '10000',
  RENDE_APP_URL: APP_URL,
  // O T-427 entra no contêiner do `web` desta stack, e de nenhuma outra, para pedir de outro endereço.
  RENDE_COMPOSE_PROJECT: PROJECT,
};
// O teste dos nomes aceitos (T-337) vale para o padrão, e não para o que a máquina tiver configurado.
delete env.RENDE_ALLOWED_HOSTS;

function compose(args, options = { stdio: 'inherit' }) {
  // Os caminhos relativos dos dois arquivos partem da raiz do repositório.
  const files = composeFiles.flatMap((file) => ['-f', file]);
  return spawnSync('docker', ['compose', '--project-directory', root, ...files, '-p', PROJECT, ...args], {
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

/** T-341: com a lista de nomes vazia, o `web` para com erro, em vez de subir aceitando qualquer nome. */
function mustRefuseEmptyHosts() {
  const run = compose(['run', '--rm', '--no-deps', '-T', '--name', `${PROJECT}-sem-nomes`, 'web'], {
    env: { ...env, RENDE_ALLOWED_HOSTS: '' },
    encoding: 'utf8',
    timeout: 30_000,
  });
  const output = `${run.stdout ?? ''}${run.stderr ?? ''}`;
  if (run.status === 0 || run.status === null || !output.includes('"server_name" directive')) {
    throw new Error(`T-341: com RENDE_ALLOWED_HOSTS vazia, o web devia parar com erro no server_name.\n${output}`);
  }
  console.log('\nT-341: com RENDE_ALLOWED_HOSTS vazia, o web não sobe.');
}

let exitCode = 1;
let tornDown = false;

function tearDown() {
  if (tornDown) {
    return;
  }
  tornDown = true;
  printSgsRequests(compose);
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
  mustRefuseEmptyHosts();
  mustCompose('up', '-d');
  await waitForApiAndAuth(APP_URL, 120_000);

  playwright('--project=imagem');
  if (!httpOnly) {
    playwright(...JOURNEY_ARGS);
  }

  mustCompose('stop', 'api');
  playwright('--project=imagem-sem-api');

  // T-318: a API recriada é reencontrada sem reiniciar o `web`.
  mustCompose('up', '-d', '--force-recreate', 'api');
  await waitForStatus(`${APP_URL}/health`, { timeoutMs: 60_000 });
  console.log('\nT-318: a API foi recriada e o /health voltou a responder 200 sem reiniciar o web.');

  // T-427: só o login volta, com os limites padrão dele. É o último passo, porque dali em diante este endereço fica um
  // minuto sem poder entrar, e o login não aceita mais as muitas contas dos outros passos.
  const recreated = compose(['up', '-d', '--no-deps', '--force-recreate', 'auth'], {
    env: withDefaultLimits(env),
    stdio: 'inherit',
  });
  if (recreated.status !== 0) {
    throw new Error('Não consegui recriar o login com os limites padrão.');
  }
  await waitForApiAndAuth(APP_URL, 60_000);
  playwright('--project=imagem-limite');
  exitCode = 0;
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  saveComposeLogs(compose, logFile);
} finally {
  tearDown();
}
process.exit(exitCode);
