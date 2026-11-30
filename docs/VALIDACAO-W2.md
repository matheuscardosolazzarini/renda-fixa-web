# Validação da W2 — Design system

Verificação independente, feita pelo `verificador-de-fase`. Tudo abaixo vem de comando rodado ou arquivo lido nesta
verificação; nenhum número foi copiado do relatório da implementação. As violações temporárias foram todas desfeitas:
a lista de `src/`, `scripts/`, `e2e/` e `.storybook/` (125 arquivos, SHA-256) e os hashes de `package.json`,
`package-lock.json`, `angular.json`, `.stylelintrc.json` e `eslint.config.js` são idênticos aos do início
(`diff` vazio), e o `git status --short` final é igual ao inicial.

## Resumo

| Item | Resultado |
|---|---|
| Data | 28/11/2026 |
| Commit base | `3b3dba1`. A árvore tinha alterações: o trabalho da fase está todo sem commit (62 entradas no `git status --short` antes deste arquivo: 21 modificadas, 14 removidas e 27 não rastreadas, algumas são pastas inteiras; nada no índice) |
| Branch | `w2-design-system` |
| Ambiente | Windows 11, Node 26.13.1, npm 11.20.0, Playwright 1.65.1 (Chromium 1255), Chrome do MCP `playwright` e do MCP `chrome-devtools`. API do Compose no ar em `http://localhost:8080` (`/health` 200); a W2 não a chama |
| Veredito | **APROVADA** (os 5 critérios da W2 e a definição de pronto atendidos). Pendências que não reprovam a fase: o critério de CI no PR (depende do push), a metade "números" do CA-26 (W3). A decisão sobre `@types/node` foi tomada depois (achado 1) |

## Antes e depois

| Medida | Antes da W2 (27/11/2026) | Medido agora |
|---|---|---|
| Testes Vitest | 71 em 11 arquivos | **164 em 22 arquivos**, 0 ignorados |
| Testes Playwright | 0 | **108**, todos passando, 0 ignorados, 1 projeto (`chromium`) |
| Bundle inicial, `ng build` | 65,35 kB comprimido (241,63 kB bruto) | **73,62 kB comprimido** (272,52 kB bruto): `main` 72,06 kB, `styles` 1,56 kB |
| Bundle inicial, `build:budget` (gzip) | 73.385 B | **83.063 B** (`styles` 1.831 B + `main` 81.232 B), limite 250.000 B, cerca de 33% |
| `styles.css` | vazio (20 B gzip) | 6,03 kB bruto, 1,56 kB comprimido (1.831 B no `build:budget`) |
| Chunks sob demanda | 5 | 6 (`investimentos`, `depositos`, `cdi-e-inflacao`, `sobre`, `apresentacao`, `inicio`), todos abaixo de 1,3 kB |
| Fontes no `dist` | n/a | 14 arquivos em `media/` (3 famílias, 7 pesos, cada um em `.woff2` e `.woff`) |

## Ordem do CI, rodada local depois de `npm ci`

`npm ci`: 1.047 pacotes adicionados, código de saída 0. Avisos do npm (não são falha): quatro pacotes com script de
instalação sem `allowScripts` (já existia na W1) e 5 vulnerabilidades no `npm audit`, todas em dependências de
desenvolvimento do Storybook (`webpack-dev-middleware` e `minimatch`, transitivos de `@storybook/builder-webpack5` e
`fork-ts-checker-webpack-plugin`); `npm audit --omit=dev` dá **0 vulnerabilidades**. O `npm audit fix --force` trocaria
`@storybook/angular` por uma versão antiga e não deve ser usado.

| Passo (ordem do `ci.yml`) | Comando | Saída | Resultado |
|---|---|---|---|
| Formatação | `npm run format:check` | `All matched files use Prettier code style!` | 0 |
| Lint | `npm run lint` | sem saída (`--max-warnings 0`) | 0 |
| Lint de estilos | `npm run lint:styles` | sem saída | 0 |
| Tipos | `npm run typecheck` | sem saída (4 `tsc`: app, spec, Storybook e e2e) | 0 |
| Contrato | `npm run api:types:check` | `Tipos em dia: src/app/api/schema.ts corresponde ao snapshot ...` | 0 |
| Testes | `npm run test:coverage` | `Test Files 22 passed (22)`, `Tests 164 passed (164)` | 0 |
| Build | `npm run build` | sem warning, sem erro; `Initial total 272.52 kB / 73.62 kB` | 0 |
| Orçamento | `npm run build:budget` | `Total 83.063 B`, `Orçamento do bundle inicial respeitado.` | 0 |
| Contraste | `npm run check:contrast` | `31 pares conferidos, todos dentro do mínimo.` (tabela abaixo) | 0 |
| Externos | `npm run check:no-external` | `Sem requisição externa em 24 arquivos; .woff2 presente para as 3 famílias.` | 0 |
| Storybook | `npm run build-storybook` | `Storybook build completed successfully` | 0 |
| Ponta a ponta | `npm run test:e2e` | `108 passed (1.4m)` | 0 |

Sobre o `build-storybook`: a saída não tem warning do projeto. As únicas linhas que casam com `warn` são nomes de
plugins do webpack (`WarnCaseSensitiveModulesPlugin`) e um `DeprecationWarning [DEP0205]` do próprio Node
(`module.register()`), emitido pela ferramenta, não pelo código do app. O `storybook-static` não tem `zone.js`: o
pacote não está em `node_modules`, a busca por `Zone.__load_patch` e `__zone_symbol__` nos `.js` não acha nada, e as
três ocorrências do texto "zone.js" são mensagens de erro do próprio Angular (`"In this configuration Angular requires
Zone.js"`, `"...is still loading Zone.js"`) dentro do chunk do `@angular/core`.

### Cobertura (`coverage-summary.json` gerado nesta verificação, soma de `covered/total`)

Limite de 80% em `angular.json` (`coverageThresholds`, para `src/app/core/**` e `src/app/shared/**`; `schema.ts`,
`*.routes.ts`, `*.spec.ts`, `*.stories.ts` e `testing/` fora da conta). Total: instruções 99,7% (676/678), ramos 99,01%
(301/304), funções 96,96% (64/66), linhas 100% (426/426). As features ainda não têm serviço (nenhuma tela com dados).

| Pasta | Instruções | Ramos | Funções | Linhas |
|---|---|---|---|---|
| `core` (total) | 74/74 | 54/54 | 14/14 | 61/61 |
| `core/http` | 41/41 | 40/40 | 10/10 | 39/39 |
| `core/layout` | 33/33 | 14/14 | 4/4 | 22/22 |
| `shared` (total) | 602/604 (99,7%) | 247/250 (98,8%) | 50/52 (96,2%) | 365/365 |
| `shared/format` | 25/25 | 29/29 | 3/3 | 19/19 |
| `shared/ui` (total) | 577/579 (99,7%) | 218/221 (98,6%) | 47/49 (95,9%) | 346/346 |
| `shared/ui/foundations` | 206/206 | 20/20 | 7/7 | 104/104 |
| `shared/ui/rf-amount` | 54/54 | 25/25 | 2/2 | 30/30 |
| `shared/ui/rf-button` | 38/38 | 31/31 | 8/8 | 27/27 |
| `shared/ui/rf-choice` | 69/69 | 20/20 | 10/10 | 48/48 |
| `shared/ui/rf-composition-bar` | 72/72 | 26/26 | 5/5 | 56/56 |
| `shared/ui/rf-field` | 72/73 | 54/56 | 10/11 | 41/41 |
| `shared/ui/rf-nav` | 30/30 | 15/16 | 1/1 | 19/19 |
| `shared/ui/rf-notice` | 30/31 | 17/17 | 3/4 (75%) | 19/19 |
| `shared/ui/rf-skeleton` | 6/6 | 10/10 | 1/1 | 2/2 |

Observação: só `rf-notice` tem uma métrica de arquivo abaixo de 80% (funções, 3/4); o limite do projeto é por conjunto
e está folgado.

### Tabela do `check:contrast`

```
Primeiro plano              Fundo                       Razão     Mínimo   Resultado
text #e6edf3                bg #0b0e12                  16.37:1   4.5:1    ok
text #e6edf3                surface #0f1318             15.77:1   4.5:1    ok
text #e6edf3                surface-hover #11161c       15.38:1   4.5:1    ok
text #e6edf3                track #151a20               14.80:1   4.5:1    ok
text #e6edf3                danger-bg #1e1412           15.27:1   4.5:1    ok
text-muted #7e8b98          bg #0b0e12                  5.56:1    4.5:1    ok
text-muted #7e8b98          surface #0f1318             5.36:1    4.5:1    ok
text-muted #7e8b98          surface-hover #11161c       5.22:1    4.5:1    ok
text-muted #7e8b98          track #151a20               5.03:1    4.5:1    ok
text-muted #7e8b98          danger-bg #1e1412           5.18:1    4.5:1    ok
accent #a8ddf0              bg #0b0e12                  13.14:1   4.5:1    ok
accent #a8ddf0              surface #0f1318             12.66:1   4.5:1    ok
accent #a8ddf0              surface-hover #11161c       12.35:1   4.5:1    ok
accent #a8ddf0              danger-bg #1e1412           12.26:1   4.5:1    ok
accent-hover #d4f0fa        bg #0b0e12                  16.25:1   4.5:1    ok
accent-hover #d4f0fa        surface #0f1318             15.66:1   4.5:1    ok
positive #9fb4c4            bg #0b0e12                  9.03:1    4.5:1    ok
positive #9fb4c4            surface #0f1318             8.70:1    4.5:1    ok
negative #e0897a            bg #0b0e12                  7.39:1    4.5:1    ok
negative #e0897a            surface #0f1318             7.13:1    4.5:1    ok
negative #e0897a            danger-bg #1e1412           6.90:1    4.5:1    ok
on-accent #0b0e12           accent #a8ddf0              13.14:1   4.5:1    ok
on-accent #0b0e12           accent-hover #d4f0fa        16.25:1   4.5:1    ok
border-field #56697a        bg #0b0e12                  3.41:1    3:1      ok
border-field #56697a        surface #0f1318             3.28:1    3:1      ok
negative #e0897a            surface #0f1318             7.13:1    3:1      ok
focus #a8ddf0               bg #0b0e12                  13.14:1   3:1      ok
focus #a8ddf0               surface #0f1318             12.66:1   3:1      ok
chart-invested #526d82      track #151a20               3.22:1    3:1      ok
chart-yield #9fb4c4         track #151a20               8.16:1    3:1      ok
chart-tax #e0897a           track #151a20               6.69:1    3:1      ok

31 pares conferidos, todos dentro do mínimo.
```

Conferência independente: com a fórmula do WCAG escrita à parte, `text/bg` 16,37, `text-muted/track` 5,03,
`chart-invested/track` 3,22, `border-field/surface` 3,28 e `negative/danger-bg` 6,90, iguais ao script e à tabela 4.2 do
`DESIGN.md`. Os 16 primitivos de `_primitives.scss` foram comparados um a um com a tabela 4.1 (hexadecimal): os 16 batem.
Os 31 pares são os da spec (23 de 4,5:1 e 8 de 3:1).

## Critérios do ROADMAP (W2)

| # | Critério | Veredito |
|---|---|---|
| 1 | Nenhuma cor, medida ou fonte solta no SCSS (Stylelint) | **APROVADO** |
| 2 | Os 8 componentes no Storybook, cada um com estados e uso por teclado | **APROVADO** |
| 3 | Contraste dos tokens semânticos dentro do WCAG 2.2 AA (tabela 4.2) | **APROVADO** |
| 4 | Nenhuma requisição a CDN de fontes no build | **APROVADO** |
| 5 | Com movimento reduzido, nenhuma animação roda (CA-26) | **APROVADO** para a metade de animação; a metade "números aparecem já no valor final" é **pendência da W3** (decisão do Matheus em 27/11/2026) |

### 1. Stylelint sem valor solto — APROVADO

`lint:styles` passa (código 0). Violações temporárias em `src/app/shared/ui/rf-skeleton/tmp-verif.scss` (arquivo novo,
`npx stylelint "src/**/*.scss"`), uma por vez, cada uma apagada em seguida:

| Violação em SCSS de componente | Saída do Stylelint | Código |
|---|---|---|
| `color: #fff;` | `2:10 ✖ Disallowed hex color "#fff"  color-no-hex` | 2 |
| `padding: 12px;` | `2:14 ✖ Disallowed unit "px"  unit-allowed-list` | 2 |
| `height: 10dvh;` | `2:13 ✖ Disallowed unit "dvh"  unit-allowed-list` | 2 |
| `font-family: Arial;` | `Disallowed value "Arial" for property "font-family"  declaration-property-value-allowed-list` e `Missing generic font family` | 2 |
| `transition: color 200ms;` | `2:24 ✖ Disallowed unit "ms"  unit-allowed-list` | 2 |

Depois de apagar, `npm run lint:styles` voltou a 0.

O mesmo valor em `src/styles/tokens/_tmp-verif.scss` (`color: #fff`, `padding: 12px`, `height: 10dvh`,
`transition: color 200ms`, `--tmp-*` com os mesmos valores) passa nas regras de valor solto: a primeira tentativa só
acusou estilo (`value-keyword-case` em `Arial` e `font-family-name-quotes` com aspas) e, com `arial, sans-serif` em
minúsculas e linha em branco antes da declaração, o Stylelint saiu com 0. A família genérica continua obrigatória nos
tokens, como a decisão de 27/11/2026 diz. O arquivo foi apagado.

Varredura de `.html` e `.ts` em `src/app` (sem `*.spec.ts`, `*.stories.ts` e `schema.ts`):

- `grep -rnE '#[0-9a-fA-F]{3,8}\b'`: **nenhuma ocorrência**.
- `grep -rnE '[0-9]+px'`: **2 ocorrências, ambas em comentário** de documentação, `src/app/shared/ui/rf-nav/rf-nav.ts:17`
  e `:18` ("Acima de 640px ... até 640px"). Nenhum `px` em template ou valor de estilo.
- `schema.ts`: 0 ocorrências. Specs e stories têm `px` só em texto de documentação (por exemplo "64px, 40px no celular",
  "2px de foco") e na largura da janela do Storybook (`390px`); estão fora da busca pela spec.
- `style=`, `[style.` e `fill=`/`stroke=` com cor em `.html` e `.ts` fora de specs: só `fill="none"` e
  `stroke="currentColor"` no `rf-nav.html`. A única cor em atributo de SVG do repositório é `public/favicon.svg`
  (`#526D82` e `#A8DDF0`, a exceção declarada na spec).

Observação: as chamadas de `if()` do `_motion.scss` (linhas 112 e 113) geram `DEPRECATION WARNING [if-function]` quando
o Sass é chamado direto; o `ng build` e o `build-storybook` não o mostram. Risco baixo, para a próxima atualização do
Sass.

### 2. Os 8 componentes no Storybook, com estados e teclado — APROVADO

`storybook-static/index.json` (50 entradas): 8 páginas de documentação de componentes e 42 histórias: 40 de
componentes, uma ou mais por estado da tabela 10.1 do `DESIGN.md`, e 2 de fundamentos (Cores e Movimento).

| Componente (tabela 10.1) | Histórias | Teclado |
|---|---|---|
| `rf-button` (primário, secundário, link; normal, foco, pressionado, carregando) | Primário, Secundário, Link, Foco, Pressionado, Carregando, Desabilitado, Link em frase, Âncora | seção `## Teclado` |
| `rf-field` (texto, dinheiro/percentual, data, select; dica, erro) | Texto, Dinheiro, Percentual, Data, Select, Com dica, Com erro | seção `## Teclado` |
| `rf-choice` (cartão e pílula) | Cartões, Cartões com descrição, Pílulas, Pílulas com uma ligada | seção `## Teclado` |
| `rf-amount` (display, hero, corpo, "cerca de", sem valor) | Display, Hero, Corpo (body), Cerca de, Sem valor | seção `## Teclado` |
| `rf-composition-bar` | Investimento típico, Com IOF, Com zero, Total zero, Rendimento negativo | seção `## Teclado` |
| `rf-notice` (informação, erro) | Informação, Informação anunciada, Erro, Erro com ação | seção `## Teclado` |
| `rf-skeleton` (linha, bloco, cartão) | Linha, Bloco, Cartão, Padrão de contêiner | seção `## Teclado` |
| `rf-nav` (desktop e celular) | Desktop, Celular | seção `## Teclado` |

A seção "Teclado" aparece **renderizada** nas 8 páginas de documentação: um script de Playwright abriu
`iframe.html?id=<docs>&viewMode=docs` de cada uma e achou o título "Teclado" como primeiro h2 em todas (8 de 8), com o
número de histórias esperado em cada página.

Vitest (T-34 a T-59, T-65, T-66, T-76) e Playwright (T-60 a T-64, T-67 a T-75, mais T-77 e T-78, que a spec não numera)
estão no mapa de testes abaixo. T-61 rodou uma vez por história (`abre sem erro no console e o play termina sem
exceção`): as 42 passaram, mais 2 testes de índice (as 8 pastas `rf-*` têm história e o índice tem histórias, não só
páginas de documentação). T-68 a T-75: passaram (Enter e
Espaço no botão, botão em carregamento sem disparar, Tab até a ação do aviso, anel de foco na moldura do campo, setas nos
cartões e Espaço nas pílulas, Tab e Enter na navegação, e o shell em 390 e 1280 px).

Capturas de histórias (Storybook servido pelo `serve-static`):
`C:\Users\matheuss\AppData\Local\Temp\claude\55e80b08ad8be6d5\f6393f36-ca5c-479c-9e91-1754c81bb2b9\scratchpad\verif\story-barra-1280.png`,
`...\verif\story-barra-390.png` e `...\verif\story-escolha-390.png` (mesma pasta), sem erro de console. A barra de
composição em 390 px mostra trilho com três segmentos e legenda em duas colunas com "+ R$ 3.713,12" e "− R$ 512,88".

### 3. Contraste — APROVADO

`check:contrast` passa com 31 pares (tabela acima). Prova por violação: em `_primitives.scss`,
`--palette-fog-400: #7e8b98` trocado por `#4a5560`:

```
text-muted #4a5560          bg #0b0e12                  2.54:1    4.5:1    FALHOU
text-muted #4a5560          surface #0f1318             2.45:1    4.5:1    FALHOU
text-muted #4a5560          surface-hover #11161c       2.39:1    4.5:1    FALHOU
text-muted #4a5560          track #151a20               2.30:1    4.5:1    FALHOU
text-muted #4a5560          danger-bg #1e1412           2.37:1    4.5:1    FALHOU
5 par(es) abaixo do mínimo de contraste.        EXIT=1
```

Arquivo restaurado (SHA-256 `1dc9fe84...caf0`, idêntico ao de antes) e `check:contrast` voltou a 0 com 31 pares.

### 4. Sem CDN de fontes — APROVADO

`check:no-external`: `Sem requisição externa em 24 arquivos; .woff2 presente para as 3 famílias.` Prova por violação:
`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap');` no `styles.scss` (depois dos
`@use`; antes dos `@use` o Sass recusa e o build nem termina) e `npm run build`:

```
styles-AUWML4D5.css: referência a fonts.gstatic.com
styles-AUWML4D5.css: referência externa https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iL...woff2
... (7 referências)                                                   EXIT=1
```

Efeito colateral útil: o builder do Angular chegou a **baixar e embutir** o CSS do Google Fonts (o `styles` foi de 6,03 para
8,25 kB), e o `check:no-external` pegou. Com o `styles.scss` restaurado (SHA-256 `5e1caca1...8942`) o `build` voltou aos
mesmos hashes (`main-3SZWODJ3.js`, `styles-SBN6CSBK.css`), `check:no-external` a 0 e `build:budget` a 83.063 B.
`font-display: swap` está nos 7 `@font-face` do CSS gerado. T-63 passou nos dois cenários (história com as três famílias e
o app depois de `document.fonts.load`): todas as requisições na mesma origem e as fontes como `.woff2` locais. Na página
`/inicio`, `document.fonts` carregou Space Grotesk 600, Inter 400 e Inter 600.

### 5. Movimento reduzido (CA-26, metade de animação) — APROVADO

- **T-60** (43 casos: o teste de configuração e as 42 histórias do índice): com `reducedMotion: 'reduce'`
  nenhuma história tem animação em `document.getAnimations()`, nem depois do mouse e dos cliques. Passou.
- **T-62:** com movimento reduzido, navegar de `/inicio` para `/investimentos` cria a transição (`startViewTransition`
  envolto) e ela é pulada. Passou. Unidade: T-32 e T-33 em `view-transitions.spec.ts`.
- **Contraprovas:** **T-64** (sem movimento reduzido, o `rf-skeleton` tem o brilho infinito rodando e a página Movimento
  tem as animações do catálogo rodando) e **T-67** (a transição é criada e não é pulada). Passaram, então a detecção do
  T-60 e do T-62 não é vazia. T-78 acrescenta que o botão primário afunda `--motion-press-scale` com movimento
  permitido e não afunda com movimento reduzido.
- **Varredura estática:** compilei os 12 SCSS não parciais com o `sass` do projeto (`loadPaths: src/styles` e
  `node_modules`) e examinei todas as declarações de `transition*` e `animation*`: 85 declarações, **0 fora de
  `@media (prefers-reduced-motion: no-preference)`**. Todas passam por `motion.allowed`.
- Não rodei mutação no T-60 (remover o `motion.allowed` de um componente exigiria reconstruir o Storybook); a
  contraprova T-64 e a varredura estática cobrem o risco.

**Pendência da W3:** a metade "os números aparecem já no valor final" do CA-26. O número que sobe de zero foi adiado
para a Início (decisão 1 de 27/11/2026); precisa de teste próprio (animação por script não aparece em
`document.getAnimations()`). O `rf-amount` já tem o bloco visual em `aria-hidden` e o valor em texto para leitor, que é o
ponto de extensão.

## Fronteiras da D-03

Arquivos temporários criados em `src/app/`, lintados com `eslint` e apagados. Saída real:

| Caso | Arquivo temporário | Saída | Código |
|---|---|---|---|
| `shared/format` importa `core` | `shared/format/tmp-verif-a.ts` | `There is no policy allowing dependencies from elements of type "shared" to elements of type "core"  boundaries/dependencies` | 1 |
| `shared/ui` importa `core` | `shared/ui/rf-button/tmp-verif-c.ts` | idêntica à anterior | 1 |
| feature importa outra feature | `features/inicio/tmp-verif-b.ts` (de `investimentos`) | `... from elements of type "feature" and captured values: name="inicio" to elements of type "feature" and captured values: name="investimentos"  boundaries/dependencies` | 1 |
| `shared/ui` importa feature | `shared/ui/rf-nav/tmp-verif-d.ts` | `... from elements of type "shared" to elements of type "feature" and captured values: name="inicio"` | 1 |
| `core` importa feature | `core/layout/tmp-verif-e.ts` | `... from elements of type "core" to elements of type "feature" ...` | 1 |
| `tooling` (`e2e/`) importa `core` | `e2e/tmp-verif-u.ts` | `There is no policy allowing dependencies from file of category "tooling" to elements of type "core"` | 1 |
| `core` importa `e2e/` (ninguém importa `tooling`) | `core/layout/tmp-verif-t.ts` | `Dependencies to unknown elements and files are not allowed  boundaries/no-unknown-dependencies` | 1 |
| feature importa `core` (permitido) | `features/inicio/tmp-verif-f.ts` | sem saída | 0 |
| feature importa `shared/ui` (permitido) | `features/inicio/tmp-verif-g.ts` | sem saída | 0 |

Com os arquivos a, b, c, d e e presentes, `npm run lint` (o script inteiro) terminou com código 1 e `5 problems (5
errors, 0 warnings)`. Depois de apagar tudo, `npm run lint` voltou a 0 e o hash dos arquivos é idêntico ao do início.

## Definição de pronto (ROADMAP)

| # | Item | Evidência | Resultado |
|---|---|---|---|
| 1 | Teste antes do código, falhando pelo motivo certo | sem commits, a ordem não deixa rastro; os testes existem para todo código da fase | **não verificável** |
| 2 | Build de produção sem warning e dentro do orçamento | `ng build` sem warning; 83.063 B de 250.000 B; nenhum `anyComponentStyle` estourado | OK |
| 3 | Lint, tipos e testes verdes | seção "Ordem do CI": 164 testes Vitest e 108 de Playwright | OK |
| 4 | Nenhum cálculo financeiro no front | os componentes só formatam (`rfCurrency`) e a geometria da barra é a exceção da D-07 (T-47, T-51: nenhum percentual vira texto); `grep` de `new Date(` em `src`, `e2e`, `scripts` e `.storybook`: vazio | OK |
| 5 | Tela navegável por teclado e sem violação do `axe` | Lighthouse de acessibilidade (axe-core) do shell em `/inicio`: **100 no desktop e 100 no celular**; teclado por T-72, T-74 e T-75; o `axe` nos testes de ponta a ponta é da W3 (spec, "Fora de escopo") | OK |
| 6 | Captura em 1280 e 390 px conferida com o canvas | seção abaixo (1280, 641 e 390) | OK, com as diferenças aceitas listadas |
| 7 | Documentação atualizada | `ROADMAP.md` (CDK no lugar de "Aria e CDK"), `CLAUDE.md` ("Verificação visual"), `README.md` (Storybook, `e2e:full`, `test:e2e`, Chromium, `check:contrast`, `check:no-external`), `SPEC-W2-EXECUCAO.md` ("Decisões na implementação"); `DESIGN.md`, `ESPECIFICACAO.md` e `ARQUITETURA.md` sem alteração e coerentes | OK |

### Verificação visual do shell

Servi `dist/renda-fixa-web/browser` com `node scripts/serve-static.mjs ... 4207 --spa` e usei o MCP `playwright` (Chrome).
O artboard de referência é o canvas "Rende — telas do app" (`Main` e `CelularInicio`, lidos do artefato). Capturas:

- `C:\Users\matheuss\AppData\Local\Temp\claude\55e80b08ad8be6d5\f6393f36-ca5c-479c-9e91-1754c81bb2b9\scratchpad\verif\shell-1280.png`
- `C:\Users\matheuss\AppData\Local\Temp\claude\55e80b08ad8be6d5\f6393f36-ca5c-479c-9e91-1754c81bb2b9\scratchpad\verif\shell-641.png`
- `C:\Users\matheuss\AppData\Local\Temp\claude\55e80b08ad8be6d5\f6393f36-ca5c-479c-9e91-1754c81bb2b9\scratchpad\verif\shell-390.png`

| Aspecto | Canvas | App medido | Resultado |
|---|---|---|---|
| 1280: cabeçalho | borda inferior, `max-width` 1120, "Rende" Space Grotesk 20px/600, "+" ao lado, abas à direita | `main` 1120 px, "Rende" `"Space Grotesk"` 20px/600, altura 68,8 px, link com nome acessível "Rende" e SVG `aria-hidden`; abas Início, Meus investimentos, Depósitos, CDI e inflação | confere |
| 1280: aba ativa | texto `#E6EDF3` com sublinhado de 2px em `#A8DDF0`; inativas `#7E8B98` | ativa `rgb(230,237,243)` com `aria-current="page"` e borda inferior `rgb(168,221,240)`; inativas `rgb(126,139,152)` | confere (a borda mede 1,6 px porque a janela do Chrome tem escala de 125% e a borda é arredondada aos pixels do aparelho; o token é 2 px) |
| 1280: rodapé | texto "Dados de exemplo..." à esquerda e link "Como esse projeto foi feito" à direita | só o link "Como esse projeto foi feito" | diferença aceita (decisão 4 do Matheus: o texto do rodapé fica fora da W2) |
| 1280: cor da barra horizontal do "+" | `#3E5566` | `--color-chart-invested` (`#526D82`) | diferença aceita (o `DESIGN.md` ajustou para passar no contraste) |
| 641: cabeçalho | `flex-wrap` | marca na primeira linha e abas na segunda, sem rolagem horizontal (`scrollWidth` 642 = `innerWidth`) | confere (a janela do navegador mediu 642 px) |
| 390: marca | "Rende" 18px com "+" de 22 px, sem navegação no topo | marca no topo, abas escondidas | confere |
| 390: barra inferior | 4 colunas, ícones de 22 px, rótulos de 11 px, ativo em `#A8DDF0`; "Investimentos" no segundo item | `rf-nav` com `position: fixed; bottom: 0; z-index: 10`, 61 px, itens de 44 px de altura, rótulos de 11 px, ícones (`aria-hidden`) um por item, "Investimentos" curto | confere |
| 390: item ativo | só a cor | cor `rgb(168,221,240)`, peso 600 e traço de 2 px no topo (`::before`, `top: -9px`) | confere e vai além do canvas, por exigência da spec (WCAG 1.4.1) |
| 390: `h1` | 40 px nos números grandes | `h1` 34 px (escala do `DESIGN.md`) | sem comparação direta: o canvas não tem `h1` nesse tamanho |

Sem erro nem warning no console em `/inicio`, `/`, `/investimentos/abc/editar` (MCP `playwright`, e também
`list_console_messages` do `chrome-devtools`). `document.fonts` carregou as três famílias.

**Lighthouse** (MCP `chrome-devtools`, modo navegação, `/inicio`): Accessibility **100** (desktop) e **100** (celular);
Best Practices 100; SEO 90 (única falha: `meta-description` ausente; fora do critério da W2, o app é uma vitrine
local); Agentic Browsing 100. Relatórios:
`C:\Users\matheuss\AppData\Local\Temp\claude\55e80b08ad8be6d5\f6393f36-ca5c-479c-9e91-1754c81bb2b9\scratchpad\verif\lh-desktop\report.html`
e `...\verif\lh-mobile\report.html`.

## CA-xx cobertos pela W2

| CA | Cobertura na W2 | Teste |
|---|---|---|
| CA-24 (teclado, foco visível, `axe`) | parcial, nos componentes e no shell | Playwright T-68 a T-75 (teclado), T-77 (contraste forçado), Lighthouse 100; `axe` das jornadas fica para a W3 |
| CA-25 (pt-BR) | `rf-amount` usa o `rfCurrency` da W1 | T-43 a T-46 (Vitest), T-63 (locale do navegador `pt-BR`) |
| CA-26 (movimento reduzido) | **metade de animação** | T-60, T-62, T-64, T-67, T-32, T-33, T-78 (Playwright e Vitest); metade dos números: W3 |

## Mapa de testes (T-xx da spec)

Vitest (`src/app/**`, conferido por busca do código no arquivo `.spec.ts`): T-19 e T-22 (`shell.spec.ts`), T-20, T-21 e
T-30 (`app.routes.spec.ts`), T-32 e T-33 (`view-transitions.spec.ts`), T-34 a T-37 (`rf-button`), T-38 (`rf-skeleton`),
T-39 a T-42 (`rf-notice`), T-43 a T-46 (`rf-amount`), T-47 a T-51 e T-76 (`rf-composition-bar`), T-52 a T-55 (`rf-field`),
T-56 e T-57 (`rf-choice`), T-58 e T-59 (`rf-nav`), T-65 e T-66 (`shell.spec.ts`). Nenhum código da spec está ausente.

Playwright (`e2e/`): T-60 e T-64 (`movimento-reduzido.spec.ts`), T-61 (`historias.spec.ts`), T-62 e T-67
(`transicao-de-tela.spec.ts`), T-63 (`fontes.spec.ts`), T-68 a T-71 e T-72 (`teclado-componentes.spec.ts`), T-73 a T-75
e T-77 (`shell.spec.ts`), T-78 (`botao-pressionado.spec.ts`). T-77 e T-78 foram acrescentados pela implementação.

## Resíduos e regras do `CLAUDE.md`

| Regra | Evidência | Resultado |
|---|---|---|
| Nada no índice, sem arquivos de sonda | `git diff --cached --name-only`: 0; nenhum arquivo `tmp`, `probe`, `verif`, `.png` ou `.log` no `git status`; `git status --short` final igual ao inicial | OK |
| Sem `.playwright-mcp/` | removido ao final (o MCP o recria na pasta do projeto; apaguei depois das capturas, que moveram os PNG para a pasta temporária) | OK |
| Nomes antigos em `src/` | busca por `carteira\|titulos\|aportes\|projecao\|indexadores\|posicoes\|Renda Fixa` sem distinguir maiúsculas e acentos: só a mensagem da API "Título possui aportes e não pode ser removido." em 4 specs da W1 (aceita) e um comentário em `_base.scss:24` ("Títulos em Space Grotesk", no sentido de cabeçalhos). `Renda Fixa` com iniciais maiúsculas: 0 | OK |
| Nenhum `new Date(` | `grep -rn "new Date(" src e2e scripts .storybook`: vazio | OK |
| Nenhum `any` | busca por `\bany\b` em `src` fora do `schema.ts`: vazia; `no-explicit-any` em erro e o lint passa | OK |
| Supressões de lint | uma só (`unwrap-envelope.ts:8`, da W1, com justificativa); nenhuma `@ts-ignore`, `@ts-expect-error` ou `stylelint-disable` | OK |
| Dependências só da tabela da spec, versões exatas | `npm ls --depth=0` lista exatamente os pacotes da spec nas versões fixadas; nenhum `^` ou `~` em `package.json` (o único é `engines.node`); `zone.js`, material e primeng ausentes de `node_modules`; `react` e `react-dom` presentes só como dependência do `@storybook/addon-docs` (a spec avisa) | OK |
| Nenhuma biblioteca visual, Aria fora | `@angular/aria` ausente; só `@angular/cdk` | OK |
| `schema.ts` gerado, não editado | `api:types:check` verde; `src/app/api` sem diferença no contrato | OK |
| Nenhum arquivo alterado em `../renda-fixa-api` | `git -C ../renda-fixa-api status --short`: vazio | OK |
| Servidores encerrados | `serve-static` nas portas 4207 e 6107 finalizados (`netstat`: 0 em `LISTENING`); os servidores do `webServer` do Playwright terminam sozinhos | OK |
| Ambiente devolvido | `coverage/` voltou a vazio (só o que a execução criou foi removido); `dist/`, `storybook-static/`, `playwright-report/` e `test-results/` são saídas ignoradas pelo Git (já existiam) | OK |

## CI no GitHub

O critério de CI no PR (job `Build e testes` verde) só vale depois do push e do PR do Matheus. Os passos novos do
`ci.yml` (**contraste, externos, build do Storybook, instalação do Chromium com `--with-deps` e `test:e2e`**, mais o
upload do relatório em falha) **ainda não rodaram no GitHub**, e o `actionlint` **não está instalado** nesta máquina.
O que foi provado localmente:

- `ci.yml` carregado com o pacote `yaml` de `node_modules`: YAML válido; `permissions: {contents: read}`;
  `timeout-minutes: 30`; job único `ubuntu-latest`. Os 12 `npm run ...` do arquivo existem em `package.json` e estão na
  ordem pedida (formatação, lint, estilos, tipos, contrato, testes, build, orçamento, contraste, externos, Storybook,
  Chromium, ponta a ponta).
- SHA do `actions/upload-artifact@cf430e03...3cd9 # v7.0.2` conferido com `git ls-remote --tags`:
  `cf430e030ddbb5b0abf93d22962f4752f3646cd9  refs/tags/v7.0.2`. Checkout e setup-node mantêm os SHAs da W1.
- Os 12 passos rodaram verdes localmente com os mesmos comandos. Em CI o `playwright.config.ts` sobe os dois servidores
  estáticos (`reuseExistingServer: !CI`), `forbidOnly` liga e não há `retries`.

## Achados e observações

Nenhum bloqueante. Para decisão do Matheus:

1. **`@types/node` transitivo** (pendência da spec): `npm ls @types/node` mostrava a 26.6.11 só como dependência de
   `webpack-dev-server@6.0.0` (via `@angular-devkit/build-angular`). **Resolvido depois desta verificação (28/11/2026):**
   o Matheus autorizou, e o orquestrador instalou `@types/node` 26.6.11 como dependência direta de desenvolvimento,
   com versão exata. Depois da instalação: `typecheck`, `lint` e `format:check` verdes e 164 testes passando.
2. **`npm audit`**: 5 vulnerabilidades, todas em dependências de desenvolvimento do Storybook; 0 em produção.
3. **Sass `if()` deprecado** em `src/styles/_motion.scss:112-113` (só aparece se o Sass é chamado direto).
4. **Cobertura por arquivo**: `rf-notice.ts` com 3/4 funções (75%), `rf-field.ts` 10/11 (90,9%) e um ramo em `rf-nav.html`;
   o limite de 80% do projeto é por conjunto e está em 96% ou mais.
5. **`dist/media`** leva `.woff` e `.woff2` de cada peso (14 arquivos); o navegador só baixa o `.woff2`, e T-63 prova que as
   fontes chegam em `.woff2`. Fora do bundle inicial.
6. **Teste de mutação do T-60** não rodado (ver critério 5).
7. SEO 90 no Lighthouse por falta de `meta description`: fora da W2.

## Não foi possível verificar

- Execução do `ci.yml` no GitHub (push e PR do Matheus) e `actionlint` (não instalado).
- Que os testes tenham sido escritos antes do código (sem commits, a ordem não deixa rastro).
- A metade "números" do CA-26 e o `axe` nos testes de ponta a ponta (W3, por decisão da spec).
- QA exploratório (`qa-fase`), com leitor de tela e `forced-colors` em cartões e pílulas: fica para o roteiro de QA da fase
  (T-77 cobre só a aba ativa do shell em contraste forçado).

## Veredito final

**APROVADA.** Os cinco critérios da W2 têm evidência por comando e por violação temporária desfeita; a definição de
pronto está atendida (o item 1 não é verificável depois do fato); o shell confere com os artboards `Main` e
`CelularInicio`, com Lighthouse de acessibilidade 100 e console limpo. Falta, fora do alcance desta verificação:
(1) o CI verde no PR, com os passos novos ainda não executados no GitHub; (2) a metade "números" do CA-26, na W3. A
decisão sobre `@types/node` foi tomada depois (achado 1). Mensagem de commit sugerida pela spec: `W2: design system`.

## Correções depois do QA (30/11/2026)

O QA exploratório (`QA-W2.md`, versão enxuta aprovada pelo Matheus) achou 0 bugs altos, 3 médios, 7 baixos e 5 riscos.
Por decisão do Matheus em 30/11/2026, foram corrigidos antes do commit, cada um com teste escrito antes e visto falhar:

| Achado | Correção | Teste |
|---|---|---|
| QA-W2-01 (média) | indicador de carregamento do `rf-button` fora do fluxo; a largura não muda | `e2e/componentes/botao.spec.ts` (3 variantes) |
| QA-W2-02 (média) | bloqueio na captura cobre `click` e `auxclick`, inclusive com Ctrl, Meta e Shift | `rf-button.spec.ts` (4) e `botao.spec.ts` (2, com controle positivo) |
| QA-W2-03 (média) | `Number.isFinite` em `total` e `amount`; valor não finito sai como "—" e "sem valor" para leitor | `rf-composition-bar.spec.ts` e `e2e/componentes/barra-de-composicao.spec.ts` |
| QA-W2-04 | `href` do "Pular para o conteúdo" com a rota atual mais `#conteudo` | `shell.spec.ts` (3) e `e2e/shell.spec.ts` (2) |
| QA-W2-06 | `overflow-wrap: anywhere` e `min-inline-size: 0`; sem rolagem horizontal em 320 px | `e2e/componentes/reflow.spec.ts` (4) |
| QA-W2-08 | `staticDirs` e `<link rel="icon">` no Storybook | `e2e/storybook.spec.ts` |

Observação sobre o QA-W2-02: o vermelho do Vitest foi visto; no Playwright, o vermelho foi visto com a primeira versão
do teste, e a sonda foi trocada para a fase de captura depois da correção, sem repetir o vermelho.

Também corrigidos:

- **`npm run storybook` (modo dev)** falhava com `SB_FRAMEWORK_ANGULAR_0001`. Causa: o schema do builder
  `start-storybook` não dá padrão ao `browserTarget` (o do `build-storybook` dá `null`), e o preset exige o campo
  definido. Correção: `"browserTarget": "renda-fixa-web:build"` no alvo `storybook` do `angular.json`. **Modo dev
  conferido**: subiu com "Storybook ready!" em `http://127.0.0.1:6006/`, a história `componentes-botão--primario` abriu
  no navegador com o botão renderizado e console sem erro, e o processo foi encerrado. Fica um aviso do webpack sobre
  `DefinePlugin` (`process.env.NODE_ENV` com valores conflitantes) só no modo dev; o `build-storybook` continua sem
  warning.
- **`check:contrast`**: a saída ganhou a coluna "Cobre", que identifica os pares `border-field` sobre `bg` (3,41:1) e
  sobre `surface` (3,28:1) como a borda do `rf-choice` (pílula e cartão) e do `rf-field`.

Ficaram para depois do commit, em "Pendências herdadas da W2" no `ROADMAP.md`: QA-W2-05, 07, 09 e 10, e os riscos R1 a
R5 (R1 e R2 para decisão na W3).

Conferência do orquestrador depois das correções (30/11/2026):

| Comando | Resultado |
|---|---|
| `lint`, `lint:styles`, `typecheck`, `format:check` | verdes |
| `npm test` | 180 testes (eram 164 nesta validação, 71 antes da W2) |
| `build` | sem warning; inicial 273,47 kB bruto, 73,98 kB estimado |
| `build:budget` | respeitado (83.384 B, segundo o implementador) |
| `check:contrast` | 31 pares ok, com o rótulo do `rf-choice` |
| `check:no-external` | ok, 24 arquivos, `.woff2` das 3 famílias |
| `build-storybook` | concluído, sem warning do projeto |
| `test:e2e` | 125 passaram (eram 108) |
| Índice do git | vazio |
