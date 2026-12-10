# Validação da W4 — Títulos e aportes

Verificação independente, feita pelo `verificador-de-fase`. Tudo abaixo vem de comando rodado ou arquivo lido nesta
verificação. As notas de trabalho (`.claude/codex/relatorio-w4-notas.md`) foram lidas só como contexto; nenhum número
delas foi copiado. Não alterei código, não fiz `git add`/`commit`/`push` e não toquei na API de `localhost:8080`
(a porta está ocupada pelo PEMHTTPD do Windows: `GET /health` devolve 404 e nada foi gravado nela). Não rodei
`docker compose down -v` no Compose da `renda-fixa-api`: o volume `renda-fixa-api_fixedincome-db-data` e os contêineres
`fixedincome-db` e `fixedincome-api` ficaram como estavam. A única stack derrubada com `down -v` foi a `rende-e2e`
(18080), pelo `npm run e2e:api`. O `git status --short` do fim é idêntico ao do início (111 entradas, antes deste arquivo)
e `git -C ../renda-fixa-api status --short` está vazio.

## Resumo

| Item | Resultado |
|---|---|
| Data | 10/12/2026 |
| Commit base | `0a6572c`. A árvore tinha alterações: o trabalho da fase está todo sem commit (111 entradas no `git status --short` antes deste arquivo; nada no índice) |
| Branch | `w4-titulos-e-aportes` |
| Ambiente | Windows 11, Node 26.13.1, `npm ci` a partir do `package-lock.json` (código 0), Docker (stack `rende-e2e` em 18080, subida e derrubada pelo `npm run e2e:api`) |
| Veredito | **APROVADA, com duas ressalvas** (ver "Veredito final"): um teste do Playwright intermitente e capturas visuais que faltam para alguns estados. Nenhuma das duas reprova um critério do ROADMAP |

## Antes e depois

| Medida | Linha de base (W3) | Medido agora |
|---|---|---|
| Testes Vitest | 555 | **690 em 60 arquivos**, 0 ignorados (`npm run test:coverage`) |
| Playwright `npm run test:e2e` (sem stack) | 215 | **270** (`chromium` + `firefox-componentes`). Primeira rodada: 269 passaram e 1 falhou (`carregamento-sem-pulo`, ver ressalva 1); segunda rodada: **270 passaram** (3,2 min) |
| Playwright `npm run e2e:api` (com stack) | 60 | **86 passaram** (1,4 min): `api-pronta` 1, `api-vazia` 8, `j01` 1, `api-dados` 1, `chromium-api` 68, `firefox` 2, `escritas` 5 |
| Bundle inicial, `build:budget` (gzip) | 96.863 B | **101.408 B** (`styles` 2.633 + `chunk` 58.156 + `main` 40.619), limite 250.000 B, 40,6%. Mais 4.545 B (+4,7%) |
| Bundle inicial, `ng build` | 85,96 kB comprimido (308,22 kB bruto) | **89,84 kB** comprimido (322,72 kB bruto): `chunk` 51,24 kB, `main` 36,31 kB, `styles` 2,29 kB |
| Chunk `investimentos-routes` | 37,54 kB bruto, 8,82 kB comprimido | **135,87 kB** bruto, **29,20 kB** comprimido (34.618 B em `gzip -9`) |
| Chunk `depositos-routes` | menos de 1 kB | **24,98 kB** bruto, **6,20 kB** comprimido (6.881 B em `gzip -9`) |
| Chunk `inicio-routes` | 24,55 kB bruto | 20,28 kB bruto, 4,94 kB comprimido (5.500 B em `gzip -9`) |
| Outros lazy | n/a | dois chunks compartilhados de 60,14 kB e 34,81 kB bruto, mais três de 17,27, 6,41 e 0,04 kB; `not-found-page` 1,11 kB; `cdi-e-inflacao`, `sobre` e `apresentacao` entre 359 e 392 B |
| Storybook | 70 entradas, 59 histórias | **80 entradas, 68 histórias** (15 títulos, com `Caixa de marcacao` e `Diálogo de confirmação`) |

A linha de base de 555 testes e 96.863 B é a que o orquestrador informou (a `VALIDACAO-W3.md` fecha em 517 testes e
96.708 B porque foi medida antes das correções do QA).

## Ordem do CI, rodada local depois de `npm ci`

| Passo | Comando | Saída | Resultado |
|---|---|---|---|
| Formatação | `npm run format:check` | `All matched files use Prettier code style!` | 0 |
| Lint | `npm run lint` | sem saída (`--max-warnings 0`) | 0 |
| Lint de estilos | `npm run lint:styles` | sem saída | 0 |
| Tipos | `npm run typecheck` | sem saída (4 `tsc`: app, spec, Storybook e e2e) | 0 |
| Contrato | `npm run api:types` e `npm run api:types:check` | `Tipos em dia: src/app/api/schema.ts corresponde ao snapshot openapi/renda-fixa-api.json.`; SHA-256 do `schema.ts` (`96809c98...`) e do snapshot (`fa2788ba...`) iguais antes e depois de regerar | 0 |
| Testes | `npm run test:coverage` | `Test Files 60 passed (60)`, `Tests 690 passed (690)`; instruções 98,89%, ramos 97,16%, funções 98,29%, linhas 99,2%; os limites por pasta de `vitest-base.config.mts` (80% nas quatro medidas) não acusaram violação | 0 |
| Build | `npm run build` | sem `warning` nem `error`; `Initial total 322.72 kB / 89.84 kB` | 0 |
| Orçamento | `npm run build:budget` | `Total 101.408 B`, `Orçamento do bundle inicial respeitado.` | 0 |
| Contraste | `npm run check:contrast` | `31 pares conferidos, todos dentro do mínimo.` | 0 |
| Externos | `npm run check:no-external` | `Sem requisição externa em 31 arquivos; .woff2 presente para as 3 famílias.` | 0 |
| Storybook | `npm run build-storybook` | `Storybook build completed successfully`; só o `DEP0205` do Node, emitido pela ferramenta | 0 |
| Ponta a ponta, sem stack | `npm run test:e2e` (stack derrubada, 18080 sem resposta) | 1ª rodada `1 failed, 269 passed (3.1m)`; 2ª rodada `270 passed (3.2m)` | ver ressalva 1 |
| Ponta a ponta, com stack | `npm run e2e:api` | `86 passed (1.4m)`; stack `rende-e2e` subida e derrubada com `down -v` (só ela) | 0 |

Sobre o contrato (passo 3): `git diff --exit-code src/app/api` **sai com 1** contra o `HEAD`, porque o contrato da F14
ainda não está commitado (`schema.ts` com 77 linhas novas, o snapshot com 140). O diff é só de adições: zero linhas
removidas em `openapi/` e `src/app/api/`, e as adições são os 409 e 429 das escritas (3 `409` e 4 `429` no snapshot).
Regerar o arquivo não muda nada (hash idêntico). Não pude comparar o snapshot com o Swagger de uma API viva: a 8080 não
é a API nesta máquina. A imagem do `e2e/compose.yml` está no SHA da F14 (abaixo) e o `e2e:api` passou contra ela.

Cobertura por pasta (`coverage-summary.json` gerado com `--coverage-reporters=json-summary`, soma de `covered/total`;
limite de 80% por pasta em `vitest-base.config.mts`, que saiu com código 0):

| Pasta | Instruções | Ramos | Funções | Linhas |
|---|---|---|---|---|
| `core` (total) | 99,3% (295/297) | 96,8% (214/221) | 100% (91/91) | 99,3% (271/273) |
| `core/assets` | 90,9% (10/11) | 75,0% (9/12) | 100% (4/4) | 87,5% (7/8) |
| `core/deposits` | 100% (12/12) | 100% (10/10) | 100% (2/2) | 100% (12/12) |
| `core/http` | 100% (78/78) | 100% (66/66) | 100% (16/16) | 100% (73/73) |
| `core/layout` | 98,8% (83/84) | 94,5% (52/55) | 100% (24/24) | 98,6% (71/72) |
| `core/portfolio` | 100% (105/105) | 98,7% (76/77) | 100% (41/41) | 100% (102/102) |
| `core/time` | 100% (7/7) | 100% (1/1) | 100% (4/4) | 100% (6/6) |
| `features/**/data` (total) | 99,2% (121/122) | 96,7% (118/122) | 100% (43/43) | 99,0% (104/105) |
| `features/depositos/data` | 94,4% (17/18) | 93,3% (14/15) | 100% (6/6) | 90,9% (10/11) |
| `features/investimentos/data` | 100% (104/104) | 97,2% (104/107) | 100% (37/37) | 100% (94/94) |
| `shared` (total) | 98,6% (479/486) | 97,5% (388/398) | 96,0% (97/101) | 99,2% (374/377) |
| `shared/format` | 96,2% (50/52) | 96,3% (52/54) | 100% (6/6) | 95,7% (44/46) |
| `shared/ui` | 98,9% (429/434) | 97,7% (336/344) | 95,8% (91/95) | 99,7% (330/331) |

Observação: `core/assets` isolada tem 75% de ramos (`asset.models.ts`, 50%); o limite do projeto é por glob (`core/**`), que
está em 96,8%. Não reprova.

Nenhum teste ignorado: busca por `.skip`, `.only`, `.todo`, `.fixme`, `xit`, `fit`, `xdescribe` e `fdescribe` em `src`,
`e2e`, `.storybook` e `scripts` só acha `skipTransition`/`skipCalls` (a API de view transition); os relatórios do Vitest
e do Playwright não têm `skipped`. O Vitest imprime `Not implemented: navigation to another Document` (aviso do jsdom,
sem teste falho).

Convenções conferidas por busca no código: nenhum `any` fora de `schema.ts`; nenhum import cruzado entre
`features/investimentos`, `features/depositos` e `features/inicio`; `new Date()` só em `core/time/today-in-sao-paulo.ts`
(D-07); nenhuma conta com dinheiro em `features`, `core/deposits`, `core/assets` e `shared/format` (o único `Number(`
é o expoente de `formatDecimalInput`, em texto); `package.json` e `package-lock.json` sem alteração em relação ao `HEAD`
(nenhuma dependência nova; sem Material nem PrimeNG).

## Critérios do ROADMAP e da spec

| Critério | Evidência | Resultado |
|---|---|---|
| CA-06 a CA-13 e CA-18 a CA-20 cobertos por testes | tabela "CA-xx" abaixo; Vitest 690 e Playwright 270 + 86 verdes | atendido |
| J-01 no Playwright, com `axe` sem violação | `e2e:api`: `ok 10 [j01] ... J-01 do zero ao primeiro investimento: cadastrar um CDB pelo teclado e conferir a Início (4.9s)`; o teste chama `expectNoViolations` (tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) no formulário preenchido e no Detalhe, pelo teclado, e confere o valor da Início contra `GET /api/portfolio/summary` | atendido |
| Pendência da W3: investimento escolhido vindo do Detalhe | T-234 em `investment-detail-page.spec.ts:339` (o link leva `?investimento=<id>`), T-226 em `deposit-create-page.spec.ts:99`, T-245 no Firefox (`cadastrar-e-registrar.spec.ts`, registro a partir do Detalhe: `ok 80 [firefox]`) | atendido |
| Pendência da W3: mensagem de sem resposta por operação | `core/http/write-error-message.ts` lido (texto por operação, `error.connection` primeiro, nenhum diz "salvo"); T-169 a T-175 em `api-error.spec.ts` e `write-error-message.spec.ts`; T-243 (`e2e/api/conflito-e-limite.spec.ts`, `route.abort()` no `POST /api/assets`) e T-260 (`e2e/escritas/falha-parcial.spec.ts:54`) passaram | atendido |
| F14: envio único | T-211 (`investment-create-page.spec.ts:327`); T-246 (`e2e/escritas/falha-parcial.spec.ts:81`, duplo clique com resposta atrasada: um único `POST /api/assets`) passou | atendido |
| F14: 409 | `writeErrorMessage` lido (texto de disputa, um de formulário e outro da exclusão); T-219 (`investment-edit-page.spec.ts:290`); T-241 (`e2e/api/conflito-e-limite.spec.ts`, `page.route` com o envelope) passou | atendido |
| F14: 429 | `writeErrorMessage` lido (sem contagem de segundos); T-233; T-242 (`e2e/api/conflito-e-limite.spec.ts:39`) passou | atendido |
| F14: RN-19 no campo da taxa | `investment-field-errors.ts` leva `Rate ` à taxa; T-206 (`investment-form.spec.ts:213`, `investment-create-page.spec.ts:100`); T-239 (`e2e/escritas/taxa-acima-do-teto.spec.ts`, 600% do CDI contra a API real) passou: `ok 83 [escritas] T-239 apresenta no campo da taxa a resposta real da API para 600% do CDI` | atendido |
| Contrato da F14 no snapshot | 3 `409` e 4 `429` em `openapi/renda-fixa-api.json`; `api:types:check`: `Tipos em dia`; diff só de adições. Sem Swagger vivo para comparar (ver acima) | atendido |
| SHA da F14 no `e2e/compose.yml` | `git diff`: `RENDE_API_TAG:-f79aaa58c3c2e2dd00a2cc90b4810627b2d18d36` na imagem e na `-migrator` (linhas 34 e 43), comentário "SHA do merge da F14 (renda-fixa-api, PR #23)", `RateLimiting__WritesPerMinute: '1000'`; `e2e:api` passou com essa imagem | atendido |
| Definição de pronto 1: teste antes do código | não verificável a posteriori; os 94 identificadores T-169 a T-262 aparecem nos testes (só o T-262 não é um teste: é a cadeia `api-vazia` → `j01` → `api-dados`, que o `e2e:api` percorreu verde) | sem evidência de ordem; cobertura dos T-xx conferida |
| Definição de pronto 2: build sem warning e dentro do orçamento | `ng build` sem `warning`; `build:budget` 101.408 B de 250.000 B | atendido |
| Definição de pronto 3: lint, tipos e testes verdes | tabela do CI acima | atendido |
| Definição de pronto 4: nenhum cálculo financeiro no front | buscas em "Convenções conferidas"; `parseMoney` e `formatDecimalInput` trabalham em texto | atendido |
| Definição de pronto 5: teclado e `axe` | J-01 pelo teclado; `e2e/api/axe-escritas.spec.ts` (T-244) e `e2e/api-vazia/listas-vazias.spec.ts` (T-261) verdes em 1280 e 390 px; `e2e/componentes/dialogo-de-confirmacao.spec.ts` e `checkbox.spec.ts` no Storybook | atendido |
| Definição de pronto 6: capturas em 1280 e 390 px | 17 arquivos em `docs/capturas/w4/` (lidos `investimentos-1280.png` e `dialogo-390.png`). Faltam capturas de alguns estados exigidos pela spec (ver ressalva 2). Não refiz a verificação visual nem o Lighthouse; o `axe` da etapa de ponta a ponta cobre esses estados | parcial |
| Definição de pronto 7: documentação | `git diff --stat HEAD -- docs`: `ARQUITETURA.md` (+56), `DESIGN.md` (+56), `ESPECIFICACAO.md` (+25), `ROADMAP.md` (+25); `ARQUITETURA.md` cita `core/assets`, `core/deposits`, `write-error-message.ts`, a F14 e o SHA | atendido |

As caixas do `ROADMAP.md` (CA-06 a CA-13 e CA-18 a CA-20; J-01) continuam sem marca: marcar é do orquestrador.

## CA-xx da fase e o teste que cobre cada um

Os testes da W4 citam o identificador T-xx da spec, não o CA-xx; o mapeamento abaixo é o da seção "Testes" da spec,
conferido por busca do T-xx nos arquivos de teste (todos os T-169 a T-261 aparecem em pelo menos um arquivo).

| CA | Testes (arquivo) | Resultado |
|---|---|---|
| CA-06 | T-207 (`investment-form.spec.ts:248`, `investment-create-page.spec.ts:149`); T-236 J-01 (`e2e/jornadas/do-zero-ao-primeiro-investimento.spec.ts`) | verde |
| CA-07 | T-209 e T-210 e T-257 (`investment-create-page.spec.ts:172, 198, 232, 255`); T-240 (`e2e/escritas/falha-parcial.spec.ts`, 400 real da API) | verde |
| CA-08 | T-204 e T-205 (`investment-form.spec.ts:71, 103`) | verde |
| CA-09 | T-206 (`investment-form.spec.ts:213`); T-208 (`investment-create-page.spec.ts:120`); T-216 (`investment-edit-page.spec.ts:178`); T-239 (`e2e/escritas/taxa-acima-do-teto.spec.ts`) | verde |
| CA-10 | T-213 (`investment-form.spec.ts:292`, `investment-edit-page.spec.ts:122`); T-237 (`e2e/api/investimentos.spec.ts`) | verde |
| CA-11 | T-217 e T-218 (`investment-edit-page.spec.ts:218, 260`); T-238 (`e2e/escritas/exclusao.spec.ts`, exclusão real e recusa real da API) | verde |
| CA-12 | T-203 (`investment-form.spec.ts:53`) | verde |
| CA-13 | T-195 e T-196 (`investments-page.spec.ts:193, 221`); T-237 | verde |
| CA-18 | T-221 e T-222 (`deposits-page.spec.ts:61, 88`) | verde |
| CA-19 | T-226, T-227 (`deposit-create-page.spec.ts:99, 118`); T-234 (`investment-detail-page.spec.ts:339`); T-245 (Firefox) | verde |
| CA-20 | T-229 e T-230 (`deposit-create-page.spec.ts:145, 180`) | verde |
| CA-24 (que a W4 reforça) | T-183 (`e2e/componentes/dialogo-de-confirmacao.spec.ts`); T-196; T-236; T-244 (`e2e/api/axe-escritas.spec.ts`) | verde |
| CA-26 (que a W4 reforça) | T-252 (`e2e/componentes/dialogo-de-confirmacao.spec.ts:40`, com `reducedMotion`) | verde |

## Ressalvas

1. **Teste do Playwright intermitente: `e2e/carregamento-sem-pulo.spec.ts` (`com a API lenta, o CLS fica perto de zero e o
   rodapé só aparece com a página pronta`).** Na primeira rodada do `npm run test:e2e` falhou o caso de Depósitos em
   390x900 (`o rodapé deveria ficar escondido durante o carregamento`, esperado `hidden`, recebido `visible`, linha 152).
   Rodando só esse arquivo: 3 rodadas, 1 falha (caso Meus investimentos, mesma asserção); depois `--repeat-each 15` em
   paralelo: 45 passaram; `--repeat-each 15 --workers 1`: 1 falha e 44 passaram. Na segunda rodada completa tudo passou
   (270). A taxa fica em torno de 2 a 3% por execução do arquivo. Causa provável (lida no código, não demonstrada
   com trace): `shell.scss` (linha 133) esconde o rodapé com `transition: visibility var(--duration-base)` (350 ms, que o
   `reducedMotion` não zera), e o teste lê `visibility` logo depois de ver o primeiro `aria-busy`; se isso cair nos
   350 ms do início do carregamento, o rodapé ainda está `visible`. O comportamento do produto está correto; o teste tem
   corrida. Como o CI roda com `retries: 0`, ele pode falhar um push por acaso. **Corrigir antes do commit**: esperar
   o rodapé ficar `hidden` com `expect.poll`/`toHaveCSS` em vez de ler uma vez.
2. **Capturas da verificação visual incompletas.** A spec pede captura em 1280 e 390 px de cada tela e estado. Em
   `docs/capturas/w4/` há: cadastro (1280 e 390), caixa do primeiro depósito (marcada, foco, zoom), edição, diálogo,
   Depósitos, lista de investimentos, registro com erro (1280 e 390) e `rf-choice` com erro. **Não há captura** da lista
   filtrada sem resultado, da lista vazia, do erro só do consolidado, do cadastro com erros de campo, do cadastro com
   "Inflação mais uma taxa", nem dos dois casos da falha parcial. Esses estados têm teste de componente e `axe`
   (T-199, T-196, T-197, T-209, T-257, T-244 em 1280 e 390 px), mas a conferência visual contra o canvas deles não está
   registrada. Também não rodei o Lighthouse (as notas citam 100 em quatro medições; não reproduzi).

Observações sem reprovação:

- `git diff --exit-code src/app/api` sai com 1 porque a F14 ainda não está no `HEAD`; vai a 0 depois do commit do
  snapshot e do `schema.ts`.
- O bundle inicial subiu 4.545 B (de 96.863 B para 101.408 B), dentro do limite de 250.000 B. O chunk
  `investimentos-routes` passou de 8,82 kB para 29,20 kB comprimidos (Signal Forms, `rf-confirm-dialog` do CDK e as
  quatro páginas de escrita).
- Os 5 testes de `escritas` gravam de verdade na stack `rende-e2e`; nada foi gravado na API do Matheus.

## Veredito final

**APROVADA.** Lint, estilos, tipos, formatação, contrato, 690 testes Vitest (acima dos 555 da linha de base, nenhum
ignorado), cobertura acima de 80% em `core`, `shared` e `features/**/data`, build sem aviso e dentro do orçamento,
Storybook, `test:e2e` (270 na segunda rodada) e `e2e:api` (86) estão verdes, e cada CA-06 a CA-13 e CA-18 a CA-20, o J-01
com `axe`, as pendências da W3 e as decisões da F14 têm teste que passou nesta verificação.

O que fica para fechar antes do commit (não reprova a fase, mas o item 1 pode derrubar o CI por acaso):

1. Tornar determinístico o teste `e2e/carregamento-sem-pulo.spec.ts` (esperar o rodapé `hidden` em vez de ler uma vez).
2. Capturar em 1280 e 390 px os estados que faltam (lista filtrada vazia, lista vazia, erro só do consolidado,
   cadastro com erros e com "Inflação mais uma taxa", falha parcial nos dois casos) e conferi-los contra o canvas.
3. Marcar as caixas da W4 no `ROADMAP.md` (CA-06 a CA-13 e CA-18 a CA-20; J-01) e apagar
   `.claude/codex/relatorio-w4-notas.md` no fechamento, como as notas pedem.

## Resolução das ressalvas (registrada pelo orquestrador, depois da verificação)

1. **Teste intermitente: resolvido.** `e2e/carregamento-sem-pulo.spec.ts` passou a esperar o rodapé com
   `expect.poll(...).toBe('hidden')` durante o carregamento e `expect.poll(...).toBe('visible')` depois da página pronta,
   em vez de ler `visibility` uma vez. `--repeat-each 30`: 90 passaram, nenhuma falha.
2. **Capturas: resolvido.** Feitas com o build de produção servido na 4208 contra a stack `rende-e2e` (nada gravado na
   API do Matheus). Os estados de erro foram forçados com `page.route`: 500 em `/api/Portfolio/summary`; o POST de
   `/api/Positions` com a data trocada para fora da vigência (400 real da API) ou abortado (sem resposta). Arquivos novos
   em `docs/capturas/w4/`, todos em 1280 e 390 px:
   - `investimentos-vazia`, `depositos-vazia`: lista sem nenhum investimento;
   - `investimentos-filtro-vazio`: filtro "Sem Imposto de Renda" sem resultado, com "Limpar filtros";
   - `investimentos-erro-consolidado`: aviso com "Tentar de novo"; a lista continua, sem a coluna "Você colocou";
   - `cadastrar-erros`: envio vazio, erro em cada campo e foco no primeiro;
   - `cadastrar-inflacao`: "Inflação mais uma taxa" marcada, campo "Taxa acima da inflação" com a dica do extrato;
   - `falha-parcial-400`, `falha-parcial-sem-resposta`: "Investimento salvo" com o aviso e os dois links.

   O canvas não tem artboard próprio para esses estados. A comparação foi com `Vazio` (ícone, título e botão
   principal), `Estados` (aviso de erro com "Tentar de novo") e `NovoInvestimento`, e com os textos do `DESIGN.md` §8,
   que prevalece. Console: só os erros de rede provocados de propósito (500, 400 e conexão recusada). Nos 390 px de
   página inteira, a captura com `fullPage` desenhava o link "Pular para o conteúdo" e o menu inferior (ambos fixos) no
   meio da página. Era efeito da captura, não da tela: o foco estava no rádio escolhido e o link seguia fora da tela. As
   capturas foram refeitas com a janela na altura da página.

   Observação para o QA: no 400 da falha parcial, o texto da causa vem pronto da API e cita o campo em inglês
   ("ApplicationDate deve estar entre a emissão e o vencimento do título"). O front só repassa a mensagem (D-01).

## Reverificação depois das correções do QA (10/12/2026)

Verificador independente. Commit `0a6572c` (branch `w4-titulos-e-aportes`), com a árvore **alterada**: 118 linhas em
`git status --short` (a W4 e as correções do QA ainda não foram commitadas). Hora local da rodada: 17:5x (-03:00).
Antes do `test:e2e` confirmei que nada respondia em `localhost:18080` (`curl` devolveu 000) e que só os contêineres
`fixedincome-db` e `fixedincome-api` do Compose da API estavam de pé; esses dois não foram tocados. Nesta rodada não
rodei `docker compose` em `../renda-fixa-api`. Só a stack `rende-e2e` foi criada e derrubada com `down -v`, e no fim ela
não existe mais.

### Comandos

| Comando | Evidência | Resultado |
| --- | --- | --- |
| `npm run lint` | saída vazia depois de `eslint . --max-warnings 0`, exit 0 | OK |
| `npm run lint:styles` | exit 0, sem mensagem | OK |
| `npm run typecheck` | os quatro `tsc --noEmit` (app, spec, storybook, e2e), exit 0 | OK |
| `npm run format:check` | "All matched files use Prettier code style!" | OK |
| `npm run api:types:check` | "Tipos em dia: src/app/api/schema.ts corresponde ao snapshot" | OK |
| `git diff --exit-code src/app/api` | sai com 1 (77 linhas em `schema.ts`, ainda não commitadas); o `api:types:check` acima é a prova de que `schema.ts` bate com o snapshot | Igual à verificação anterior |
| `npm run test:coverage` | `Test Files 60 passed (60)`, `Tests 704 passed (704)`; `grep` por `.skip`, `.todo`, `.only`, `xit`, `fit` em `src` e `e2e`: nada | OK (704 contra 690 antes) |
| Cobertura | `All files 98.9 / 97.21 / 98.3 / 99.21` (linhas, ramos, funções, instruções); nenhuma pasta abaixo de 80% (o menor é `core/assets`, ramos 75%, com um único arquivo de 6 linhas, e linhas 90,9%) | OK |
| `npm run build` | exit 0, nenhuma linha com "warning"; inicial 322,86 kB brutos, 89,86 kB estimados de transferência (`main` 36,29 kB, chunk 51,24 kB, estilos 2,34 kB); `investimentos-routes` 29,56 kB | OK |
| `npm run build:budget` | "Total 101.433 B. Limite (RNF-01): 250.000 B. Orçamento do bundle inicial respeitado." (eram 101.408 B na primeira verificação: +25 B) | OK |
| `npm run build-storybook` | "Storybook build completed successfully", exit 0 | OK |
| `npm run test:e2e` (stack derrubada) | `289 passed (3.6m)`, nenhum `skipped`, `flaky` ou falha | OK |
| `npm run e2e:api` | **1 falhou e 76 não rodaram** (J-01, detalhe abaixo); 9 passaram antes dela. Rodado de novo duas vezes, mesmo resultado | **Falhou** |
| `e2e:api` por etapas (ver abaixo) | 9 + 1 + 70 + 5 = 85 passaram; com a J-01, que falhou, são os 86 | Ver abaixo |

### `e2e:api`: a J-01 falha por causa do horário, e não por causa das correções

`npm run e2e:api` parou no teste `J-01 do zero ao primeiro investimento` (projeto `j01`, `e2e/jornadas/do-zero-ao-primeiro-investimento.spec.ts:90`).
Pela configuração de dependências do Playwright, a falha dele impede `api-dados`, `chromium-api`, `firefox` e `escritas`
(76 testes) de rodar.

- A falha: `getByText('valores de 10/12/2026', { exact: true })` não existe. O `error-context.md` mostra na tela
  "valores de hoje, 10/12/2026". Tudo antes da linha 90 passou: cadastro pelo teclado com o primeiro depósito, o Detalhe
  com o aviso, a volta à Início, o total igual ao da API e o `axe` sem violação. O que falha é só a frase da data.
- Causa: o teste monta o texto com `summary.referenceDate`, a data padrão da API (a do último CDI importado). Quando essa
  data é igual ao "hoje" do navegador, o app mostra "valores de hoje, dd/mm/aaaa" (`core/portfolio/reference-date-texts.ts`,
  a regra da W3, sem alteração nesta rodada), e não "valores de dd/mm/aaaa". Nesta rodada o CDI de 10/12/2026 já estava
  importado, então as duas datas coincidiram. Na primeira verificação o teste passou, o que indica que a data padrão ainda era anterior a "hoje"
  (inferência minha: não tenho a data da API daquela rodada). O produto está certo; o teste depende da hora em que roda.
- Isso **derruba o CI de qualquer dia** em que o CDI do dia já tenha sido importado quando o teste rodar, e a J-01 é
  critério da W4. **Corrigir antes do commit**: o teste deve esperar `valores de hoje, <data>` quando a data da API for
  a de hoje (ou comparar o texto de `referenceDateTexts`, ou fixar a data com `?data=`).
- Como não pude corrigir o código, completei a verificação com a mesma stack `rende-e2e` subida do zero e os projetos
  rodados em ordem e com `--no-deps`, sem a J-01 (o filtro `--grep-invert` não vale para um projeto que é dependência):
  `api-pronta` + `api-vazia` 9 passaram, `api-dados` 1 passou, `chromium-api` + `firefox` 70 passaram, `escritas` 5
  passaram. Total 85. Foi uma rodada manual, **não** é o comando do CI, e a J-01 fica sem prova verde nesta rodada
  (a prova verde que existe é a da primeira verificação).

### Mapa dos bugs corrigidos e o teste que prova cada um

Todos estão entre os 704 de unidade e os 289 do `test:e2e`, que passaram. Os de `e2e/qa-w4.spec.ts` rodam no projeto
`chromium` (linhas "ok 219 a 235" da saída).

| Bug | Teste | Resultado |
| --- | --- | --- |
| QA-W4-01 (Alta): campo da taxa com largura 0 a 200% | `e2e/qa-w4.spec.ts`, "QA-W4-01: a taxa com prefixo e sufixo, com a fonte do navegador em 200%": `cadastro com Inflação mais uma taxa em 360 px e em 390 px mantém o campo da taxa com largura útil e sem rolagem horizontal`; `edição de um título Ipca em 360 px e em 390 px mantém o campo da taxa…`. Correção: `flex-wrap: wrap` na moldura do `rf-field` (`rf-field.scss`) | 4 passaram |
| QA-W4-02: foco cai para `<body>` na edição | e2e `na edição o foco permanece no h1 depois que o investimento carrega`; mais `em Cadastrar investimento`, `em Registrar depósito`, `em Depósitos` e `em Meus investimentos o foco continua no h1 depois que a leitura termina`. Unidade, `investment-edit-page.spec.ts`: `QA-W4-02 mantém o foco no h1 quando o investimento termina de carregar` e `QA-W4-02 não leva o foco ao h1 quando ele não estava focado antes do carregamento` | 5 e2e + 2 unidade passaram |
| QA-W4-03: F5 e Voltar na falha parcial mostravam o cadastro vazio | Só unidade, `investment-create-page.spec.ts`: `QA-W4-03 troca a URL da falha parcial (400) pelo Detalhe do título salvo, sem navegar`; `… sem resposta …`; `QA-W4-03 no 404 do depósito troca a URL por Meus investimentos…`; `QA-W4-03 mantém a URL do cadastro enquanto não há falha parcial`. Correção: `location.replaceState` em `showPartialFailure` | 4 passaram. **Sem e2e com F5 de verdade** (`e2e/escritas/falha-parcial.spec.ts` não confere a URL nem recarrega) |
| QA-W4-04: diálogo de exclusão com nome longo | e2e `diálogo de exclusão com nome sem espaço quebra o texto e mantém os botões dentro da tela a 390 px` e `a 360 px`; `com a fonte em 200% e 360 x 740 px, o diálogo rola e o botão de excluir fica alcançável`. Também a história do `rf-confirm-dialog` com o nome de 120 caracteres | 3 passaram |
| QA-W4-06: valores longos no cartão a 200% | e2e `lista de depósitos com valor de 10 dígitos não gera rolagem horizontal a 360 px e fonte a 200%` e `lista de investimentos com valor de 16 dígitos…`. Correção em `rf-table.scss`. Os testes `tabela-fonte-grande` (QA-W3-04) também passaram | 2 passaram |
| QA-W4-07: h1 quebrando no meio da palavra | e2e `o h1 "Cadastrar investimento"`, `"Meus investimentos"` e `"Registrar depósito" quebra só entre palavras`. Correção: `--font-size-h1-fit` | 3 passaram |
| QA-W4-08: erro da RN-06 no campo que mudou | Unidade, `investment-field-errors.spec.ts`: cinco testes `QA-W4-08` (emissão, vencimento, os dois, nenhum difere, outras mensagens); `investment-edit-page.spec.ts`: `QA-W4-08 mostra o erro da RN-06 no campo da emissão quando só a emissão mudou`, `… no campo do vencimento …`, `… nos dois campos … com o foco na emissão` | 8 passaram |

Contagem: os 14 testes novos de unidade (2 do QA-W4-02, 4 do QA-W4-03 e 8 do QA-W4-08) explicam o salto de 690 para
704. Os 17 e2e de `qa-w4.spec.ts` (4 + 5 + 3 + 2 + 3) estão entre os 289 do `test:e2e`.

### Regressão: CA-06 a CA-13, CA-18 a CA-20 e J-01

- As correções tocam `rf-field.scss`, `rf-table.scss`, `rf-confirm-dialog.scss`, `_primitives.scss` (token do h1),
  `investment-edit-page.ts`, `investment-create-page.ts` e `investment-field-errors.ts`. Li o código de cada uma. Nenhuma
  muda regra, texto de contrato ou chamada à API; mudam layout, foco, URL do histórico e o campo que recebe o erro da RN-06.
- Os mesmos testes que cobrem cada CA na primeira verificação (tabela "CA-xx da fase") continuam entre os 704 de unidade
  e os 289 de `test:e2e`, e passaram. Os 76 testes do `e2e:api` que não rodaram no comando oficial (CA com a API real,
  `axe` das telas de escrita, `escritas`) passaram na rodada por etapas. Nada regrediu nos CA-06 a CA-13 e CA-18 a CA-20.
- J-01: o fluxo e o `axe` passaram até a conferência da data; essa parte é a que falha, pelo motivo acima.

### ROADMAP

- Os critérios da W4 estão marcados (`[x]`): "CA-06 a CA-13 e CA-18 a CA-20 cobertos por testes (704 testes Vitest)" e
  "J-01 no Playwright, com `axe` sem violação", com a evidência apontando para `VALIDACAO-W4.md` e `QA-W4.md`.
- QA-W4-05 e R-01 a R-10 estão em "Pendências herdadas da W4". O R-08 diz que o 429 real e o `Retry-After` não foram
  testados. OK.
- Detalhe: o ROADMAP cita "inicial 89,91 kB comprimidos" e a saída do build desta rodada diz 89,86 kB (o orçamento
  conta 101.433 B). A diferença é de 50 B entre duas medidas; não muda nada.
- O critério "J-01 ... com `axe` sem violação" está marcado, mas a J-01 falhou nesta rodada (ver acima).

### Observações

- O QA-W4-03 só tem teste de unidade. Não há e2e com F5 e Voltar na falha parcial; o comportamento depende de
  `Location.replaceState` no navegador real. Vale um e2e.
- Nada foi corrigido nem adicionado fora deste arquivo. Nenhum `git add` nem commit. `test-results/` (gerado pelo
  Playwright, ignorado pelo git) foi apagado.

### Veredito da reverificação

**REPROVADA** nesta rodada, por um único motivo: `npm run e2e:api` não passa, porque o teste J-01 depende da hora do dia
(`e2e/jornadas/do-zero-ao-primeiro-investimento.spec.ts:89-90`). Todo o resto está verde: lint, estilos, tipos, formatação,
704 testes de unidade (nenhum ignorado), cobertura acima de 80%, build sem aviso e dentro do orçamento (101.433 B de 250.000 B),
Storybook, `test:e2e` com 289, e os outros 85 testes do `e2e:api` rodados por etapas na stack `rende-e2e`. Os sete bugs
do QA têm teste que passou, e nenhum CA regrediu.

Para virar APROVADA: tornar o texto da data da J-01 independente de quando o CDI do dia é importado, e rodar
`npm run e2e:api` inteiro (86 testes) uma vez. Opcional, mas recomendado: um e2e do QA-W4-03 com F5.

## Resolução da reprovação (registrada pelo orquestrador, 10/12/2026)

- **J-01 independente da hora.** `e2e/jornadas/do-zero-ao-primeiro-investimento.spec.ts` agora calcula o texto da
  data com a mesma regra do app. Quando a data usada pela API é o "hoje" de São Paulo (`today-in-sao-paulo.ts`), espera
  "valores de hoje, dd/mm/aaaa"; senão, "valores de dd/mm/aaaa". O produto não mudou.
- **`npm run e2e:api` inteiro: 86 passaram (1,7 min)**, com a J-01, num dia em que o CDI de hoje já estava
  importado, o caso que falhava. A stack `rende-e2e` subiu e caiu pelo próprio comando. A API principal não foi tocada.
- **E2E do QA-W4-03 com F5 real**, como recomendado. Em `e2e/qa-w4.spec.ts`, `recarregar a falha parcial abre o
  Detalhe do título salvo e Voltar vai à lista, sem cadastrar de novo`, com a API simulada por `page.route`: depois do
  400 do depósito, F5 abre `/investimentos/<id>`, Voltar vai a `/investimentos` e o POST do título acontece uma vez
  só. `npx playwright test e2e/qa-w4.spec.ts --project=chromium`: 18 passaram. O teste veio depois da correção
  (regressão). O defeito tinha sido reproduzido pelo QA e conferido à mão antes da correção.

**Veredito: APROVADA.** O único motivo da reprovação foi resolvido, e nenhum código de produção mudou desde a
reverificação.
