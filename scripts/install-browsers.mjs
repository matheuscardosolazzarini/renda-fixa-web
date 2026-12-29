// Instala os navegadores do Playwright no CI, com prazo e nova tentativa: no CI #84 este passo travou por 22min56, e o job
// foi cancelado sem nenhum teste ter falhado. É nova tentativa só da instalação: os testes continuam sem retry (D-16).
//
// Duas etapas, porque só o download costuma depender de um servidor de fora do GitHub: as bibliotecas do sistema (apt, só no
// Linux) e os navegadores. Cada tentativa tem 3 minutos para o que falta; a etapa que já deu certo não se repete.
//
// Uso: node scripts/install-browsers.mjs chromium [firefox]. Só módulos nativos do Node e o Playwright do repositório.
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const BROWSERS = ['chromium', 'firefox'];
const LINUX = process.platform === 'linux';
const WINDOWS = process.platform === 'win32';

/** Cada etapa: o comando e, se houver, o que conserta o que a tentativa anterior deixou pela metade. */
export function installSteps(browsers, linux = LINUX) {
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  return [
    ...(linux
      ? [
          {
            name: 'as bibliotecas do sistema',
            command: [process.execPath, cli, 'install-deps', ...browsers],
            // Interrompido no meio, o dpkg recusa qualquer instalação até terminar de configurar os pacotes.
            repair: ['sudo', '-n', 'env', 'DEBIAN_FRONTEND=noninteractive', 'dpkg', '--configure', '-a'],
          },
        ]
      : []),
    { name: 'o download dos navegadores', command: [process.execPath, cli, 'install', ...browsers] },
  ];
}

/**
 * Os processos vivos que a tentativa abriu, pela árvore: o sudo e o apt põem os filhos em outra sessão. `known` guarda os
 * já vistos, porque o filho cujo pai saiu muda de pai e some da árvore.
 */
function aliveFrom(known) {
  const rows = execFileSync('ps', ['-eo', 'pid=,ppid=,stat='], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .map((row) => row.trim().split(/\s+/))
    .filter(([, , state]) => !state.startsWith('Z'))
    .map(([pid, parent]) => [Number(pid), Number(parent)]);
  for (let size = -1; size !== known.size;) {
    size = known.size;
    for (const [pid, parent] of rows) if (known.has(parent)) known.add(pid);
  }
  return rows.map(([pid]) => pid).filter((pid) => known.has(pid));
}

function signal(name, pids) {
  if (pids.length === 0) return;
  const args = ['kill', '-s', name, '--', ...pids.map(String)];
  try {
    // O apt roda como root. Um processo que acabou de sair faz o `kill` falhar, e não importa: quem confere é `endTree`.
    if (process.getuid() === 0) execFileSync(args[0], args.slice(1), { stdio: 'ignore' });
    else execFileSync('sudo', ['-n', ...args], { stdio: 'ignore' });
  } catch {
    for (const pid of pids) {
      try {
        process.kill(pid, `SIG${name}`);
      } catch {
        // Já saiu, ou é do root e não há sudo.
      }
    }
  }
}

/** Encerra tudo o que a tentativa abriu, e só volta com tudo encerrado: a trava do apt some com o processo que a tem. */
async function endTree(pid, graceMs) {
  if (WINDOWS) {
    try {
      execFileSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // Já saiu.
    }
    return;
  }
  const known = new Set([pid]);
  const left = () => aliveFrom(known);
  for (const name of ['TERM', 'KILL']) {
    signal(name, left());
    const deadline = Date.now() + graceMs;
    while (left().length > 0 && Date.now() < deadline) await sleep(100);
    if (left().length === 0) return;
  }
  throw new Error(`Não consegui encerrar a tentativa anterior (processos ${left().join(', ')}).`);
}

/** Roda um comando até `deadline`. Devolve `null` se deu certo, ou o motivo. */
async function run([file, ...args], deadline, graceMs) {
  const child = spawn(file, args, { stdio: ['ignore', 'inherit', 'inherit'] });
  const ended = new Promise((resolve) => {
    child.on('error', (error) => resolve(error.message));
    child.on('exit', (code, signalName) => resolve(code === 0 ? null : `saiu com ${String(code ?? signalName)}`));
  });
  const timer = new AbortController();
  const expired = sleep(Math.max(0, deadline - Date.now()), 'expired', { signal: timer.signal }).catch(() => null);
  const result = await Promise.race([ended, expired]);
  if (result !== 'expired') {
    timer.abort();
    return result;
  }
  await endTree(child.pid, graceMs);
  await ended;
  return 'passou do prazo e foi interrompida';
}

/** Instala tudo, ou lança com a etapa e o motivo da última falha. */
export async function installBrowsers(
  steps,
  { attempts = 3, attemptMs = 3 * 60_000, graceMs = 10_000, log = console.log } = {},
) {
  let next = 0;
  let reason = '';
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const deadline = Date.now() + attemptMs;
    log(`Instalação dos navegadores, tentativa ${String(attempt)} de ${String(attempts)}: ${steps[next].name}.`);
    // Só ajuda: se falhar, a própria etapa diz o que há de errado.
    if (attempt > 1 && steps[next].repair) await run(steps[next].repair, deadline, graceMs);
    let failure = null;
    while (next < steps.length && failure === null) {
      failure = await run(steps[next].command, deadline, graceMs);
      if (failure === null) next++;
    }
    if (failure === null) return;
    reason = `${steps[next].name}: ${failure}`;
    log(`::warning::A tentativa ${String(attempt)} de instalar os navegadores falhou (${reason}).`);
  }
  throw new Error(
    `Não consegui instalar os navegadores em ${String(attempts)} tentativas de até ${String(attemptMs / 60_000)} min. ` +
      `Última falha: ${reason}. Nenhum teste rodou.`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const browsers = process.argv.slice(2);
  if (browsers.length === 0 || browsers.some((name) => !BROWSERS.includes(name))) {
    console.log(`::error::Diga quais navegadores instalar: ${BROWSERS.join(', ')} (veio "${browsers.join(' ')}").`);
    process.exit(1);
  }
  try {
    await installBrowsers(installSteps(browsers));
  } catch (error) {
    console.log(`::error::${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
