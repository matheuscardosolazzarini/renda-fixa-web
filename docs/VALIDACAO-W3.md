# Validação da W3 — Carteira e projeção

Verificação independente, feita pelo `verificador-de-fase`. Tudo abaixo vem de comando rodado ou arquivo lido nesta
verificação; nenhum número foi copiado do relatório da implementação. As mutações foram todas desfeitas: os 172
arquivos modificados ou novos fora de `docs/capturas/` têm SHA-256 idêntico ao do início (`diff` vazio), os cinco
arquivos mutados são idênticos byte a byte às cópias feitas antes (`cmp`), e o `git status --short` final é igual ao
inicial.

## Resumo

| Item | Resultado |
|---|---|
| Data | 03/12/2026 |
| Commit base | `4ff1fc1`. A árvore tinha alterações: o trabalho da fase está todo sem commit (105 entradas no `git status --short` antes deste arquivo; nada no índice) |
| Branch | `w3-carteira-e-projecao` |
| Ambiente | Windows 11, Node 26.13.1, npm 11.20.0, Playwright com Chromium 1255 e Firefox 1572, Docker (stack própria `rende-e2e` e `rende-e2e-rnf05`), API do Matheus no Compose em `localhost:8080` (só `GET`) |
| Veredito | **APROVADA** (ver "Veredito final"). Um mutante do P9 sobreviveu (a guarda `hasValue()` do vencimento) e há pendências registradas; nenhuma reprova a fase sozinha |

## Antes e depois

| Medida | Linha de base (etapa 0) | Medido agora |
|---|---|---|
| Testes Vitest | 180 | **517 em 41 arquivos**, 0 ignorados (`npm test` e `npm run test:coverage`, duas vezes, mesmo resultado) |
| Playwright `chromium` (sem stack) | 108 (só Chromium) | **206** passaram |
| Playwright `firefox-componentes` (sem stack) | 0 | **9** passaram (T-124, T-125 e reflow da tabela) |
| `npm run test:e2e` | 108 | **215 passaram** (2,1 min), 0 ignorados, 0 instáveis |
| Playwright com stack (`npm run e2e:api`) | 0 | **60 passaram** (53 s): `api-pronta` 1, `api-vazia` 7, `api-dados` 1, `chromium-api` 50, `firefox` 1 |
| Playwright `rnf-05` (`npm run e2e:rnf05`) | 0 | 2 passaram (`api-pronta` e a medição) |
| Bundle inicial, `ng build` | 73,98 kB comprimido (273,47 kB bruto) | **85,96 kB** comprimido (308,22 kB bruto): `chunk` 48,14 kB, `main` 36,05 kB, `styles` 1,76 kB |
| Bundle inicial, `build:budget` (gzip) | 83.384 B | **96.708 B** (`styles` 2.037 + `chunk` 54.305 + `main` 40.366), limite 250.000 B, 38,7% |
| Chunk `inicio-routes` | n/a (era 1 kB) | **24,55 kB** bruto, 6,58 kB comprimido (7.268 B gzip) |
| Chunk `investimentos-routes` | n/a (era 1 kB) | **37,54 kB** bruto, 8,82 kB comprimido (9.812 B gzip) |
| Chunk compartilhado lazy (`chunk-5BLlj3TS`, `rf-amount`) | n/a | 31,37 kB bruto, 8,74 kB comprimido |
| Outros lazy | 4 de menos de 1,3 kB | `not-found-page` 1,11 kB, `depositos`, `cdi-e-inflacao`, `sobre` e `apresentacao` entre 360 e 656 B |
| Storybook | 50 entradas | 70 entradas, 59 histórias |

A linha de base de 108 Playwright é a da `VALIDACAO-W2.md` (a mesma tabela termina em 125 depois das correções do QA da
W2). O `@ngrx/signals` só é importado por `core/portfolio/portfolio.store.ts`, e `PortfolioStore` só por
`features/inicio/pages/home-page.ts`: fica no chunk `inicio-routes`, fora do bundle inicial.

## Ordem do CI, rodada local depois de `npm ci`

`npm ci`: código 0. Os avisos do npm são os de sempre (4 pacotes com script de instalação sem `allowScripts`,
vulnerabilidades do `npm audit` em dependências de desenvolvimento).

| Passo | Comando | Saída | Resultado |
|---|---|---|---|
| Formatação | `npm run format:check` | `All matched files use Prettier code style!` | 0 |
| Lint | `npm run lint` | sem saída (`--max-warnings 0`) | 0 |
| Lint de estilos | `npm run lint:styles` | sem saída | 0 |
| Tipos | `npm run typecheck` | sem saída (4 `tsc`: app, spec, Storybook e e2e) | 0 |
| Contrato | `npm run api:types` e `npm run api:types:check` | `Tipos em dia: src/app/api/schema.ts corresponde ao snapshot ...`; SHA-256 do `schema.ts` e do snapshot iguais antes e depois de regerar (`571f58b5...`, `8df5bb90...`) | 0 |
| Testes | `npm test` | `Test Files 41 passed (41)`, `Tests 517 passed (517)` | 0 |
| Cobertura | `npm run test:coverage` | 517 passados; instruções 99,42%, ramos 97,52%, funções 98,43%, linhas 99,82%; limites por pasta de `vitest-base.config.mts` sem violação | 0 |
| Build | `npm run build` | sem warning, sem erro; `Initial total 308.22 kB / 85.96 kB` | 0 |
| Orçamento | `npm run build:budget` | `Total 96.708 B`, `Orçamento do bundle inicial respeitado.` | 0 |
| Contraste | `npm run check:contrast` | `31 pares conferidos, todos dentro do mínimo.` | 0 |
| Externos | `npm run check:no-external` | `Sem requisição externa em 29 arquivos; .woff2 presente para as 3 famílias.` | 0 |
| Storybook | `npm run build-storybook` | `Storybook build completed successfully`; só o `DEP0205` do Node, emitido pela ferramenta | 0 |
| Ponta a ponta, sem stack | `npm run test:e2e` | `215 passed (2.1m)` | 0 |
| Ponta a ponta, com stack | `npm run e2e:api` | `60 passed (53.2s)`; a stack foi recomeçada com `down -v` e derrubada no fim | 0 |
| RNF-05 | `npm run e2e:rnf05` | `RNF-05: mediana 277 ms em 5 medições (322, 277, 245, 278, 238 ms), 50 depósitos, limite 2000 ms` | 0 |

Sobre o contrato (passo 3): `git diff --exit-code src/app/api` **sai com 1** contra o `HEAD`, porque o contrato da F13
ainda não está commitado (197 linhas novas em `schema.ts`). O que vale (D-05) é que regerar o arquivo não muda nada: o
hash é idêntico antes e depois de `npm run api:types`. Conferi também o snapshot contra a API local (`GET
localhost:8080/swagger/v1/swagger.json`, comparação de JSON): **idêntico**. Nenhum arquivo foi alterado em
`../renda-fixa-api` (`git -C ../renda-fixa-api status --short` vazio).

Nenhum teste ignorado: busca por `.skip`, `.only`, `.todo`, `.fixme`, `xit`, `fit` e `test.skip` em `src`, `e2e`,
`.storybook` e `scripts`: vazia; os relatórios do Vitest e do Playwright não têm `skipped` nem `flaky`.

### Cobertura por pasta (`coverage-summary.json` gerado com `--coverage-reporters=json-summary`, soma de `covered/total`)

Limite de 80% por pasta em `vitest-base.config.mts` (`core/**`, `shared/**`, `features/**/data/**`, só `.ts`; `schema.ts`,
`*.routes.ts`, `*.spec.ts`, `*.stories.ts` e `testing/` fora da conta). O comando saiu com código 0, ou seja, o Vitest não
acusou violação.

| Pasta | Instruções | Ramos | Funções | Linhas |
|---|---|---|---|---|
| `core` (total) | 230/231 (99,6%) | 151/155 (97,4%) | 80/80 | 211/212 (99,5%) |
| `core/http` | 56/56 | 50/50 | 15/15 | 53/53 |
| `core/layout` | 83/84 (98,8%) | 52/55 (94,5%) | 24/24 | 71/72 (98,6%) |
| `core/portfolio` | 84/84 | 48/49 (98,0%) | 37/37 | 81/81 |
| `core/time` | 7/7 | 1/1 | 4/4 | 6/6 |
| `features/**/data` (só `investimentos/data`) | 75/75 | 76/79 (96,2%) | 26/26 | 69/69 |
| `shared` (total) | 392/395 (99,2%) | 325/332 (97,9%) | 83/86 (96,5%) | 304/304 |
| `shared/format` | 28/28 | 35/35 | 3/3 | 22/22 |
| `shared/ui` (total) | 364/367 (99,2%) | 290/297 (97,6%) | 80/83 (96,4%) | 282/282 |
| `shared/ui/rf-amount` | 86/86 | 66/68 | 19/19 | 79/79 |
| `shared/ui/rf-notice` | 13/14 | 15/15 | 3/4 (75%) | 8/8 |
| `shared/ui/rf-reference-date` | 20/21 | 15/15 | 4/5 (80%) | 15/15 |
| `shared/ui/rf-table` | 45/45 | 21/23 (91,3%) | 9/9 | 40/40 |
| `shared/ui/rf-tax-ruler` | 19/19 | 16/16 | 5/5 | 14/14 |

As demais pastas de `shared/ui` (`foundations`, `rf-button`, `rf-choice`, `rf-composition-bar`, `rf-field`, `rf-nav`,
`rf-skeleton`) ficam entre 90,9% e 100% em todas as métricas. Só `rf-notice` (3/4 funções) tem uma métrica de pasta abaixo
de 80%, e o limite é por conjunto (`shared`), com folga. As páginas e componentes de `features/inicio` e
`features/investimentos` ficam fora do `coverageInclude` por decisão da spec (só `data`); têm spec própria (`home-page.spec.ts` e `investment-detail-page.spec.ts`), que passa.

## RNF-05 (a Início com 50 depósitos abre em menos de 2 s)

- **Método** (`e2e/rnf-05/rnf-05.spec.ts`, lido e rodado): stack própria vazia (`rende-e2e-rnf05`, API `18080`), 5
  investimentos com 10 depósitos cada (50 depósitos; confere `summary.positionCount == 50`); cinco medições, cada uma em
  contexto novo do Chromium (sem cache), 1280x800, `pt-BR`, `reducedMotion: reduce` (mede o dado na tela, não a
  animação); o relógio é `performance.now()` desde o início da navegação até o primeiro quadro em que o
  `rf-amount .rf-amount__visual` da Início contém o `totalNetAmount` devolvido pela API na mesma carteira. A mediana é o
  3º valor ordenado. O app é o `dist` servido por `serve-static` com proxy para a API.
- **Resultado:** amostras 322, 277, 245, 278 e 238 ms; **mediana 277 ms** (limite 2.000 ms, cerca de 14% do limite).
  Máximo 322 ms. API e navegador na mesma máquina, como a RNF-05 diz ("com a API local").

## Critérios do ROADMAP (W3)

| # | Critério | Evidência | Resultado |
|---|---|---|---|
| 1 | CA-01 a CA-05 e CA-14 a CA-17 cobertos por testes | Vitest e Playwright, tabela "CA-xx" abaixo; 517 e 215+60 passando | **APROVADO** |
| 2 | J-02 no Playwright, com `axe` sem violação | `entender-um-investimento.spec.ts` (`chromium-api`, pelo teclado, e `firefox`) passou; 16 casos `axe` em `axe.spec.ts` (8 telas x tema escuro e claro), 6 em `inicio-vazia.spec.ts`, 2 em `erro-de-conexao.spec.ts`: todos passaram, sem violação | **APROVADO** |
| 3 | RNF-05 medido com a API local | mediana 277 ms, 5 medições, 50 depósitos (seção acima) | **APROVADO** |

Os três itens ainda estão sem `[x]` no `docs/ROADMAP.md` (linhas 114 a 116): não os marquei, como manda o papel do
verificador.

### Itens herdados que a W3 fecha

| Item | Evidência | Resultado |
|---|---|---|
| **R1** (fontes em `rem`) | T-79, T-80 e T-81 (`e2e/fonte-em-rem.spec.ts`, mais `e2e/api/rolagem-horizontal.spec.ts` para a Início e o Detalhe) passaram: com `html { font-size: 200% }` o corpo vai de 15 a 30 px e o `h1` de 34 a 68 px, a barra inferior não corta nem sobrepõe em 360 e 320 px, e o número dominante quebra entre "R$" e o valor sem rolagem horizontal. `DESIGN.md` §5 (linha 123) tem a nota de `rem`, com data e motivo | **APROVADO** |
| **R2** (foco no `<h1>` na troca de rota) | Vitest `route-focus.spec.ts` (T-82 a T-84, T-87); Playwright T-85 (Enter na barra e Tab seguinte), T-86 (Voltar), T-87 (View Transition ligada), T-88 (API atrasada, `<h1>` "Investimento" que ganha o nome sem perder o foco): todos passaram em `chromium` e `chromium-api` | **APROVADO** |
| **Firefox com as jornadas** (RNF-02) | `[firefox] J-02 entender um investimento` passou no `e2e:api`; `firefox-componentes` (9) passou no `test:e2e` (T-124, T-125 e reflow em 320 px da tabela, da régua e do seletor) | **APROVADO** |
| **CA-26, metade dos números** | Vitest T-108 a T-111, T-113 e T-114 (`rf-amount.spec.ts`); Playwright T-112 com movimento reduzido (`valor-que-sobe.spec.ts`, nos componentes e na Início real) e a contraprova "Início sem movimento reduzido: o número sobe de zero até o valor da API e o leitor de tela lê só o valor final" | **APROVADO** |
| **Timeout com a mensagem de conexão** | `network-retry.interceptor.spec.ts` ("converte o GET sem resposta em 15 s num ApiError de conexão, sem repetir", o do POST e "mantém o limite de 15 s somando as repetições") e `api-error.spec.ts` ("entrega a mensagem de conexão para o TimeoutError do rxjs"); os dois grupos falham nas mutações P4-a e P4-c | **APROVADO** |
| **Cobertura por pasta (W1)** | `vitest-base.config.mts` com limites de 80% por pasta; `test:coverage` sai com 0; tabela acima (todas as pastas acima de 90%, salvo `rf-notice` em funções) | **APROVADO** |

### CA-xx da fase e o teste que cobre cada um

Os testes estão nomeados pelo código T-xx da spec; conferi que cada código T-79 a T-168 aparece em algum `.spec.ts` de
`src` ou `e2e`. Os T-89 a T-107 (P3, P4 e P5) não levam o código no nome: estão pelo texto do caso, abaixo.

| CA | Testes (arquivo) | Resultado |
|---|---|---|
| CA-01 (Início com dados) | T-126, T-127, T-130 (`home-page.spec.ts`); T-160 (`e2e/api/inicio.spec.ts`, bate com a API na data fixa) | coberto |
| CA-02 (primeira visita e vazio com data) | T-128, T-129 (`home-page.spec.ts`); T-161 (`api-vazia/inicio-vazia.spec.ts`, com `axe`, em 1280 e 390 px) | coberto |
| CA-03 (estimado e projetado) | T-131, T-132, T-133 (`home-page.spec.ts`); Playwright "uma data futura mostra cerca de e o aviso de projetado" | coberto |
| CA-04 (troca de data) | T-134, T-135 (`home-page.spec.ts`); "trocar a data pelo teclado muda a URL, mantém o foco no campo e mostra os valores da API" (`e2e/api/detalhe.spec.ts`); T-162 | coberto |
| CA-05 (erro com mensagem e "Tentar de novo") | T-136, T-137 (`home-page.spec.ts`); T-145 (`investment-detail-page.spec.ts`); T-166 (`erro-de-conexao.spec.ts`, com `axe`) | coberto |
| CA-14 (Detalhe: valor na data e no vencimento) | T-140 a T-145 (`investment-detail-page.spec.ts` e `investment-detail.spec.ts`); T-165 (`e2e/api/detalhe.spec.ts`, inclusive o vencimento) | coberto |
| CA-15 (depósitos) | T-146, T-147 (`deposit-texts.spec.ts`, `investment-detail-page.spec.ts`); T-124 e T-125 (tabela); `valor-sem-quebra.spec.ts` | coberto |
| CA-16 (IOF e régua) | T-148, T-149, T-150, T-154; T-115 a T-117 (`rf-tax-ruler.spec.ts`); T-165 | coberto |
| CA-17 (Tesouro antes do vencimento) | T-151, T-152, T-139; T-151 no Playwright (Início e Detalhe, com a API) | coberto |
| CA-24 (teclado, foco, `axe`) | T-85 a T-88, T-124, T-125, T-162, T-163, T-164 | coberto |
| CA-25 (pt-BR) | T-121, T-130, T-146, T-160 | coberto |
| CA-26 (números) | T-108 a T-113 | coberto |
| J-02 | T-162 (Chromium pelo teclado, Firefox) | coberto |
| UI-08 | T-138 (`shell.spec.ts`), T-155, T-162 | coberto |
| RNF-05 | T-168 (mediana 277 ms) | coberto |

Casos sem código T-xx (P3 a P5), conferidos pelo nome nos `.spec.ts`:

| Spec | Casos |
|---|---|
| T-89 `portfolio.models.spec.ts` | "recusa um consolidado sem byAsset com ApiError genérico", "... sem totalNetYield ...", e mais quatro recusas |
| T-90, T-91 `today-in-sao-paulo.spec.ts` | "01:30 UTC de 01/12/2026" devolve o dia anterior; "03:00 UTC" devolve o mesmo dia |
| T-92 a T-97 `network-retry.interceptor.spec.ts` | repete duas vezes com 500 e 1.500 ms; 503 e 200 na segunda; `502` e `504`; 400, 404 e 500 não repetem; POST não repete; GET fora de `/api/` não repete; timeout de 15 s vira `ApiError` de conexão (GET e POST) e vale para as repetições somadas; 400 com envelope chega como `ApiError` com a mensagem da API |
| T-98 a T-105 `portfolio.store.spec.ts` | `load(null)`, `load(data)`, duas chamadas seguidas, `investments` por `byAsset`, `byAsset` sem `positions` vira erro, `isEstimated` e `estimatedNames`, `isEmpty`, erro e `reload()` com a mesma data |
| T-106 `reference-date.spec.ts` | aceita `aaaa-mm-dd`; vazio e ausente viram sem data |
| T-107 `home-page.spec.ts` | `?data=` inválido é retirado com `replaceUrl` |

## Mutação (pendência I4 da rodada 1)

Método: para cada mutação, o arquivo foi alterado por substituição de um trecho exato (o script conferiu que o trecho
aparece uma vez), o spec correspondente rodou com `ng test --watch=false --include=<spec>`, e o arquivo foi
restaurado em seguida da cópia guardada (verificado por `cmp` e SHA-256 contra o início). Nenhuma mutação ficou no código.

| Mutação | Arquivo | Specs rodados | Resultado | Testes que falharam |
|---|---|---|---|---|
| P4-a: tirar `filter((event) => event instanceof HttpResponse)` antes do `timeout` | `core/http/network-retry.interceptor.ts` | `network-retry.interceptor.spec.ts` (15) | **morta** (1 falha) | "mantém o limite de 15 s somando as repetições" |
| P4-b: lista de repetição de `[0, 502, 503, 504]` para `[0]` | `core/http/network-retry.interceptor.ts` | idem | **morta** (3 falhas) | "entrega os dados quando o GET recebe 503 e responde 200 na segunda tentativa", "repete o GET que recebe 502", "... 504" |
| P4-c: tirar o `if (error instanceof TimeoutError)` | `core/http/api-error.ts` | `api-error.spec.ts` e o do retry (19) | **morta** (4 falhas) | "entrega a mensagem de conexão para o TimeoutError do rxjs", "converte o GET sem resposta em 15 s ...", "converte o POST sem resposta em 15 s ...", "mantém o limite de 15 s ..." |
| P9-a: guarda do vencimento, `this.asset.hasValue() ? this.asset.value().maturityDate : null` para `this.asset.value()?.maturityDate ?? null` | `features/investimentos/data/investment-detail.ts` | `investment-detail.spec.ts` e `investment-detail-page.spec.ts` (78) | **SOBREVIVEU** (78 passam) | nenhum |
| P9-a2: a mesma guarda em `assetValue` (`hasValue()` tirado) | idem | idem | **morta** (2 falhas) | "T-145 erro de conexão na leitura do investimento mostra a mensagem de conexão", "I4 (UI-05) erro de conexão não sugere outra data" |
| P9-b: `linkedSignal` sem guardar o anterior (`return null`) | idem | idem | **morta** (2 falhas) | "mantém a projeção anterior enquanto a nova data carrega ..." (unidade) e "mantém os valores anteriores com aria-busy até a resposta da nova data chegar ..." (página) |
| P9-b2: `linkedSignal` guarda o anterior mesmo de outro investimento (tira `previous.source.id === current.id`) | idem | idem | **morta** (1 falha) | "descarta a projeção de outro investimento quando o id muda" |
| P9-c: ordem do 404 depois do erro genérico em `view()` | `features/investimentos/pages/investment-detail-page.ts` | `investment-detail-page.spec.ts` (68) | **morta** (1 falha) | "T-156 404 do investimento: o <h1> "Investimento não encontrado" ..." |
| P9-d: desempate pelo `positionId` vira `return 0` | `features/investimentos/data/deposit-texts.ts` | `deposit-texts.spec.ts` e `investment-detail-page.spec.ts` (90) | **morta** (1 falha) | "desempata pelo positionId e não altera a lista recebida" |

Resumo: 8 de 9 mutantes mortos. **Sobrevivente (P9-a):** o `computed` `maturityDate` do `InvestmentDetail`. O teste
"não pede a projeção do vencimento quando o investimento falha" passa com e sem a guarda, porque, sem a guarda, o
`value()` de recurso em erro lança dentro do pedido do `maturity` e o resultado também é "nenhum pedido"; na tela o
vencimento não aparece nos estados de erro e 404 de qualquer jeito. Provavelmente é equivalente no que o usuário vê (não
provei com uma sonda), mas a guarda não está presa por teste: um teste que olhasse `detail.maturity.status()` depois do
erro do `asset` (esperando `idle`, e não `error`) a prenderia. Fica como pendência de teste, sem efeito na tela.

## Verificação visual

O CLAUDE.md pede captura em 1280 e 390 px de cada tela e estado. Conferi que os arquivos existem (185 PNG em
`docs/capturas/`, todos com 1280 ou 390 px de largura de captura, salvo variantes de 320, 360, 375 e 1265 px da fonte em
200% e de histórias) e abri duas por amostragem (`w3-r3-inicio-1280.png` e `w3-p9-dados-390.png`: hierarquia, textos e
rodapé conferem com a spec). Não refiz as capturas.

| Grupo | Arquivos | O que cobre |
|---|---|---|
| `w3-p8-*` | 16 (8 estados x 1280 e 390) | Início: `carregando`, `dados`, `dados-data-passada`, `erro`, `lista`, `lista-tesouro`, `vazio` (primeira visita) e `vazio-com-data` |
| `w3-p9-*` | 32 (16 estados x 1280 e 390) | Detalhe: `404`, `carregando`, `dados`, `dados-data-passada`, `dados-iof`, `dados-muitos-depositos`, `erro-400`, `erro-conexao`, `erro-vencimento`, `lci-sem-ir`, `nome-longo`, `projetado-data-futura`, `tesouro-nota`, `vazio-com-data`, `vazio-sem-data`, `venceu` |
| `w3-p10-*` | 2 | Página não encontrada, 1280 e 390 |
| `w3-p1-*`, `w3-p6-*`, `w3-p7-*` | 3, 5 e 18 | R1 (fonte em 200%, 320 px), número que sobe e nota, régua, seletor e tabela |
| `w3-r1-*` | 17 | Rodada 1: Início, Detalhe, erro 400, barra inferior em 320 e 360 px com fonte em 200%, histórias da barra de composição e da tabela |
| `w3-r3-*` | 16 | Rodada 3: Início, Detalhe (CDB e Tesouro) e histórias da barra e do valor em 1280, 390 e 360 px com fonte em 200% |
| `revisao-ux-w3-*` | 76 (21 `r2`, 24 `r3` e as da primeira rodada) | Revisão de UX, com fonte em 200% em 320, 360 e 390 px, convite, data futura, erro de conexão e erro 400 |

**Lighthouse (MCP `chrome-devtools`, modo navegação), o `dist` servido por `serve-static` com proxy para a API do Matheus
(só `GET`):**

| Página | Dispositivo | Acessibilidade | Melhores práticas | SEO | Agentic Browsing |
|---|---|---|---|---|---|
| `/inicio` (com dados) | desktop | **100** | 100 | 90 | 100 |
| `/inicio` | celular | **100** | 100 | 90 | 98 (CLS 0,077) |
| `/investimentos/:id` | desktop | **100** | 100 | 90 | 100 |
| `/investimentos/:id` | celular | **100** | 100 | 90 | 100 |
| página não encontrada | celular | **100** | 100 | 90 | 100 |

O SEO 90 é só `meta-description` ausente (fora do critério da W3, o app é uma vitrine local). O CLS de 0,077 no celular
é o M1 já conhecido (salto de uma linha no número com 7 dígitos, abaixo de 0,1). Console sem mensagem nenhuma no Detalhe
e na página não encontrada (`list_console_messages`). Relatórios em `C:\Users\matheuss\AppData\Local\Temp\chrome-devtools-mcp-*`
(temporários). As telas com os dados do Matheus não foram capturadas para este arquivo.

## Resíduos e regras do `CLAUDE.md`

| Regra | Evidência | Resultado |
|---|---|---|
| Nada no índice | `git diff --cached --name-only`: 0 | OK |
| `git status` e arquivos iguais ao início | `git status --short` final igual ao inicial; SHA-256 dos 172 arquivos idênticos; 5 arquivos mutados idênticos por `cmp` | OK |
| `../renda-fixa-api` intacta | `git -C ../renda-fixa-api status --short` vazio; só `GET` em `localhost:8080`; nenhum `down` no Compose dele | OK |
| Compose do Matheus intacto | `docker ps` no fim: `fixedincome-db` e `fixedincome-api` no ar, como no início; só as stacks `rende-e2e` e `rende-e2e-rnf05` foram criadas e derrubadas com `down -v` | OK |
| Servidores encerrados | nenhuma escuta em 4208, 6107, 4310 e 18080 (`netstat`) | OK |
| Dependências só as autorizadas | `package.json` ganhou `@ngrx/signals` 22.0.1 e `@axe-core/playwright` 4.14.0, versões exatas, e os scripts `e2e:api` e `e2e:rnf05`; nenhum material, primeng ou `zone.js` | OK |
| Nenhum `any`, nenhuma supressão nova | busca por `\bany\b` em `src` fora de `schema.ts`: vazia; a única supressão é a antiga de `unwrap-envelope.ts:8` | OK |
| Nenhum `new Date(string)` | só `new Date()` sem argumento, como relógio padrão injetável de `today-in-sao-paulo.ts`, e `new Date(Date.UTC(...))` no spec (instante fixo, não texto) | OK |
| `.playwright-mcp/` | contém só `console-2026-12-01T06-18-01-365Z.log`, de 01/12/2026, anterior a esta verificação e ignorado pelo Git; não usei o MCP `playwright` | sem resíduo meu |
| `coverage/` | voltou a vazio (removi só o que criei) | OK |
| Aba do `chrome-devtools` | a aba que abri foi fechada; a aba `localhost:4300` que já estava aberta não é minha e ficou | OK |

## Pendências conhecidas (não reprovam sozinhas)

- **CI no GitHub:** os workflows (`ci.yml` com 45 minutos, `e2e-latest.yml` semanal) não rodaram no GitHub. Verifiquei só
  que as actions estão por SHA e o `ci.yml` chama `npm run e2e:api` e derruba a stack com `down -v` no fim.
- **`actionlint` e `zizmor` não rodados** (indisponíveis ou bloqueados na máquina; D-16).
- **Imagem da API do ponta a ponta:** o `e2e/compose.yml` aponta para a tag `4dcd63ac...` (merge da F13 no remoto). Esse
  commit não existe no repositório local da API (a branch local está em `3cde311`), então não consegui ligar a tag ao
  código; os testes passaram contra ela e o snapshot é idêntico ao Swagger da API local. O pull anônimo do GHCR não foi
  reprovado de verdade: a imagem já estava no cache do Docker.
- **Mutante P9-a sobrevivente** (acima).
- **Menores das revisões da rodada 3** (registrados, aceitos): sinal montado à mão em 3 lugares x `rfCurrency signed` com
  hífen; exclusão de arquivo único em `tsconfig.app.json`; aviso do jsdom `Not implemented: navigation to another Document`
  (apareceu em `npm test`, sem falha); **M1** salto de uma linha na Início em celular com 7 dígitos (CLS até 0,075 em 390
  px e 0,11 em 320 px; o Lighthouse mediu 0,077); **M2** "Início" antes do convite na primeira visita; **M3**
  alinhamento do cartão com fonte em 200%; **M4** data quebrando em 320 px; **M5** "cerca de" separado do sinal em 390
  px (visível na captura `w3-r3-inicio-1280.png`, no "Ficou para você").
- **L-06 e L-07** (`ESPECIFICACAO.md`): dependência do Banco Central no ponta a ponta e texto técnico do 400 de cotação
  ausente (corrige a API).
- **ROADMAP:** os três critérios da W3 seguem sem `[x]`, para o orquestrador marcar.
- **QA exploratório** da W3 (`qa-fase`): não faz parte desta verificação.

## Não foi possível verificar

- Execução dos workflows no GitHub, `actionlint` e `zizmor`.
- Que os testes tenham sido escritos antes do código (sem commits, a ordem não deixa rastro; a checagem por mutação
  acima cobre só os pontos do P4 e do P9 pedidos).
- Leitor de tela, `forced-colors` e fonte do sistema em 200% por uso real (roteiro do QA).

## Veredito final

**APROVADA.** Os três critérios do ROADMAP têm evidência (517 testes Vitest e 275 execuções de Playwright, 215 sem stack
e 60 com a API real, `axe` sem violação em todas as telas da fase, RNF-05 com mediana de 277 ms contra o limite de 2 s) e os
itens herdados (R1, R2, Firefox com as jornadas, números do CA-26, timeout com a mensagem de conexão e cobertura por
pasta) estão cobertos por testes que passaram. O bundle inicial está em 96.708 B de 250.000 B. Lint, estilos, tipos,
formatação, contraste, recursos externos, contrato e Storybook estão verdes. Falta, fora do alcance desta verificação, o
CI verde no GitHub; fica anotado o mutante do P9 que sobreviveu (a guarda `hasValue()` do vencimento) como teste a
acrescentar. Mensagem de commit sugerida pela spec: `W3: carteira e projeção`.

---

# Verificação após as correções do QA (03/12/2026)

Segunda verificação independente da W3, depois das correções dos bugs do `docs/QA-W3.md` decididos pelo Matheus. Tudo
abaixo vem de comando rodado ou arquivo lido agora. A verificação anterior (acima) fica como estava.

| Item | Resultado |
|---|---|
| Data | 03/12/2026 |
| Commit | `1989b84` (checkpoint do Matheus, "W3: carteira e projeção ... correções do QA pendentes"). **A árvore tinha alterações:** 24 arquivos modificados (`git diff HEAD`, 565 inserções e 111 remoções) e 5 novos de código/teste (`e2e/api/tabela-fonte-grande.spec.ts`, `e2e/componentes/cores-forcadas.spec.ts`, `e2e/componentes/tabela-fonte-grande.spec.ts`, `e2e/support/fonte-do-navegador.ts`, `e2e/support/tabela.ts`) mais 56 PNG novos em `docs/capturas/`. Nada no índice |
| Branch | `w3-carteira-e-projecao` |
| Ambiente | Windows 11, Node 26.13.1, `npm ci` (código 0), Chromium e Firefox do Playwright, Docker (stacks `rende-e2e` e `rende-e2e-rnf05`, derrubadas pelo script com `down -v`), API do Matheus no Compose em `localhost:8080` (só `GET`) |
| Veredito | **APROVADA**. Nenhuma mutação de correção sobreviveu (um mutante é equivalente, ver abaixo). Há um achado de teste fraco (menor, abaixo) e as pendências listadas no fim |

## Antes e depois (esta verificação contra a anterior)

| Medida | Anterior | Agora |
|---|---|---|
| Vitest | 517 em 41 arquivos | **555 em 41 arquivos**, 0 ignorados (`npm test` duas vezes e `test:coverage`, mesmo resultado) |
| Playwright `chromium` (sem stack) | 206 | **219** |
| Playwright `firefox-componentes` (sem stack) | 9 | **20** |
| `npm run test:e2e` | 215 | **239 passaram** (2,6 min), 0 ignorados, 0 instáveis (219 + 20 batem com `playwright test --list` de cada projeto) |
| `npm run e2e:api` | 60 | **71 passaram** (1,0 min): `api-pronta` 1, `api-vazia` 7, `api-dados` 1, `chromium-api` 61, `firefox` 1 |
| `npm run e2e:rnf05` | 2 passaram, mediana 277 ms | 2 passaram, **mediana 304 ms** (344, 247, 329, 266, 304 ms; 50 depósitos; limite 2.000 ms) |
| Bundle inicial, `ng build` | 308,22 kB bruto, 85,96 kB comprimido | **308,55 kB bruto, 86,09 kB comprimido**: `chunk-CBFh_T4N` 161,71 kB (48,14 kB), `main` 140,09 kB (36,19 kB), `styles` 6,74 kB (1,76 kB) |
| `build:budget` (gzip) | 96.708 B | **96.863 B** (`styles` 2.037 + `chunk` 54.305 + `main` 40.521), limite 250.000 B (38,7%) |
| Chunks lazy | `investimentos-routes` 37,54 kB; `inicio-routes` 24,55 kB | `investimentos-routes` **38,77 kB** (9,10 kB comprimido); `inicio-routes` 24,55 kB (6,58 kB); compartilhado (`rf-amount`) 31,44 kB (8,74 kB); um chunk novo de 6,41 kB (1,71 kB); `not-found-page` 1,11 kB; `depositos`, `cdi-e-inflacao`, `sobre` e `apresentacao` de 360 a 656 B; um de 41 B |
| Storybook | 70 entradas | `build-storybook` com `Storybook build completed successfully` |

## Bateria do CI, rodada local depois de `npm ci`

| Passo | Comando | Saída | Resultado |
|---|---|---|---|
| Formatação | `npm run format:check` | `All matched files use Prettier code style!` | 0 |
| Lint | `npm run lint` | sem saída (`--max-warnings 0`) | 0 |
| Estilos | `npm run lint:styles` | sem saída | 0 |
| Tipos | `npm run typecheck` | sem saída (app, spec, Storybook e e2e) | 0 |
| Contrato | `npm run api:types:check`; `git diff --exit-code HEAD -- src/app/api openapi` | `Tipos em dia: src/app/api/schema.ts corresponde ao snapshot ...`; o diff contra o `HEAD` sai com 0 (o contrato já está commitado e as correções não o tocam) | 0 |
| Testes | `npm test` | `Test Files 41 passed (41)`, `Tests 555 passed (555)` | 0 |
| Cobertura | `npm run test:coverage` | instruções 99,44% (723/727), ramos 97,95% (576/588), funções 98,46% (193/196), linhas 99,83% (608/609); limites por pasta do `vitest-base.config.mts` sem violação | 0 |
| Build | `npm run build` | sem warning e sem erro | 0 |
| Orçamento | `npm run build:budget` | `Total 96.863 B`, `Orçamento do bundle inicial respeitado.` | 0 |
| Contraste | `npm run check:contrast` | `31 pares conferidos, todos dentro do mínimo.` | 0 |
| Externos | `npm run check:no-external` | `Sem requisição externa em 29 arquivos; .woff2 presente para as 3 famílias.` | 0 |
| Storybook | `npm run build-storybook` | `Storybook build completed successfully` | 0 |
| Ponta a ponta, sem stack | `npm run test:e2e` | `239 passed (2.6m)` | 0 |
| Ponta a ponta, com stack | `npm run e2e:api` | `71 passed (1.0m)`, stack recomeçada com `down -v` e derrubada no fim | 0 |
| RNF-05 | `npm run e2e:rnf05` | `RNF-05: mediana 304 ms em 5 medições (344, 247, 329, 266, 304 ms), 50 depósitos, limite 2000 ms` | 0 |

Nenhum teste ignorado: os relatórios do Vitest e do Playwright não têm `skipped` nem `flaky`.

### Cobertura por pasta (`coverage-summary.json`, soma de `covered/total`)

| Pasta | Instruções | Ramos | Funções | Linhas |
|---|---|---|---|---|
| `core` | 244/245 (99,6%) | 165/169 (97,6%) | 82/82 | 225/226 (99,6%) |
| `core/http` | 56/56 | 50/50 | 15/15 | 53/53 |
| `core/layout` | 83/84 (98,8%) | 52/55 (94,5%) | 24/24 | 71/72 (98,6%) |
| `core/portfolio` | 98/98 | 62/63 (98,4%) | 39/39 | 95/95 |
| `core/time` | 7/7 | 1/1 | 4/4 | 6/6 |
| `features/**/data` (`investimentos/data`) | 82/82 | 82/85 (96,5%) | 28/28 | 76/76 |
| `shared` | 397/400 (99,3%) | 329/334 (98,5%) | 83/86 (96,5%) | 307/307 |
| `shared/format` | 28/28 | 35/35 | 3/3 | 22/22 |
| `shared/ui` | 369/372 (99,2%) | 294/299 (98,3%) | 80/83 (96,4%) | 285/285 |
| `shared/ui/rf-table` | 50/50 | 25/25 | 9/9 | 43/43 |
| `shared/ui/rf-tax-ruler` | 19/19 | 16/16 | 5/5 | 14/14 |
| `shared/ui/rf-amount` | 86/86 | 66/68 | 19/19 | 79/79 |
| `shared/ui/rf-notice` | 13/14 | 15/15 | 3/4 (75%) | 8/8 |
| `shared/ui/rf-reference-date` | 20/21 | 15/15 | 4/5 (80%) | 15/15 |

As demais pastas de `shared/ui` ficam entre 90,9% e 100%. Só `rf-notice` (funções) fica abaixo de 80% por pasta, como na
verificação anterior; o limite é por conjunto (`shared`), com folga.

## Os bugs do QA

| Bug | Correção observada | Teste que a prende | Resultado |
|---|---|---|---|
| **QA-W3-04** (Alta): tabela de depósitos cortada com a fonte em 200% | `rf-table` é container (`container: rf-table / inline-size`) e vira cartões por `@container rf-table (max-width: 44rem)` (`_breakpoints.scss`, mixin `table-cards`); a borda e o `overflow: hidden` ficam na moldura `.rf-table__frame`, que muda junto; o componente lê o `display` calculado da tabela com `ResizeObserver` para pôr e tirar os papéis ARIA; `detail-deposits.scss` usa o mesmo mixin | Storybook: `e2e/componentes/tabela-fonte-grande.spec.ts` (5 casos, Chromium e Firefox). Tela real: `e2e/api/tabela-fonte-grande.spec.ts` (5 casos). Vitest: `rf-table.spec.ts` | **CORRIGIDO** (ver mutação e ressalva) |
| **QA-W3-01** (Média): id não-GUID | `InvestmentDetail` valida o id com `^[0-9a-f]{8}-...-[0-9a-f]{12}$` (`/i`), expõe `invalidId` e não monta nenhum pedido; a página mostra "Investimento não encontrado" | `investment-detail.spec.ts` ("não pede nada à API quando o id ... não é um GUID", 6 ids: `abc`, `0`, `-1`, espaço, 500 caracteres, byte nulo); `investment-detail-page.spec.ts` (7 ids, inclusive GUID com um dígito a menos) | **CORRIGIDO**. No navegador (`dist` com proxy para a API do Matheus): `/investimentos/abc` mostra o título "Investimento não encontrado", console vazio, Lighthouse 100 |
| **Data impossível** (parte do front do R-03) | `parseReferenceDate` confere mês de 1 a 12, dia dentro do mês e bissexto completo (por 4, exceto 100, salvo 400), só com inteiros; `home-page` e o Detalhe retiram o `?data=` da URL | `reference-date.spec.ts` (`2026-02-30`, `2025-02-29`, `2026-04-31`, `2026-06-31`, `1900-02-29`, `2100-02-29`, mês 13 e 00, dia 00); `home-page.spec.ts` e `investment-detail-page.spec.ts` (retira da URL com `replaceUrl`); `e2e/api/detalhe.spec.ts` | **CORRIGIDO**. No navegador: `?data=2026-02-30` no Detalhe termina em `/investimentos/<id>` sem a query |
| **QA-W3-05**: régua de IR em cores forçadas | `@media (forced-colors: active)` em `rf-tax-ruler.scss`: `forced-color-adjust: none`, borda e fundo em cores de sistema, faixa passada cheia, atual em `Highlight` com contorno afastado, futura tracejada | `e2e/componentes/cores-forcadas.spec.ts` (3 casos x tema claro e escuro, Chromium e Firefox: 12 execuções passaram; inclui "se distingue também pela forma (contorno com respiro)") | **CORRIGIDO** |
| **R-04**: mensagem do cartão "No vencimento" | `MATURITY_ERROR_MESSAGE` = "Não conseguimos calcular o valor no vencimento." para o erro de conexão; a mensagem de um 400 da API fica como veio | `investment-detail-page.spec.ts`, "R-04 erro de conexão só na projeção do vencimento: o cartão diz que não conseguiu calcular o valor no vencimento" | **CORRIGIDO** |
| **P9-a**: guarda `hasValue()` do vencimento (sobrevivente da verificação anterior) | mantida em `maturityDate` | novo "deixa a projeção do vencimento ociosa, sem erro, quando o investimento falha (guarda de hasValue)" em `investment-detail.spec.ts` | **PRESO por teste** (mutação abaixo) |
| Aceitos com motivo: QA-W3-02, QA-W3-03, R-01, R-02, R-05 a R-09 (R-09 para a W6); L-07 ampliada | `docs/ROADMAP.md` (seção "QA exploratório da W3 (03/12/2026)", linhas adicionadas lidas) e `docs/ESPECIFICACAO.md` (L-07 com o parágrafo "Ampliada em 03/12/2026", cobrindo (a) mensagens com identificador em inglês, (b) id da posição e datas ISO e (c) a de data fora do calendário que cita o vencimento de outro investimento) | n/a (decisão) | **REGISTRADOS** |

Os três critérios da W3 seguem sem `[x]` no `ROADMAP.md`; não os marquei, como manda o papel do verificador.

## Mutação (cada mutante aplicado por substituição de texto exato, spec rodado, arquivo restaurado e conferido)

Restauração: depois de cada mutação, o arquivo foi copiado de volta da cópia feita antes e conferido com `cmp`. No fim, os 29
arquivos de código, teste e documento (fora `docs/capturas/`) alterados ou novos têm SHA-256 idêntico ao do início
(`diff` vazio) e o `git status --short` final é igual ao inicial.

| Mutação | Arquivo | Specs rodados | Resultado |
|---|---|---|---|
| P9-a: `this.asset.hasValue() ? this.asset.value().maturityDate : null` vira `this.asset.value()?.maturityDate ?? null` | `investment-detail.ts` | `investment-detail.spec.ts`, `investment-detail-page.spec.ts` (96) | **morta** (1 falha: "deixa a projeção do vencimento ociosa, sem erro, quando o investimento falha (guarda de hasValue)"); o sobrevivente da rodada anterior agora é pego |
| QA-W3-01a: GUID aceita tudo (`/^.+$/`) | `investment-detail.ts` | idem | **morta** (6 falhas na unidade, 6 ou mais na página; `abc`, `0`, `-1`, espaço, 500 caracteres e byte nulo) |
| QA-W3-01b: `day <= days` vira `day <= 31` (aceita `2026-02-30`) | `reference-date.ts` | `reference-date.spec.ts`, `home-page.spec.ts`, `investment-detail-page.spec.ts` (153) | **morta** (8 falhas: seis datas impossíveis na unidade e duas na tela, "retira ?data=2026-02-30 ... da URL") |
| QA-W3-01c: bissexto só por 4 | `reference-date.ts` | idem | **morta** (2 falhas: `1900-02-29` e `2100-02-29`) |
| QA-W3-01d: tira `month < 1 \|\| month > 12` da guarda | `reference-date.ts` | idem | **sobreviveu, equivalente**: sem a guarda, `DAYS_IN_MONTH[12]` e `DAYS_IN_MONTH[-1]` são `undefined` e `day <= undefined` é falso, então mês 13 e 00 continuam recusados (o teste de `2026-13-01` e `2026-00-10` existe e passa). A guarda é redundante, não um furo de teste |
| QA-W3-01e: a página ignora `invalidId()` na decisão `notFound` | `investment-detail-page.ts` | `investment-detail-page.spec.ts` (78) | **morta** (7 falhas, um por id inválido) |
| R-04: a mensagem de conexão não é trocada | `investment-detail-page.ts` | idem | **morta** (1 falha: o caso R-04) |
| QA-W3-04 (reintroduz o bug em CSS): `@container rf-table (max-width: ...)` vira `@media (max-width: 640px)` (regra por janela) | `_breakpoints.scss` | `e2e/componentes/tabela-fonte-grande.spec.ts` no Chromium, com o Storybook reconstruído | **morta** (3 falhas: os dois casos "de 641 a 1280 px" e o da fonte padrão em 641 px); ver ressalva |
| QA-W3-04 (código anterior inteiro): `rf-table.scss`, `rf-table.ts`, `_breakpoints.scss` e `detail-deposits.scss` voltados ao `HEAD` | idem | idem (Storybook reconstruído) | **morta** (3 falhas, as mesmas; 641 px: "Recebe hoje (162 px além)", com sete dígitos "(277 px além)") |
| QA-W3-04 na tela real: os mesmos quatro arquivos no `HEAD`, `ng build` e `npm run e2e:api` | `e2e/api/tabela-fonte-grande.spec.ts` | stack própria | **morta** (os 5 casos falham: 900 px do CDB, 1280 px de sete dígitos, os dois "de 641 a 1280 px" e o da fonte padrão; "Detalhe do CDB, 900 px: células cortadas pela moldura") |
| QA-W3-05a: remove o `outline` da faixa atual | `rf-tax-ruler.scss` | `cores-forcadas.spec.ts`, Chromium e Firefox (12), Storybook reconstruído | **morta** (4 falhas: "se distingue também pela forma (contorno com respiro)", nos dois temas e nos dois navegadores) |
| QA-W3-05b: remove `forced-color-adjust: none` | `rf-tax-ruler.scss` | idem | **morta** (4 falhas) |

Resumo: 11 de 12 mutantes mortos e 1 equivalente (QA-W3-01d). O `dist` e o `storybook-static` foram reconstruídos com o código
restaurado depois das mutações; o que ficou rodando nas suites finais é o código restaurado.

**Ressalva de teste fraco (menor, não reprova):** na história do Storybook, os dois casos nomeados com os números do bug
("em 900 px nenhuma coluna é cortada" e "em 1280 px com um depósito de sete dígitos") **passam também contra o código
anterior à correção**: na história, a tabela só corta em 641 px (e nas larguras próximas) e não em 900 ou 1280 px. Quem
prende o bug no Storybook são os casos em laço de 641 a 1280 px e o da fonte padrão. Na tela real
(`e2e/api/tabela-fonte-grande.spec.ts`), os cinco casos falham no código anterior, inclusive o de 900 px e o de 1280 px com
sete dígitos. Sugestão: renomear ou ajustar os dois casos do Storybook para não dar a impressão de que reproduzem o bug de
900 px.

## Arquivos e resíduos

| Regra | Evidência | Resultado |
|---|---|---|
| Sem byte nulo ou de controle em texto | varredura byte a byte dos 29 arquivos de texto alterados ou novos (fora `docs/capturas/`): 0 com byte 0, controle ou 127 (só tab, LF e CR) | OK |
| `git diff HEAD --numstat` sem `-` | 24 linhas, nenhuma com `-` (nenhum arquivo rastreado virou binário) | OK |
| Resíduo ignorado pelo Git | `git check-ignore`: `dist`, `storybook-static`, `coverage`, `.playwright-mcp`, `playwright-report` e `test-results` ignorados; `coverage/` removido por mim | OK |
| `.playwright-mcp/` | só `console-2026-12-01T06-18-01-365Z.log`, de 01/12/2026, anterior a esta verificação; não usei o MCP `playwright` | sem resíduo meu |
| Compose do Matheus | `fixedincome-db` e `fixedincome-api` no ar como no início; só `GET` em `localhost:8080`; nenhum `down` ou `stop` nele; `git -C ../renda-fixa-api status --short` vazio | OK |
| Servidores | o `serve-static` da porta 4420 (usado no Lighthouse) foi encerrado; nenhuma escuta em 4420, 4208, 6107, 4310, 18080 e 18081; a aba do `chrome-devtools` que abri foi fechada | OK |

## Verificação visual das correções

Conferi que os arquivos existem (largura da captura 1280, 390, 900 e variantes de 360, 641 e 768 px) e abri três por
amostragem: `w3-qa-fix-detalhe-cdb-900-fonte32.png` (depósitos em cartões, rótulo e valor legíveis, nada cortado),
`w3-final-regua-forced-colors-claro-chromium.png` (três faixas cheias em preto, a atual em roxo com contorno afastado e a
futura tracejada, texto "você está aqui") e `revisao-ux-w3-qa-fix-id-invalido-1280.png` ("Investimento não encontrado",
"Não encontramos este investimento.", botão "Ir para o início"). Não refiz as capturas.

| Grupo | Arquivos | O que cobre |
|---|---|---|
| `w3-qa-fix-detalhe-*` | 10 | Detalhe, CDB e CDB de sete dígitos, com a fonte do navegador em 16 px (`fonte16`) e 32 px (`fonte32`): CDB em 1280, 900 e 390 px; sete dígitos em 1280 e 390 px |
| `w3-qa-fix-sb-*` | 10 | Storybook: `sb-tabela` (1280 e 390 px, Chromium e Firefox), `sb-tabela-sete` (1280 px, Chromium e Firefox), `sb-regua` (1280 px, Chromium e Firefox, normal e `forced-colors`) |
| `w3-final-regua-forced-colors-*` | 4 | Régua em cores forçadas, tema claro e escuro, Chromium e Firefox |
| `revisao-ux-w3-qa-fix-depositos-cdb-*` | 13 | Depósitos do CDB em fonte 16 e 32 px: 1280, 900, 768, 641, 390 e 360 px (12) e 1280 px fonte 32 no Firefox |
| `revisao-ux-w3-qa-fix-depositos-sete-*` | 4 | Sete dígitos em 1280 e 390 px, fonte 16 e 32 px |
| `revisao-ux-w3-qa-fix-detalhe-*` | 4 | Detalhe em 1280 e 390 px, fonte 16 e 32 px |
| `revisao-ux-w3-qa-fix-depositos-forced-colors-*` e `regua-forced-colors-*` | 3 e 4 | Depósitos (escuro 1280 e 390, claro 1280) e régua (escuro e claro, 1280 e 390 px) em cores forçadas |
| `revisao-ux-w3-qa-fix-id-invalido-*`, `data-impossivel-1280`, `erro-vencimento-1280` | 2, 1 e 1 | "Investimento não encontrado" em 1280 e 390 px, `?data=` impossível retirada da URL e o erro do cartão do vencimento (R-04) |

Total: 20 `w3-qa-fix-*`, 32 `revisao-ux-w3-qa-fix-*` e 4 `w3-final-*` (56 novos, todos PNG não rastreados).

**Lighthouse (MCP `chrome-devtools`, modo navegação), `dist` servido por `serve-static` com proxy para a API do Matheus
(só `GET`):** conferi a nota 100 de acessibilidade reportada pela revisão de UX.

| Página | Dispositivo | Acessibilidade | Melhores práticas | SEO | Agentic Browsing |
|---|---|---|---|---|---|
| `/investimentos/<id do CDB QA-01>` | celular | **100** | 100 | 90 | 100 (CLS 0,051) |
| `/investimentos/<id do CDB QA-01>` | desktop | **100** | 100 | 90 | 100 |
| `/investimentos/abc` (id inválido) | celular | **100** | 100 | 90 | 100 |

SEO 90 é só `meta-description` ausente (R-09, aceito, fica para a W6). Console sem mensagem na página de id inválido. Não
auditei a Início nem as cores forçadas no Lighthouse nesta rodada; as cores forçadas ficam cobertas pelas 12 execuções do
`cores-forcadas.spec.ts` e pelas capturas.

## Pendências que seguem

- **CI no GitHub:** os workflows (`ci.yml`, `e2e-latest.yml`) não rodaram no GitHub; `actionlint` e `zizmor` não foram rodados
  (D-16).
- **Teste fraco no Storybook** (ressalva acima): dois casos nomeados com 900 e 1280 px passam também sem a correção; o bug
  está preso pelos casos em laço e pela tela real.
- **Menores aceitos das revisões** (mantidos): sinal montado à mão em 3 lugares x `rfCurrency signed`; exclusão de arquivo
  único em `tsconfig.app.json`; aviso do jsdom `Not implemented: navigation to another Document`; M1 (CLS de uma linha na
  Início em celular com 7 dígitos), M2, M3 (alinhamento do cartão com fonte em 200%), M4 e M5 da rodada anterior; L-06 e
  L-07 na `ESPECIFICACAO.md`; imagem da API do ponta a ponta com tag que não está no repositório local da API.
- **Pontos abertos para o Matheus decidir** (não são defeitos desta verificação): (1) data digitada e não aplicada se perde
  no "Voltar"; (2) M3, aviso quando a data do link não existe (hoje a query some sem explicação); (3) M4, rótulo e valor
  afastados nos cartões em tablet.
- **ROADMAP:** os três critérios da W3 seguem sem `[x]`, para o orquestrador marcar.
- **Não verificável aqui:** leitor de tela e `forced-colors` por uso real (as cores forçadas foram emuladas pelo Playwright), e
  fonte do sistema em 200% por uso real fora do perfil do Chromium e do Firefox que o fixture sobe.

## Veredito (verificação após as correções do QA)

**APROVADA.** Todos os comandos da bateria saem com 0: 555 testes do Vitest, 239 do Playwright sem stack, 71 com a API
real, RNF-05 com mediana de 304 ms (limite de 2 s), bundle inicial em 96.863 B de 250.000 B, cobertura acima de 90% em
`core`, `shared` e `features/**/data`. Cada correção tem teste que falha quando ela é desfeita (11 mutantes mortos, o
sobrevivente da rodada anterior, P9-a, agora é pego, e o único que sobreviveu é equivalente). Falta, fora do alcance desta
verificação, o CI verde no GitHub.
