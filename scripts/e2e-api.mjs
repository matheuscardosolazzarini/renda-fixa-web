// Ponta a ponta contra a API (P11, D-13): recomeça a stack do `e2e/compose.yml` do zero, roda os projetos do Playwright
// que precisam dela e derruba tudo no fim, com ou sem falha. O app é o do `web` da stack, o Nginx do repositório com o
// build de `dist/` (W8): rode `npm run build` antes. O `e2e/compose.sgs.yml` vai junto: a API importa o CDI e o
// IPCA de um servidor falso do SGS, e não do Banco Central (L-06). Quem espera a importação é o projeto `api-pronta`.
// Antes de derrubar a stack, imprime os pedidos que o servidor falso recebeu. Se algo falhar, grava os logs da stack em
// `test-results/`.
//
// Uso: node scripts/e2e-api.mjs            (projetos `chromium-api`, `firefox`, `escritas` e os de conta, com as
//                                            dependências deles)
//      node scripts/e2e-api.mjs --parte=carteira   (só os da carteira e das escritas) ou --parte=contas (só os de conta).
//                                            Cada parte sobe a própria stack: é como o CI as roda, uma por máquina.
//      node scripts/e2e-api.mjs --rnf05    (projeto `rnf-05`, numa stack própria; fora do CI)
//      Argumentos depois de `--` vão para o `playwright test` (ex.: `-- --grep T-160`).
//
// `RENDE_API_TAG` e `RENDE_AUTH_TAG` trocam a versão da API e a do login (padrão: os SHAs fixos do `e2e/compose.yml`, os do
// CI do PR). O job agendado usa `latest` nas duas. A imagem de migração nunca ganha a tag `latest`: nesse caso o script lê
// o SHA da `latest` (o rótulo `org.opencontainers.image.revision`), usa `<sha>-migrator` e baixa a `latest` de novo, a
// menos que `RENDE_API_MIGRATOR_TAG` ou `RENDE_AUTH_MIGRATOR_TAG` já venha dada (`scripts/migrator-tags.mjs`).
//
// O `down -v` vale só para a stack destes arquivos (`e2e/compose.yml`, projeto `rende-e2e*`). Nunca aponte esse comando
// para o Compose da renda-fixa-api: o volume `fixedincome-db-data` guarda os dados do Matheus. Só módulos nativos do Node.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { printSgsRequests, saveComposeLogs } from './compose-logs.mjs';
import { projectsOf, readPart } from './e2e-parts.mjs';
import { resolveMigratorTags } from './migrator-tags.mjs';
import { appUrl, testStackEnv, waitForApiAndAuth } from './stacks.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const composeFiles = [join(root, 'e2e', 'compose.yml'), join(root, 'e2e', 'compose.sgs.yml')];
const rnf05 = process.argv.includes('--rnf05');
const separator = process.argv.indexOf('--');
const extraArgs = separator === -1 ? [] : process.argv.slice(separator + 1);

const logFile = join(root, 'test-results', 'e2e-api-compose.log');

if (!existsSync(join(root, 'dist', 'renda-fixa-web', 'browser', 'index.html'))) {
  console.error('Falta o build em dist/: rode `npm run build` antes.');
  process.exit(1);
}

let migrators;
let part;
try {
  part = readPart(process.argv.slice(2));
  if (rnf05 && part !== undefined) {
    throw new Error('O --rnf05 não tem partes.');
  }
  migrators = resolveMigratorTags(process.env);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
for (const message of migrators.messages) {
  console.log(message);
}
const projectName = rnf05 ? 'rende-e2e-rnf05' : 'rende-e2e';
// Com `RENDE_APP_URL`, o Playwright usa o app do `web` da stack e não sobe servidor nenhum.
const composeEnv = {
  ...process.env,
  ...migrators.variables,
  ...testStackEnv(projectName),
  RENDE_APP_URL: appUrl(projectName),
  // O teste do login parado para e religa o contêiner `auth` desta stack, e de nenhuma outra.
  RENDE_COMPOSE_PROJECT: projectName,
  // Na parte `contas`, os projetos de conta não esperam os da carteira (playwright.config.ts).
  RENDE_E2E_PART: part ?? '',
};
const projects = rnf05 ? ['rnf-05'] : projectsOf(part);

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
  if (migrators.pull.length > 0) {
    mustCompose('pull', ...migrators.pull);
  }
  mustCompose('up', '-d');
  // O login começa a escutar depois da API, e o `api-pronta` só espera a API: sem isto, criar a primeira conta pode dar 502.
  await waitForApiAndAuth(composeEnv.RENDE_APP_URL, 120_000);

  const playwrightCli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  const run = spawnSync(
    process.execPath,
    [playwrightCli, 'test', ...projects.map((project) => `--project=${project}`), ...extraArgs],
    { cwd: root, env: composeEnv, stdio: 'inherit' },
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
