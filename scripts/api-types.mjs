// Gera src/app/api/schema.ts e src/app/api/auth-schema.ts a partir dos snapshots. Uso: npm run api:types
import { writeFile } from 'node:fs/promises';
import { contracts, generateSchema } from './api-schema.mjs';

for (const { snapshotPath, schemaPath } of contracts) {
  const content = await generateSchema(snapshotPath);
  await writeFile(schemaPath, content, { encoding: 'utf8' });
  console.log(`Tipos gerados em ${schemaPath}`);
}
