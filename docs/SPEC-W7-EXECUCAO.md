# Spec de execução — W7 Adoção da F16 da API

Status: aprovada

Aprovada pelo Matheus em 22/12/2026, com as quatro decisões como recomendado. No QA exploratório, o roteiro segue com o
recomendado, sem espera. Os bugs achados são corrigidos sem parar (decisão dele no mesmo dia), e cada um fica registrado em
`docs/QA-W7.md` com o que era, a causa, a correção e o teste que o cobre.

Revisada em 22/12/2026 pelo `revisor-arquitetura` (reprovada na primeira leitura, com 3
bloqueantes; aprovada na segunda, sem bloqueante nem importante) e pelo `revisor-ux`
(aprovada com ressalvas). O que entrou e o que ficou de fora está em "Revisão da spec", no fim.

## Contexto

A F16 da API (PR #25) está na `main` da API em `d29710ba5109ecf4ce47625f04b774f020515a29`, o merge do PR #26, que só mudou
instruções e documentos depois dela. A F16 faz três coisas que o front espera:
reescreve as mensagens de 4xx para a pessoa (RN-21), acrescenta `fields` ao envelope e lê o endereço do SGS de
`Sgs:BaseUrl`. A W6 deixou a adoção como pendência. Hoje o front descobre o campo do erro pelo começo da mensagem, e o
ponta a ponta espera o Banco Central real, reiniciando a API quando ele não responde (L-06).

Fontes: `ROADMAP.md` (W7 e a pendência da W6), `ESPECIFICACAO.md` (L-06, L-07, UI-05, UI-11, CA-05, CA-09, CA-11, CA-14,
CA-20), `ARQUITETURA.md` (D-01, D-03, D-05, D-06, D-13, D-16), `DESIGN.md` (seção 8) e, só para leitura, a
`ESPECIFICACAO.md` (RN-21), o `QA-F16.md` (RA3) e o código da API nesse SHA.

Estado conferido em 22/12/2026:

- Branch `w7-adocao-f16`, criada da `main` em `c806b41`. W6 com todos os critérios marcados.
- **Linha de base:** lint, Stylelint, Prettier, tipos, contrato e build verdes; 1164 testes Vitest, 49 de scripts; bundle
  inicial de 102.918 B gzip (limite de 250.000 B). Os 11 testes do `index-import.test.mjs` saem na fase, com o script.
- `GET http://localhost:8080/health` responde 200. As imagens `d29710b…` e `d29710b…-migrator` são públicas no GHCR.
- **Contrato:** o `swagger.json` da imagem `d29710b` difere do snapshot só pelo campo `fields` (lista de texto, `nullable`)
  em cada envelope. Nenhum campo mudou nem saiu. Não há migration nova entre os dois SHAs.
- **Protótipo descartável, fora do repositório:** a API `d29710b` importou de um SGS falso em 3 segundos, com
  `api.bcb.gov.br` bloqueado. Um CDI em todo dia de semana basta: a API descarta os feriados (70) e fica com as mesmas 1749
  datas do Banco Central.
- **Os testes usam a data de hoje, e a API também.** Um dia útil sem CDI anterior à véspera é falha de importação (RN-09),
  e a projeção responde 400. Uma gravação parada em dezembro de 2026 quebraria os testes poucos dias depois. Por isso o
  servidor falso tem valores fixos, mas gera as datas até o último CDI que já teria saído.
- **Quatro testes de CDI e inflação quebram pelo calendário, com o Banco Central real ou com o falso** (decisão 2):
  - T-306 "só a inflação sem dados": pede do dia 1 ao 28 do mês corrente e espera o aviso de corte do CDI. Quando já há CDI
    do dia 28, não há corte. Falha no fim de todo mês, **a partir de 28/12/2026**.
  - J-03: exige cotações em "Este ano". Em janeiro o IPCA do ano ainda não saiu. Falha **de 01/01/2027 até a divulgação**,
    em fevereiro.
  - `rolagem-horizontal-w5` e `movimento-reduzido-w5`: esperam gráfico em "Este ano". Falham de 1 a 4 de janeiro.

## Fora de escopo

- Mudar qualquer coisa em `../renda-fixa-api` (D-01), inclusive as pendências da F16 (RC-1, RA1, RA5, RA6, RB3).
- Mudar o que o `docker compose up` faz para quem usa: continua com o Banco Central real.
- Mudar as mensagens próprias do front (409, 429, 404, sem resposta e 500) e as validações locais da D-08.
- Usar `fields` nas leituras, salvo no cartão "No vencimento" (decisão 1). Nas outras telas, a UI-05 continua pelo status 400.
- Os PRs abertos do Dependabot.

## Decisões citadas

D-01; D-03 (o que duas features usam fica em `core`); D-05 (snapshot e tipos); D-06 (envelope e erro no campo), **revista**;
D-07 e UI-01 (nenhum cálculo no front: o servidor falso é apoio de teste, fora de `src/`); D-08; D-13 (ponta a ponta por
SHA), **revista** quanto ao Banco Central; D-16 (smoke com a stack completa), **revista** no mesmo ponto.

## Dependências npm autorizadas

Nenhuma. O servidor falso usa só módulos nativos do Node. Imagem nova nas stacks de teste, nenhuma na entrega:

| Imagem | Uso | Motivo |
|---|---|---|
| `node:26.13.1-trixie-slim@sha256:abe7e5a82b61a8ef67b315b85497c9e65173387ccf2f4a029248184b8e020be5` | serviço `sgs` das stacks de teste | a mesma do estágio de build do `Dockerfile`, já usada na W6 |

## Decisões para o Matheus

1. **O cartão "No vencimento" usa textos próprios e reconhece por `fields` o caso que não tem conserto. Recomendo.** Hoje a
   mensagem da API aparece como veio, e as da F16 terminam em "Escolha uma data até esse dia." ou "Escolha outra data.".
   - 400 com `referenceDate` em `fields`: o próprio vencimento está fora do período que a API calcula (depois de 2050). O
     cartão diz **"Este investimento vence depois do período que conseguimos calcular."**, em tom de informação e **sem**
     "Tentar de novo", porque repetir nunca resolve. Fecha o K10 da W5.
   - Qualquer outro erro: **"Não conseguimos calcular o valor no vencimento."**, com "Tentar de novo", como já acontece sem
     conexão (R-04 da W3).
   - Alternativa: só o segundo texto, para tudo. É mais simples, mas quem tem um Tesouro para depois de 2050 perde o motivo e
     fica com um botão inútil.
2. **Corrigir nesta fase os quatro testes que quebram pelo calendário. Recomendo.** Só os testes mudam; a tela já mostra o
   estado certo (CA-23). Sem isso, o CI de todo PR fica vermelho a partir de 28/12/2026, com ou sem o servidor falso, e o
   critério "`e2e:api` verde" não se sustenta. Alternativa: um PR separado, antes da W7.
3. **O job semanal (`e2e-latest.yml`) também usa o servidor falso. Recomendo.** Ele existe para achar divergência entre o
   snapshot e a API publicada, e o Banco Central só acrescenta falha sem relação. Consequência: nenhum teste automático do
   front toca o Banco Central. Se o formato do SGS mudar, quem percebe é a API ou quem usa o app.
4. **RN-06 quando a pessoa não mudou nenhuma data: a mensagem vai para o aviso do topo. Recomendo.** Só acontece se outra aba
   mudou as datas depois que a tela abriu. Hoje o erro vai para o vencimento, que a pessoa não tocou. Alternativas: manter
   como hoje, ou marcar as duas datas. Quando ela mudou uma ou as duas, nada muda: o erro vai só para o que mudou (QA-W4-08).

## Implementação

O servidor falso vem primeiro, como pedido, mas só funciona com a API da F16: a do SHA atual ignora `Sgs:BaseUrl`. No P1
ele é provado com `RENDE_API_TAG=d29710ba5109ecf4ce47625f04b774f020515a29`. Do P1 ao P3, `taxa-acima-do-teto`, `exclusao`
e `falha-parcial` ficam vermelhos contra a API nova, porque comparam os textos antigos. São as
únicas falhas aceitas: três testes que falham e dois que não rodam (T-260 e T-246, porque o `falha-parcial` é serial).

### P1 — Servidor falso do SGS

**`e2e/sgs/`:**

- `quotes.json`: cotações reais, gravadas uma vez, com a origem e a data da gravação. O CDI em degraus (`from`, `value`: 37
  de 02/01/2020 a 21/12/2026) e o IPCA por mês (83, de 01/2020 a 11/2026). Os valores saem do SGS (séries 12 e 433) e são
  conferidos com `GET /api/Indexes/{tipo}` da stack `rende`, só leitura.
- `sgs.mjs`: a resposta como função pura do caminho e da consulta, sem ler o relógio. O "hoje" é o `dataFinal` do pedido.
  - CDI (`bcdata.sgs.12`): todo dia de semana a partir de `dataInicial` e **anterior ao último dia de semana que não passa de
    `dataFinal`**, com o valor do degrau. O CDI de um dia só sai no dia útil seguinte: no sábado e no domingo, o último é o
    de quinta; na segunda, o de sexta. Feriado vai junto, e a API o descarta.
  - IPCA (`bcdata.sgs.433`): o dia 1 de cada mês **anterior** ao mês de `dataFinal`.
  - Depois do último valor gravado, ele se repete.
  - Formato do SGS: `[{"data":"dd/MM/aaaa","valor":"0.050788"}]`. Sem dado no período, 404 com
    `{"erro":{"statusCode":404,…}}`. Outra série ou outro caminho, 404 em texto. Data ausente ou inválida, 400.
- `server.mjs`: `node:http` na porta 8080, com `/health`, uma linha de log por pedido e saída limpa no `SIGTERM`.

**`e2e/compose.sgs.yml`**, um arquivo só para as duas stacks de teste, sempre como segundo `-f`:

- serviço `sgs`, com a imagem acima, `./e2e/sgs` montado só para leitura, `healthcheck` no `/health` e sem porta publicada;
- na `api`: `Sgs__BaseUrl: http://sgs:8080/`, `depends_on` do `sgs` saudável e `extra_hosts: api.bcb.gov.br:127.0.0.1`. Se a
  API ignorar o endereço configurado, a importação falha e o teste acusa, em vez de ir ao Banco Central em silêncio.

O `docker-compose.yml` e o `e2e/compose.yml` não citam o servidor falso.

**Scripts:** `e2e-api.mjs` e `smoke.mjs` (com e sem `--http`) passam `--project-directory <raiz>` e os dois `-f` em todo
comando do Compose, inclusive `stop`, `up --force-recreate`, `logs` e `down`. A espera com reinício sai, com o `restart`:
`scripts/index-import.mjs` e o teste dele são apagados. Quem espera a importação volta a ser só o `api-pronta`, com o prazo
de 180 s reduzido a 60 s e mensagem que aponta o serviço `sgs`. O que ele exige não muda. Antes de derrubar a stack, os dois
scripts imprimem os pedidos que o `sgs` recebeu: é a prova também no `smoke -- --http`, que não roda o `api-pronta`.

**Comentários e textos:** `ci.yml`, `release.yml`, `e2e-latest.yml`, `playwright.config.ts`, os dois Composes, os scripts e
os specs que citam a espera pelo Banco Central. Os `timeout-minutes` ficam. Os passos `down -v` dos workflows já alcançam o
`sgs` por `--remove-orphans`.

**Testes que o SHA e o calendário quebram, corrigidos já aqui:**

- `e2e/imagem/proxy.spec.ts` (T-313 e T-314) compara três textos antigos. É o primeiro projeto do smoke, e sem ele nada depois
  roda. Os textos novos são "Não encontramos o que você procura.", "Não conseguimos ler os dados enviados. Confira e tente de
  novo." e "Confira a data: o valor enviado não é válido.", este com `fields: ['referenceDate']`.
- Os do calendário (decisão 2):
  - T-306 "só a inflação sem dados": o período termina no dia 28 do **mês seguinte** (em dezembro, 28 de
    janeiro do ano que vem), então o CDI é sempre cortado.
  - J-03: `expectPeriod`, `expectIndicator` e `openTable` vão para `e2e/support/`. Lêem o `/monthly` antes de abrir a
    tabela. Sem meses, conferem a frase do estado vazio e que não há gráfico nem tabela do indicador. Com `from` igual a `to`
    (1º de janeiro), a tela não chama a API, e o apoio trata o período como vazio. O console passa a tolerar só o registro do
    400 do `/accumulated` vazio (`isBrowserLogOf400`), e só quando houve período vazio.
  - `rolagem-horizontal-w5`: em "Este ano", espera o gráfico **ou** a frase do vazio. `movimento-reduzido-w5`: volta a
    "12 meses" antes de abrir a tabela.
  - `cdi-e-inflacao.spec.ts:127`, que procura o texto antigo "Não há cotação", passa a conferir a `message` que a API devolveu.

**Aceite:** `test:scripts` verde. Com a API nova, `e2e:api` só com as falhas aceitas acima e `smoke -- --http` e `smoke`
verdes, com os pedidos das séries 12 e 433 no log do `sgs`.

### P2 — SHA, snapshot e tipos

- `RENDE_API_TAG` padrão nos dois Composes: `d29710ba5109ecf4ce47625f04b774f020515a29`, na API e na `-migrator`, com o
  comentário do `e2e/compose.yml` atualizado.
- `scripts/api-snapshot.mjs` aceita a URL do `swagger.json` como argumento (padrão: a de hoje, porta 8080). O snapshot sai
  da **imagem do SHA**, num contêiner avulso com `ASPNETCORE_ENVIRONMENT=Development`, a importação desligada, uma
  connection string sem banco e a porta `127.0.0.1:18081`, removido no fim. A API do Matheus na 8080 não é usada: ela é
  construída na máquina e pode ser de outro commit.
- `npm run api:types` e `api:types:check`. O diff do snapshot só pode ter `fields`.

**Aceite:** `api-sha.mjs`, `api:types:check`, tipos, Vitest e build verdes; os resultados do P1 repetidos sem `RENDE_API_TAG`.

### P3 — Erros por campo lidos de `fields`

- **`core/http/api-error.ts`:** `ApiError` ganha `fields: readonly string[]`, vazio por padrão. O `toApiError` o preenche
  no 4xx com envelope. Se vier nulo, ausente ou fora do formato, fica vazio.
- **`core/http/form-fields.ts`** (nome a confirmar no passo): uma função que recebe o `ApiError` e a lista de campos da
  tela, **na ordem da tela**, e devolve os campos do erro nessa ordem. Regras:
  - só no status 400; nos outros, lista vazia;
  - se `fields` vier vazio ou trouxer **qualquer** campo que a tela não mostra, devolve vazio, e a mensagem vai para o aviso
    do topo. A mensagem é uma só para todos os campos, e uma parte dela ficaria sem lugar.
- **Cadastro:** `name`, `assetType`, `issuer`, `indexType`, `rate`, `issueDate` e `maturityDate`. O formulário já valida
  e foca todos; o tipo `InvestmentExternalError` passa a aceitar `assetType` e `indexType`. O depósito recusado continua como falha parcial, com a mensagem da API como causa.
- **Edição:** os mesmos, menos `assetType` e `indexType`, que são só leitura. Quando `fields` é exatamente `issueDate` e
  `maturityDate` (RN-06), o erro vai só para a data que a pessoa mudou, ou para as duas se mudou as duas. Se não mudou
  nenhuma, vai para o topo (decisão 4). A regra fica em `investimentos/data` e olha `fields`, nunca o texto.
- **Depósito:** `assetId`, `investedAmount` e `applicationDate`. A validação de `assetId` passa a ler o erro externo, como as
  outras. Com mais de um campo, todos recebem a mensagem, e o foco vai ao primeiro.
- **Limpeza ao editar, sem mudança:** mexer na emissão limpa também o erro do vencimento; mexer no vencimento não limpa o da
  emissão, que continua errada. No depósito, trocar o investimento limpa o erro da data, como hoje, e passa
  a limpar também o do próprio investimento.
- Saem `investment-field-errors.ts` e `deposit-field-errors.ts`, com os prefixos e os testes deles.
- **Testes existentes:** o apoio `errorEnvelope` ganha `fields`, e o `successEnvelope`, a lista vazia. As mensagens antigas
  da API nos testes viram as reais da RN-21.
- **Ponta a ponta:** `taxa-acima-do-teto`, `exclusao` e `falha-parcial` com os textos novos, e o T-334.

**Aceite:** Vitest e `e2e:api` inteiros verdes, sem nenhuma falha aceita.

### P4 — Cartão "No vencimento" (RA3)

- `investment-detail-page.ts` deixa de repassar a mensagem da API e de comparar com `CONNECTION_ERROR_MESSAGE`, a última
  decisão do front pelo texto de uma mensagem. O cartão recebe um de dois erros, com os textos da decisão 1 em
  `portfolio-notices.ts`: "fora do período" (400 com `referenceDate`) ou "falhou" (qualquer outro).
- "Fora do período": `rf-notice` de informação, sem `role="alert"` e sem botão. "Falhou": como hoje, com `role="alert"`,
  "Tentar de novo" e o foco no título.
- O gráfico de projeção continua sumindo nos dois casos, e o resto do Detalhe não muda.

**Aceite:** T-333 e T-335 verdes. Verificação visual do Detalhe com o cartão nos dois estados, em 1280 e 390 px, com
Lighthouse e console.

### P5 — Documentos

- `ARQUITETURA.md`: D-05 (snapshot da F16, SHA e origem na imagem), D-06 (`ApiError.fields`, erro no campo por `fields`),
  D-13 e D-16 (servidor falso do SGS nas stacks de teste), com data e motivo. Na D-03, a frase das tabelas de erro por campo em
  `data/` e a lista do `core/http`. Na D-06, `fields` no formato do envelope.
- `ESPECIFICACAO.md`: seção "Contrato consumido" com a F16; L-06 e L-07 resolvidas; CA-05 e UI-05 com a exceção do cartão "No
  vencimento"; CA-14 com o que o cartão diz em erro; UI-11 com `fields`, a regra do topo e a da RN-06.
- `DESIGN.md`, seção 8: em "Erro de formulário", o aviso do topo é para o erro que não aponta um campo da tela; "Erro de
  escrita" por `fields`; linha nova para os dois erros do cartão "No vencimento".
- Comentários de `portfolio-notices.ts` e `investment-detail-page.ts` que citam o erro do cartão.
- `README.md`: `e2e:api` e `smoke` sem o Banco Central. A parte de quem usa o app não muda.
- `ROADMAP.md`: K10 da W5 fechado; pendências achadas na revisão (ver "Revisão da spec") e a evidência da W7, com "N testes Vitest" **na mesma linha**, que o gerador dos números exige.

**Aceite:** `npm run numbers` e `format:check` verdes, e cada item desta lista conferido.

## Testes

| Teste | Onde | O que prova |
|---|---|---|
| T-323 | `scripts/sgs.test.mjs` | CDI: último dia certo com `dataFinal` em terça, segunda, sábado e domingo; valor do degrau certo na virada; último valor repetido depois da gravação |
| T-324 | `scripts/sgs.test.mjs` | IPCA: dia 1 de cada mês até o anterior ao de `dataFinal`; nunca o mês corrente |
| T-325 | `scripts/sgs.test.mjs` | formato do SGS, 404 sem dado, 404 para outra série e 400 para data inválida |
| T-326 | `scripts/compose-sgs.test.mjs` | `docker-compose.yml` sem `Sgs` nem serviço falso; `compose.sgs.yml` com `Sgs__BaseUrl`, o bloqueio de `api.bcb.gov.br` e a mesma imagem do `Dockerfile`; os dois scripts usam o arquivo |
| T-327 | `api-pronta`, no `e2e:api` e no `smoke`; log do `sgs`, também no `smoke -- --http` | a API importa só do servidor falso, com o Banco Central bloqueado |
| T-328 | `api-error.spec.ts` | `fields` chega ao `ApiError`; nulo, ausente ou malformado vira lista vazia |
| T-329 | teste da função de campos | ordem da tela; status diferente de 400, lista vazia e campo desconhecido devolvem vazio |
| T-330 | `investment-create-page.spec.ts` | CA-09: erro em cada campo por `fields`, com um texto que não cita o campo; foco e `aria-invalid` também em tipo e indexador; sem `fields`, aviso no topo |
| T-331 | `investment-edit-page.spec.ts` | CA-09 e RN-06: só a data alterada; as duas, cada uma com a sua mensagem e `aria-invalid`; nenhuma alterada, aviso no topo; limpeza ao editar nos dois sentidos |
| T-332 | `deposit-create-page.spec.ts` | CA-20: a RN-05 da API aparece no campo da data; dois campos recebem a mensagem, foco no primeiro; `assetId` marca o investimento |
| T-333 | `investment-detail-page.spec.ts` | RA3 e CA-14: 400 com `referenceDate` mostra "fora do período", sem alerta nem botão; 400 sem campo, 404, 500 e sem conexão mostram "falhou"; "Tentar de novo" repete só o vencimento (atualiza o T-144) |
| T-334 | `e2e/escritas/` | RN-06 real: mudar o vencimento de um investimento com depósito marca só o vencimento, com a mensagem da API |
| T-335 | `e2e/escritas/` | RA3 real: investimento que vence em 2052, com depósito: o cartão mostra o texto exato, sem "Escolha" nem "Tentar de novo", e o valor de hoje continua na tela |
| T-336 | `e2e/api/cdi-e-inflacao.spec.ts` | com o relógio do navegador em 15 de janeiro do ano que vem, "Este ano" mostra o estado vazio dos dois indicadores, sem alerta, pelo mesmo apoio da J-03 |
| T-306, T-277, T-313, T-314 | existentes | passam em qualquer dia do ano e com os textos novos |
| T-238 a T-240 | existentes | CA-09, CA-11 e CA-07 com os textos da RN-21 |
| J-01 a J-03 | existentes | passam no `e2e:api` e no `smoke` |

## Critérios de conclusão

| Critério do ROADMAP | Como se prova |
|---|---|
| Nenhum teste do PR ou da release depende do Banco Central | T-323 a T-327; `e2e:api`, `smoke` e `smoke -- --http` verdes; nenhuma referência a `index-import` |
| O `docker compose up` de quem usa continua com o Banco Central | T-326; uma subida do `docker-compose.yml` sozinho, à mão, num projeto próprio, com a importação vinda de `api.bcb.gov.br`: `RENDE_WEB_PORT=18091 docker compose -p rende-w7 up -d` e, no fim, `docker compose -p rende-w7 down -v`. O `-p` vai sempre explícito: a stack `rende` não é tocada |
| Composes no SHA `d29710b`, com snapshot e tipos | `api-sha.mjs`, `api:types:check` e o diff do snapshot |
| Erro 400 vai para os campos de `fields` | T-328 a T-332, T-334, T-239; busca por comparação de texto de mensagem em `src/app` sem resultado |
| O cartão "No vencimento" não pede data | T-333 e T-335; captura em 1280 e 390 px |
| Jornadas e escritas passam contra a API nova | `e2e:api` completo, com as mensagens da RN-21 |

Também: lint, Stylelint, tipos, `test:e2e` e cobertura sem regressão; bundle dentro de 250.000 B; `actionlint` e `zizmor`
limpos nos workflows alterados; Lighthouse de acessibilidade 100 no Detalhe.

## Riscos

- **O servidor falso pode divergir do SGS.** Ele cobre só o que a API usa. Quem testa o formato real é a API. Duas diferenças
  conhecidas: em feriado, e no fim de semana colado nele, o CDI sai antes do real (17 dias entre 22/12/2026 e 31/12/2027); e o
  IPCA sai no dia 1, então o ponta a ponta não passa pelo estado "estimado", que os testes de componente cobrem.
- **A partir de 2030**, a API divide o pedido em janelas de 10 anos, e o falso omitiria a última data da primeira janela.
- **Valores repetidos depois de dezembro de 2026.** Os testes pedem os valores esperados à própria API (D-13), então a
  repetição não os afeta.
- **Primeiro dia útil do mês:** o T-306 "só a inflação sem dados" continua se pulando sozinho, como hoje.
- **O bloqueio por `extra_hosts` vale para a API**, o único código que chama o Banco Central. O navegador e o Playwright não o
  chamam.
- **API anterior à F16 nas stacks de teste** (`RENDE_API_TAG` antigo): a importação falha, por causa do bloqueio. É o
  esperado.
- **Quem já tem a stack `rende` no ar:** o próximo `docker compose up` troca a API para a F16. Não há migration nova, e os
  dados ficam.

## Relatório

Ao fim: arquivos criados e removidos, testes antes e depois (Vitest e scripts, com os 11 que saem), bundle antes e depois,
duração do `e2e:api` e do `smoke`, capturas do cartão, veredito da validação e a mensagem de commit sugerida
(`W7: adoção da F16 da API`), sem `Co-Authored-By`.

## Revisão da spec (22/12/2026)

**`revisor-arquitetura`:** reprovada, com 3 bloqueantes, 3 importantes e 11 menores. **`revisor-ux`:** aprovada com ressalvas,
4 importantes e 9 menores.

**Bloqueantes, todos incorporados:** o `proxy.spec.ts`, que pararia o smoke na primeira etapa (P1); o T-306, que falha no fim de
todo mês (decisão 2 e P1); a virada do ano, que ia além do `expectIndicator` e atingia mais dois testes (P1).

**Importantes, todos incorporados:** o último CDI no fim de semana (P1, T-323); a mudança na RN-06 sem data alterada (decisão 4),
em que os dois revisores divergiram: arquitetura sugeriu marcar as duas datas, e UX, o topo; o aceite de cada passo; o caso
"depois de 2050" reconhecido por `fields` (decisão 1); as provas do T-333 e do T-335; os textos que faltavam no P5.

**Segunda leitura do `revisor-arquitetura`:** aprovada, com 6 menores, todos incorporados. Com a decisão 4
aprovada, o critério da W7 no ROADMAP ganhou a exceção da RN-06 sem data alterada.

**Menores da primeira leitura:** incorporados, menos os que seguem. Nenhum deles nasce nesta fase:

- **Dica e erro que se contradizem na data do depósito** (UX 7): num investimento emitido antes de 2020, a dica diz "Entre
  <emissão> e <vencimento>" e a API recusa datas antes de 2020. Vai para o ROADMAP como pendência.
- **"Tente de novo mais tarde." ao lado de botões que não combinam** (UX 8): só sem o calendário de feriados ou antes da primeira
  importação. Aceito e registrado na L-07.
- **"Escolha outra data." com o botão "Escolher outra data"** (UX 9): repetição, e o botão executa a instrução. Aceito.
- **Quem envia com Enter dentro do campo recusado pode não ouvir o erro** (UX 12): suspeita sem prova, por falta de leitor de
  tela. Vai para o ROADMAP como pendência.
