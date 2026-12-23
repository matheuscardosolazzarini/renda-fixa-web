// Ponta a ponta contra a API (P11, D-13): recomeça a stack do `e2e/compose.yml` do zero, roda os projetos do Playwright
// que precisam dela e derruba tudo no fim, com ou sem falha. O `e2e/compose.sgs.yml` vai junto: a API importa o CDI e o
// IPCA de um servidor falso do SGS, e não do Banco Central (L-06). Quem espera a importação é o projeto `api-pronta`.
// Antes de derrubar a stack, imprime os pedidos que o servidor falso recebeu. Se algo falhar, grava os logs da stack em
// `test-results/`.
//
// Uso: node scripts/e2e-api.mjs            (projetos `chromium-api`, `firefox` e `escritas`, com as dependências deles)
//      node scripts/e2e-api.mjs --rnf05    (projeto `rnf-05`, numa stack própria; fora do CI)
//      Argumentos depois de `--` vão para o `playwright test` (ex.: `-- --grep T-160`).
//
// `RENDE_API_TAG` troca a versão da API (padrão: o SHA fixo do `e2e/compose.yml`, o do CI do PR). O job agendado usa
// `RENDE_API_TAG=latest`. A imagem de migração nunca ganha a tag `latest`: nesse caso o script lê o SHA da `latest` (o
// rótulo `org.opencontainers.image.revision`) e usa `<sha>-migrator`, a menos que `RENDE_API_MIGRATOR_TAG` já venha dada.
//
// O `down -v` vale só para a stack destes arquivos (`e2e/compose.yml`, projeto `rende-e2e*`). Nunca aponte esse comando
// para o Compose da renda-fixa-api: o volume `fixedincome-db-data` guarda os dados do Matheus. Só módulos nativos do Node.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { printSgsRequests, saveComposeLogs } from './compose-logs.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const composeFiles = [join(root, 'e2e', 'compose.yml'), join(root, 'e2e', 'compose.sgs.yml')];
const rnf05 = process.argv.includes('--rnf05');
const separator = process.argv.indexOf('--');
const extraArgs = separator === -1 ? [] : process.argv.slice(separator + 1);

const logFile = join(root, 'test-results', 'e2e-api-compose.log');

const API_IMAGE = 'ghcr.io/matheuscardosolazzarini/renda-fixa-api';
const SHA_PATTERN = /^[0-9a-f]{40}$/;

/**
 * Para uma `RENDE_API_TAG` que não é um SHA (a `latest`), descobre o SHA da imagem para achar a imagem de migração, que só
 * existe como `<sha>-migrator`. Sem `RENDE_API_TAG`, ou com um SHA, o compose já resolve sozinho.
 */
function resolveMigratorTag(env) {
  const tag = env.RENDE_API_TAG;
  if (!tag || SHA_PATTERN.test(tag) || env.RENDE_API_MIGRATOR_TAG) {
    return env.RENDE_API_MIGRATOR_TAG;
  }
  const inspect = spawnSync(
    'docker',
    [
      'buildx',
      'imagetools',
      'inspect',
      `${API_IMAGE}:${tag}`,
      '--format',
      '{{ index .Image.Config.Labels "org.opencontainers.image.revision" }}',
    ],
    { cwd: root, encoding: 'utf8' },
  );
  const sha = inspect.stdout?.trim() ?? '';
  if (inspect.status !== 0 || !SHA_PATTERN.test(sha)) {
    console.error(`Não consegui descobrir o SHA da imagem ${API_IMAGE}:${tag}.
${inspect.stderr ?? ''}`);
    process.exit(1);
  }
  console.log(`A imagem ${tag} da API é do commit ${sha}; a migração usa ${sha}-migrator.`);
  return `${sha}-migrator`;
}

const migratorTag = resolveMigratorTag(process.env);
const composeEnv = migratorTag ? { ...process.env, RENDE_API_MIGRATOR_TAG: migratorTag } : process.env;

const projectName = rnf05 ? 'rende-e2e-rnf05' : 'rende-e2e';
const projects = rnf05 ? ['rnf-05'] : ['chromium-api', 'firefox', 'escritas'];

function compose(args, options = { stdio: 'inherit' }) {
  // Os caminhos relativos dos dois arquivos partem da raiz do repositório, e não da pasta do primeiro.
  const files = composeFiles.flatMap((file) => ['-f', file]);
  return spawnSync('docker', ['compose', '--project-directory', root, ...files, '-p', projectName, ...args], {
    cwd: root,
    env: composeEnv,
    ...options,
  });
}

function mustCompose(...args) {
  if (compose(args).status !== 0) {
    throw new Error(`docker compose ${args.join(' ')} falhou.`);
  }
}

let exitCode = 1;
let tornDown = false;

function tearDown() {
  if (tornDown) {
    return;
  }
  tornDown = true;
  printSgsRequests(compose);
  console.log(`\nDerrubando a stack ${projectName} (down -v)...`);
  compose(['down', '-v', '--remove-orphans']);
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    tearDown();
    process.exit(130);
  });
}

try {
  console.log(`Recomeçando a stack ${projectName} do zero...`);
  mustCompose('down', '-v', '--remove-orphans');
  mustCompose('up', '-d');

  const playwrightCli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  const run = spawnSync(
    process.execPath,
    [playwrightCli, 'test', ...projects.map((project) => `--project=${project}`), ...extraArgs],
    { cwd: root, stdio: 'inherit' },
  );
  if (run.status !== 0) {
    throw new Error('Os testes de ponta a ponta com a API falharam.');
  }
  exitCode = 0;
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  saveComposeLogs(compose, logFile);
} finally {
  tearDown();
}
process.exit(exitCode);
