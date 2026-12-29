// O instalador falso de `install-browsers.test.mjs`. Uso: fake-installer.mjs <registro> <porta> <plano...>. Faz o que o plano
// diz para esta chamada (a última palavra vale para as seguintes) e a escreve no registro. A porta é a trava: só um
// processo por vez a tem, como a do apt.
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';

const [file, port, ...plan] = process.argv.slice(2);
const previous = existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').length : 0;
const action = plan[Math.min(previous, plan.length - 1)];

if (file === '--segura') {
  // O neto: segura a trava e não sai mais.
  if (plan[0] === 'teima') process.on('SIGTERM', () => undefined);
  createServer().listen(Number(port), '127.0.0.1');
} else {
  appendFileSync(file, `${action}\n`);
  if (action === 'falha') process.exit(7);
  if (action === 'ok') {
    const lock = createServer();
    lock.on('error', () => process.exit(9));
    lock.listen(Number(port), '127.0.0.1', () => lock.close());
  } else {
    if (action === 'teima') process.on('SIGTERM', () => undefined);
    spawn(process.execPath, [process.argv[1], '--segura', port, action], { detached: true, stdio: 'ignore' });
    setInterval(() => undefined, 1000);
  }
}
