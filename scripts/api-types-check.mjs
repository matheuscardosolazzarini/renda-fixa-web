// Gera os tipos de novo (em memória) e compara com os arquivos versionados em src/app/api. Uso: npm run api:types:check
// Falha (exit 1) se algum diferir do que o snapshot dele gera.
import { relative } from 'node:path';
import { contracts, findStaleContracts } from './api-schema.mjs';

const stale = await findStaleContracts(contracts);
const name = (path) => relative(process.cwd(), path).replaceAll('\\', '/');

if (stale.length === 0) {
  console.log(`Tipos em dia: ${contracts.map(({ schemaPath }) => name(schemaPath)).join(' e ')}.`);
} else {
  console.error('Os tipos estão desatualizados ou foram editados à mão.');
  for (const { snapshotPath, schemaPath } of stale) {
    console.error(`${name(schemaPath)} não corresponde ao que o snapshot ${name(snapshotPath)} gera.`);
  }
  console.error('Rode "npm run api:types" para regenerar e revise o diff antes de commitar.');
  process.exitCode = 1;
}
