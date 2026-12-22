// Imprime o SHA da renda-fixa-api fixado no `e2e/compose.yml`, o único lugar onde ele mora (D-13). O CI usa este SHA para
// o checkout dos `docs/` da API que alimentam os números da Sobre o projeto (`scripts/project-numbers.mjs`, W5 P2).
//
// Uso: node scripts/api-sha.mjs
// No GitHub Actions: echo "sha=$(node scripts/api-sha.mjs)" >> "$GITHUB_OUTPUT"
// Só módulos nativos do Node.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const DEFAULT_SHA = /RENDE_API_TAG:-([0-9a-f]{40})/g;

/**
 * Acha o SHA padrão das imagens da API e da migração no texto do compose. Falha se não achar nenhum ou se as duas
 * imagens apontarem para SHAs diferentes (a migração precisa ser do mesmo commit da API).
 */
export function readApiSha(composeText) {
  const shas = new Set([...composeText.matchAll(DEFAULT_SHA)].map((match) => match[1]));
  if (shas.size === 0) {
    throw new Error('Não achei o SHA da API (`RENDE_API_TAG:-<sha>`) no e2e/compose.yml.');
  }
  if (shas.size > 1) {
    throw new Error(`O e2e/compose.yml fixa SHAs diferentes para a API e a migração: ${[...shas].join(', ')}.`);
  }
  return [...shas][0];
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  try {
    console.log(readApiSha(readFileSync(join(root, 'e2e', 'compose.yml'), 'utf8')));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
