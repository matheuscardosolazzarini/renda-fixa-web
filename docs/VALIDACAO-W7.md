# Validação da W7 — Adoção da F16 da API

Verificação independente, feita pelo `verificador-de-fase`, de 22/12/2026 às 23h54 a 23/12/2026 à 0h16.

Commit base `c806b41`, branch `w7-adocao-f16`, árvore com alterações (todo o trabalho da W7 está sem commit). Windows 11,
Docker Desktop, Node 26.13.1, npm 11.20.0.

## Veredito: APROVADA

Os seis critérios do ROADMAP têm evidência. Tudo passou na primeira rodada, sem falha por tempo e sem teste ignorado. Ficam
fora deste veredito:

1. **CI remoto:** o critério 1 foi provado nesta máquina. O PR e a release no runner Linux do GitHub ainda não rodaram.
2. **QA exploratório:** o roteiro (`QA-W7-ROTEIRO.md`) está escrito e não executado. Nenhum critério depende dele, mas o
   fechamento da fase depende.
3. **Antes de marcar os seis critérios no `ROADMAP.md`:** escrever `1227 testes Vitest` na mesma linha da evidência da
   seção W7 (spec, P5). Hoje a seção não tem essa linha. Numa cópia do `ROADMAP.md` com a W7 toda marcada, o gerador dos
   números falha sem ela ("Não achei os testes do front") e devolve `"webTests":1227` com ela.

## Reverificação final (23/12/2026, depois do QA)

Feita pelo orquestrador no código final, depois das correções QA-W7-08 e 09, com a `rende-web:w7` reconstruída. Tudo
passou na primeira rodada. Os itens 2 e 3 acima estão resolvidos: o QA foi executado (`QA-W7.md`, 34 de 35 cenários; o R19
passa depois das correções), e a evidência está no `ROADMAP.md`. O item 1, o CI remoto, continua em aberto até o PR.

| Comando | Resultado |
|---|---|
| Prettier, ESLint, Stylelint e tipos | ok |
| `npm run test:scripts` | 70 passaram |
| Vitest inteiro | **1229 testes** em 80 arquivos |
| `npm run build` e orçamento | sem aviso; **102.973 B** (limite 250.000) |
| `api:types:check`, `check:contrast`, `check:no-external` | ok |
| `npm run test:e2e` | **399 passaram**, 364 s |
| `npm run e2e:api` | **163 passaram**, 294 s |
| `npm run smoke -- --http` | 20/20 e 3/3, T-318 ok, 44 s |
| `npm run smoke` | 20/20, 13/13 e 3/3, T-318 ok, 75 s |

- **QA-W7-08 e 09 no navegador, com a API real:** ver `QA-W7.md`. Capturas
  `docs/capturas/w7-qa0{8,9}-corrigido-{1280,390}.png`, sem rolagem horizontal. No console, só o 404 provocado.
- **Lighthouse do aviso novo da exclusão** (estado da tela, computador e celular): acessibilidade 100.
- **Não repetidos** depois das duas correções: cobertura, Storybook, `actionlint` e `zizmor`. Nenhum componente de
  `shared/ui` nem workflow mudou.

O resto deste documento é a verificação independente, de antes do QA.

## Comandos

| Comando | Saída | Tempo | Resultado |
|---|---|---|---|
| `npm ci --ignore-scripts` (cópia do `package.json` e do lock) | 1049 pacotes; 20 vulnerabilidades no `npm audit` (18 na W6; o lock não mudou) | 91 s | ok |
| `npm run numbers` | API 1677 testes, front 1164 (ainda o da W6), 14 componentes | 1 s | ok |
| `npm run format:check` | `All matched files use Prettier code style!` | 16 s | ok |
| `npm run lint` | `eslint . --max-warnings 0`, sem aviso | 59 s | ok |
| `npm run lint:styles` | sem saída | 14 s | ok |
| `npm run typecheck` (os quatro `tsconfig`) | sem erro | 30 s | ok |
| `npm run api:types:check` | `Tipos em dia` | 5 s | ok |
| `node scripts/api-sha.mjs` | `d29710ba5109ecf4ce47625f04b774f020515a29` | 1 s | ok |
| `npm run test:scripts` | **70 passaram**, 0 falhas, 0 ignorados | 3 s | ok |
| `npm run check:contrast` | 31 pares dentro do mínimo | 2 s | ok |
| `actionlint` 1.7.12 (imagem com digest, `--network none`) | `Found 0 errors in 3 files` | 7 s | ok |
| `zizmor` 1.33.1 (imagem com digest, `--offline .github`) | `No findings to report` (1 ignorado) | 8 s | ok |
| `npm run test:coverage` | **1227 testes** em 80 arquivos, 0 ignorados (1164 na linha de base) | 133 s | ok |
| `npm run build` | sem warning; inicial 334,29 kB (90,25 kB comprimido) | 16 s | ok |
| `npm run build:budget` | **102.971 B** gzip (linha de base 102.918; limite 250.000) | 1 s | ok |
| `npm run check:no-external` | sem requisição externa em 36 arquivos | 1 s | ok |
| `npm run build-storybook` | `completed successfully`; só o `DEP0205` do Node, já visto na W5 e na W6 | 58 s | ok |
| `npm run test:e2e` | **399 passaram** (os mesmos 399 da W6) | 415 s | ok |
| `npm run e2e:api` | **163 passaram** (160 na W6) | 237 s | ok |
| `npm run smoke -- --http` (`rende-web:w7`) | 20/20 e 3/3, T-318 ok | 45 s | ok |
| `npm run smoke` (`rende-web:w7`) | 20/20, 13/13 (J-01, J-02, J-03) e 3/3, T-318 ok | 75 s | ok |

Cobertura total (instruções / ramos / funções / linhas): 98,99 / 97,00 / 98,99 / 99,13. O limite de 80% por pasta (`core`,
`shared`, `features/**/data`) está no `vitest-base.config.mts`, e o comando saiu com 0.

`npm ci` não rodou na pasta do projeto, porque os MCPs usam o `node_modules` dela. Em vez de `npm run api:types` e
`git diff --exit-code src/app/api`, usei o `api:types:check`, que não grava: o `schema.ts` difere do `HEAD` de propósito.

### Contrato e imagem

- Snapshot contra o `HEAD`: **11 diferenças, todas o campo `fields`** acrescentado (lista de texto, `nullable`, `readOnly`).
  Nada mudou nem saiu. No `schema.ts`, 11 linhas novas, todas `fields?: string[] | null`.
- Subi a imagem `renda-fixa-api:d29710b...` num contêiner avulso (`w7-verif-swagger`, `127.0.0.1:18081`, removido no fim) e
  comparei o `swagger.json` dela com `openapi/renda-fixa-api.json`: **0 diferenças**. O rótulo de revisão da imagem é
  `d29710b...`.
- A `rende-web:w7` foi construída antes desta verificação. Comparei os 21 arquivos de texto dela com o meu `npm run build`,
  ignorando os hashes dos nomes e a data dos números: todos têm par. Ela traz o código atual.

### Cotações: pedidos ao serviço `sgs`

| Rodada | Pedidos | Séries 12 e 433 |
|---|---|---|
| `e2e:api` | 2, desde 01/01/2020 | sim, as duas com 200 |
| `smoke -- --http` | 4 | sim; o quarto, IPCA só de dezembro depois de recriar a API, é 404 (o mês ainda não saiu) |
| `smoke` | 4 | idem |

Na stack `rende-e2e` no ar: `Sgs__BaseUrl=http://sgs:8080/`, `extra_hosts` `api.bcb.gov.br:127.0.0.1`, log da API chamando
só `http://sgs:8080/` e "Importação de cotações concluída: 1750 de CDI, 69 de CDI descartadas e 83 de IPCA".

### Buscas

- **Decisão pelo texto da mensagem em `src/app`:** nenhuma. Os usos de `.message` só exibem ou repassam o texto; a
  `CONNECTION_ERROR_MESSAGE` só monta o erro; o cartão decide por `status` e `fields`; os campos, por `formFieldsForError` e
  `editErrorFields`. A única comparação com `message` é a de tipo e texto vazio no `api-error.ts`.
- **`index-import`:** nenhuma referência em código, teste, workflow, Compose ou README. Só a narrativa no `ROADMAP.md` e na
  `SPEC-W7-EXECUCAO.md`. `scripts/index-import.mjs` e o teste saíram.
- **`docker-compose.yml`:** sem serviço `sgs`, `Sgs__BaseUrl`, `extra_hosts` ou `bcb`. `docker compose config --services`:
  `db`, `migrator`, `api`, `web`. A única citação é o comentário que aponta o `e2e/compose.sgs.yml`.
- **`field-errors`:** nenhuma referência; as duas tabelas de prefixos saíram.

## Critérios do ROADMAP

| Critério | Evidência | Resultado |
|---|---|---|
| Nenhum teste do PR ou da release depende do Banco Central; `e2e:api`, `smoke` e `smoke -- --http` passam com o servidor falso, e o `index-import` sai | As três rodadas verdes, com o `api.bcb.gov.br` bloqueado e os pedidos das séries 12 e 433 no `sgs`; T-323 a T-326 em `test:scripts`; T-327 no `api-pronta`; busca por `index-import` | **APROVADO**. A prova no runner do GitHub depende do CI remoto (PR e release) |
| O `docker compose up` de quem usa continua com o Banco Central real | T-326; `docker compose -f docker-compose.yml config` sem `sgs`; subida real no projeto `rende-w7` (evidência do orquestrador, conferida abaixo) | **APROVADO** |
| Os dois Composes usam a API no SHA `d29710b`, e o snapshot e os tipos são os dessa imagem | `api-sha.mjs`; `api:types:check`; diff só de `fields`; snapshot igual ao `swagger.json` da imagem | **APROVADO** |
| O erro 400 vai para os campos de `fields`, inclusive os da RN-06; nada decide pelo texto; sem data alterada, aviso no topo | T-328 a T-332 (Vitest), T-239 e T-334 (`e2e:api`); busca acima | **APROVADO** |
| O cartão "No vencimento" não pede para escolher uma data em nenhum erro | T-333 (400 com `referenceDate`, 400 sem campo, 404, 500, sem conexão) e T-335 (API real, vencimento em 2052, sem "Escolha" nem "Tentar de novo"); o template não recebe a mensagem da API | **APROVADO** |
| J-01 a J-03 e os testes de escrita passam contra a API nova, com as mensagens da RN-21 | `e2e:api` 163/163, com J-01 a J-03, Firefox e T-238, T-239, T-240, T-246, T-260, T-334, T-335; J-01 a J-03 também no `smoke` | **APROVADO** |

### "Também" da spec

| Item | Evidência | Resultado |
|---|---|---|
| Lint, Stylelint, tipos, `test:e2e` e cobertura sem regressão | Tabela de comandos | atendido |
| Bundle dentro de 250.000 B | 102.971 B | atendido |
| `actionlint` e `zizmor` limpos nos workflows alterados | Tabela de comandos | atendido |
| Lighthouse de acessibilidade 100 no Detalhe | Evidência do orquestrador; não repeti. O `axe` do T-335 passou em 1280 e 390 px | atendido, citado |
| Documentos do P5 | Diffs de `ARQUITETURA` (D-03, D-05, D-06, D-13, D-16), `ESPECIFICACAO` (contrato, L-04, L-06, L-07, CA-05, CA-14, UI-05, UI-11), `DESIGN` (seção 8), `README` e `ROADMAP` (K10, pendências) | atendido, menos a linha de evidência da W7 no `ROADMAP` (item 3 do veredito) |

## Testes da spec

| Teste | Onde | Resultado |
|---|---|---|
| T-323 a T-325 | `scripts/sgs.test.mjs` | passaram |
| T-326 | `scripts/compose-sgs.test.mjs` | passou |
| T-327 | `e2e/api-pronta`; log do `sgs` nos três scripts | passou |
| T-328 | `core/http/api-error.spec.ts` | passou |
| T-329 | `core/http/form-fields.spec.ts` | passou |
| T-330 | `investment-create-page.spec.ts` | passou |
| T-331 | `investment-edit-page.spec.ts`, `edit-error-fields.spec.ts` | passou |
| T-332 | `deposit-create-page.spec.ts` | passou |
| T-333 | `investment-detail-page.spec.ts` | passou |
| T-334 | `e2e/escritas/datas-com-deposito.spec.ts` | passou |
| T-335 | `e2e/escritas/vencimento-fora-do-periodo.spec.ts` | passou |
| T-336 | `e2e/api/cdi-e-inflacao.spec.ts` | passou |
| T-306, T-277 | `e2e/api` | passaram; o `skip` condicional do T-306 não disparou |
| T-313, T-314 | `e2e/imagem/proxy.spec.ts` | passaram (nos dois smokes) |
| T-238 a T-240 | `e2e/escritas` | passaram |
| J-01 a J-03 | `e2e/jornadas` | passaram (`e2e:api` e `smoke`) |

## Critérios de aceite cobertos

| CA | O que exige | Testes |
|---|---|---|
| CA-05 | 400 de leitura mostra a mensagem e "Tentar de novo"; exceção no cartão | T-145, T-333 |
| CA-07 | investimento salvo e depósito recusado | T-240, T-260 |
| CA-09 | mensagem do 400 no formulário | T-239, T-330, T-331 |
| CA-11 | exclusão com depósitos recusada | T-238 |
| CA-14 | valores de hoje e do vencimento; erro só do vencimento | T-140 a T-143, T-333, T-335 |
| CA-20 | RN-05 no formulário | T-229, T-332 |
| CA-21, CA-25 | mesmos valores da API, em pt-BR | J-03 |
| CA-22 | até que data o acumulado vale | J-03, T-306 |
| CA-23 | período sem cotações mostra o estado vazio | T-306, T-336 |
| CA-24 | teclado, foco visível e `axe` | J-01 a J-03 no Chromium pelo teclado; `axe` no T-335 |

## Bugs corrigidos na fase

Registrados em `QA-W7.md` (QA-W7-01 a 07). Os testes deles estão nas rodadas acima, todas verdes. Não repeti as provas
manuais descritas lá (a do prazo de 300 ms no QA-W7-01 e a da API falsa sem meses no QA-W7-07).

## Verificação visual e subida real (evidência do orquestrador)

- **Capturas:** `docs/capturas/w7-detalhe-{fora-do-periodo,falhou,com-valor}-{1280,390}.png`, seis arquivos presentes. Abri
  três: os textos dos dois estados do cartão são os da spec.
- **Lighthouse:** acessibilidade 100 em "fora do período" (computador e celular) e em "falhou" (computador); boas práticas
  96 em "fora do período", só pelo registro do 400 no console. Sem rolagem horizontal. Não repeti.
- **Refeito no código final (23/12/2026, 0h30, depois das correções QA-W7-04 a 07):** as quatro capturas dos dois erros e o
  Lighthouse, com o mesmo resultado (acessibilidade 100 em "fora do período", computador e celular, e em "falhou"). As duas
  de "com valor" são das 23h21; esse estado não mudou.
- **"Tentar de novo" no navegador:** com a segunda resposta atrasada, o cartão mostra "Carregando o valor no vencimento", sem
  alerta nem botão. Na segunda falha, o `role="alert"` é um elemento novo, e o foco fica no título.
- **Comparação com o canvas** (`project/Detalhe.dc.html`, lido em 23/12/2026): o cartão fica no mesmo lugar do artboard, ao
  lado do "resgatar hoje", com a mesma borda e sem fundo próprio. O valor menor, o título "No vencimento" e o gráfico em
  seção própria são diferenças anteriores à W7, das fases em que foram decididas. Os dois avisos de erro não existem no
  canvas e seguem o `DESIGN.md`, seção 8.
- **`docker-compose.yml` sozinho:** projeto `rende-w7`, porta 18091. Conferi por leitura o `docker logs rende-w7-api-1`:
  pedidos a `https://api.bcb.gov.br` nas séries 12 e 433 e "Importação de cotações concluída: 1749 de CDI, 0 de CDI
  descartadas e 83 de IPCA". O contêiner não tem `extra_hosts` nem `Sgs`.

## Sem prova

- O `ci.yml`, o `release.yml` e o `e2e-latest.yml` no runner do GitHub.
- O `e2e-latest.yml` contra a `latest` publicada da API.
- Leitor de tela real (QA-W7-04 e 05).
- O QA exploratório.

## Ambiente ao final

As stacks `rende-e2e` e `rende-smoke` foram derrubadas pelos scripts, e o `w7-verif-swagger` foi removido. A lista de
contêineres (id, estado e início) e a de volumes são iguais às do começo: `rende`, `renda-fixa-api` e `rende-w7` sem
alteração. A `rende-w7` segue no ar e a `rende-web:w7` segue na máquina; o passo final da spec,
`docker compose -p rende-w7 down -v`, está pendente e não é meu. `../renda-fixa-api` sem alteração (`5e97c0a`, limpa). Sem
`git add`, commit, push ou stash. Os hashes dos 92 arquivos alterados ou novos são os mesmos do começo; no repositório, só
este arquivo foi criado.
