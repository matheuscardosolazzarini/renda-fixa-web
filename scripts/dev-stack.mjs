// Stack de desenvolvimento (W8, P2; decisão 10): a do ponta a ponta (`e2e/compose.yml`, com o servidor falso do SGS), no
// projeto `rende-dev` e na porta 18082, com o próprio login. O `npm start` aponta para ela (`proxy.conf.json`), e nada do
// front grava nos dados de quem usa o Compose.
//
// Uso: node scripts/dev-stack.mjs          (`npm run dev:stack`: sobe, sem apagar o que já está nela)
//      node scripts/dev-stack.mjs down     (`npm run dev:stack:down`: derruba com `down -v` e apaga os dados dela)
//
// Não precisa do build: sem `dist/`, o app na porta 18082 fica vazio, e o `ng serve` usa só a API e o login. O `-p
// rende-dev` é fixo. Só módulos nativos do Node.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { appUrl, testStackEnv, waitForApiAndAuth } from './stacks.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const composeFiles = [join(root, 'e2e', 'compose.yml'), join(root, 'e2e', 'compose.sgs.yml')];
const PROJECT = 'rende-dev';
const ACTIONS = { up: ['up', '-d'], down: ['down', '-v', '--remove-orphans'] };

/** Os argumentos do `docker` para subir (`up`) ou derrubar (`down`) a stack de desenvolvimento. */
export function devStackArgs(action) {
  if (!Object.hasOwn(ACTIONS, action)) {
    throw new Error(`Ação desconhecida: "${action}". Use up (o padrão) ou down.`);
  }
  // Os caminhos relativos dos dois arquivos partem da raiz do repositório.
  const files = composeFiles.flatMap((file) => ['-f', file]);
  return ['compose', '--project-directory', root, ...files, '-p', PROJECT, ...ACTIONS[action]];
}

async function main() {
  const action = process.argv[2] ?? 'up';
  const args = devStackArgs(action);
  if (action === 'up') {
    // Sem a pasta, o Docker a criaria como root.
    mkdirSync(join(root, 'dist', 'renda-fixa-web', 'browser'), { recursive: true });
  }
  const run = spawnSync('docker', args, {
    cwd: root,
    env: { ...process.env, ...testStackEnv(PROJECT) },
    stdio: 'inherit',
  });
  if (run.status !== 0) {
    throw new Error(`docker compose ${ACTIONS[action].join(' ')} falhou.`);
  }
  if (action === 'up') {
    await waitForApiAndAuth(appUrl(PROJECT), 120_000);
    console.log(`\nStack ${PROJECT} no ar em ${appUrl(PROJECT)}. Para o app, rode npm start.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
