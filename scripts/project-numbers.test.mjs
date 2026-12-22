// Testes do gerador dos números da Sobre o projeto (W5, P2; T-263 e T-264). Rodam com `node --test` (`npm run
// test:scripts`) e ficam fora da contagem dos testes Vitest.
//
// Os valores esperados foram conferidos à mão nos textos das cópias de `scripts/fixtures/`, que são os ROADMAPs reais de
// 15/12/2026: o `roadmap-api.md` (F15, `Status: **concluída** em 15/12/2026 ... (1135 testes, antes 1045;`, e o critério
// `Mutation score do Domain continua em 80% ou mais (94,48%)`) e o `roadmap-web.md` (W4, o último `### Wn` com todos os
// critérios `- [x]`, com `704 testes Vitest`). As pastas `rf-*` vêm de uma pasta temporária, para o teste não mudar quando
// o design system ganha um componente.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { collectProjectNumbers, ProjectNumbersError } from './project-numbers.mjs';

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const fixtures = join(scriptsDir, 'fixtures');
const realWebRoadmap = join(fixtures, 'roadmap-web.md');
const realApiRoadmap = join(fixtures, 'roadmap-api.md');

const NOON_UTC = new Date('2026-12-15T12:00:00Z');

let workDir;
let counter = 0;

before(() => {
  workDir = mkdtempSync(join(tmpdir(), 'project-numbers-'));
});

after(() => {
  rmSync(workDir, { recursive: true, force: true });
});

/** Cria uma pasta `shared/ui` falsa com as pastas dadas (e um arquivo `rf-solto.ts`, que não conta). */
function makeUiDir(folders) {
  const dir = join(workDir, `ui-${(counter += 1)}`);
  mkdirSync(dir, { recursive: true });
  for (const folder of folders) {
    mkdirSync(join(dir, folder));
  }
  writeFileSync(join(dir, 'rf-solto.ts'), '');
  return dir;
}

function writeText(name, text) {
  const file = join(workDir, `${(counter += 1)}-${name}`);
  writeFileSync(file, text);
  return file;
}

function realSources(overrides = {}) {
  return {
    webRoadmap: realWebRoadmap,
    apiRoadmap: realApiRoadmap,
    uiDir: makeUiDir(['foundations', 'rf-button', 'rf-field', 'rf-table']),
    now: NOON_UTC,
    ...overrides,
  };
}

function failureOf(sources) {
  try {
    collectProjectNumbers(sources);
  } catch (error) {
    assert.ok(error instanceof ProjectNumbersError, `erro inesperado: ${String(error)}`);
    return error;
  }
  assert.fail('o gerador deveria ter falhado');
}

const WEB_OK = `# Roadmap

### W1 — Fundação

- [x] Primeiro critério
- [x] Segundo, com 100 testes Vitest

### W2 — Design system

- [x] Critério, com 1.234 testes Vitest
`;

const API_OK = `# Roadmap

## F1 — Primeira

- [x] Critério

Status: **concluída** em 01/01/2026 (10 testes; docs).

- [x] Mutation score do Domain continua em 80% ou mais (91,25%)

## Definição de pronto
`;

describe('T-263: o gerador lê as cópias reais dos dois ROADMAPs e devolve os quatro números esperados', () => {
  it('devolve os quatro números e a data, com os ROADMAPs reais de 15/12/2026', () => {
    const numbers = collectProjectNumbers(realSources());

    assert.deepEqual(numbers, {
      generatedAt: '2026-12-15',
      apiTests: 1135,
      apiMutationScore: '94,48',
      webTests: 704,
      designSystemComponents: 3,
    });
  });

  it('conta só as pastas rf-* do design system', () => {
    const uiDir = makeUiDir(['foundations', 'rf-a', 'rf-b', 'rf-c', 'rf-d', 'outra-coisa']);

    const numbers = collectProjectNumbers(realSources({ uiDir }));

    assert.equal(numbers.designSystemComponents, 4);
  });

  it('usa o dia de São Paulo, não o de UTC, em generatedAt', () => {
    // 01:30 UTC de 15/12 ainda é 22:30 de 14/12 em São Paulo (UTC-3).
    const numbers = collectProjectNumbers(realSources({ now: new Date('2026-12-15T01:30:00Z') }));

    assert.equal(numbers.generatedAt, '2026-12-14');
  });

  it('lê textos com fim de linha CRLF (checkout do Windows) como lê com LF', () => {
    const webRoadmap = writeText('web-crlf.md', WEB_OK.replaceAll('\n', '\r\n'));
    const apiRoadmap = writeText('api-crlf.md', API_OK.replaceAll('\n', '\r\n'));

    const numbers = collectProjectNumbers(realSources({ webRoadmap, apiRoadmap }));

    assert.equal(numbers.webTests, 1234);
    assert.equal(numbers.apiTests, 10);
    assert.equal(numbers.apiMutationScore, '91,25');
  });

  it('usa a última seção Wn com todos os critérios marcados e tira o ponto de milhar', () => {
    const webRoadmap = writeText('web-ultima.md', WEB_OK);

    const numbers = collectProjectNumbers(realSources({ webRoadmap }));

    assert.equal(numbers.webTests, 1234);
  });

  it('ignora a seção Wn com critério ainda pendente', () => {
    const webRoadmap = writeText(
      'web-pendente.md',
      `${WEB_OK}\n### W3 — Mais\n\n- [x] Um\n- [ ] Dois, 999 testes Vitest\n`,
    );

    const numbers = collectProjectNumbers(realSources({ webRoadmap }));

    assert.equal(numbers.webTests, 1234);
  });

  it('usa a última fase concluída da API que traz os testes e a última que traz o mutation score, mesmo que sejam fases diferentes', () => {
    const apiRoadmap = writeText(
      'api-fases.md',
      `${API_OK}
## F2 — Segunda

- [x] Mutation score do Domain continua em 80% ou mais (95,10%)

Status: **concluída** em 02/01/2026 (20 testes, antes 10).

## F3 — Terceira

- [ ] Critério

Status: em andamento (999 testes).

## F4 — Quarta

Status: **concluída** em 03/01/2026 (sem contagem).
`,
    );

    const numbers = collectProjectNumbers(realSources({ apiRoadmap }));

    assert.equal(numbers.apiTests, 20);
    assert.equal(numbers.apiMutationScore, '95,10');
  });

  it('não confunde o título de dentro de um bloco de código com o fim da seção', () => {
    const apiRoadmap = writeText(
      'api-cerca.md',
      `## F1 — Primeira

\`\`\`bash
## isto é comentário de shell
\`\`\`

- [x] Mutation score do Domain continua em 80% ou mais (92,00%)

Status: **concluída** em 01/01/2026 (7 testes).
`,
    );

    const numbers = collectProjectNumbers(realSources({ apiRoadmap }));

    assert.equal(numbers.apiTests, 7);
    assert.equal(numbers.apiMutationScore, '92,00');
  });

  it('só olha o parágrafo do Status para os testes da API, não os critérios acima dele', () => {
    const apiRoadmap = writeText(
      'api-paragrafo.md',
      `## F1 — Primeira

- [x] \`dotnet test\` verde, com 500 testes ou mais (900)
- [x] Mutation score do Domain continua em 80% ou mais (90,00%)

Status: **concluída** em 01/01/2026 (900 testes, antes 500).

Outro parágrafo com 12 testes de integração.
`,
    );

    const numbers = collectProjectNumbers(realSources({ apiRoadmap }));

    assert.equal(numbers.apiTests, 900);
  });
});

describe('T-264: o gerador falha dizendo o que faltou', () => {
  it('fonte ausente: o ROADMAP do front', () => {
    const error = failureOf(realSources({ webRoadmap: join(workDir, 'nao-existe-web.md') }));

    assert.equal(error.problems.length, 1);
    assert.match(error.problems[0], /Fonte ausente: .*nao-existe-web\.md/);
  });

  it('fonte ausente: o ROADMAP da API, com a dica de RENDE_API_DOCS', () => {
    const error = failureOf(realSources({ apiRoadmap: join(workDir, 'api-docs', 'ROADMAP.md') }));

    assert.equal(error.problems.length, 1);
    assert.match(error.problems[0], /Fonte ausente: .*ROADMAP\.md/);
    assert.match(error.problems[0], /RENDE_API_DOCS/);
  });

  it('fonte ausente: a pasta do design system', () => {
    const error = failureOf(realSources({ uiDir: join(workDir, 'nao-existe-ui') }));

    assert.equal(error.problems.length, 1);
    assert.match(error.problems[0], /Fonte ausente: .*nao-existe-ui/);
  });

  it('componentes não achados: pasta sem nenhuma rf-*', () => {
    const error = failureOf(realSources({ uiDir: makeUiDir(['foundations']) }));

    assert.deepEqual(error.problems.length, 1);
    assert.match(error.problems[0], /componentes do design system/);
  });

  it('testes da API não achados: nenhuma fase concluída traz a contagem', () => {
    const apiRoadmap = writeText(
      'api-sem-testes.md',
      `## F1 — Primeira

- [x] Mutation score do Domain continua em 80% ou mais (90,00%)

Status: **concluída** em 01/01/2026 (sem contagem de testes).

Outro parágrafo com 12 testes.

## F2 — Segunda

Status: em andamento (50 testes).
`,
    );

    const error = failureOf(realSources({ apiRoadmap }));

    assert.equal(error.problems.length, 1);
    assert.match(error.problems[0], /testes da API/);
  });

  it('testes da API: "1.135 testes" com ponto de milhar não é lido como 135', () => {
    const apiRoadmap = writeText(
      'api-milhar.md',
      `## F1 — Primeira

- [x] Mutation score do Domain continua em 80% ou mais (90,00%)

Status: **concluída** em 01/01/2026 (1.135 testes).
`,
    );

    const error = failureOf(realSources({ apiRoadmap }));

    assert.match(error.problems[0], /testes da API/);
  });

  it('mutation score não achado: nenhuma seção traz o percentual com vírgula', () => {
    const apiRoadmap = writeText(
      'api-sem-mutation.md',
      `## F1 — Primeira

- [x] Mutation score do Domain em pelo menos 80% (99.33%)

Status: **concluída** em 01/01/2026 (10 testes).
`,
    );

    const error = failureOf(realSources({ apiRoadmap }));

    assert.equal(error.problems.length, 1);
    assert.match(error.problems[0], /mutation score/i);
  });

  it('testes do front não achados: a última seção concluída não traz a contagem', () => {
    const webRoadmap = writeText('web-sem-testes.md', '### W1 — Fundação\n\n- [x] Pronto, sem número\n');

    const error = failureOf(realSources({ webRoadmap }));

    assert.equal(error.problems.length, 1);
    assert.match(error.problems[0], /testes do front/);
    assert.match(error.problems[0], /W1/);
  });

  it('testes do front não achados: nenhuma seção Wn está com todos os critérios marcados', () => {
    const webRoadmap = writeText('web-nenhuma.md', '### W1 — Fundação\n\n- [x] Um\n- [ ] Dois, 5 testes Vitest\n');

    const error = failureOf(realSources({ webRoadmap }));

    assert.equal(error.problems.length, 1);
    assert.match(error.problems[0], /testes do front/);
  });

  it('testes do front não achados: uma seção sem critério nenhum não conta como concluída', () => {
    const webRoadmap = writeText('web-vazia.md', '### W1 — Fundação\n\nPasso sem critérios, 5 testes Vitest.\n');

    const error = failureOf(realSources({ webRoadmap }));

    assert.match(error.problems[0], /testes do front/);
  });

  it('diz tudo o que faltou de uma vez, não só o primeiro problema', () => {
    const error = failureOf({
      webRoadmap: writeText('web-vazio.md', '# Nada\n'),
      apiRoadmap: writeText('api-vazio.md', '# Nada\n'),
      uiDir: join(workDir, 'sem-ui'),
      now: NOON_UTC,
    });

    assert.equal(error.problems.length, 4);
    assert.match(error.message, /testes da API/);
    assert.match(error.message, /mutation score/i);
    assert.match(error.message, /testes do front/);
    assert.match(error.message, /Fonte ausente: .*sem-ui/);
  });

  it('pela linha de comando sai com código diferente de zero e escreve o que faltou no stderr', () => {
    const emptyDocs = join(workDir, 'docs-vazio');
    mkdirSync(emptyDocs, { recursive: true });

    const result = spawnSync(process.execPath, [join(scriptsDir, 'project-numbers.mjs')], {
      encoding: 'utf8',
      env: { ...process.env, RENDE_API_DOCS: emptyDocs },
    });

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Fonte ausente: .*ROADMAP\.md/);
  });
});
