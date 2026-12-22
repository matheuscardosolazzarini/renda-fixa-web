# Spec de execução — W6 Entrega

Status: aprovada

Aprovada pelo Matheus em 22/12/2026, com as seis decisões como recomendado e a linha nova no `CLAUDE.md`. No mesmo aviso
ele liberou o Docker e os testes, porque a F16 terminou.

Revisada pelo `revisor-arquitetura` em 22/12/2026: nenhum bloqueante, 9 importantes e 13 menores. O que entrou e o que
ficou de fora está em "Revisão da spec", no fim.

## Contexto

A W5 fechou as telas. Falta entregar: a imagem Nginx com o proxy para a API, o `docker-compose.yml` com a stack
completa, a release no GHCR com smoke e `latest` só depois dele, o Dependabot e o README do projeto. Entram também as
pendências que o `ROADMAP.md` deixou para a W6: a `meta description` (R-09 da W3), o caminho com percent-encoding
inválido (R-05 da W3, parte a) e a origem dos docs da API no `docker build` (P2 da W5).

Fontes: `ROADMAP.md` (W6 e as pendências citadas), `ARQUITETURA.md` (D-01, D-05, D-06, D-13 a D-17), `ESPECIFICACAO.md`
(J-01 a J-03, RNF-01, RNF-02, L-06, L-07) e, como modelo da entrega (D-16), o `release.yml`, o `Dockerfile`, o
`docker-compose.yml` e o `dependabot.yml` da `renda-fixa-api` (só leitura).

Estado conferido em 22/12/2026:

- Branch `w6-entrega`, criada da `main` em `8cf5c4b` (merge do PR #8), árvore limpa. W5 com todos os critérios marcados.
- **Linha de base:** o CI da `main` no `8cf5c4b`, verde (run 50988407066; "Verificações rápidas" 1,6 min, "Build e
  testes" 7,6 min). Lint, testes e build não foram repetidos na máquina, por instrução do Matheus. Os números são os da
  `VALIDACAO-W5.md` e do ROADMAP: 1164 testes Vitest, bundle inicial de 102.920 B gzip (limite de 250.000 B).
- `GET http://localhost:8080/health` responde 200 (`Healthy`).
- **A F16 da API está em andamento nesta máquina.** Até o Matheus avisar que ela terminou: nenhum `docker build`, nenhum
  contêiner novo, nenhum passo de implementação. A pasta `../renda-fixa-api` e os contêineres dela não são tocados em
  momento nenhum.
- A API não aplica migrations ao subir. Quem aplica é a imagem `<sha>-migrator`, que **não tem tag `latest`**
  (`release.yml` da API). A imagem da API não traz o bundle de migração.
- A API limita escritas por IP. Ela só aceita `X-Forwarded-For` de proxies configurados em
  `ForwardedHeaders:KnownNetworks`, lê só o último endereço (`ForwardLimit = 1`) e, sem configuração, confia só no
  loopback.
- Nginx 1.30.9 (lido no código-fonte da tag `release-1.30.9`): uma URL com percent-encoding inválido é recusada com 400
  antes da escolha do `location`, então `try_files` não a alcança. O `error_page 400` do `server` vale para ela. O teste
  T-315 prova isso na imagem.
- O build tem `outputHashing: all`: `main-*.js`, `chunk-*.js`, `styles-*.css` e `media/*.woff2` têm hash de 8 caracteres
  no nome. `index.html` e `favicon.svg` não têm.

## Fora de escopo

- **Adaptar o front à F16 da API** (mensagens novas e o campo `fields`, L-07): ver a decisão 2.
- Publicar o app num servidor com domínio e HTTPS. A entrega da W6 é a imagem no GHCR e o Compose.
- Imagem para outra arquitetura além de `linux/amd64`, assinatura de imagem e varredura de vulnerabilidades: nenhum
  documento pede.
- `Content-Security-Policy` e outros cabeçalhos de segurança: nenhum documento pede. Fica como sugestão ao Matheus.
- `meta description` por rota, SSR e pré-renderização (alternativas descartadas da ARQUITETURA).
- Pendências herdadas da W2, W4 e W5 que o ROADMAP não atribui à W6.
- Qualquer alteração em `../renda-fixa-api` (D-01).

## Decisões citadas

D-01; D-05 e D-13 (API por SHA no ponta a ponta, `latest` no job semanal); D-06 (502 a 504 sem envelope viram a mensagem
de conexão); D-14 (gerador dos números antes do build); D-15 (mesma origem; destino do proxy por variável de ambiente);
D-16 (imagem com a tag do SHA, smoke com a stack completa, `latest` só depois, só na `main`; actions por SHA,
`persist-credentials: false`, permissões mínimas, `zizmor`, Dependabot), **revista pela decisão 1**; D-17.

## Dependências npm autorizadas

Nenhuma. Scripts só com módulos nativos do Node, como os da W3 e da W5.

Imagens usadas, com o digest conferido no Docker Hub em 22/12/2026:

| Imagem | Uso | Motivo |
|---|---|---|
| `node:26.13.1-trixie-slim@sha256:abe7e5a82b61a8ef67b315b85497c9e65173387ccf2f4a029248184b8e020be5` | estágio de build | a versão do `.nvmrc`; Debian (glibc), como o runner do CI |
| `nginx:1.30.9-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce` | imagem final | linha estável, imagem oficial |
| `postgres:16-alpine` | Compose | a mesma do `e2e/compose.yml` |
| `rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667` | CI | a versão já usada na W3 |
| `ghcr.io/zizmorcore/zizmor:1.33.1@sha256:ecd3ffe6158de1322e05a044ed43749bee12b1dccb7e1a7859bc6ac4b2a1c516` | CI | a versão já usada na W3 |

O Dependabot não atualiza imagem citada dentro de `run:`: `actionlint` e `zizmor` sobem à mão.

## Decisões para o Matheus

1. **O Compose fixa a API por SHA, e não na `latest`. Muda a D-16. Recomendo.** A D-16 pede a API `latest`, mas a
   migração só existe como `<sha>-migrator`: com a API em `latest`, um `docker compose up` puro não sabe qual migração
   rodar e a stack não sobe. Com o SHA, as duas imagens são do mesmo commit, e o front roda com a API contra a qual foi
   testado. A `latest` continua coberta pelo `e2e-latest.yml`, com a ressalva da decisão 2. Alternativa: a API publicar também `latest-migrator`, o
   que é fase da API (vira a lacuna L-08) e segura a W6.
2. **Ordem entre a W6 e a adoção da F16: W6 primeiro, no contrato da F15, e a F16 logo em seguida. Recomendo.** O
   front reconhece o campo do erro pelo começo da mensagem da API ("Rate ", "MaturityDate "…), e a F16 troca esses
   textos. O ROADMAP da API já prevê uma rodada do front "logo depois do merge da F16", para ler `fields` e usar
   `Sgs:BaseUrl` com um servidor falso do Banco Central (L-06).
   - **W6 primeiro:** nada do que ela entrega se refaz depois; a adoção troca o SHA nos dois Composes. O custo: da
     publicação da F16 até a adoção, o `e2e-latest.yml` **vai falhar** (`taxa-acima-do-teto`, `exclusao` e
     `falha-parcial` comparam os textos antigos), e a release depende do Banco Central real (decisão 5).
   - **F16 primeiro:** a W6 já nasce com o contrato novo e pode ter o servidor falso no smoke, mas a entrega espera o
     merge da F16 e mais uma rodada do front, que ainda não tem spec.
3. **URL com percent-encoding inválido: o Nginx entrega o app, com status 400. Recomendo.** `error_page 400
   /index.html` faz `/cdi%` abrir a "Página não encontrada" do Rende, porque o `TolerantUrlSerializer` (QA-W5-B03) já
   trata essa URL. O status continua 400. Vale também para `/api/x%`, que o front nunca gera. Alternativa: aceitar a página padrão do Nginx, em inglês e sem saída.
4. **Os números da Sobre o projeto entram prontos no contexto do `docker build`. Recomendo.** O workflow baixa os `docs/`
   da API no SHA do `e2e/compose.yml`, como o CI já faz, e gera o `project-numbers.json` antes do `docker build`. A
   imagem não precisa de rede para os docs nem do ROADMAP no contexto. O build falha com mensagem clara se o JSON
   faltar. Na máquina, o JSON é o do último `npm run numbers`. Alternativa: copiar os `docs/` da API para o contexto e
   gerar dentro da imagem, o que obriga a ter a pasta `.api-docs` também em todo build local.
5. **O smoke da release são as três jornadas, contra a imagem publicada. Recomendo.** Atende aos dois primeiros critérios
   de uma vez. O custo: cada merge na `main` passa a depender do Banco Central (L-06) **três vezes**, no CI do push, no CI
   chamado pela release e no smoke. Em 21/12/2026 a importação não terminou a tempo e derrubou o CI do PR #7. Se falhar, a
   `latest` não se move, e "Re-run failed jobs" repete só o que falhou, com a mesma imagem. No PR, o CI constrói a imagem e testa só o comportamento HTTP dela, para um Dockerfile quebrado não
   chegar à `main`.
6. **Toda ida à `main` gera imagem, sem `paths-ignore` (a API tem). Recomendo.** O critério diz "um merge na `main`
   publica a imagem", e os `docs/` do front mudam a página Sobre o projeto.

**Ação manual do Matheus depois do primeiro merge:** o pacote `renda-fixa-web` nasce privado no GHCR. Para o
`docker compose up` funcionar sem login, ele precisa ser tornado público nas configurações do pacote.

## Implementação

A ordem é a do teste antes do código. No P1, o T-309 vem antes da mudança. A stack e os testes HTTP entram no P2 e rodam
primeiro contra uma imagem mínima (Nginx padrão com o `dist`), para falharem um a um pelo motivo certo. A configuração do
P3 os faz passar.

### P1 — `meta description` (R-09 da W3)

- `src/index.html`: `<meta name="description" content="Junte seus CDBs, LCIs, LCAs e títulos do Tesouro em um lugar só e
  veja quanto fica para você depois do Imposto de Renda e do IOF." />`, numa linha. É a frase de abertura da
  Apresentação. Uma só para todas as rotas.

### P2 — `docker-compose.yml`, script do smoke e testes

**`docker-compose.yml`**, na raiz:

- `name: rende`. Serviços `db`, `migrator`, `api` e `web`, sem `container_name`.
- `db`: `postgres:16-alpine`, com healthcheck e volume nomeado `db-data`, que o Compose prefixa com o projeto. Sem porta
  publicada.
- `migrator` e `api`: as imagens da API no SHA do `e2e/compose.yml`
  (`${RENDE_API_MIGRATOR_TAG:-${RENDE_API_TAG:-<sha>}-migrator}` e `${RENDE_API_TAG:-<sha>}`, como lá). A `api` espera o `migrator` terminar com sucesso.
  Importação do Banco Central ligada. `RateLimiting__WritesPerMinute: ${RENDE_WRITES_PER_MINUTE:-30}`. Sem porta
  publicada, então o Swagger não fica exposto.
- `web`: `${RENDE_WEB_IMAGE:-ghcr.io/matheuscardosolazzarini/renda-fixa-web:latest}`, com `RENDE_API_URL:
  http://api:8080`, publicada em `127.0.0.1:${RENDE_WEB_PORT:-8090}:8080`. Sem
  `depends_on`: a Apresentação e a Sobre abrem mesmo se a migração ou a API falharem.

Portas e projetos, sem repetir nenhum em uso:

| Uso | Projeto | Porta |
|---|---|---|
| `docker compose up` | `rende` | 8090 |
| smoke (`npm run smoke`) | `rende-smoke` | 18090 |
| já em uso, não repetir | `renda-fixa-api`, `rende-e2e`, `rende-e2e-rnf05` | 8080, 5432, 18080, 4200, 4208, 6107 |

**`scripts/smoke.mjs`** (`npm run smoke`), no molde do `e2e-api.mjs`: exige `RENDE_WEB_IMAGE`; recomeça a stack
`rende-smoke` do zero na porta 18090, com 1000 escritas por minuto; roda o Playwright; derruba com `down -v` no fim, com
ou sem falha. O `-p rende-smoke` é fixo no código: o `down -v` nunca alcança o volume do projeto `rende`, que guarda os
dados de quem usa o Compose. Todo comando do script leva `-f docker-compose.yml -p rende-smoke`, inclusive `stop` e
`up`. Em caso de falha, grava `docker compose logs` antes de derrubar. Etapas:

0. espera `/health` responder 200 pelo `web`, por até 2 minutos;
1. projeto `imagem` (T-310 a T-316);
2. com `--http`, pula esta etapa; sem ela, as três jornadas: `--project=chromium-api jornadas`, que traz `api-pronta`,
   `api-vazia`, `j01` e `api-dados` como dependências (o filtro de arquivo não vale para dependências);
3. `docker compose stop api`, projeto `imagem-sem-api` (T-317); `up -d --force-recreate api` e a volta do
   `/health` em até 60 s (T-318).

**Playwright:** `e2e/support/servers.ts` lê `RENDE_APP_URL` para o `APP_URL` (padrão: o de hoje). Com ela definida, o
`playwright.config.ts` não sobe os servidores locais. Projetos novos `imagem` e `imagem-sem-api`, em `e2e/imagem/` e
`e2e/imagem-sem-api/`, fora do projeto `chromium`. Sem a variável, `test:e2e`, `e2e:api` e `e2e:rnf05` não mudam.

**`scripts/api-sha.mjs`** passa a falhar também se o `docker-compose.yml` e o `e2e/compose.yml` fixarem SHAs diferentes.
O CI já roda esse script. A mensagem de falha do `api-pronta` deixa de citar só o `e2e/compose.yml`.

### P3 — Imagem Nginx

**`Dockerfile`**, em dois estágios:

- build: `npm ci` com o `package-lock.json`; confere que `src/app/features/sobre/data/project-numbers.json` existe, senão
  falha dizendo para rodar `npm run numbers`; roda `npx ng build`, e não `npm run build`, porque o `prebuild` geraria os
  números de novo e pediria os `docs/` da API;
- final: copia `dist/renda-fixa-web/browser` e a configuração do Nginx. Roda como o usuário `nginx`, sem root, como a
  imagem da API, na porta 8080, com o pid, os temporários e a configuração gerada em `/tmp`
  (`NGINX_ENVSUBST_OUTPUT_DIR`, incluída pelo `nginx.conf`). Se a pasta não fosse gravável, o entrypoint só escreveria um
  erro no log e o Nginx subiria sem a nossa configuração.

**`.dockerignore`** por lista de permissão: ignora tudo e libera `package*.json`, `angular.json`, `tsconfig*.json`,
`src/`, `public/` e `nginx/`.

**`nginx/nginx.conf`** e **`nginx/default.conf.template`**:

- `RENDE_API_URL` vira o destino do proxy pelo `envsubst` do entrypoint oficial, com `NGINX_ENVSUBST_FILTER` limitado às
  duas variáveis usadas. O destino fica numa variável do Nginx, com o `resolver` do contêiner
  (`NGINX_ENTRYPOINT_LOCAL_RESOLVERS`), `valid=10s` e `resolver_timeout 5s`: o front sobe sem a API e reencontra a API
  recriada, sem reiniciar. `proxy_connect_timeout 3s` (correção da verificação de 22/12/2026: com o endereço de uma API
  parada em cache, o padrão de 60 s segurava o pedido). Sem o `valid`, valeria o TTL de 10 minutos do DNS do Docker. A imagem traz
  `RENDE_API_URL=http://api:8080` como padrão. O valor vai **sem barra final**, que faria o Nginx trocar o caminho.
- `/api`, `/api/…` e `/health` vão para a API com o caminho e a consulta como vieram. `/apiary` não vai. A regra é a do
  `serve-static.mjs`, com `location ^~ /api/`, para `/api/x.json` não cair na regra das extensões. `X-Forwarded-For` com `$proxy_add_x_forwarded_for`, que põe o endereço real no fim, onde a API lê.
  As respostas de erro da API passam intactas (sem `proxy_intercept_errors`), por causa do envelope (D-06).
- Rotas do app: `try_files $uri /index.html`. Arquivo com extensão conhecida (`js`, `css`, `woff`, `woff2`, `svg`, `ico`,
  `png`, `json`, `map`, `txt`) que não existe responde 404, não o `index.html`: um chunk de versão antiga não vira HTML,
  e `/robots.txt` não devolve uma página.
- `error_page 400 /index.html` no `server` (decisão 3).
- Cache: arquivo com hash, `public, max-age=31536000, immutable`; `index.html` e o resto, `no-cache`.
- `gzip` para HTML, JS, CSS, JSON e SVG, porque o orçamento da RNF-01 é medido comprimido. `server_tokens off`.

### P4 — CI

- Job `rapido`: `actionlint` e `zizmor` (modo offline), por imagem com digest, sem action nova. O `zizmor`
  lê `.github/` inteiro, para cobrir também o `dependabot.yml`.
- Job `completo`: depois do build do app, `docker build` da imagem (o JSON dos números já está no workspace) e
  `npm run smoke -- --http`. No fim, com `if: always()`, `docker compose -p rende-smoke down -v`.
- O nome "Build e testes" não muda: é o check do ruleset.

### P5 — Release (`.github/workflows/release.yml`)

Gatilhos: `push` na `main` e `workflow_dispatch`. `permissions: contents: read` no topo; cada job eleva só o que usa.
`concurrency: release`, sem cancelar a execução em andamento.

| Job | Permissões | O que faz |
|---|---|---|
| `ci` | `contents: read` | chama o `ci.yml` (`workflow_call`), com a mesma exceção `self-repository` do `zizmor` da API |
| `publicar` | `contents: read`, `packages: write` | lê o SHA da API, baixa os `docs/`, gera os números, `docker build` com os rótulos `source` e `revision`, login, push da tag do SHA; devolve o **digest**, lido do registro com `docker buildx imagetools inspect` |
| `smoke` | `contents: read`, `packages: read` | login, pull da imagem pelo digest e das imagens da API, logout, `npm ci`, Chromium, `npm run smoke`; relatório do Playwright e logs se falhar |
| `promover` | `contents: read`, `packages: write` | confere a trava, aponta a `latest` para o digest com `docker buildx imagetools create --prefer-index=false` e falha se o digest da `latest` ficar diferente |

- O `npm ci` do runner nunca roda num job com escrita no GHCR. No `publicar`, código de terceiros só roda dentro do
  `docker build`, que não recebe o token, e o login vem depois dele.
- Smoke e `latest` usam o mesmo digest: o que foi testado é o que é promovido. A cópia é feita no registro,
  porque baixar, marcar e empurrar pode reescrever o manifesto e mudar o digest.
- A trava é a da API: só com o ref da `main` e só se o commit ainda for o topo da `main`. Se a consulta falhar, o job
  falha e a `latest` não se move.
- Token por variável de ambiente e `stdin`; valores do contexto entram no shell só por `env`. `package-manager-cache: false`
  no `setup-node` de `publicar` e `smoke`: com `packageManager` no `package.json`, a action liga o cache sozinha
  (`cache-poisoning` do `zizmor`).

### P6 — Dependabot (`.github/dependabot.yml`)

Semanal, com `cooldown` de 7 dias, como na API:

- **npm:** grupo `angular` (`@angular/*`, `@angular-devkit/*`, `angular-eslint`, `@ngrx/*`) e grupo `demais`, os dois só
  com minor e patch. Sem major automático de nenhum pacote do grupo `angular` (D-16). Sem major nem minor do
  `typescript`, porque quem define a faixa é o Angular. Sem major do `@types/node`, que segue o Node do `.nvmrc`.
- **github-actions:** um grupo com todas.
- **docker:** só patch do `nginx`. O `node` fica de fora: sobe à mão, junto com o `.nvmrc` (T-321 acusa a diferença).

### P7 — README e documentos

- **`README.md`** para quem avalia o portfólio, nesta ordem: o que o Rende faz, duas capturas (Início e Detalhe, com dados
  fictícios), como rodar com `docker compose up` (endereço `http://localhost:8090`, espera de até 3 minutos pela
  importação do Banco Central na primeira subida, `docker compose down` para parar e o aviso de que `down -v` apaga os
  dados), arquitetura em resumo com o link da API, qualidade, entrega e os links dos documentos. A seção
  "Desenvolvimento" atual continua, no fim, com `npm run smoke` e o build local da imagem. A frase solta sobre o CI, que
  hoje corta a lista de scripts, volta para o lugar.
- **`ARQUITETURA.md`:** D-16 revista com data e motivo (decisões 1, 5 e 6); D-15 com `RENDE_API_URL` e o 400.
- **`ROADMAP.md`:** R-09, R-05(a) e a pendência do P2 da W5 fechadas; adoção da F16 registrada (decisão 2). A seção W6
  recebe a evidência com "N testes Vitest" **já no PR da fase**: o `project-numbers.mjs` procura esse número na última
  seção com todos os critérios marcados e, sem ele, quebraria lint, tipos, testes e build no dia em que o último critério
  fosse marcado. Conferir com `npm run numbers` sobre uma cópia com a seção toda marcada.
- **`ESPECIFICACAO.md`:** situação da L-06 e da L-07 depois da F16.
- **Comentários do `e2e/compose.yml`, do `api-sha.mjs` e do `ci.yml`:** o SHA da API passa a morar em dois arquivos,
  conferidos pelo script.
- **`CLAUDE.md`:** proponho uma linha, a aprovar junto com esta spec: nunca `down -v` no projeto `rende`, cujo volume
  guarda os dados de quem usa o Compose.

## Testes

A W6 não tem CA próprio na `ESPECIFICACAO.md`: os testes provam os critérios do ROADMAP e as pendências.

| Teste | Onde | O que prova |
|---|---|---|
| T-309 | `e2e/`, projeto `chromium` | o `index.html` do build tem uma `meta description` com o texto do P1 |
| T-310 | `e2e/imagem/` | `/`, `/inicio` e `/investimentos/x` respondem 200 com o app e `no-cache` |
| T-311 | `e2e/imagem/` | `main-*.js` e um `.woff2` têm `immutable`; JS e CSS vêm com `gzip` |
| T-312 | `e2e/imagem/` | `/chunk-inexistente.js` e `/robots.txt` respondem 404, sem o app |
| T-313 | `e2e/imagem/` | `/health` responde `Healthy`; `/api/Assets` traz o envelope; `/apiary` abre o app; `/api/x.json` vai para a API |
| T-314 | `e2e/imagem/` | consulta, corpo de `POST` inválido e 400 da API passam intactos, com o envelope |
| T-315 | `e2e/imagem/` | `/cdi%` e `/cdi%/x` respondem 400 com o app, e o navegador mostra "Página não encontrada" |
| T-316 | `e2e/imagem/` | o cabeçalho `Server` não traz a versão do Nginx |
| T-317 | `e2e/imagem-sem-api/` | API parada: `/` abre, `/api/Assets` dá 502 ou 504 em menos de 10 s e a Início mostra a mensagem de conexão |
| T-318 | `scripts/smoke.mjs` | a API é recriada e `/health` volta a 200 sem reiniciar o `web` |
| T-319 | jornadas existentes | J-01, J-02 e J-03 passam contra o `docker-compose.yml` |
| T-320 | `scripts/api-sha.test.mjs` | SHAs diferentes entre os dois Composes falham |
| T-321 | `scripts/dockerfile.test.mjs` | a versão do Node do `Dockerfile` é a do `.nvmrc`; as duas bases têm digest |
| T-322 | `scripts/nginx-conf.test.mjs` | o `resolver` tem `valid=` e `resolver_timeout` menor que os 15 s de espera do front; `proxy_connect_timeout` cabe três vezes nessa espera; o `X-Forwarded-For` não é anulado |

## Critérios de conclusão

| Critério do ROADMAP | Como se prova |
|---|---|
| Um merge na `main` publica a imagem com a tag do SHA e move `latest` só depois do smoke | Antes do merge: leitura do `release.yml`, `actionlint` e `zizmor`. **A prova é a primeira execução na `main`**: o critério só é marcado depois do merge, com o link do run e o digest igual nas duas tags |
| `docker compose up` sobe a stack completa e as três jornadas passam contra ela | `npm run smoke` com a imagem construída na máquina (T-310 a T-319) |
| `actionlint` e `zizmor` limpos, actions por SHA, Dependabot configurado | Saída das duas ferramentas nos três workflows; todo `uses:` externo com SHA de 40 caracteres; `dependabot.yml` lido no P6 |

Também: lint, Stylelint, tipos, 1164 testes Vitest, `test:scripts`, `test:e2e` e `e2e:api` sem regressão; bundle inicial
dentro de 250.000 B; Lighthouse da Apresentação e da Início, servidas pela imagem, com SEO sem a falha da descrição e
acessibilidade 100; imagem final sem root (`docker inspect`).

A fase não tem tela nem componente novo. Por isso a revisão é só do `revisor-arquitetura`, e o QA exploratório não se
aplica. A verificação visual fica na Apresentação e na Início servidas pela imagem, em 1280 e 390 px.

## Riscos

- **Banco Central fora do ar** (L-06): segura o CI, o smoke e a `latest`, três chances por merge. Repete-se com "Re-run
  failed jobs". O `workflow_dispatch` reconstrói a imagem e troca o digest da tag do SHA.
- **Merges muito próximos:** o GitHub guarda só a execução mais recente na fila, e um merge do meio pode ficar sem imagem,
  como na API. A `latest` acaba no commit certo.
- **CI em dobro na `main`:** o push roda o `ci.yml` e a release o chama de novo, como na API. Cerca de 9 minutos a mais.
- **`latest` do front e SHA da API:** quem tem um `docker-compose.yml` antigo recebe o front novo com a API antiga. O
  README manda atualizar o arquivo junto.
- **Limite de escritas atrás do proxy:** sem `ForwardedHeaders:KnownNetworks`, todos que passam pelo mesmo Nginx dividem o
  limite de 30 escritas por minuto. No Compose, de uso local, não faz diferença. Num servidor, é configuração da API.

## Relatório

Ao fim: arquivos criados, testes antes e depois, bundle antes e depois, tamanho da imagem, saída do `actionlint` e do
`zizmor`, duração do smoke, o que ficou para depois do merge e a mensagem de commit sugerida (`W6: entrega`), sem
`Co-Authored-By`.

## Revisão da spec (22/12/2026)

`revisor-arquitetura`: aprovada com condição, sem bloqueante, 9 importantes e 13 menores. O `revisor-ux` não entrou,
porque a fase não tem tela nem componente.

**Importantes, todos incorporados:** I-1 (ordem entre a W6 e a F16 e a dependência tripla do Banco Central, decisões 2 e
5); I-2 (o job semanal vai falhar, com os três testes citados); I-3 (número de testes na seção W6 do ROADMAP); I-4 (cache
automático do `setup-node`); I-5 (`contents: read` em cada job); I-6 (promoção no registro, com conferência do digest); I-7
(`valid=10s` e API recriada no T-318); I-8 (pasta gravável para a configuração gerada); I-9 (testes que falham pelo motivo
certo e espera pelo `/health`).

**Menores:** incorporados 12 dos 13. No 11 (merges seguidos), ficou o registro do risco, sem `queue: max`: não confirmei a
opção na documentação do GitHub, e o comportamento de hoje é o mesmo da API.

**Ainda sem prova:** nada foi executado (Docker reservado para a F16). O `error_page 400` foi conferido só no código-fonte
do Nginx; o T-315 é a prova. `actionlint` e `zizmor` rodam no P4.
