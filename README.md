# Rende

![CI](https://github.com/matheuscardosolazzarini/renda-fixa-web/actions/workflows/ci.yml/badge.svg) ![Release](https://github.com/matheuscardosolazzarini/renda-fixa-web/actions/workflows/release.yml/badge.svg)

O Rende junta CDBs, LCIs, LCAs e títulos do Tesouro num lugar só e mostra quanto fica para você depois do Imposto de
Renda e do IOF, hoje e no vencimento. É o front-end em Angular da
[renda-fixa-api](https://github.com/matheuscardosolazzarini/renda-fixa-api), que faz todos os cálculos.

![Início do Rende, com o valor que a pessoa recebe se resgatar hoje e a lista de investimentos](docs/capturas/readme-inicio.png)

![Detalhe de um CDB, com o valor de hoje, o valor no vencimento e o gráfico de projeção](docs/capturas/readme-detalhe.png)

As capturas usam dados fictícios.

## Como rodar

Precisa só do Docker e do Git:

```bash
git clone https://github.com/matheuscardosolazzarini/renda-fixa-web.git
cd renda-fixa-web
docker compose up -d
```

Abra <http://localhost:8090>. A stack tem o PostgreSQL, a API e o front, já com o banco criado.

Na primeira vez, a API importa o CDI e a inflação do Banco Central, o que pode levar até 3 minutos. Até terminar, as
telas com valores podem mostrar um erro; use "Tentar de novo".

- Para parar, sem perder nada: `docker compose down`.
- **`docker compose down -v` apaga os investimentos cadastrados.**
- Para usar outra porta, defina a variável `RENDE_WEB_PORT` antes do `up` (no PowerShell, `$env:RENDE_WEB_PORT = '9000'`).
- O app só abre por `localhost`, `127.0.0.1` e `[::1]`, em qualquer porta; outro nome recebe 421. Para mudar a lista,
  defina `RENDE_ALLOWED_HOSTS` antes do `up`, com os nomes separados por espaço. Vazia, o contêiner do front não sobe.
- Para atualizar: `git pull`, `docker compose pull` e `docker compose up -d`. O `git pull` vem primeiro porque o
  `docker-compose.yml` fixa a versão da API com que o front foi testado.

## Arquitetura

```
navegador ──> Nginx (imagem do front) ──┬── /             arquivos do Angular
                                        └── /api, /health  API em .NET ──> PostgreSQL
```

- **Angular 22** standalone, zoneless e OnPush, com signals, `httpResource` e um SignalStore do NgRx só onde há estado
  compartilhado.
- **Nenhum cálculo de dinheiro no front.** Os valores vêm prontos da API; o front formata e desenha.
- **Contrato tipado** a partir do OpenAPI da API. O CI falha se os tipos divergirem do contrato versionado.
- **Design system próprio**, com tokens, Storybook e gráficos em SVG, sem biblioteca visual.
- **Fronteiras entre camadas** verificadas pelo ESLint.
- **Uma origem só:** o Nginx repassa `/api`, então não há CORS nem URL da API no build.

## Qualidade e entrega

- Testes unitários com Vitest, escritos antes do código, com pelo menos 80% de cobertura em `core`, `shared` e nos
  serviços.
- Ponta a ponta com Playwright contra a API de verdade, com `axe` em cada tela. A meta de acessibilidade é a WCAG 2.2 AA.
- Bundle inicial limitado a 250 KB comprimidos no CI.
- Cada merge na `main` publica uma imagem com a tag do commit. Ela só vira `latest` depois que as três jornadas do
  usuário passam contra a imagem publicada.
- Actions fixadas por SHA, permissões mínimas por job, `actionlint` e `zizmor` no CI, e Dependabot.

## Documentos

- [Especificação](docs/ESPECIFICACAO.md): telas, regras de interface e critérios de aceite.
- [Arquitetura](docs/ARQUITETURA.md): as decisões, com o motivo e as alternativas descartadas.
- [Design](docs/DESIGN.md): tokens, linguagem, estados e movimento.
- [Roadmap](docs/ROADMAP.md): as fases, com a evidência de cada critério. Cada fase tem uma spec, uma validação
  independente e, quando tem tela, um QA exploratório.

## Desenvolvimento

Pré-requisitos:

- Node 26. A versão exata está em `.nvmrc` (26.13.1).
- O repositório [renda-fixa-api](https://github.com/matheuscardosolazzarini/renda-fixa-api) clonado ao lado deste, mesmo
  sem subir a API: `npm start`, `build`, `test`, `lint` e `typecheck` leem os `docs/` dele para gerar os números da página
  Sobre o projeto. Se ele estiver em outro lugar, aponte `RENDE_API_DOCS` para a pasta `docs`.

```bash
npm ci
```

Para as telas com dados, suba a API (repositório `renda-fixa-api`, porta 8080, Swagger em `/swagger`):

```bash
cd ../renda-fixa-api
docker compose up -d
```

Depois, na pasta deste repositório:

```bash
npm start
```

`npm start` sobe o `ng serve` em `http://localhost:4200` e encaminha `/api` e `/health` para a API (`proxy.conf.json`).

Scripts:

- `npm run lint`: ESLint, com as fronteiras entre camadas, sem aviso.
- `npm run lint:styles`: Stylelint nos arquivos SCSS.
- `npm run format`: Prettier, reescreve os arquivos.
- `npm run format:check`: Prettier, só confere.
- `npm run typecheck`: verificação de tipos do app e dos testes.
- `npm test`: testes unitários com Vitest, sem modo de observação.
- `npm run test:coverage`: testes com cobertura; falha se `core` e `shared` ficarem abaixo de 80%.
- `npm run build`: build de produção.
- `npm run build:budget`: confere o orçamento de 250 KB comprimidos do bundle inicial (RNF-01). Precisa do build antes.
- `npm run api:snapshot`: baixa o contrato OpenAPI para `openapi/renda-fixa-api.json`. Sem argumento, usa a API da porta 8080; para a imagem do SHA dos Composes, os comandos estão em `scripts/api-snapshot.mjs`.
- `npm run api:types`: gera `src/app/api/schema.ts` a partir do snapshot.
- `npm run api:types:check`: falha se `schema.ts` não corresponder ao snapshot.
- `npm run storybook`: sobe o Storybook em desenvolvimento, com as histórias dos componentes de `shared/ui`.
- `npm run build-storybook`: gera o Storybook estático em `storybook-static/`.
- `npx playwright install chromium firefox`: instala os navegadores do Playwright. Basta uma vez por máquina. No Linux, `--with-deps` instala também as bibliotecas do sistema que eles exigem (é o que o CI faz).
- `npm run e2e:full`: na máquina, compila o app e o Storybook e roda o ponta a ponta sem API. Não é usado no CI.
- `npm run test:e2e`: roda os projetos do Playwright que não precisam da API (`chromium` e `firefox-componentes`) sobre os builds já feitos (`dist/` e `storybook-static/`). Não compila nada, então rode `e2e:full` ou os dois builds antes. Não sobe nem derruba nada.
- `npm run e2e:api`: ponta a ponta contra a API real. Precisa do Docker. Sobe `e2e/compose.yml` (PostgreSQL 16 e a API pela tag do SHA no GHCR, em `127.0.0.1:18080`), roda os projetos `chromium-api` e `firefox` com as dependências deles (`api-pronta`, `api-vazia`, `api-dados`) e derruba a stack com `down -v` no fim, com ou sem falha. Começa sempre com o banco vazio. A imagem é pública: o pull é anônimo. O CDI e o IPCA vêm de um servidor falso do SGS (`e2e/compose.sgs.yml`), com cotações reais gravadas: o Banco Central não é chamado. Se falhar, os logs da stack ficam em `test-results/e2e-api-compose.log`.
- `npm run e2e:rnf05`: medição do RNF-05 (cinquenta depósitos, mediana de cinco medições). Usa uma stack própria, com `down -v` no fim. Fica fora do CI.
- `npm run smoke`: testa a imagem de `RENDE_WEB_IMAGE` com a stack do `docker-compose.yml`, no projeto `rende-smoke` e na porta 18090: o que o Nginx entrega e repassa, os nomes que ele aceita e recusa, as três jornadas e a API parada. Derruba tudo com `down -v` no fim. As cotações vêm do mesmo servidor falso do `e2e:api`. Com `-- --http`, pula as jornadas.
- `npm run check:contrast`: confere o contraste AA (WCAG 2.2) dos tokens semânticos.
- `npm run check:no-external`: confere que o build não depende de recurso externo, como CDN de fontes.

O CI (`.github/workflows/ci.yml`) roda tudo o que é de ponta a ponta, exceto o `rnf-05`: `npm run test:e2e`, `npm run e2e:api` e, contra a imagem construída no próprio job, `npm run smoke -- --http`. A release (`release.yml`) roda o `npm run smoke` completo contra a imagem publicada.

Para construir e testar a imagem na máquina (no PowerShell, defina a variável com `$env:RENDE_WEB_IMAGE = 'rende-web:local'`):

```bash
npm run numbers
docker build -t rende-web:local .
RENDE_WEB_IMAGE=rende-web:local npm run smoke
```

Para subir a stack do `e2e/compose.yml` à mão, sem os testes, use `docker compose --project-directory . -f e2e/compose.yml -f e2e/compose.sgs.yml up -d` e derrube com o mesmo comando, trocando `up -d` por `down -v`. Sem o segundo arquivo, a API importa do Banco Central real. Nunca aponte esses comandos para o Compose da `renda-fixa-api` nem para o `docker-compose.yml` deste repositório: os volumes deles guardam dados reais.

Para atualizar o contrato, troque o SHA da API nos dois Composes (`docker-compose.yml` e `e2e/compose.yml`), baixe o
snapshot da imagem desse SHA com os comandos do topo de `scripts/api-snapshot.mjs` e rode `npm run api:types`. Não use a API
da porta 8080 para isso: ela é construída na máquina e pode ser de outro commit. Revise o diff de `openapi/` e de `src/app/api/schema.ts` antes de commitar. Não edite `schema.ts` à mão.
