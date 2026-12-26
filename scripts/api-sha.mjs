// Imprime o SHA da renda-fixa-api fixado nos Composes (D-13). Ele mora em dois arquivos: o `e2e/compose.yml`, o do ponta a
// ponta, e o `docker-compose.yml`, o da entrega (W6). Os dois têm de fixar o mesmo, para o front sair com a API contra a
// qual foi testado; se divergirem, o script falha e o CI para. O CI usa este SHA para o checkout dos `docs/` da API que
// alimentam os números da Sobre o projeto (`scripts/project-numbers.mjs`, W5 P2).
//
// O SHA do login (renda-fixa-auth, W8) também é conferido nos dois arquivos, mas não é impresso: os workflows usam a saída
// inteira como o SHA da API.
//
// Uso: node scripts/api-sha.mjs
// No GitHub Actions: echo "sha=$(node scripts/api-sha.mjs)" >> "$GITHUB_OUTPUT"
// Só módulos nativos do Node.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const API = { variable: 'RENDE_API_TAG', label: 'da API', labelTo: 'a API' };
const AUTH = { variable: 'RENDE_AUTH_TAG', label: 'do login', labelTo: 'o login' };
const COMPOSE_FILES = ['e2e/compose.yml', 'docker-compose.yml'];

/**
 * Acha o SHA padrão das imagens de um serviço e da migração dele no texto de um compose. Falha se não achar nenhum ou se as
 * duas imagens apontarem para SHAs diferentes (a migração precisa ser do mesmo commit).
 */
function readSha({ variable, label, labelTo }, composeText, name) {
  const pattern = new RegExp(`${variable}:-([0-9a-f]{40})`, 'g');
  const shas = new Set([...composeText.matchAll(pattern)].map((match) => match[1]));
  if (shas.size === 0) {
    throw new Error(`Não achei o SHA ${label} (\`${variable}:-<sha>\`) no ${name}.`);
  }
  if (shas.size > 1) {
    throw new Error(`O ${name} fixa SHAs diferentes para ${labelTo} e a migração: ${[...shas].join(', ')}.`);
  }
  return [...shas][0];
}

/** O SHA comum a todos os composes (`{ name, text }`). Falha se algum deles fixar outro. */
function readShared(service, composes) {
  const found = composes.map(({ name, text }) => ({ name, sha: readSha(service, text, name) }));
  if (new Set(found.map(({ sha }) => sha)).size > 1) {
    const list = found.map(({ name, sha }) => `${name}: ${sha}`).join('; ');
    throw new Error(`Os composes fixam SHAs diferentes para ${service.labelTo} (${list}).`);
  }
  return found[0].sha;
}

export function readApiSha(composeText, name = COMPOSE_FILES[0]) {
  return readSha(API, composeText, name);
}

export function readAuthSha(composeText, name = COMPOSE_FILES[0]) {
  return readSha(AUTH, composeText, name);
}

export function readSharedApiSha(composes) {
  return readShared(API, composes);
}

export function readSharedAuthSha(composes) {
  return readShared(AUTH, composes);
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const composes = COMPOSE_FILES.map((name) => ({ name, text: readFileSync(join(root, name), 'utf8') }));
    const apiSha = readSharedApiSha(composes);
    readSharedAuthSha(composes);
    console.log(apiSha);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
