# renda-fixa-web

## Desenvolvimento

Pré-requisito: Node 26. A versão exata está em `.nvmrc` (26.13.1).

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
- `npm run api:snapshot`: baixa o contrato OpenAPI da API no ar para `openapi/renda-fixa-api.json`.
- `npm run api:types`: gera `src/app/api/schema.ts` a partir do snapshot.
- `npm run api:types:check`: falha se `schema.ts` não corresponder ao snapshot.
- `npm run storybook`: sobe o Storybook em desenvolvimento, com as histórias dos componentes de `shared/ui`.
- `npm run build-storybook`: gera o Storybook estático em `storybook-static/`.
- `npx playwright install chromium`: instala o Chromium do Playwright. Basta uma vez por máquina.
- `npm run e2e:full`: na máquina, compila o app e o Storybook e roda o ponta a ponta. Não é usado no CI.
- `npm run test:e2e`: roda o Playwright sobre os builds já feitos (`dist/` e `storybook-static/`). Não compila nada, então rode `e2e:full` ou os dois builds antes.
- `npm run check:contrast`: confere o contraste AA (WCAG 2.2) dos tokens semânticos.
- `npm run check:no-external`: confere que o build não depende de recurso externo, como CDN de fontes.

Para atualizar o contrato, com a API no ar, rode `npm run api:snapshot` e depois `npm run api:types`. Revise o diff de
`openapi/` e de `src/app/api/schema.ts` antes de commitar. Não edite `schema.ts` à mão.
