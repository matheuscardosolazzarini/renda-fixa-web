// Garante que o build não pede nada a terceiros (D-10: fontes servidas pelo app, sem CDN).
// Uso: npm run check:no-external (depois de npm run build). Só lê o que o build gerou.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = join(root, 'dist', 'renda-fixa-web', 'browser');
const FAMILIES = ['space-grotesk', 'inter', 'jetbrains-mono'];

// Namespaces XML (por exemplo, o de SVG) são identificadores que o Angular usa, não requisições.
const XML_NAMESPACE = /^https?:\/\/www\.w3\.org\//;

const FORBIDDEN_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
// url(), src=, href= e @import apontando para http:// ou https://.
const EXTERNAL_REFERENCES = [
  /url\(\s*['"]?(https?:\/\/[^'")\s]+)/gi,
  /\bsrc\s*=\s*['"]?(https?:\/\/[^'"\s>]+)/gi,
  /\bhref\s*=\s*['"]?(https?:\/\/[^'"\s>]+)/gi,
  /@import\s+(?:url\(\s*)?['"]?(https?:\/\/[^'")\s;]+)/gi,
];

function listFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listFiles(join(directory, entry.name)) : [join(directory, entry.name)],
  );
}

if (!existsSync(outputDir)) {
  console.error(`Pasta de saída não encontrada: ${outputDir}. Rode npm run build antes.`);
  process.exit(1);
}

const files = listFiles(outputDir);
const problems = [];

for (const file of files.filter((path) => ['.html', '.css', '.js'].includes(extname(path)))) {
  const content = readFileSync(file, 'utf8');
  const name = file.slice(outputDir.length + 1);
  for (const host of FORBIDDEN_HOSTS) {
    if (content.includes(host)) {
      problems.push(`${name}: referência a ${host}`);
    }
  }
  for (const pattern of EXTERNAL_REFERENCES) {
    for (const match of content.matchAll(pattern)) {
      if (!XML_NAMESPACE.test(match[1])) {
        problems.push(`${name}: referência externa ${match[1]}`);
      }
    }
  }
}

for (const family of FAMILIES) {
  const found = files.some((path) => extname(path) === '.woff2' && basename(path).startsWith(family));
  if (!found) {
    problems.push(`nenhum .woff2 da família ${family} na saída do build`);
  }
}

if (problems.length > 0) {
  console.error('O build tem dependência externa ou fonte faltando:');
  for (const problem of new Set(problems)) {
    console.error(`  - ${problem}`);
  }
  process.exit(1);
}
console.log(`Sem requisição externa em ${files.length} arquivos; .woff2 presente para as ${FAMILIES.length} famílias.`);
