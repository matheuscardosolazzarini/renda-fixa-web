// Geração dos tipos dos contratos a partir dos snapshots do OpenAPI (D-05): o da API e o do login.
// Usado por api-types.mjs (grava) e api-types-check.mjs (compara). Sem rede.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const fromRoot = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

export const contracts = [
  { snapshotPath: fromRoot('openapi/renda-fixa-api.json'), schemaPath: fromRoot('src/app/api/schema.ts') },
  { snapshotPath: fromRoot('openapi/renda-fixa-auth.json'), schemaPath: fromRoot('src/app/api/auth-schema.ts') },
];

// Gera o texto do arquivo de tipos a partir do snapshot, sempre com LF.
export async function generateSchema(snapshotPath) {
  const snapshot = JSON.parse(await readFile(snapshotPath, 'utf8'));
  const ast = await openapiTS(snapshot);
  return astToString(ast).replace(/\r\n/g, '\n');
}

/** Os contratos cujo arquivo de tipos falta ou difere do que o snapshot gera. Comparação de conteúdo, sem git. */
export async function findStaleContracts(pairs) {
  const stale = [];
  for (const pair of pairs) {
    const expected = await generateSchema(pair.snapshotPath);
    const current = await readFile(pair.schemaPath, 'utf8').catch((error) => {
      if (error.code === 'ENOENT') {
        return '';
      }
      throw error;
    });
    if (current.replace(/\r\n/g, '\n') !== expected) {
      stale.push(pair);
    }
  }
  return stale;
}
