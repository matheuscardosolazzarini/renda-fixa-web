# Rende

![Release](https://github.com/matheuscardosolazzarini/renda-fixa-web/actions/workflows/release.yml/badge.svg)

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

Abra <http://localhost:8090> e crie a sua conta, com um e-mail e uma senha de 15 a 128 caracteres. A stack tem o front, a
API, o serviço de login e um PostgreSQL para cada um dos dois, já com os bancos criados.

Para experimentar sem criar conta, entre com a de demonstração: `demo@example.com`, senha `rende-demonstracao`. Ela começa
vazia: cadastre um investimento para ver as telas com valores. **A senha é pública: não guarde dados reais nessa conta.**

Na primeira vez, a API importa o CDI e a inflação do Banco Central, o que pode levar até 3 minutos. Até terminar, as
telas com valores podem mostrar um erro; use "Tentar de novo".

### Contas e dados

- Cada conta vê só a própria carteira. A Apresentação, a tela CDI e inflação e a Sobre o projeto abrem sem conta.
- **Não há recuperação de senha.** Quem esquece a senha perde o acesso à carteira da conta.
- Para parar, sem perder nada: `docker compose down`.
- **`docker compose down -v` apaga os investimentos, os depósitos e as contas.**
- Não apague só o volume `auth-db-data`, o das contas: as carteiras ficariam sem dono para sempre, mesmo que você crie
  outra conta com o mesmo e-mail.

### Endereço, porta e rede

- Abra por `localhost` ou `127.0.0.1`. O Compose publica a porta só em `127.0.0.1`, para uso na própria máquina.
- Com outro nome, o login só funciona em HTTPS: em `http`, o navegador não guarda o cookie de sessão. O app também só
  responde aos nomes de `RENDE_ALLOWED_HOSTS` (padrão `localhost 127.0.0.1 [::1]`); os outros recebem 421. Para mudar a
  lista, defina a variável antes do `up`, com os nomes separados por espaço. Vazia, o contêiner do front não sobe.
- Para usar outra porta, defina a variável `RENDE_WEB_PORT` antes do `up` (no PowerShell,
  `$env:RENDE_WEB_PORT = '9000'`).
- O navegador não separa cookies por porta. Com dois Rende no ar ao mesmo tempo, abra um por `localhost` e o outro por
  `127.0.0.1`. Senão, entrar em um derruba a sessão do outro.
- A stack usa a rede `10.213.98.0/28`, com o front no IP fixo `10.213.98.10`. Se essa faixa já estiver em uso, troque as
  três variáveis juntas: `RENDE_SUBNET` (a rede), `RENDE_IP_RANGE` (de onde o Docker tira os outros IPs, sem o do front) e
  `RENDE_WEB_IP` (o do front). Por exemplo: `10.213.99.0/28`, `10.213.99.0/29` e `10.213.99.10`. Elas precisam estar
  definidas sempre que você rodar `docker compose up`.

### Atualizar

Rode `git pull`, `docker compose pull` e `docker compose up -d`. O `git pull` vem primeiro porque o
`docker-compose.yml` fixa as versões da API e do login com que o front foi testado.

### Tirar a conta de demonstração

1. Crie o arquivo `compose.override.yml` na pasta do repositório:

   ```yaml
   services:
     auth:
       environment:
         DemoUser__Email: !reset null
         DemoUser__Password: !reset null
   ```

2. Rode `docker compose up -d`. Com o arquivo, a conta não é mais criada.
3. Se a stack já tinha subido sem esse arquivo, a conta existe e precisa ser apagada do banco do login. `DELETE 1` confirma.
   No Bash:

   ```bash
   echo 'DELETE FROM "USERS" WHERE "NORMALIZED_EMAIL" = '"'"'DEMO@EXAMPLE.COM'"'"';' | docker compose exec -T auth-db psql -U rende_auth -d rende_auth
   ```

   No PowerShell:

   ```powershell
   'DELETE FROM "USERS" WHERE "NORMALIZED_EMAIL" = ''DEMO@EXAMPLE.COM'';' | docker compose exec -T auth-db psql -U rende_auth -d rende_auth
   ```

Os investimentos cadastrados nela ficam no banco, sem dono. Mantenha o `compose.override.yml`: sem ele, o próximo `up`
cria a conta de novo. Tire-o da pasta só se voltar a uma versão sem login: nela não há o serviço `auth`, e o
`docker compose` falha com o arquivo.

### Atualizar de uma versão sem login

A partir desta versão, cada investimento pertence a uma conta. Os que você já cadastrou não têm dono e **não podem ser
levados para a versão nova**: a atualização para, sem apagar nada, enquanto eles existirem.

1. Anote o que quiser cadastrar de novo. Para guardar também uma cópia do banco:

   ```bash
   docker compose exec -T db pg_dump -U fixedincome -d fixedincome -Fc -f //tmp/rende.dump
   docker compose cp db:/tmp/rende.dump ./rende-antes-do-login.dump
   docker compose exec -T db pg_restore -f //dev/null //tmp/rende.dump
   ```

   Escreva `//tmp` e `//dev` com duas barras, como está: no Git Bash, uma só não funciona. O último comando lê a cópia
   inteira e não mostra nada quando dá certo. Se a cópia estiver incompleta ou estragada, aparece uma linha que começa por
   `pg_restore: error:`. **Só siga se os três terminarem sem erro e o arquivo `rende-antes-do-login.dump` existir e não
   estiver vazio.** Ele só serve para a versão antiga.

   O arquivo guarda a sua carteira em claro, sem senha: quem o abrir vê tudo. Apague quando não servir mais.
2. Apague os investimentos e os depósitos. **Não dá para desfazer.**

   ```bash
   docker compose exec -T db psql -1 -v ON_ERROR_STOP=1 -U fixedincome -d fixedincome -c "DELETE FROM position" -c "DELETE FROM fixed_income_asset"
   ```

3. Atualize: `git pull`, `docker compose pull` e `docker compose up -d`.
4. Abra <http://localhost:8090> e crie a sua conta.

Se você já atualizou e o `up` falhou no `migrator`, veja o motivo com `docker compose logs migrator`. Com "Ainda há
investimentos ou depósitos sem dono", nada foi apagado: faça os passos 1 e 2 e repita o `up -d`.

Para continuar na versão antiga, com os seus dados: `git checkout c219cb8` e suba com
`RENDE_WEB_IMAGE=ghcr.io/matheuscardosolazzarini/renda-fixa-web:c219cb8f82ab96ca0e644c0a67c98bcf28fdc942`. A variável
precisa estar definida em todo `up` da versão antiga. Quando quiser atualizar, apague a variável e rode `git checkout main`
antes do passo 3.

Para recuperar a cópia, com a versão antiga no ar. **Isto troca o que estiver no banco pelo que está na cópia:**

```bash
docker compose cp ./rende-antes-do-login.dump db:/tmp/rende.dump
docker compose exec -T db pg_restore -U fixedincome -d fixedincome --clean --if-exists --single-transaction //tmp/rende.dump
```

## Arquitetura

```
navegador ──> Nginx (imagem do front) ──┬── /             arquivos do Angular
                                        ├── /api/auth     login em .NET ──> PostgreSQL do login
                                        │                     ▲ chave pública
                                        └── /api, /health  API em .NET ──> PostgreSQL da carteira
```

- **Angular 22** standalone, zoneless e OnPush, com signals, `httpResource` e um SignalStore do NgRx só onde há estado
  compartilhado.
- **Nenhum cálculo de dinheiro no front.** Os valores vêm prontos da API; o front formata e desenha.
- **Login em um serviço à parte,** o [renda-fixa-auth](https://github.com/matheuscardosolazzarini/renda-fixa-auth). O token
  de acesso fica só na memória da aba, e o de renovação, num cookie que o script não lê.
- **Contrato tipado** a partir do OpenAPI da API e do login. O CI falha se os tipos divergirem do contrato versionado.
- **Design system próprio**, com tokens, Storybook e gráficos em SVG, sem biblioteca visual.
- **Fronteiras entre camadas** verificadas pelo ESLint.
- **Uma origem só:** o Nginx repassa `/api`, então não há CORS nem URL da API no build.

## Qualidade e entrega

- Testes unitários com Vitest, escritos antes do código, com pelo menos 80% de cobertura em `core`, `shared` e nos
  serviços.
- Ponta a ponta com Playwright contra a API e o login de verdade, com duas contas e `axe` em cada tela. A meta de
  acessibilidade é a WCAG 2.2 AA.
- `Content-Security-Policy` sem `unsafe-inline`, com um nonce por resposta e Trusted Types. Os testes contra o Nginx falham
  se uma tela a violar.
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

Para as telas com dados, suba a stack de desenvolvimento, que tem a API e o login próprios (precisa do Docker), e depois o
app:

```bash
npm run dev:stack
npm start
```

`npm start` sobe o `ng serve` em `http://localhost:4200` e encaminha `/api` e `/health` para a stack `rende-dev`, em
`127.0.0.1:18082` (`proxy.conf.json`). O que você gravar ali não toca os dados do `docker compose up`. Crie uma conta ou
use a de demonstração. `npm run dev:stack:down` derruba a stack e apaga os dados dela.

Se o app do `docker compose up` também estiver aberto, use-o por `127.0.0.1:8090`: o `ng serve` está em `localhost`, e os
dois dividiriam o cookie.

Para usar a API e o login do Compose da `renda-fixa-api` (portas 8080 e 8082), já no ar, rode
`npm start -- --proxy-config proxy.api-local.conf.json`. O que você gravar vai para os dados daquela stack.

Scripts:

- `npm run lint`: ESLint, com as fronteiras entre camadas, sem aviso.
- `npm run lint:styles`: Stylelint nos arquivos SCSS.
- `npm run dev:stack` e `npm run dev:stack:down`: sobem e derrubam a stack de desenvolvimento (a de `e2e/compose.yml`, no projeto `rende-dev`, na porta 18082). Derrubar apaga os dados dela.
- `npm run format`: Prettier, reescreve os arquivos.
- `npm run format:check`: Prettier, só confere.
- `npm run typecheck`: verificação de tipos do app e dos testes.
- `npm test`: testes unitários com Vitest, sem modo de observação.
- `npm run test:coverage`: testes com cobertura; falha se `core` e `shared` ficarem abaixo de 80%.
- `npm run build`: build de produção.
- `npm run build:budget`: confere o orçamento de 250 KB comprimidos do bundle inicial (RNF-01). Precisa do build antes.
- `npm run api:snapshot`: baixa um contrato OpenAPI. Sem argumento, o da API da porta 8080, em `openapi/renda-fixa-api.json`; com o endereço e o destino, outro, como o do login, em `openapi/renda-fixa-auth.json`. Para baixar das imagens dos SHAs dos Composes, os comandos estão no topo de `scripts/api-snapshot.mjs`.
- `npm run api:types`: gera `src/app/api/schema.ts` (API) e `src/app/api/auth-schema.ts` (login) a partir dos snapshots.
- `npm run api:types:check`: falha se um dos dois não corresponder ao snapshot.
- `npm run storybook`: sobe o Storybook em desenvolvimento, com as histórias dos componentes de `shared/ui`.
- `npm run build-storybook`: gera o Storybook estático em `storybook-static/`.
- `npx playwright install chromium firefox`: instala os navegadores do Playwright. Basta uma vez por máquina. No Linux, `--with-deps` instala também as bibliotecas do sistema que eles exigem (é o que o CI faz).
- `npm run e2e:full`: na máquina, compila o app e o Storybook e roda o ponta a ponta sem API. Não é usado no CI.
- `npm run test:e2e`: roda os projetos do Playwright que não precisam da API nem do login (`chromium` e `firefox-componentes`) sobre os builds já feitos (`dist/` e `storybook-static/`). Não compila nada, então rode `e2e:full` ou os dois builds antes. Não sobe nem derruba nada.
- `npm run e2e:api`: ponta a ponta contra a API e o login de verdade. Precisa do Docker e de um `npm run build` antes: o app testado é o `dist/` servido pelo Nginx do repositório, com o proxy e a CSP de verdade. Sobe `e2e/compose.yml` (dois PostgreSQL, a API e o login pelos SHAs no GHCR e o Nginx em `127.0.0.1:18080`), roda os projetos `chromium-api`, `firefox`, `escritas`, `conta`, `conta-firefox` e `conta-login-parado`, com os que eles exigem antes, e derruba a stack com `down -v` no fim, com ou sem falha. Começa sempre com os bancos vazios. O CDI e o IPCA vêm de um servidor falso do SGS (`e2e/compose.sgs.yml`), com cotações reais gravadas: o Banco Central não é chamado. `RENDE_API_TAG` e `RENDE_AUTH_TAG` trocam a versão da API e a do login. Com `-- --parte=carteira` ou `-- --parte=contas`, roda só uma das duas partes, como o CI faz. Se falhar, os logs da stack ficam em `test-results/e2e-api-compose.log`.
- `npm run e2e:rnf05`: medição do RNF-05 (cinquenta depósitos, mediana de cinco medições). Usa uma stack própria, com `down -v` no fim. Fica fora do CI.
- `npm run smoke`: testa a imagem de `RENDE_WEB_IMAGE` com a stack do `docker-compose.yml`, no projeto `rende-smoke` e na porta 18090: o que o Nginx entrega e repassa, os nomes que ele aceita e recusa, as três jornadas, a API parada e, por último, o limite de tentativas de login. Derruba tudo com `down -v` no fim. As cotações vêm do mesmo servidor falso do `e2e:api`. Com `-- --http`, pula as jornadas.
- `npm run check:contrast`: confere o contraste AA (WCAG 2.2) dos tokens semânticos.
- `npm run check:no-external`: confere que o build não depende de recurso externo, como CDN de fontes.

O CI (`.github/workflows/ci.yml`) roda tudo o que é de ponta a ponta, exceto o `rnf-05`, em jobs paralelos: `npm run test:e2e` em duas partes (`--shard`), `npm run e2e:api` nas duas partes dele e, contra a imagem construída no próprio job, `npm run smoke -- --http`. O check "Build e testes" só passa se todos passarem. Na `main`, quem roda o CI é a release (`release.yml`), antes de publicar a imagem; depois ela roda o `npm run smoke` completo contra a imagem publicada.

Para construir e testar a imagem na máquina (no PowerShell, defina a variável com `$env:RENDE_WEB_IMAGE = 'rende-web:local'`):

```bash
npm run numbers
docker build -t rende-web:local .
RENDE_WEB_IMAGE=rende-web:local npm run smoke
```

A stack de desenvolvimento e a do ponta a ponta usam o `e2e/compose.yml`, com o servidor falso do SGS no lugar do Banco
Central. Nunca rode `docker compose down -v` no `docker-compose.yml` deste repositório nem no da `renda-fixa-api`: os
volumes deles guardam dados reais.

Para atualizar um contrato, troque o SHA da API ou o do login nos dois Composes (`docker-compose.yml` e
`e2e/compose.yml`), baixe o snapshot da imagem desse SHA com os comandos do topo de `scripts/api-snapshot.mjs` e rode
`npm run api:types`. Não use o que está no ar nas portas 8080 e 8082: é construído na máquina e pode ser de outro commit.
Revise o diff de `openapi/` e de `src/app/api/` antes de commitar. Não edite os arquivos gerados à mão.
