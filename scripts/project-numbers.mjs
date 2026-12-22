// Gera os números da Sobre o projeto (W5, P2, decisão 7 da spec): lê os ROADMAPs dos dois repositórios e as pastas do
// design system e escreve `src/app/features/sobre/data/project-numbers.json` (no .gitignore), com a data de hoje em São
// Paulo. O JSON é entrada do build: `npm run numbers` roda antes de `build`, `start`, `test`, `test:coverage`,
// `typecheck` e `lint` (pre-hooks do package.json).
//
// Os quatro números, lidos com expressões fixas por seção (Markdown):
//   - testes da API: a última seção `## Fn` com `Status: **concluída**` que traz `(\d+) testes` no parágrafo do Status;
//   - mutation score do Domain: a última seção `## Fn` com `Mutation score do Domain ... (\d+,\d+)%)`;
//   - testes do front: a última seção `### Wn` com todos os critérios `- [x]`, e nela `(\d[\d.]*) testes Vitest`;
//   - componentes do design system: as pastas `rf-*` de `src/app/shared/ui`.
// Uma seção vai do cabeçalho até o próximo cabeçalho do mesmo nível ou de nível acima.
//
// Fonte ausente ou número não encontrado: sai com código 1 e diz tudo o que faltou. Nenhum número velho passa em silêncio.
//
// Os `docs/` da API vêm de `RENDE_API_DOCS` (padrão `../renda-fixa-api/docs`). Localmente eles são lidos como estão no
// disco, e podem estar à frente do SHA fixado no `e2e/compose.yml` (uma fase da API ainda sem merge); o CI lê os `docs/`
// no SHA fixado (checkout feito pelo workflow). A diferença é esperada. Só módulos nativos do Node.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const API_DOCS_HINT = 'a pasta de docs da API vem de RENDE_API_DOCS; padrão ../renda-fixa-api/docs';

export class ProjectNumbersError extends Error {
  /** @param {string[]} problems */
  constructor(problems) {
    super(`Não consegui gerar os números da Sobre o projeto:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
    this.name = 'ProjectNumbersError';
    this.problems = problems;
  }
}

/** Hoje em São Paulo, no formato `aaaa-mm-dd` (DateOnly como string, sem `new Date()` sobre texto de data). */
export function todayInSaoPaulo(now) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type) => parts.find((p) => p.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * Divide o Markdown em seções de um nível: cada cabeçalho `#`x`level` cujo texto casa com `titlePattern` abre uma seção,
 * que termina no próximo cabeçalho do mesmo nível ou acima. Linhas dentro de blocos de código (```) não são cabeçalhos.
 */
function sectionsAt(text, level, titlePattern) {
  const sections = [];
  let current = null;
  let inFence = false;
  for (const line of text.replaceAll('\r\n', '\n').split('\n')) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
    }
    const heading = inFence ? null : /^(#{1,6})\s+(.*?)\s*$/.exec(line);
    if (heading && heading[1].length <= level) {
      current = null;
    }
    if (heading && heading[1].length === level && titlePattern.test(heading[2])) {
      current = { title: heading[2], lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }
  return sections.map((section) => ({ title: section.title, body: section.lines.join('\n'), lines: section.lines }));
}

/** O parágrafo do `Status: **concluída**`: da linha do Status até a primeira linha em branco. */
function concludedStatusParagraph(lines) {
  const start = lines.findIndex((line) => line.startsWith('Status: **concluída**'));
  if (start === -1) {
    return null;
  }
  const end = lines.findIndex((line, index) => index > start && line.trim() === '');
  return lines.slice(start, end === -1 ? undefined : end).join('\n');
}

function lastWhere(items, find) {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const found = find(items[index]);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

function findApiTests(apiText) {
  return lastWhere(sectionsAt(apiText, 2, /^F\d+\b/), (section) => {
    const paragraph = concludedStatusParagraph(section.lines);
    // Sem dígito ou ponto antes: "1.135 testes" não pode virar 135.
    const match = paragraph === null ? null : /(?<![\d.,])(\d+) testes/.exec(paragraph);
    return match ? Number(match[1]) : null;
  });
}

function findApiMutationScore(apiText) {
  return lastWhere(sectionsAt(apiText, 2, /^F\d+\b/), (section) => {
    const match = /Mutation score do Domain[^\n]*\((\d+,\d+)%\)/.exec(section.body);
    return match ? match[1] : null;
  });
}

/** Resultado: `{ title }` se não há seção concluída; `{ title, tests }` com `tests` nulo se a seção não traz o número. */
function findWebTests(webText) {
  const concluded = sectionsAt(webText, 3, /^W\d+\b/).filter((section) => {
    const criteria = section.lines.filter((line) => /^\s*- \[[ xX]\]/.test(line));
    return criteria.length > 0 && criteria.every((line) => /^\s*- \[[xX]\]/.test(line));
  });
  const last = concluded.at(-1);
  if (!last) {
    return null;
  }
  const match = /(\d[\d.]*) testes Vitest/.exec(last.body);
  return { title: last.title, tests: match ? Number(match[1].replaceAll('.', '')) : null };
}

function countDesignSystemComponents(uiDir) {
  return readdirSync(uiDir, { withFileTypes: true }).filter(
    (entry) => entry.isDirectory() && entry.name.startsWith('rf-'),
  ).length;
}

/**
 * Lê as fontes e devolve os números. Se uma fonte faltar ou um número não for achado, lança `ProjectNumbersError` com
 * tudo o que faltou (`problems`). Não escreve nada: o `main` cuida do arquivo.
 *
 * @param {{ webRoadmap: string, apiRoadmap: string, uiDir: string, now?: Date }} sources caminhos dos arquivos e da pasta
 */
export function collectProjectNumbers({ webRoadmap, apiRoadmap, uiDir, now = new Date() }) {
  const problems = [];

  let webTests = null;
  if (existsSync(webRoadmap)) {
    const found = findWebTests(readFileSync(webRoadmap, 'utf8'));
    if (found === null) {
      problems.push(
        `Não achei os testes do front: nenhuma seção "### Wn" de ${webRoadmap} está com todos os critérios marcados.`,
      );
    } else if (found.tests === null) {
      problems.push(
        `Não achei os testes do front ("N testes Vitest") na última seção com todos os critérios marcados ` +
          `(### ${found.title}) de ${webRoadmap}.`,
      );
    } else {
      webTests = found.tests;
    }
  } else {
    problems.push(`Fonte ausente: ${webRoadmap}`);
  }

  let apiTests = null;
  let apiMutationScore = null;
  if (existsSync(apiRoadmap)) {
    const apiText = readFileSync(apiRoadmap, 'utf8');
    apiTests = findApiTests(apiText);
    apiMutationScore = findApiMutationScore(apiText);
    if (apiTests === null) {
      problems.push(
        `Não achei os testes da API: nenhuma seção "## Fn" com "Status: **concluída**" traz "N testes" no parágrafo do ` +
          `Status em ${apiRoadmap}.`,
      );
    }
    if (apiMutationScore === null) {
      problems.push(
        `Não achei o mutation score do Domain da API: nenhuma seção "## Fn" de ${apiRoadmap} traz ` +
          `"Mutation score do Domain ... (NN,NN%)".`,
      );
    }
  } else {
    problems.push(`Fonte ausente: ${apiRoadmap} (${API_DOCS_HINT})`);
  }

  let designSystemComponents = null;
  if (existsSync(uiDir)) {
    designSystemComponents = countDesignSystemComponents(uiDir);
    if (designSystemComponents === 0) {
      problems.push(`Não achei os componentes do design system: nenhuma pasta "rf-*" em ${uiDir}.`);
    }
  } else {
    problems.push(`Fonte ausente: ${uiDir}`);
  }

  if (problems.length > 0) {
    throw new ProjectNumbersError(problems);
  }
  return { generatedAt: todayInSaoPaulo(now), apiTests, apiMutationScore, webTests, designSystemComponents };
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const apiDocs = process.env.RENDE_API_DOCS
    ? resolve(process.cwd(), process.env.RENDE_API_DOCS)
    : resolve(root, '..', 'renda-fixa-api', 'docs');
  const output = join(root, 'src', 'app', 'features', 'sobre', 'data', 'project-numbers.json');

  try {
    const numbers = collectProjectNumbers({
      webRoadmap: join(root, 'docs', 'ROADMAP.md'),
      apiRoadmap: join(apiDocs, 'ROADMAP.md'),
      uiDir: join(root, 'src', 'app', 'shared', 'ui'),
    });
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, `${JSON.stringify(numbers, null, 2)}\n`);
    console.log(
      `Números da Sobre o projeto (${numbers.generatedAt}): API ${numbers.apiTests} testes, mutation ` +
        `${numbers.apiMutationScore}%, front ${numbers.webTests} testes, ${numbers.designSystemComponents} componentes.`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
