// Sobe o servidor falso do SGS (`sgs.mjs`) no serviço `sgs` das stacks de teste (`e2e/compose.sgs.yml`), sem porta
// publicada: só a API o chama. Escreve uma linha por pedido, que os scripts imprimem antes de derrubar a stack. Só
// módulos nativos do Node.
import { createServer } from 'node:http';

import { respond } from './sgs.mjs';

const PORT = 8080;
const HEALTHY = { status: 200, contentType: 'text/plain; charset=utf-8', body: 'Healthy' };

const server = createServer((request, response) => {
  const { status, contentType, body } = request.url === '/health' ? HEALTHY : respond(request.url ?? '/');
  response.writeHead(status, { 'Content-Type': contentType });
  response.end(body);
  console.log(`${request.method ?? ''} ${request.url ?? ''} ${String(status)}`);
});

server.listen(PORT, () => {
  console.log(`SGS falso na porta ${String(PORT)}.`);
});

// Como processo 1 do contêiner, sem isto o `docker compose stop` esperaria 10 s antes de matar.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
