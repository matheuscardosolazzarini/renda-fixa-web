# renda-fixa-web

Front-end em Angular 22 da renda-fixa-api. Leia antes de qualquer tarefa:

- `docs/ARQUITETURA.md`: decisões D-01 a D-17. Elas prevalecem sobre qualquer suposição.
- `docs/ESPECIFICACAO.md`: telas, regras de interface (UI-xx) e lacunas da API.
- `docs/ROADMAP.md`: fase atual e critérios.
- `docs/DESIGN.md`: tokens, linguagem, estados e movimento. Fonte do visual; prevalece sobre o canvas.

## A API

- Fica em `../renda-fixa-api` (mesmo workspace). Leia para conferir o contrato: DTOs em
  `src/FixedIncome.Application/DTOs`, controllers em `src/FixedIncome.Api/Controllers`, regras em `docs/ESPECIFICACAO.md`.
- **Nunca altere a API a partir deste repositório** (D-01). Se o front precisar de mudança no contrato, registre como
  lacuna na `ESPECIFICACAO.md` e pare.
- Para rodar a API localmente: `docker compose up -d` em `../renda-fixa-api` (porta 8080, Swagger em `/swagger`).
- Você pode subir a API quando precisar (verificação, snapshot do contrato, ponta a ponta), sem perguntar antes:
  `docker compose up -d` em `../renda-fixa-api`, e conferir com `GET http://localhost:8080/health`. Para parar, só
  `docker compose stop`. **Nunca** `docker compose down -v` no Compose da API: o volume `fixedincome-db-data` guarda os
  dados do Matheus. A stack do ponta a ponta (`e2e/compose.yml`, W3) é outra e pode ser derrubada com `down -v`.
- **Nunca** `down -v` no projeto `rende` (o `docker-compose.yml` deste repositório): o volume dele guarda os dados de quem
  usa o Compose. O smoke usa o projeto `rende-smoke`, que pode ser derrubado com `down -v`.

## Convenções

- Standalone, zoneless, OnPush, signals. `input()`, `output()`, `computed()`, `inject()`. Control flow `@if`, `@for`.
- Sem `any`. Tipos do contrato só de `src/app/api/schema.ts`, gerado (não editar à mão).
- Nenhum cálculo financeiro no front. Datas `DateOnly` ficam string, nunca `new Date()` (D-07).
- Componentes visuais só do nosso design system em `shared/ui`. Nada de Angular Material, PrimeNG ou similar (D-10).
- Estilo em SCSS com BEM, valores sempre dos tokens (nunca cor ou medida solta). Stylelint precisa passar (D-10).
- Estado compartilhado só no SignalStore da carteira, em `core` (D-04). No resto, signals e `httpResource`.
- Respeite as fronteiras entre `features`, `core`, `shared` e `api` (D-03).
- Textos da interface em português; identificadores em inglês.
- Testes: Vitest, nomes em português, Arrange/Act/Assert. Teste antes do código.

## Ferramentas

- MCPs do `.mcp.json`: `angular-cli` (documentação e boas práticas do Angular, build e servidor), `playwright` (abrir e
  capturar telas) e `chrome-devtools` (Lighthouse, console e rede).
- Skill `angular-developer` (oficial do Angular) para padrões de código; a `testes-angular` continua valendo para testes.
- Referência visual: canvas "Rende — telas do app" (https://claude.ai/artifact/2YCdvbQmu9xU7UdnZdyfH6).

## Verificação visual (obrigatória em toda tela)

Ao terminar uma tela ou componente, antes de dar a tarefa por pronta:

1. Abra a tela no `ng serve` com o `playwright` e capture em 1280 px e em 390 px de largura. Componente de `shared/ui`
   é conferido no Storybook (captura da história em 1280 e 390 px). O shell é conferido contra os artboards `Main` e
   `CelularInicio` do canvas.
2. Compare com o artboard do canvas: hierarquia, espaçamento, textos e estados. Diferença só é aceita se o `DESIGN.md`
   mandar diferente.
3. Rode a auditoria de acessibilidade do Lighthouse pelo `chrome-devtools`. Nota abaixo de 100 precisa de justificativa.
4. Confira o console: nenhum erro ou aviso.
5. Registre o resultado na validação da fase, com as capturas.

## Fluxo

- Não faça `git add`, `git commit` nem `git push`. Commits são do Matheus.
- Não adicione dependência npm sem que a spec da fase a autorize.
