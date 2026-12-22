# Validação da W5 — Indexadores e gráficos

Verificação independente, feita pelo `verificador-de-fase`. Este arquivo tem dois registros: a **reverificação de
21/12/2026, depois do QA exploratório** (logo abaixo, é a que vale) e o **registro de 17/12/2026**, mantido por inteiro
mais adiante (a partir de "Registro de 17/12/2026").

## Reverificação depois do QA (21/12/2026)

Tudo desta seção vem de comando rodado ou arquivo lido nesta rodada; os números dos implementadores (1163 testes Vitest,
28 de scripts, 102.919 B, 398 testes sem API) foram conferidos e batem. Não alterei código, não fiz `git add`/`commit`/`push`.

### Resumo da reverificação

| Item | Resultado |
|---|---|
| Data | 21/12/2026 |
| Commit base | `b7c2869`, branch `w5-indexadores-e-graficos`. A árvore tem alterações: todo o trabalho da W5 e as correções do QA estão sem commit (115 entradas em `git status --short`, nada no índice; o mesmo número no começo e no fim da rodada) |
| Ambiente | Windows 11, Node 26.13.1, Playwright com Chromium e Firefox; stack `e2e/compose.yml` com a imagem `4a78c19` (F15) |
| `node_modules` | Íntegra (`npm ls --depth=0`, código 0); não rodei `npm ci`, como combinado. Antes de começar não havia `ng serve` nem servidor estático de pé (só os processos dos MCPs); os dois servidores que subi (4360 e 6130) foram parados pelo PID no fim |
| Veredito | **APROVADA, com ressalvas** (ver "Veredito final da reverificação"). Nenhum critério da W5 reprova e os 10 bugs do QA estão corrigidos |

### Antes e depois (reverificação)

| Medida | Linha de base da fase (15/12) | Verificação de 17/12 | Medido agora (21/12) |
|---|---|---|---|
| Testes Vitest | 704 | 1114 em 78 arquivos | **1163 em 79 arquivos**, 0 ignorados (+459 sobre a linha de base, +49 sobre 17/12) |
| `node --test` (scripts) | n/a | 25 | **28 passaram**, 0 falhas, 0 ignorados |
| Playwright `npm run test:e2e` (sem stack) | 289 (W4) | 385 | **398 passaram** (5,2 min): 352 `chromium` + 46 `firefox-componentes`; 0 `skipped`, `flaky` ou `failed` |
| Playwright `npm run e2e:api` (com stack) | 86 (W4) | 150 | **160 passaram** (3,0 min): `api-pronta` 1, `api-vazia` 8, `j01` 1, `api-dados` 1, `chromium-api` 141, `firefox` 3, `escritas` 5 |
| Bundle inicial, `build:budget` (gzip) | 101.433 B | 102.582 B | **102.919 B** (`styles` 2.787 + `main` 100.132), limite 250.000 B, 41,2%. +1.486 B (+1,5%) sobre a linha de base, +337 B sobre 17/12 |
| Bundle inicial, `ng build` | 89,86 kB | 89,93 kB | **90,27 kB** comprimido (334,11 kB bruto): `main` 324,65 kB / 87,82 kB, `styles` 9,46 kB / 2,44 kB |
| `investimentos-routes` | 29,56 kB | 32,23 kB | **146,98 kB bruto, 32,19 kB** comprimido |
| `cdi-e-inflacao-routes` | 359 B | 11,57 kB | **46,48 kB bruto, 11,86 kB** comprimido |
| `apresentacao-routes` / `sobre-routes` | menos de 1 kB | 4,53 kB / 3,93 kB | **4,53 kB / 3,93 kB** comprimido |
| Storybook | 80 entradas, 68 histórias, 15 títulos | 90 / 77 / 16 | **92 entradas, 79 histórias, 16 títulos** (`componentes-gráfico-mensal--empilhado` e `componentes-aviso--erro-com-duas-acoes` presentes) |

### Ordem do CI, rodada local (reverificação)

| Passo | Comando | Saída | Resultado |
|---|---|---|---|
| Formatação | `npm run format:check` | `All matched files use Prettier code style!` | 0 |
| Lint | `npm run lint` | `eslint . --max-warnings 0`, sem saída; antes dele o gerador: `Números da Sobre o projeto (2026-12-21): API 1135 testes, mutation 94,48%, front 704 testes, 14 componentes.` | 0 |
| Lint de estilos | `npm run lint:styles` | sem saída | 0 |
| Tipos | `npm run typecheck` | sem saída (4 `tsc`) | 0 |
| Contrato | `npm run api:types:check` | `Tipos em dia: src/app/api/schema.ts corresponde ao snapshot openapi/renda-fixa-api.json.` | 0 |
| Scripts | `npm run test:scripts` | `tests 28, pass 28, fail 0, cancelled 0, skipped 0, todo 0` (inclui os 3 do `serve-static`) | 0 |
| Testes | `npm run test:coverage` (com `--coverage-reporters=json-summary` e `text-summary`) | `Test Files 79 passed (79)`, `Tests 1163 passed (1163)`; instruções 98,99% (1477/1492), ramos 96,98% (1095/1129), funções 98,98% (391/395), linhas 99,13% (1259/1270); os limites por pasta de `vitest-base.config.mts` não acusaram violação | 0 |
| Build | `npm run build` | sem `warning` nem `error` (0 ocorrências no log); `Initial total 334.11 kB / 90.27 kB` | 0 |
| Orçamento | `npm run build:budget` | `Total 102.919 B. Limite (RNF-01): 250.000 B. Orçamento do bundle inicial respeitado.` | 0 |
| Contraste | `npm run check:contrast` | `31 pares conferidos, todos dentro do mínimo.` | 0 |
| Externos | `npm run check:no-external` | `Sem requisição externa em 36 arquivos; .woff2 presente para as 3 famílias.` | 0 |
| Storybook | `npm run build-storybook` | `Storybook build completed successfully` | 0 |
| Ponta a ponta, sem stack | `npm run test:e2e` | `398 passed (5.2m)`, `exit=0` | 0 |
| Ponta a ponta, com stack | `npm run e2e:api` | `Running 160 tests using 4 workers` ... `160 passed (3.0m)`; stack `rende-e2e` subida e derrubada com `down -v`; depois, 18080 sem resposta e nenhum volume `e2e` (`docker volume ls`) | 0 |

Contrato (passo 3): `git diff --exit-code src/app/api` continua saindo com 1 contra o `HEAD`, pelo mesmo motivo de 17/12 (o
contrato da F15 ainda não foi commitado). O diff é só de adição: `schema.ts` +81 linhas, snapshot +154, nenhuma removida;
`api:types:check` prova que o `schema.ts` bate com o snapshot. Zera depois do commit.

`package.json`: 9 linhas a mais e 1 a menos, só em scripts (como em 17/12); `package-lock.json` sem mudança; nenhuma
dependência npm nova.

Cobertura por pasta (`coverage-summary.json`, soma de `covered/total`; limite de 80% por pasta, que saiu com código 0):

| Pasta | Instruções | Ramos | Funções | Linhas |
|---|---|---|---|---|
| `core` (total) | 99,4% (356/358) | 97,3% (256/263) | 100% (109/109) | 99,4% (318/320) |
| `core/assets` | 90,9% (10/11) | 75,0% (9/12) | 100% (4/4) | 87,5% (7/8) |
| `core/deposits` | 100% (12/12) | 100% (10/10) | 100% (2/2) | 100% (12/12) |
| `core/http` | 100% (80/80) | 100% (68/68) | 100% (17/17) | 100% (75/75) |
| `core/layout` | 100% (131/131) | 97,8% (89/91) | 100% (37/37) | 100% (106/106) |
| `core/portfolio` | 100% (105/105) | 98,7% (76/77) | 100% (41/41) | 100% (102/102) |
| `core/routing` (novo: `TolerantUrlSerializer`) | 91,7% (11/12) | 75,0% (3/4) | 100% (4/4) | 90,9% (10/11) |
| `core/time` | 100% (7/7) | 100% (1/1) | 100% (4/4) | 100% (6/6) |
| `features/**/data` (total) | 99,0% (409/413) | 96,0% (313/326) | 100% (120/120) | 98,9% (372/376) |
| `features/cdi-e-inflacao/data` | 100% (135/135) | 99,0% (104/105) | 100% (41/41) | 100% (130/130) |
| `features/depositos/data` | 94,4% (17/18) | 93,3% (14/15) | 100% (6/6) | 90,9% (10/11) |
| `features/investimentos/data` | 98,8% (256/259) | 94,7% (195/206) | 100% (73/73) | 98,7% (231/234) |
| `features/sobre/data` | 100% (1/1) | sem ramos | sem funções | 100% (1/1) |
| `shared` (total) | 98,8% (712/721) | 97,4% (526/540) | 97,6% (162/166) | 99,1% (569/574) |
| `shared/format` | 97,5% (78/80) | 97,6% (80/82) | 100% (9/9) | 97,1% (68/70) |
| `shared/ui` | 98,9% (634/641) | 97,4% (446/458) | 97,5% (153/157) | 99,4% (501/504) |

`core/assets` (75% de ramos, um arquivo de 8 linhas, igual à W4) e o novo `core/routing` (75% de ramos: 3 de 4, uma linha sem
cobertura) estão abaixo de 80% **isolados**; o limite é por glob (`core/**`, 97,3%). Não reprova; o ramo que falta em
`core/routing` é, a julgar pela tabela, o `throw error` para um erro que não é `URIError`.

Nenhum teste ignorado: busca por `.skip`, `.only`, `.todo`, `.fixme`, `xit`, `fit`, `xdescribe`, `fdescribe` em `src`, `e2e`,
`.storybook` e `scripts` acha só o `test.skip(` condicional de `e2e/api/cdi-e-inflacao.spec.ts:167` (o mesmo de 17/12; pula
se o CDI do mês corrente ainda não tem cotação). O `e2e:api` terminou com `160 passed` e sem linha de `skipped`.

### Os 10 bugs do QA (`docs/QA-W5.md`), um a um

| Bug | Correção | Teste que cobre (passou) | Visto na tela | Resultado |
|---|---|---|---|---|
| B01 (Alta) botões do aviso de 400 estouram o cartão e a largura | `rf-notice.scss`: `flex: 0 1 auto`, `flex-wrap`, `min-inline-size: 0`, `max-inline-size: 100%` | `e2e/api/rolagem-horizontal-w5.spec.ts` (estado 400 de 641 a 1440 px, padrão e 200%), `e2e/componentes/reflow.spec.ts`, história `ErroComDuasAcoes` | Fonte do navegador a **200%** (perfil com `default_font_size: 32`, confirmado `fontSize === '32px'`): `scrollWidth` igual à largura útil em 360, 390, 641, 700, 768, 881, 1024, 1280 e 1440 px, com `outOfNotice: false` (nenhum botão passa da borda do aviso). A 100%: `scrollWidth` 1265 em 1280 (largura útil), 753 em 768 e 390 em 390. Capturas `val2-cdi-400-1280.png`, `val2-cdi-400-768.png`, `val2-cdi-400-390.png`, `val2-cdi-400-360-fonte200.png`, `val2-cdi-400-768-fonte200.png`, `val2-cdi-400-1280-fonte200.png` | **corrigido** |
| B02 (Média) Tesouro vencido com asterisco e nota no gráfico | `detail-projection-chart.ts` e `investment-detail-page.ts`: asterisco só antes do vencimento | `investment-detail-page.spec.ts:1658` (nenhuma linha com asterisco, sem nota); `e2e/api/detalhe-grafico.spec.ts` (`Tesouro no gráfico de projeção (CA-17, QA-W5-B02)`) | Não revi à mão: a stack do `e2e:api` é descartada e o Compose do Matheus não tem Tesouro vencido (só leitura) | **corrigido** (por teste, contra a API real) |
| B03 (Média) `%` solto na URL leva à Apresentação com NG04018 | `core/routing/tolerant-url-serializer.ts`, registrado em `app.config.ts` | `tolerant-url-serializer.spec.ts`; `app.config.spec.ts:51` e `:68`; `e2e/api/cdi-e-inflacao.spec.ts:256` (`?y=%` em cada rota, console limpo); `e2e/shell.spec.ts:221` (`/sobre-o-projeto?y=%`) | Coberto pelos testes no build de produção (o comentário do `decode` explica o caso do minificador) | **corrigido** |
| B04 (Baixa) Ctrl+clique nas âncoras da Apresentação | `section-anchors.ts` | `shell.spec.ts:457`, `presentation-page.spec.ts:286`, `e2e/apresentacao.spec.ts:160` (Ctrl, Cmd etc. abrem `/#como` em nova aba) | n/a | **corrigido** |
| B05 (Baixa) `?periodo` com `?de`/`?ate` lê o período descartado | `period.ts` | `period.spec.ts:197`, `cdi-and-inflation-page.spec.ts:854`, `e2e/api/cdi-e-inflacao.spec.ts:225` (4 leituras, nenhuma do descartado) | n/a | **corrigido** |
| B06 (Baixa) mensagem de 400 longa sem espaço estoura | `rf-notice.scss`: `overflow-wrap: anywhere` | `e2e/componentes/reflow.spec.ts:94`; história `ErroComDuasAcoes` | `val2-sb-erro-duas-acoes-390.png`: a mensagem de 100 caracteres sem espaço quebra e a página não rola (`scrollWidth` 390 em 390) | **corrigido** |
| B07 (Baixa) mensagem só com espaços dá aviso vazio | `api-error.ts`: `envelope.message.trim() !== ''` | `api-error.spec.ts:76`, `cdi-and-inflation-page.spec.ts:466` | n/a | **corrigido** |
| B08 (Baixa) fonte a 200%: a área das barras some | `rf-monthly-bars`: layout empilhado (mês e valor numa linha, barra embaixo, colada ao seu mês) | `monthly-bars-logic.spec.ts:72`, `rf-monthly-bars.spec.ts:334`, `e2e/componentes/grafico-mensal.spec.ts:156`, `e2e/api/rolagem-horizontal-w5.spec.ts:145` (320, 360 e 390 px a 200%); história `Empilhado` | Fonte a 200%, SVG das barras com **223 px (320), 263 px (360) e 294 px (390)** (eram 41/26 px a 360, cerca de 0 a 320). `val2-barras-360-fonte200-viewport.png`: mês e valor à esquerda e à direita de cada linha, a barra na de baixo; `val2-sb-empilhado-390.png`, `val2-sb-empilhado-1280.png`; sem rolagem horizontal | **corrigido** |
| B09 (Baixa) `aria-current` na página não encontrada | `rf-nav` com `markCurrent`, `not-found-data.ts`, `shell.ts` | `rf-nav.spec.ts:79`, `shell.spec.ts:496`, `app.routes.spec.ts:100` e `:113`, `e2e/shell.spec.ts:206` | `/cdi-e-inflacao/x` (1280 e 390) e `/investimentos/x/y` (1280): `h1` "Página não encontrada", **nenhum** elemento com `aria-current`. Capturas `val2-nao-encontrada-1280.png`, `val2-nao-encontrada-390.png` | **corrigido** |
| B10 (Baixa, ferramenta) `serve-static` cai com `//` | `scripts/serve-static.mjs` responde 400 | `scripts/serve-static.test.mjs` (2 testes novos, `test:scripts` 28/28); usei o próprio servidor nas capturas | n/a | **corrigido** |

### Verificação visual (reverificação)

Servi o build de produção do repositório (`dist/`) com `scripts/serve-static.mjs --spa --proxy` na 4360, contra a API do
Compose (8080, só `GET`; o script de fonte a 200% registrou **zero** requisições que não fossem `GET` para `/api/`), e o Storybook
estático na 6130. Capturas em `C:\Users\matheuss\AppData\Local\Temp\claude\s\954723024284\scratchpad\`, prefixo `val2-`:

| Tela e estado | Capturas |
|---|---|
| CDI e inflação, 400, fonte padrão | `val2-cdi-400-1280.png`, `val2-cdi-400-768.png`, `val2-cdi-400-390.png` |
| CDI e inflação, 400, fonte a 200% | `val2-cdi-400-1280-fonte200.png`, `val2-cdi-400-768-fonte200.png`, `val2-cdi-400-360-fonte200.png` |
| Gráfico mensal empilhado, 360 px, fonte a 200% | `val2-barras-360-fonte200.png`, `val2-barras-360-fonte200-viewport.png`, `val2-barras-390-fonte200.png`, `val2-cdi-360-fonte200-topo.png` |
| Página não encontrada | `val2-nao-encontrada-1280.png`, `val2-nao-encontrada-390.png` (e com fonte a 200%: `val2-nao-encontrada-1280-fonte200.png`, `-390-`, `-1280-inv-`) |
| Detalhe (CDB prefixado, 3 depósitos, com o gráfico) | `val2-detalhe-1280.png`, `val2-detalhe-390.png` |
| Apresentação, Sobre | `val2-apresentacao-1280.png`, `val2-apresentacao-390.png`, `val2-sobre-1280.png`, `val2-sobre-390.png` |
| Storybook, `Empilhado` | `val2-sb-empilhado-1280.png`, `val2-sb-empilhado-390.png` |
| Storybook, `Erro com duas ações e mensagem longa` | `val2-sb-erro-duas-acoes-1280.png`, `val2-sb-erro-duas-acoes-390.png` |

Conferido nas imagens: no 400 a 1280 e 768 px os botões "Escolher outras datas" e "Ver os últimos 12 meses" ficam dentro do
aviso (a 768 px descem para linhas próprias); a 200% e 768 px as duas colunas apertam, os botões quebram o texto em duas
linhas e continuam dentro do cartão; o gráfico empilhado mostra a deflação (ago/2026, -0,32%) em coral com o sinal. A
captura `fullPage` em 390 px mostra a barra de abas no meio da página, o efeito de captura já registrado em 17/12 (não é da
tela; a captura da janela inteira, sem `fullPage`, mostra a barra no pé).

**Lighthouse (`chrome-devtools`, modo navegação), acessibilidade, desktop e mobile:**

| Página | Desktop | Mobile |
|---|---|---|
| `/cdi-e-inflacao` | 100 | 100 |
| `/investimentos/:id` (Detalhe com o gráfico, CDB prefixado `QA-03 PRE10 2019-2032`) | 100 | 100 |
| `/` | 100 | 100 |
| `/sobre-o-projeto` | 100 | 100 |
| `/cdi-e-inflacao/x` (página não encontrada, a mais) | 100 | n/a |

Best Practices 100 e Agentic Browsing 100 em todas, **SEO 90** pelo único item `meta-description` (R-09 da W3, vai para a
W6). Única outra falha: `cumulative-layout-shift` 0,051 (nota 0,99, abaixo do limite de 0,1) no Detalhe em mobile (era 0,047
em 17/12). Relatórios em `val2-lh-*\report.html`.

**Console:** vazio em `/cdi-e-inflacao` com dados, no Detalhe, na Apresentação e na Sobre; vazio também em cada captura do
Playwright (Apresentação, Sobre, Detalhe e as duas histórias, em 1280 e 390 px). No estado 400 aparece `Failed to load
resource: the server responded with a status of 400 (Bad Request)`, a resposta real do `/accumulated` e do `/monthly` (ver
as ressalvas; nada mudou desde 17/12).

### Critérios do ROADMAP, de novo

| Critério | Evidência (21/12) | Resultado |
|---|---|---|
| CA-21 a CA-23 cobertos por testes | tabela "CA-xx" abaixo, sem mudança de arquivo; Vitest 1163, `test:e2e` 398 e `e2e:api` 160 verdes | **atendido** |
| J-03 no Playwright, com `axe` sem violação | `e2e:api` com 160 verdes, entre eles `J-03 acompanhar o CDI e a inflação` em `chromium-api` e em `firefox`, `axe-w5.spec.ts` (CDI e inflação com dados, vazio e erro, Apresentação, Sobre, Detalhe com o gráfico, em dark e light, 1280 e 390 px) e `e2e/axe.spec.ts` | **atendido** |
| Os números da Sobre saem de um JSON gerado no build, com a data | `src/app/features/sobre/data/project-numbers.json`: `"generatedAt": "2026-12-21"`, 1135, "94,48", 704, 14; gerado pelo `prelint`/`prebuild` (a data é a de hoje); `test:scripts` 28/28; `about-page.spec.ts` | **atendido** (ver a ressalva do 704) |
| Bundle inicial dentro do RNF-01 | `build:budget`: 102.919 B de 250.000 B | **atendido** |

As quatro caixas da W5 no `ROADMAP.md` (linhas 221 a 224) continuam sem marca: marcar é do orquestrador. O bloco "QA
exploratório da W5 (21/12/2026)" do ROADMAP (linhas 230 a 270) está lá, com os 10 corrigidos e os riscos K01 a K12
aceitos com o motivo, e o QA-W3-02 (linha 135) traz "Reaberto e corrigido em 21/12/2026 (QA-W5-B03)".

### CA-xx da fase

O mapeamento de 17/12 (mais adiante, "CA-xx da fase e o teste que cobre cada um") continua valendo: os arquivos de teste
citados existem e passaram; nenhum CA perdeu cobertura. Os testes do QA acrescentam: CA-24 e RNF-03 (reflow do 400 e do
gráfico empilhado, `rolagem-horizontal-w5.spec.ts`, `reflow.spec.ts`), CA-17 (Tesouro sem asterisco depois do vencimento,
`detalhe-grafico.spec.ts`), UI-01 (barras empilhadas, `monthly-bars-logic.spec.ts`).

### As ressalvas de 17/12, julgadas de novo

| Ressalva | Mudou? | Julgamento agora |
|---|---|---|
| `node_modules` incompleta por um `ng serve` esquecido | **Resolvida.** `npm ls --depth=0` sem erro; nenhum `ng serve` nem servidor estático de pé no começo | fechada |
| Sobre mostra "704 testes automatizados no front" | **Igual.** O JSON gerado hoje traz `webTests: 704`; o ROADMAP ainda não tem a W5 marcada | **continua pendente para o fechamento:** ao marcar a W5, escrever "1163 testes Vitest" na seção (não mais 1114) |
| CLS 0,047 no Detalhe em mobile | Mudou pouco: 0,051 | aceita; abaixo de 0,1; não há critério de CLS na W5 |
| Mensagens de 400 em inglês e datas ISO (L-07) | Igual | aceita (D-01) |
| Console com `400` nos estados vazio e 400 | Igual | **aceito como risco**, com a ressalva de que quebra a letra do CLAUDE.md ("nenhum erro ou aviso"): é a resposta real da API, tolerada num só lugar (`e2e/api/cdi-e-inflacao.spec.ts:26`) |
| Formulário de datas fica aberto depois de "Ver o período" | **Decidido:** aceito como K05 no ROADMAP | fechada |
| `actionlint` e `zizmor` | **Não rodei de novo** (não estão no PATH); não conferi se os workflows mudaram desde 17/12 | segue para a W6 |
| `carregamento-sem-pulo` (CLS em Depósitos, 390 px), instável sob carga | Não reproduzido: passou no `test:e2e` (398, 0 `flaky`) | aceita |
| TDD do P7 | Sem como verificar a posteriori | aceita |
| Gráfico de projeção mostra a data usada pela API | Igual | aceita |

### Ressalvas novas da reverificação

1. **Compose do Matheus: o Detalhe de um título atrelado ao CDI faz hoje uma leitura que dá 400.** Com o CDB `QA-01 CDB
   XYZ 100% CDI`, `GET /api/Assets/{id}/projection?referenceDate=2027-06-01` (a projeção do vencimento) devolve
   `400: Cotação de CDI ausente para 2026-12-17...`, e o Lighthouse do Detalhe de desktop caiu para Best Practices 96
   (`errors-in-console`). Não é defeito do front: é dado do Compose (o CDI do Matheus termina em 17/12, K08) e a mesma
   tela passa limpa na stack e2e. Com um título prefixado (`QA-03 PRE10 2019-2032`) o Detalhe dá 100/100/100 e console
   vazio, que é o que registrei. Não olhei como a tela mostra esse 400 do vencimento (não era escopo desta rodada);
   convém conferir antes do commit.
2. `core/routing` abaixo de 80% de ramos isolado (3 de 4); a pasta é coberta pelo glob de `core` (97,3%).
3. A história `ErroComDuasAcoes` a 1280 px com uma mensagem de 100 caracteres sem nenhum espaço deixa a coluna do texto
   estreita (cerca de 90 px, o texto quebra a cada 10 caracteres) ao lado dos dois botões. Não rola e é um caso
   artificial (a API manda mensagem com espaços; no 400 real da tela o texto ocupa a largura toda com as ações abaixo); só
   registro.
4. A captura `fullPage` do Playwright com fonte a 200% mostra a barra de abas sobre as barras do gráfico (a barra é fixa no
   pé da janela, K12 aceito); com a janela rolada e a captura da janela, o gráfico aparece inteiro.
5. Nada foi escrito na API do Compose: `git -C ../renda-fixa-api status --short` vazio, `docker compose` nunca rodou nela,
   `/health` 200, volume `renda-fixa-api_fixedincome-db-data` presente, contêineres `fixedincome-api` e `fixedincome-db` de
   pé. Só a stack `rende-e2e` foi criada e derrubada (`down -v`).

### Veredito final da reverificação

**APROVADA, com ressalvas.** Formatação, lint, estilos, tipos, contrato, 1163 testes Vitest (acima dos 704 da linha de base,
nenhum ignorado), 28 testes de `node --test`, cobertura acima de 80% em `core`, `shared` e `features/**/data`, build sem aviso
e dentro do orçamento (102.919 B de 250.000 B), Storybook com as duas histórias novas, `test:e2e` (398) e `e2e:api` (160) estão
verdes na primeira rodada. Os 10 bugs do QA (B01 a B10) estão corrigidos, cada um com teste que passou, e o B01, o B08, o B09
e o B06 também vistos na tela. Os quatro critérios do ROADMAP estão atendidos, o Lighthouse de acessibilidade dá 100 nas
quatro telas em desktop e mobile, e o console fica limpo salvo o `400` real e aceito da API.

Para fechar antes do commit:

1. Marcar as caixas da W5 no `ROADMAP.md` e escrever "1163 testes Vitest" na seção, para a Sobre deixar de mostrar 704.
2. Conferir como o Detalhe mostra o 400 da projeção do vencimento no Compose do Matheus (ressalva nova 1).
3. Rodar `actionlint` e `zizmor` nos workflows (não rodaram aqui).

---

# Registro de 17/12/2026 (primeira verificação, mantido)

Os números dos implementadores daquela rodada (1114 testes, 102.582 B) foram conferidos e batem. Não alterei código, não fiz
`git add`/`commit`/`push`. Na API do Compose (`localhost:8080`, contêineres `fixedincome-api` e `fixedincome-db`) só fiz
leituras (`GET`); `git -C ../renda-fixa-api status --short` está vazio e nenhum `docker compose` foi rodado nela. A única
stack criada e derrubada com `down -v` foi a `rende-e2e` (18080), pelo `npm run e2e:api`. O `git status --short` do fim é
idêntico ao do início (96 entradas, antes deste arquivo).

## Aviso: onde as verificações rodaram (leia primeiro)

O `npm ci` **no repositório falhou** com `EBUSY: resource busy or locked, rmdir
...\node_modules\sass-embedded-win32-x64\dart-sass\src`. Havia um `ng serve --port 4321` (PID 11144, com o `dart.exe` do
Sass, PID 16560) que eu não iniciei e que segura esse diretório. Como não parei processo que não era meu, o `npm ci`
deixou a `node_modules` do repositório **pela metade** (247 entradas, sem `.bin`). Para não bloquear a verificação, copiei a
árvore de trabalho (sem `node_modules`, `.git`, `dist`, `coverage`) para a pasta do scratchpad, com uma junção para
`../renda-fixa-api` (só leitura, para o gerador dos números), e rodei lá `npm ci` (código 0) e tudo o que segue. Conferi que a
cópia é idêntica ao repositório (`diff -rq` em `src`, `e2e`, `scripts`, `docs`, `.storybook`, `openapi`, `.github`,
`public`, e `cmp` em `package.json`, `package-lock.json`, `angular.json`, `playwright.config.ts`, `vitest-base.config.mts` e
`eslint.config.js`: nenhuma diferença).

**Ação para o orquestrador:** a `node_modules` do repositório está incompleta. Pare o `ng serve` da 4321 (e o `dart.exe`) e
rode `npm ci` no repositório antes de seguir. A junção da cópia foi removida no fim.

## Resumo

| Item | Resultado |
|---|---|
| Data | 17/12/2026 |
| Commit base | `b7c2869`, branch `w5-indexadores-e-graficos`. A árvore tinha alterações: todo o trabalho da W5 está sem commit (96 entradas no `git status --short`, nada no índice) |
| Ambiente | Windows 11, Node 26.13.1, Docker Compose 5.8.1, Playwright com Chromium e Firefox; API local com a imagem `4a78c19` (F15) no `e2e/compose.yml` |
| Veredito | **APROVADA, com ressalvas** (ver "Veredito final"). Nenhum critério da W5 reprova |

## Antes e depois

| Medida | Linha de base (15/12/2026) | Medido agora |
|---|---|---|
| Testes Vitest | 704 em 60 arquivos | **1114 em 78 arquivos**, 0 ignorados (+410) |
| `node --test` (scripts) | n/a | **25 passaram** |
| Playwright `npm run test:e2e` (sem stack) | 289 (W4) | **385 passaram** (3 min 5,5 s): 341 `chromium` + 44 `firefox-componentes` |
| Playwright `npm run e2e:api` (com stack) | 86 (W4) | **150 passaram** (3,5 min): `api-pronta` 1, `api-vazia` 8, `j01` 1, `api-dados` 1, `chromium-api` 131, `firefox` 3, `escritas` 5 |
| Bundle inicial, `build:budget` (gzip) | 101.433 B | **102.582 B** (`styles` 2.787 + `main` 99.795), limite 250.000 B, 41,0%. Mais 1.149 B (+1,1%) |
| Bundle inicial, `ng build` | 89,86 kB comprimido | **89,93 kB** comprimido (333,22 kB bruto): `main` 323,76 kB / 87,49 kB, `styles` 9,46 kB / 2,44 kB |
| `investimentos-routes` | 29,56 kB comprimido | **147,03 kB bruto, 32,23 kB comprimido** (gráfico da projeção) |
| `cdi-e-inflacao-routes` | 359 B (placeholder) | **44,73 kB bruto, 11,57 kB comprimido** |
| `apresentacao-routes` | menos de 1 kB | **18,62 kB bruto, 4,53 kB comprimido** |
| `sobre-routes` | menos de 1 kB | **13,97 kB bruto, 3,93 kB comprimido** |
| Storybook | 80 entradas, 68 histórias, 15 títulos | **90 entradas, 77 histórias, 16 títulos** (`Componentes/Gráfico mensal` com 6 histórias; `Escolha` com as duas de escolha única) |

## Ordem do CI, rodada local depois de `npm ci` (na cópia)

| Passo | Comando | Saída | Resultado |
|---|---|---|---|
| Formatação | `npm run format:check` | `All matched files use Prettier code style!` | 0 |
| Lint | `npm run lint` | `eslint . --max-warnings 0`, sem saída; antes dele o gerador: `Números da Sobre o projeto (2026-12-17): API 1135 testes, mutation 94,48%, front 704 testes, 14 componentes.` | 0 |
| Lint de estilos | `npm run lint:styles` | sem saída | 0 |
| Tipos | `npm run typecheck` | sem saída (4 `tsc`: app, spec, Storybook, e2e) | 0 |
| Contrato | `npm run api:types:check` | `Tipos em dia: src/app/api/schema.ts corresponde ao snapshot openapi/renda-fixa-api.json.` | 0 |
| Scripts | `npm run test:scripts` | `pass 25, fail 0, cancelled 0, skipped 0, todo 0` | 0 |
| Testes | `ng test --watch=false --coverage` (o corpo do `npm run test:coverage`, com `--coverage-reporters=json-summary` e `text-summary` para somar por pasta; o `pretest:coverage` é o mesmo `numbers` que o `lint` já rodou) | `Test Files 78 passed (78)`, `Tests 1114 passed (1114)`; instruções 99,03% (1435/1449), ramos 96,99% (1066/1099), funções 98,96% (381/385), linhas 99,18% (1221/1231); os limites por pasta de `vitest-base.config.mts` não acusaram violação | 0 |
| Build | `npm run build` | sem `warning` nem `error` (0 ocorrências); `Initial total 333.22 kB / 89.93 kB` | 0 |
| Orçamento | `npm run build:budget` | `Total 102.582 B. Limite (RNF-01): 250.000 B. Orçamento do bundle inicial respeitado.` | 0 |
| Contraste | `npm run check:contrast` | `31 pares conferidos, todos dentro do mínimo.` | 0 |
| Externos | `npm run check:no-external` (depois do build) | `Sem requisição externa em 36 arquivos; .woff2 presente para as 3 famílias.` | 0 |
| Storybook | `npm run build-storybook` | `Storybook build completed successfully`; só o `DEP0205` do Node, emitido pela ferramenta | 0 |
| Ponta a ponta, sem stack | `npm run test:e2e` | `385 passed (5.5m)`, `exit=0`; nenhum `skipped`, `flaky` ou `failed` no relatório | 0 |
| Ponta a ponta, com stack | `npm run e2e:api` | `150 passed (3.5m)`, `exit=0`; stack `rende-e2e` subida e derrubada com `down -v`; depois, 18080 sem resposta e nenhum volume `e2e` | 0 |

Sobre o contrato (passo 3 da instrução): `git diff --exit-code src/app/api` **sai com 1** contra o `HEAD`, porque o contrato
da F15 ainda não está commitado. O diff é só de adição: `git diff --numstat` dá 81 linhas a mais e 0 a menos em
`schema.ts`, 154 a mais e 0 a menos no snapshot (o `/api/Indexes/{indexType}/monthly`). `api:types:check` prova que o
`schema.ts` bate com o snapshot. O `e2e/compose.yml` aponta para o SHA da F15 (`4a78c1924e4f7742b2d4b613d4d1dc92fce30b08`,
linhas 34 e 43), imagem que o `e2e:api` usou e contra a qual passou. Sem commit, o diff não zera; zera depois do commit do
snapshot e do `schema.ts`.

`package.json` mudou só em scripts (pre-hooks do `numbers`, `test:scripts`, `e2e:full` com `npm run build`); o
`package-lock.json` não mudou e nenhuma dependência npm entrou (CLAUDE.md).

Cobertura por pasta (`coverage-summary.json`, soma de `covered/total`; limite de 80% por pasta em `vitest-base.config.mts`,
que saiu com código 0):

| Pasta | Instruções | Ramos | Funções | Linhas |
|---|---|---|---|---|
| `core` (total) | 99,7% (333/334) | 97,6% (244/250) | 100% (102/102) | 99,7% (298/299) |
| `core/assets` | 90,9% (10/11) | 75,0% (9/12) | 100% (4/4) | 87,5% (7/8) |
| `core/deposits` | 100% (12/12) | 100% (10/10) | 100% (2/2) | 100% (12/12) |
| `core/http` | 100% (80/80) | 100% (68/68) | 100% (17/17) | 100% (75/75) |
| `core/layout` | 100% (119/119) | 97,6% (80/82) | 100% (34/34) | 100% (96/96) |
| `core/portfolio` | 100% (105/105) | 98,7% (76/77) | 100% (41/41) | 100% (102/102) |
| `core/time` | 100% (7/7) | 100% (1/1) | 100% (4/4) | 100% (6/6) |
| `features/**/data` (total) | 99,0% (409/413) | 96,0% (312/325) | 100% (120/120) | 98,9% (372/376) |
| `features/cdi-e-inflacao/data` | 100% (135/135) | 99,0% (103/104) | 100% (41/41) | 100% (130/130) |
| `features/depositos/data` | 94,4% (17/18) | 93,3% (14/15) | 100% (6/6) | 90,9% (10/11) |
| `features/investimentos/data` | 98,8% (256/259) | 94,7% (195/206) | 100% (73/73) | 98,7% (231/234) |
| `features/sobre/data` | 100% (1/1) | sem ramos | sem funções | 100% (1/1) |
| `shared` (total) | 98,7% (693/702) | 97,3% (510/524) | 97,5% (159/163) | 99,1% (551/556) |
| `shared/format` | 97,5% (78/80) | 97,6% (80/82) | 100% (9/9) | 97,1% (68/70) |
| `shared/ui` | 98,9% (615/622) | 97,3% (430/442) | 97,4% (150/154) | 99,4% (483/486) |

`core/assets` isolada tem 75% de ramos (um arquivo de 8 linhas, igual à W4); o limite é por glob (`core/**`, 97,6%). Não
reprova.

Nenhum teste ignorado: busca por `.skip`, `.only`, `.todo`, `.fixme`, `xit`, `fit`, `xdescribe`, `fdescribe` em `src`, `e2e`,
`.storybook` e `scripts` acha só um `test.skip(` condicional em `e2e/api/cdi-e-inflacao.spec.ts:167` (o teste "só a
inflação sem dados", que pula se o CDI do mês corrente ainda não tem cotação). Nesta rodada ele **rodou e passou**
(`ok 69 [chromium-api] ... só a inflação sem dados`), e o `e2e:api` não registra `skipped`. Em dia 1 do mês, antes da
primeira cotação, ele pularia. O Vitest imprime `Not implemented: navigation to another Document` (aviso do jsdom, que já
existia; nenhum teste falho).

Convenções conferidas por busca: nenhum `any` fora de `schema.ts`; `features/cdi-e-inflacao` não importa de outras
features e nenhuma outra importa dela; `new Date()` em código de produção só em `core/time/today-in-sao-paulo.ts` (D-07;
`e2e/support/indices.ts` usa `Intl` com `new Date()` só no suporte dos testes); `projection-points.ts` trabalha só com
inteiros sobre as partes da string (`Math.floor`, dias civis) para a posição do desenho, sem `Date` nem texto de dinheiro,
como a extensão da D-07 (decisão 9 da spec) manda; sem Material nem PrimeNG.

## Critérios do ROADMAP e da spec

| Critério | Evidência | Resultado |
|---|---|---|
| CA-21 a CA-23 cobertos por testes | tabela "CA-xx" abaixo; Vitest 1114, `test:e2e` 385 e `e2e:api` 150 verdes | **atendido** |
| J-03 no Playwright, com `axe` sem violação | `e2e:api`: `ok 141 [chromium-api] ... J-03 acompanhar o CDI e a inflação: 12 meses, este ano, um período escolhido, a URL e o F5 (18.3s)` (pelo teclado, `tabTo` + Enter) e `ok 143 [firefox] ... J-03 ... (33.1s)` (clique; `test.slow` só no Firefox). O teste confere os acumulados contra o `/accumulated` e as barras contra o `/monthly`, usa `expectNoViolations` (tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `e2e/support/axe.ts`) e exige console limpo (`collectConsoleProblems`). `e2e/api/axe-w5.spec.ts`: CDI e inflação com dados, vazio e erro, Apresentação, Sobre e o Detalhe com o gráfico, em dark e light, em 1280 e 390 px, todos `ok` | **atendido** |
| Os números da Sobre o projeto saem de um JSON gerado no build, com a data | `scripts/project-numbers.mjs` roda nos pre-hooks (`prelint`, `prebuild`, `pretest*`, `pretypecheck`, `prestart`); escreve `src/app/features/sobre/data/project-numbers.json` (no `.gitignore`, confirmado por `git check-ignore`); `test:scripts` 25 verdes (T-263, T-264); `about-page.spec.ts` (T-303); tela: "Números das fases concluídas até 17/12/2026." com 1.135, 94,48%, 704, 14 (captura `val-sobre-1280.png`). Fonte conferida: `../renda-fixa-api/docs/ROADMAP.md` traz `1135` e `94,48` | **atendido** (ver observação sobre o 704) |
| Bundle inicial continua dentro do RNF-01 | `build:budget`: 102.582 B de 250.000 B | **atendido** |
| L-05 decidida e registrada | `ESPECIFICACAO.md:291`: "Resolvida na API (F15, PR #24, `GET /api/Indexes/{indexType}/monthly`, RN-20; decisão de 15/12/2026)" | atendido |
| Contrato da F15 no snapshot e SHA da F15 no ponta a ponta | ver "Sobre o contrato" acima | atendido |
| Pendência da W1 (`rfPercent`) fechada | `ROADMAP.md:48-50`: "Fechada em 15/12/2026 (decisão 6 da spec da W5)"; `rf-percent` e `rf-month` com testes (T-265) | atendido |
| Pendência da W4 (texto de sem resposta da CDI e inflação) fechada | `ROADMAP.md:161-162`: "Fechada na W5 (15/12/2026)"; `read-error-message.spec.ts` (T-266); `cdi-and-inflation-page.spec.ts` (T-288) | atendido |
| Pendência da W6 registrada | `ROADMAP.md:239-244`: "Pendência vinda da W5 (P2)" | atendido |
| Definição de pronto 1: teste antes do código | não verificável a posteriori; os 46 identificadores T-263 a T-308 aparecem em pelo menos um arquivo de teste (busca por cada um, nenhum `NENHUM`). Ver ressalva sobre o P7 | sem evidência de ordem; cobertura dos T-xx conferida |
| Definição de pronto 2: build sem warning e dentro do orçamento | `ng build` sem `warning`; 102.582 B | atendido |
| Definição de pronto 3: lint, tipos e testes verdes | tabela do CI acima | atendido |
| Definição de pronto 4: nenhum cálculo financeiro no front | buscas em "Convenções conferidas" | atendido |
| Definição de pronto 5: teclado e `axe` | J-03 pelo teclado; `axe-w5.spec.ts` e `axe.spec.ts`; `e2e/componentes/grafico-mensal.spec.ts` e `teclado-componentes.spec.ts` (T-267) no Storybook | atendido |
| Definição de pronto 6: capturas em 1280 e 390 px e conferidas com o canvas | ver "Verificação visual" | atendido, com a nota da captura `fullPage` |
| Definição de pronto 7: documentação | `git diff --stat -- docs`: `ARQUITETURA.md` (30 linhas alteradas), `DESIGN.md` (109), `ESPECIFICACAO.md` (+37), `ROADMAP.md` (+22); `ARQUITETURA.md:211-218` cita os 14 componentes e as exceções de geometria | atendido |

As caixas da W5 no `ROADMAP.md` (linhas 221 a 224) continuam sem marca: marcar é do orquestrador.

## CA-xx da fase e o teste que cobre cada um

Mapeamento da seção "Testes" da spec, conferido por busca do T-xx em `src`, `e2e`, `scripts` e `.storybook`.

| CA | Testes (arquivo) | Resultado |
|---|---|---|
| CA-21 (acumulados, barras e tabela com os mesmos valores, datas `dd/mm/aaaa`) | T-282 (`data/indexes-api.spec.ts`); T-284 e T-291 (`pages/cdi-and-inflation-page.spec.ts`, `data/index-presentation.spec.ts`); T-304 J-03 (`e2e/jornadas/acompanhar-cdi-e-inflacao.spec.ts`) | verde |
| CA-22 (período que passa da última cotação diz até quando vale) | T-285 (`index-presentation.spec.ts`, `cdi-and-inflation-page.spec.ts`); T-305 contra a API real (`e2e/api/cdi-e-inflacao.spec.ts:36` e `:67`) | verde |
| CA-23 (período sem cotação: estado vazio, sem gráfico quebrado) | T-274 (`rf-monthly-bars.spec.ts`); T-281 (`indexes-api.spec.ts`); T-286 (`cdi-and-inflation-page.spec.ts`); T-306 contra a API real (`e2e/api/cdi-e-inflacao.spec.ts:95`, `:135`, `:158`) | verde |
| CA-24 (teclado e `axe`) | T-267, T-275, T-287, T-290, T-301, T-304, T-307 (`e2e/api/axe-w5.spec.ts`, `e2e/axe.spec.ts`) | verde |
| CA-25 (formatação pt-BR) | T-265 (`shared/format/rf-month.spec.ts`), T-284, T-291 | verde |
| CA-26 (movimento reduzido) | T-277 (`e2e/componentes/grafico-mensal.spec.ts`, `e2e/api/movimento-reduzido-w5.spec.ts`, `e2e/movimento-reduzido.spec.ts`); T-302 (`e2e/apresentacao.spec.ts`, `e2e/apresentacao-sem-timeline.spec.ts`) | verde |
| CA-03 e CA-14 (gráfico: projetado e estimado) | T-294, T-295 (`detail-projection-chart.spec.ts`, `investment-detail-page.spec.ts`) | verde |
| UI-01 e D-07 | T-268 (`monthly-bars-logic.spec.ts`), T-293 e T-296 (`projection-points.spec.ts`), T-294 | verde |
| UI-04 e UI-05 | T-281, T-286, T-287, T-288, T-297 | verde |
| UI-09 | T-285, T-294, T-295; `e2e/api/cdi-e-inflacao.spec.ts:67` ("um período inteiro no passado não mostra frase de corte") | verde |
| RNF-03 | T-275 (`e2e/componentes/grafico-mensal.spec.ts`), T-308 (`e2e/api/rolagem-horizontal-w5.spec.ts`, `e2e/rolagem-horizontal-w5.spec.ts`) | verde |
| Apresentação e Sobre | T-299 a T-303 (`presentation-page.spec.ts`, `public-layout.spec.ts`, `section-anchors.spec.ts`, `shell.spec.ts`, `about-page.spec.ts`, `e2e/apresentacao.spec.ts`) | verde |

## Verificação visual (CLAUDE.md)

Servi o build de produção da cópia (`dist/`) com `scripts/serve-static.mjs --spa --proxy` na 4330, contra a API do Compose
(8080, só leitura), e o Storybook estático na 6110. Os dois servidores foram parados no fim. Janela emulada em 1280 e 390
px (`emulate`, `prefers-reduced-motion: reduce` como no Playwright, tema escuro), com a janela da altura da página. Capturas
em `C:\Users\matheuss\AppData\Local\Temp\claude\s\954723024284\scratchpad\`:

| Tela e estado | Capturas |
|---|---|
| CDI e inflação, 12 meses, com dados | `val-cdi-1280.png`, `val-cdi-390.png` |
| CDI e inflação, "Este ano" | `val-cdi-este-ano-1280.png` |
| CDI e inflação, período sem cotação (`?de=2026-12-20&ate=2026-12-30`), vazio | `val-cdi-vazio-1280.png` |
| CDI e inflação, 400 (`?de=2019-06-01&ate=2019-12-31`) | `val-cdi-400-1280.png` |
| Detalhe com o gráfico (CDB 100% do CDI) | `val-detalhe-1280.png`, `val-detalhe-390.png` |
| Apresentação (`/`) | `val-apresentacao-1280.png`, `val-apresentacao-390.png` |
| Sobre o projeto | `val-sobre-1280.png`, `val-sobre-390.png` |
| `rf-monthly-bars` (história "12 meses de inflação, com deflação") | `val-sb-barras-inflacao-1280.png`, `val-sb-barras-inflacao-390.png` |

Comparação com o canvas (artboards `Indexadores`, lido por inteiro em `project/Indexadores.dc.html`; `Detalhe`,
`Apresentacao` e `SobreProjeto` pela tabela "Diferenças em relação ao canvas" da spec, que lista cada divergência):

- **CDI e inflação.** Mesma hierarquia do artboard: cabeçalho com título e a frase do canvas, grupo "Período", dois
  cartões com o número grande em fonte mono, `<details>` "O que é o CDI?" e "O que é o IPCA?", e duas seções de barras com
  "Ver em tabela". Diferenças, todas previstas na tabela da spec: pílulas "12 meses / Este ano / Escolher datas" (o canvas
  tinha "30 dias"); a frase do período usado ("De 17/12/2025 a 16/12/2026." e "De dezembro de 2025 a novembro de 2026.")
  em vez de "Nos últimos 12 meses"; rótulos com duas casas ("0,70%"); ano em linha própria no eixo; barras também do CDI,
  com contorno tracejado no mês parcial; em 390 px as barras viram horizontais, com o mês e o valor nas pontas. A pílula
  selecionada é contorno com marca de seleção (o canvas a preenche): é o `rf-choice` de escolha única do `DESIGN.md`.
- **Decisões do Matheus em 17/12/2026, vistas na tela.** No cartão do CDI: "O Banco Central ainda não publicou o CDI de
  todos os dias até 17/12/2026." (frase neutra, em `--color-text-muted` nos atalhos). No 400, o gráfico mostra só "Sem
  barras para este período.", no mesmo texto do vazio, sem alerta nem botão; o cartão mostra a mensagem da API com "Escolher
  outras datas" e "Ver os últimos 12 meses".
- **Detalhe.** Cartões como antes e uma seção própria "Quanto você receberia ao longo do tempo" abaixo deles: linha reta
  entre os pontos, parte projetada tracejada, depósito como quadrado vazio, marcador "em 16/12/2026 R$ 1.058,64" e
  "vencimento cerca de R$ 1.112,29", datas `dd/mm/aaaa` nos extremos, nota sem "passe o mouse" e "Ver em tabela". Com a
  leitura ainda em curso a primeira captura mostrou o esqueleto da seção (altura reservada) e a segunda o gráfico.
- **Apresentação.** Cabeçalho próprio ("Como funciona", "Dúvidas", "Abrir o Rende"), herói "Saiba quanto o seu dinheiro
  rende de verdade." com o exemplo "Exemplo com dados fictícios.", as seções do canvas e, no rodapé, "Rende não é
  recomendação de investimento." e "Como esse projeto foi feito". Em 390 px as colunas empilham.
- **Sobre o projeto.** Os quatro números e "Números das fases concluídas até 17/12/2026.", arquitetura em cartões com
  setas, "Decisões que valem contar", "Como cada fase é feita" e "Entrega". Sem "Clean Architecture", "Terraform" nem
  "tudo com um comando" (saíram, como a tabela da spec manda).
- **`rf-monthly-bars` no Storybook.** Colunas com rótulos de valor em 1280 px; barras horizontais em 390 px; a deflação em
  coral com o sinal no rótulo ("-0,32%"); eixo com mês e ano em linhas separadas.

**Lighthouse (`chrome-devtools`, modo navegação), acessibilidade:**

| Página | Desktop | Mobile |
|---|---|---|
| `/cdi-e-inflacao` | 100 | 100 |
| `/investimentos/:id` (Detalhe com o gráfico) | 100 | 100 |
| `/` | 100 | 100 |
| `/sobre-o-projeto` | 100 | 100 |

Todas com Best Practices 100 e Agentic Browsing 100, e **SEO 90** pelo único item `meta-description` (pendência R-09 da W3,
fica para a W6). Única outra falha em qualquer relatório: `cumulative-layout-shift` 0,047 (nota 0,99, abaixo do limite de
0,1) no Detalhe em mobile, na categoria Agentic Browsing. Relatórios em `val-lh-*\report.html`.

**Console:** vazio em `/cdi-e-inflacao` com dados, no Detalhe com o gráfico, em `/sobre-o-projeto` e na história do
Storybook. Nos estados vazio e 400 da CDI e inflação aparece `Failed to load resource: the server responded with a status
of 400 (Bad Request) [2 times]`, a resposta real do `/accumulated` (ver "Ressalvas").

**Nota sobre a captura.** Uma captura `fullPage` da CDI e inflação em 390 px saiu com as barras cortadas (só as quatro
primeiras com largura) e com a barra de abas no meio da página; outra, depois de trocar o viewport sem recarregar, saiu com a
Sobre em branco. Nada disso é da tela: `getAnimations()` mostrava as animações `finished`, as barras tinham largura certa
no DOM (95,8%, 82,0%, 99,7%...), e com a janela emulada na altura da página e a página recarregada as capturas saem
corretas (as de `val-cdi-390.png` e `val-sobre-390.png`). É o mesmo efeito de captura que a validação da W4 registrou.

## Ressalvas e decisões já tomadas, julgadas

| Item | Julgamento | Evidência |
|---|---|---|
| Gráfico de projeção: o marcador mostra a data usada pela API ("em 16/12/2026"), não "hoje" | **Aceito.** Coerente com a D-07 e com os cartões do Detalhe (a data é a que a API usou, a do último CDI; hoje é 17/12), como desde a W3 | `val-detalhe-1280.png`: cartão "resgatado em 16/12/2026" e marcador "em 16/12/2026" iguais |
| Console com `400` nos estados vazio e 400 | **Aceito como risco, com a ressalva de que quebra a letra do CLAUDE.md** ("nenhum erro ou aviso"). É a resposta real do `/accumulated`. A tolerância está num só lugar: `e2e/api/cdi-e-inflacao.spec.ts:26` (`startsWith('Failed to load resource') && includes('status of 400')`); J-03, `axe` e os demais exigem console limpo e passaram | `list_console_messages` no vazio: `msgid=1 [error] Failed to load resource ... 400 (Bad Request) [2 times]`; console vazio com dados |
| `carregamento-sem-pulo.spec.ts` (CLS em Depósitos, 390 px), instável sob carga, vem da W4 | **Não reproduzido.** Passou no `test:e2e` (385 verdes) e a W4 já o tornou determinístico com `expect.poll`. Com `retries: 0` no CI, um flake ainda é possível | `test:e2e`: `385 passed`, 0 `flaky` |
| `grafico-mensal` no Firefox, já com `test.slow` | **Aceito.** `test.slow()` em `e2e/componentes/grafico-mensal.spec.ts:105`; os testes do `firefox-componentes` passaram (44) | `test:e2e`: 44 `[firefox-componentes]` ok |
| TDD do P7 parcial (só `projection-points.spec` visto falhando antes) | **Aceito, sem como verificar.** A ordem dos testes não se prova depois; o que dá para provar: os T-292 a T-298 existem e passam, e `features/investimentos/data` fecha em 98,8% das instruções e 100% das funções | cobertura acima; `projection-points.spec.ts`, `detail-projection-chart.spec.ts` |
| Specs antigos ajustados: T-61 (13 para 14 componentes), T-66 (só o nome), T-20 e T-21 (h1 de `/` e de `/sobre-o-projeto`), `afterEach` do Detalhe da W3 | **Aceitos**, conferidos no `git diff`: `e2e/historias.spec.ts` (`toHaveLength(13)` para `14`, com o `rf-monthly-bars`); `shell.spec.ts` (só o título do T-66, "...nas rotas do app"); `app.routes.spec.ts` (`h1` de `/` e de `/sobre-o-projeto` trocados pelos títulos definitivos); `investment-detail-page.spec.ts` (`httpMock.match(isChartPointRequest)` antes do `verify`). Nota: esse `match` tira do `verify` as leituras do gráfico nos testes antigos, que não olham o gráfico; as da projeção do vencimento e da `?data=` seguem sendo cobradas | diffs lidos |
| Decisões do Matheus em 17/12/2026: frase neutra do CDI e "Sem barras para este período." no 400 | **Atendidas e vistas na tela**, com teste (T-285, T-286, T-287 e `e2e/api/cdi-e-inflacao.spec.ts`) | `val-cdi-1280.png`, `val-cdi-400-1280.png` |
| Formulário de datas aberto depois de "Ver o período" | **Pendência aberta**, fora da spec; não exercitei esse passo à mão (o J-03 e `rolagem-horizontal-w5` abrem o formulário, mas não conferem se fecha) | n/a |
| Aviso do jsdom "Not implemented: navigation" | **Aceito**, já existia (W4) | saída do Vitest |
| `actionlint` | **Não rodou**; também não rodei: `actionlint` e `zizmor` não estão no PATH desta máquina. Os workflows (`ci.yml`, `e2e-latest.yml`) mudaram na W5 (checkout dos `docs/` da API) e **ficam sem verificação local**; o critério de W6 ("`actionlint` e `zizmor` limpos") cobre isso | `which actionlint zizmor`: não encontrados |
| SEO 90 por falta de meta description | **Aceito, é da W6** (R-09 da W3) | Lighthouse, as quatro páginas |

## Ressalvas novas desta verificação

1. **`node_modules` do repositório incompleta** (ver o aviso no começo). Não é defeito da W5; é consequência de um `ng serve`
   esquecido. Pede ação do orquestrador antes do commit (o hook do husky e o `npm start` dependem dela).
2. **A Sobre o projeto mostra "704 testes automatizados no front"**, número da W4. O gerador lê o número da última seção
   `### Wn` do ROADMAP com todos os critérios marcados e `(\d[\d.]*) testes Vitest`. Ao marcar a W5, o ROADMAP precisa
   trazer "1114 testes Vitest" nessa seção; senão a tela continua com 704. É o comportamento previsto (números "das fases
   concluídas"), só convém lembrar no fechamento.
3. **CLS de 0,047 no Detalhe em mobile** (Lighthouse), na hora em que o gráfico substitui o esqueleto. Abaixo do 0,1 de
   "bom"; não há critério de CLS na W5.
4. **Mensagens de 400 com identificadores em inglês e datas ISO** na tela de CDI e inflação ("Data 2019-06-01 fora do
   período coberto pelo calendário (2020-01-01 a 2050-12-31).", "Cotação de IPCA ausente para 2019-06."). É a L-07 (a API
   manda a mensagem; D-01), já registrada na spec como decisão 8.
5. Os servidores `ng serve` das portas 4300, 4310 e 4321 e as abas do Chrome nessas portas eram de outras sessões e não foram
   tocados.

## Veredito final

**APROVADA, com ressalvas.** Formatação, lint, estilos, tipos, contrato, 1114 testes Vitest (acima dos 704 da linha de
base, nenhum ignorado), 25 testes de `node --test`, cobertura acima de 80% em `core`, `shared` e `features/**/data`, build
sem aviso e dentro do orçamento (102.582 B de 250.000 B), Storybook, `test:e2e` (385) e `e2e:api` (150) estão verdes na
primeira rodada. Cada CA-21 a CA-23 e a J-03 com `axe` têm teste que passou, os quatro critérios do ROADMAP estão atendidos,
o Lighthouse de acessibilidade dá 100 nas quatro páginas em desktop e mobile, e o console fica limpo salvo o `400` real e
aceito da API.

Nada reprova a fase. Para fechar antes do commit:

1. Parar o `ng serve` da 4321 e rodar `npm ci` no repositório (a `node_modules` ficou incompleta por causa do bloqueio).
2. Marcar as caixas da W5 no `ROADMAP.md` e escrever "1114 testes Vitest" na seção, para a Sobre o projeto deixar de mostrar
   704.
3. Rodar `actionlint` e `zizmor` nos dois workflows alterados (não rodaram aqui).
4. Decidir o formulário de datas que fica aberto depois de "Ver o período" (comportamento, fora da spec).
