# Validação da W6 — Entrega

Verificação independente, feita pelo `verificador-de-fase`. Este arquivo tem dois registros: a **reverificação de
22/12/2026, depois das correções** (logo abaixo, é a que vale) e a **primeira verificação**, que reprovou a fase, mantida
mais adiante.

## Reverificação (22/12/2026, depois das correções)

Commit base `8cf5c4b`, branch `w6-entrega`, árvore com alterações (a W6 está sem commit).

### Veredito: APROVADA, com o critério do merge pendente

Os dois pontos da reprovação estão corrigidos: o smoke passou nas **6 rodadas seguidas** e a seção W6 do `ROADMAP.md` traz
o número de testes. O primeiro critério do ROADMAP segue **PENDENTE DO MERGE**.

### O que mudou e o que continua valendo

Comparei o hash de todos os arquivos alterados ou novos com o do início da primeira verificação. Mudaram só
`nginx/default.conf.template` (`proxy_connect_timeout 3s`), `scripts/nginx-conf.test.mjs` (caso novo),
`e2e/imagem-sem-api/api-parada.spec.ts` (502 ou 504, em menos de 10 s), `docs/ROADMAP.md`, `docs/SPEC-W6-EXECUCAO.md` e
este arquivo. Pela data, nenhum outro arquivo do repositório é mais novo que o fim do `e2e:api`. Por isso não repeti e
continuam valendo: Vitest **1164** e cobertura, `test:e2e` **399**, `e2e:api` **160**, build do app, orçamento
(**102.918 B**), `check:no-external`, `check:contrast`, Storybook, `api:types:check` e o `docker build` sem o JSON. O
arquivo de `e2e/` que mudou só roda no projeto `imagem-sem-api`.

### Comandos

| Comando | Saída | Tempo |
|---|---|---|
| `npm run test:scripts` | **38 passaram**, 0 falhas, 0 ignorados | 4 s |
| `npm run format:check` / `lint` / `typecheck` | sem erro nem aviso | 15 / 50 / 26 s |
| `actionlint` / `zizmor` | `Found 0 errors in 3 files` / `No findings to report` (1 ignorado) | 6 / 9 s |
| `docker compose -f docker-compose.yml config -q` | código 0 | 2 s |
| Gerador dos números sobre uma cópia do `ROADMAP.md` com a seção W6 toda marcada | `"webTests":1164` | 1 s |
| T-322 sobre uma cópia do template sem o `proxy_connect_timeout` | o caso novo falha (3 passam, 1 falha) | |
| `docker build -t rende-web:w6-verificacao .` | construída, toda do cache (o app não mudou); usuário `nginx`, 102.966.941 B | 4 s |

### Smoke

Um de cada vez, com a imagem acima. O Banco Central respondeu nas duas completas.

| Rodada | `imagem` | Jornadas | `imagem-sem-api` | T-318 | Saída |
|---|---|---|---|---|---|
| `--http` 1 | 20/20 | puladas | 3/3 | ok | 0 (52 s) |
| `--http` 2 | 20/20 | puladas | 3/3 | ok | 0 (44 s) |
| `--http` 3 | 20/20 | puladas | 3/3 | ok | 0 (44 s) |
| completa 1 | 20/20 | 13/13 | 3/3 | ok | 0 (82 s) |
| completa 2 | 20/20 | 13/13 | 3/3 | ok | 0 (81 s) |
| `--http` 4 (limpeza da stack manual) | 20/20 | puladas | 3/3 | ok | 0 (46 s) |

### Cache quente e API parada

Na stack `rende-smoke`, com 300 pedidos para aquecer os workers antes de cada parada da `api`:

- `GET /api/Assets`, 4 ciclos, 12 pedidos: todos **504 em 3,01 s** (antes: 60 s).
- Início no navegador, 3 ciclos: a mensagem de conexão apareceu em **13,3 s, 12,3 s e 11,3 s**, depois de três tentativas
  em `/api/Portfolio/summary` (504 e, quando o nome já não resolve, 502). O front desiste em 15 s.

### Testes da spec e critérios

T-309 a T-316 e T-319 a T-321 seguem como na primeira verificação, com o T-310 a T-316 e o T-319 repetidos aqui. O T-317
passou nas 6 rodadas, o T-318 nas 6, e o T-322 com o caso novo.

| Critério | Evidência | Resultado |
|---|---|---|
| Um merge na `main` publica a imagem com a tag do SHA e move `latest` só depois do smoke | Como na primeira verificação; os workflows não mudaram, `actionlint` e `zizmor` repetidos | **PENDENTE DO MERGE** |
| `docker compose up` sobe a stack completa e as três jornadas passam contra ela | `npm run smoke` completo verde duas vezes: J-01, J-02 e J-03, T-310 a T-319 | **ATENDIDO** |
| `actionlint` e `zizmor` limpos, actions por SHA, Dependabot configurado | Ferramentas repetidas; `uses:` e `dependabot.yml` sem mudança | **ATENDIDO** |

### Sem prova e ressalvas

- A release na `main`, o pacote público no GHCR, o smoke no runner Linux do GitHub e o Dependabot processado pelo GitHub.
- A folga do front com a API parada é pequena no pior caso medido (13,3 s de 15). Se as três tentativas demorarem mais, o
  front desiste pelo próprio prazo; a mensagem de conexão continua sendo o esperado, mas esse caso não foi forçado.

### Ambiente ao final

Stack `rende-smoke` derrubada pelo script e imagem `rende-web:w6-verificacao` removida. Fora do script, usei nela só `up`,
`start` e `stop`. Ficaram o cache de build e a `rende-web:w6`, que já existia. `fixedincome-api`, `fixedincome-db`,
`freellmapi` e `../renda-fixa-api` sem alteração; sem `prune` e sem push. No repositório, só este arquivo foi alterado.

## Primeira verificação (22/12/2026): REPROVADA

Registro mantido como foi escrito. Os dois pontos abaixo foram corrigidos depois.

Feita em 22/12/2026. Commit base `8cf5c4b`, branch `w6-entrega`,
árvore com alterações (todo o trabalho da W6 está sem commit). Windows 11, Docker Desktop, Node 26.13.1.

### Veredito: REPROVADA

**O `npm run smoke` falha na maior parte das rodadas.** Em 4 das 5 rodadas que chegaram ao T-317, o
`GET /api/Assets` com a API parada não respondeu em 30 s. Falta:

1. Corrigir o proxy (e o teste, se for o caso) para o smoke passar de forma estável. Detalhe em "A falha do T-317".
2. Antes do commit, escrever `1164 testes Vitest` na seção W6 do `ROADMAP.md` (spec, P7). Hoje não está lá, e marcar os
   três critérios quebraria o `npm run numbers`, e com ele lint, tipos, testes e build.

O resto passou: verificações estáticas, testes, cobertura, build, orçamento, Storybook, imagem e as duas suítes de
navegador.

### Comandos

| Comando | Saída | Tempo | Resultado |
|---|---|---|---|
| `npm run format:check` | `All matched files use Prettier code style!` | 27 s | ok |
| `npm run lint` | `eslint . --max-warnings 0`, sem aviso | 73 s | ok |
| `npm run lint:styles` | sem saída | 16 s | ok |
| `npm run typecheck` | sem erro | 43 s | ok |
| `npm run api:types:check` e `git diff --exit-code src/app/api` | `Tipos em dia`; diff vazio | 11 s | ok |
| `npm run test:scripts` | 37 passaram, 0 falhas, 0 ignorados (28 na W5) | 7 s | ok |
| `npm run check:contrast` | 31 pares dentro do mínimo | 5 s | ok |
| `actionlint` 1.7.12 (imagem com digest, `--network none`) | `Found 0 errors in 3 files` | 10 s | ok |
| `zizmor` 1.33.1 (imagem com digest, `--offline .github`) | `No findings to report` (1 ignorado) | 11 s | ok |
| `node scripts/api-sha.mjs` | `4a78c1924e4f7742b2d4b613d4d1dc92fce30b08` | 1 s | ok |
| `docker compose -f docker-compose.yml config` | válido; projeto `rende`, `web` em `127.0.0.1:8090`, API e banco sem porta | 5 s | ok |
| `npm run test:coverage` | **1164 testes** em 79 arquivos, 0 ignorados (igual à linha de base) | 115 s | ok |
| `npm run build` | sem warning; inicial 334,11 kB (90,22 kB comprimido) | 16 s | ok |
| `npm run build:budget` | **102.918 B** gzip (linha de base 102.920; limite 250.000) | 1 s | ok |
| `npm run check:no-external` | sem requisição externa em 36 arquivos | 2 s | ok |
| `npm run build-storybook` | `completed successfully`; só o `DEP0205` do Node, já visto na W5 | 53 s | ok |
| `docker build -t rende-web:w6-verificacao .` | construída (camada do `npm ci` em cache) | 29 s | ok |
| `docker build` de uma cópia sem `project-numbers.json` | falha com "Falta ...project-numbers.json: rode `npm run numbers` antes do docker build." | 2 s | ok (falha esperada) |
| `npm ci --ignore-scripts` numa cópia do `package.json` e do lock | 1049 pacotes; 18 vulnerabilidades no `npm audit` (o lock não mudou nesta fase) | 74 s | ok |
| `npm run test:e2e` | **399 passaram** (398 da W5 e o T-309) | 453 s | ok |
| `npm run e2e:api` | **160 passaram** | 257 s | ok |
| `npm run smoke` (6 rodadas) | 1 verde (sem jornadas) e 5 vermelhas | 54 a 206 s | **falhou** |

Cobertura por pasta (instruções / ramos / funções / linhas): `core` 99,4 / 97,3 / 100 / 99,4; `shared` 98,8 / 97,4 /
97,6 / 99,1; `features/**/data` 99,0 / 96,0 / 100 / 98,9. Total 98,99 / 96,98 / 98,98 / 99,13.

`npm ci` não rodou na pasta do projeto, porque o MCP do Angular usa o `node_modules` dela; a instalação limpa a partir
do lock foi provada na cópia.

Imagem (`docker image inspect` e `docker run`): usuário `nginx` (`uid=101`), 102.966.826 B (103 MB), `linux/amd64`,
Nginx 1.30.9, `RENDE_API_URL=http://api:8080`. As portas declaradas são 8080 e a 80 herdada da base, que nada escuta.
Os números da Sobre o projeto dentro dela vêm dos `docs/` locais da API (1677 testes); na release vêm dos `docs/` no SHA
fixado, como prevê a decisão 4.

### As rodadas do smoke

| Rodada | `imagem` | Jornadas | `imagem-sem-api` | Saída |
|---|---|---|---|---|
| completa 1 | 20/20 | 13/13 (J-01, J-02, J-03) | 2/3, T-317 estourou 30 s | 1 (92 s) |
| completa 2 | 20/20 | 13/13 | 2/3, idem | 1 (101 s) |
| `--http` 1 | 20/20 | puladas | 2/3, idem | 1 (54 s) |
| `--http` 2 | 20/20 | puladas | 2/3, idem | 1 (54 s) |
| `--http` 3 | 20/20 | puladas | **3/3**, com o T-318 | 0 (59 s) |
| completa 3 | 20/20 | `api-pronta` falhou: o Banco Central não respondeu em 3 min | não chegou | 1 (206 s) |

A completa 3 é outra causa, externa (L-06): o log da API traz `Polly.Timeout.TimeoutRejectedException` nas chamadas ao
`api.bcb.gov.br`.

#### A falha do T-317

É **intermitente** e tem causa na configuração, não no teste apenas:

```
x  [imagem-sem-api] › api-parada.spec.ts:18:1 › T-317 com a API parada, /api/Assets responde 502 (30.0s)
   Test timeout of 30000ms exceeded. apiRequestContext.get: Request context disposed.
web-1 | "GET /api/Assets HTTP/1.1" 499 0
```

- O `resolver ... valid=10s` guarda o endereço da API por até 10 s, em cada worker. O `default.conf.template` não define
  `proxy_connect_timeout`, então vale o padrão de 60 s.
- Se o pedido cai num worker que ainda tem o endereço da API parada, o Nginx espera 60 s e devolve **504**, não 502.
  Medido na stack real, depois de aquecer os workers e parar a `api`: `http=504 em 60.073192s`, com
  `upstream timed out (110: Operation timed out) while connecting to upstream`. O mesmo com dois contêineres descartáveis
  (`504 em 60.064855s`).
- Com o cache vencido, o mesmo arquivo passa. Parei a `api`, esperei 25 s e rodei o projeto `imagem-sem-api`:
  `3 passed (15.1s)`, com o 502 em 4,1 s (`api could not be resolved`).

O efeito para a pessoa é limitado, porque o front desiste em 15 s com a mensagem de conexão. O efeito na entrega não é:
o PR roda `smoke -- --http` no check obrigatório, e a release só move a `latest` com o smoke verde. O comportamento no
runner Linux do GitHub não foi medido.

Caminho sugerido, sem alteração feita: `proxy_connect_timeout` curto (abaixo dos 15 s do front) e o T-317 aceitar 502 ou
504, ou o smoke esperar o `valid` vencer antes do projeto `imagem-sem-api`; um caso no T-322 para o novo prazo.

### Testes da spec

A W6 não tem CA-xx próprio.

| Teste | Arquivo | Resultado |
|---|---|---|
| T-309 | `e2e/meta-description.spec.ts` | passou (`test:e2e`) |
| T-310 a T-312, T-316 | `e2e/imagem/estaticos.spec.ts` | passaram (6 rodadas) |
| T-313, T-314 | `e2e/imagem/proxy.spec.ts` | passaram (6 rodadas) |
| T-315 | `e2e/imagem/percent-encoding.spec.ts` | passou (6 rodadas) |
| T-317 | `e2e/imagem-sem-api/api-parada.spec.ts` | **intermitente**: Apresentação e Início passam; o 502 falhou em 4 de 5 |
| T-318 | `scripts/smoke.mjs` | passou na `--http` 3; repetido à mão na stack real: `/health` 200 em 3 s e o `web` com o mesmo id, `StartedAt` e `RestartCount` |
| T-319 | `e2e/jornadas/` | J-01, J-02 e J-03 passaram contra o `docker-compose.yml` (completas 1 e 2) |
| T-320 | `scripts/api-sha.test.mjs` | passou |
| T-321 | `scripts/dockerfile.test.mjs` | passou |
| T-322 | `scripts/nginx-conf.test.mjs` | passou (não cobre o prazo de conexão) |

### Critérios do ROADMAP e da spec

| Critério | Evidência | Resultado |
|---|---|---|
| Um merge na `main` publica a imagem com a tag do SHA e move `latest` só depois do smoke | `release.yml` lido: `ci` → `publicar` → `smoke` (pelo digest) → `promover` (trava de ref e topo da `main`, `imagetools create`, confere o digest); `actionlint` e `zizmor` limpos. O ensaio da promoção num registro local, com digest igual, é do implementador, informado pelo orquestrador; não repeti | **PENDENTE DO MERGE** |
| `docker compose up` sobe a stack completa e as três jornadas passam contra ela | A stack sobe (`/health` 200) e as três jornadas passaram duas vezes. A prova da spec é o `npm run smoke` de T-310 a T-319, que não passou inteiro nas rodadas completas | **NÃO ATENDIDO** (T-317) |
| `actionlint` e `zizmor` limpos, actions por SHA, Dependabot configurado | As duas ferramentas acima; 17 `uses:` externos, todos com 40 caracteres; `dependabot.yml` lido: npm (grupos `angular` e `demais`), actions agrupadas, docker, `cooldown` de 7 dias. O GitHub só o processa depois do merge | **ATENDIDO** |
| Lint, Stylelint, tipos, 1164 testes, `test:scripts`, `test:e2e`, `e2e:api` sem regressão | Tabela de comandos | atendido |
| Bundle inicial até 250.000 B | 102.918 B | atendido |
| Imagem final sem root | `docker image inspect`: `nginx` | atendido |
| Lighthouse da imagem em `/` e `/inicio` | Evidência do orquestrador (100 em acessibilidade, boas práticas e SEO); não repeti | citado |

Actions externas: `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1` (9 usos),
`actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1` (5) e
`actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9` (3). Fora elas, só o workflow local
`./.github/workflows/ci.yml`.

### Verificação visual e revisão (evidência do orquestrador, não repetidas)

Imagem em 1280 e 390 px (`docs/capturas/w6-*.png` e `readme-*.png`, 10 arquivos presentes); Lighthouse 100; console
limpo, menos o 400 esperado em `/cdi%`; sem rolagem horizontal. Revisão de arquitetura aprovada, com 3 importantes e 7
menores corrigidos.

### Sem prova

- A release na `main` (tag do SHA, `latest`, digest) e o pacote público no GHCR.
- O smoke no runner Linux do GitHub.
- O Dependabot processado pelo GitHub.

### Ambiente ao final

As stacks `rende-smoke` e `rende-e2e` foram derrubadas pelos scripts; os dois contêineres e a rede de diagnóstico
(`w6diag`) e a imagem `rende-web:w6-verificacao` foram removidos. Ficaram o cache de build (não usei `prune`) e a imagem
`rende-web:w6`, que já existia. `fixedincome-api`, `fixedincome-db` e `freellmapi` seguem com o mesmo id e início;
`../renda-fixa-api` sem alteração; o projeto `rende` não foi subido; nada de push. No repositório, só este arquivo foi
criado.
