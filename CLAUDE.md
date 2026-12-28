# renda-fixa-web

Front-end em Angular 22 da renda-fixa-api. Leia antes de qualquer tarefa:

- `docs/ARQUITETURA.md`: decisões D-01 a D-18. Elas prevalecem sobre qualquer suposição.
- `docs/ESPECIFICACAO.md`: telas, regras de interface (UI-xx) e lacunas da API.
- `docs/ROADMAP.md`: fase atual e critérios.
- `docs/DESIGN.md`: tokens, linguagem, estados e movimento. Fonte do visual; prevalece sobre o canvas.

## A API

- Fica em `../renda-fixa-api` (mesmo workspace). Leia para conferir o contrato: DTOs em
  `src/FixedIncome.Application/DTOs`, controllers em `src/FixedIncome.Api/Controllers`, regras em `docs/ESPECIFICACAO.md`.
- **Nunca altere a API a partir deste repositório** (D-01). Se o front precisar de mudança no contrato, registre como
  lacuna na `ESPECIFICACAO.md` e pare.
- O login fica em `../renda-fixa-auth` (contrato em `docs/API.md`), também só leitura.
- **Nunca rode `docker compose` em `../renda-fixa-api` nem em `../renda-fixa-auth`.** Desde a F18, o Compose da API sobe também o
  login e recriaria a API do Matheus. Não pare, recrie nem apague os contêineres e volumes `fixedincome-*`, `renda-fixa-api_*` e
  `rende_*`: guardam os dados dele. Quem sobe essas stacks é o Matheus.
- Para rodar a API e o login, use as stacks de teste deste repositório: a do ponta a ponta (`e2e/compose.yml`, projetos
  `rende-e2e*`) e, depois do P2 da W8, a de desenvolvimento (`npm run dev:stack`, projeto `rende-dev`). Você pode subi-las sem
  perguntar e derrubá-las com `down -v`. Para uma prova avulsa, use um projeto e portas próprios, e derrube só ele.
- O snapshot do contrato sai da imagem do SHA fixado nos Composes, num contêiner avulso (`scripts/api-snapshot.mjs`).
- **Nunca** `down -v` no projeto `rende` (o `docker-compose.yml` deste repositório): o volume dele guarda os dados de quem
  usa o Compose. O smoke usa o projeto `rende-smoke`, que pode ser derrubado com `down -v`.

## Convenções

- Standalone, zoneless, OnPush, signals. `input()`, `output()`, `computed()`, `inject()`. Control flow `@if`, `@for`.
- Sem `any`. Tipos do contrato só de `src/app/api/`, gerados (não editar à mão).
- Nenhum cálculo financeiro no front. Datas `DateOnly` ficam string, nunca `new Date()` (D-07).
- Componentes visuais só do nosso design system em `shared/ui`. Nada de Angular Material, PrimeNG ou similar (D-10).
- Estilo em SCSS com BEM, valores sempre dos tokens (nunca cor ou medida solta). Stylelint precisa passar (D-10).
- Estado compartilhado só no SignalStore da carteira e, desde a W8, na sessão, os dois em `core` (D-04, D-18). A preferência "Esconder valores" é um
  serviço em `core/preferences`, o único que usa o `localStorage` (W9). No resto, signals e `httpResource`.
- Respeite as fronteiras entre `features`, `core`, `shared` e `api` (D-03).
- Textos da interface em português; identificadores em inglês.
- Testes: Vitest, nomes em português, Arrange/Act/Assert. Teste antes do código.

## Ferramentas

- MCPs do `.mcp.json`: `angular-cli` (documentação e boas práticas do Angular, build e servidor), `playwright` (abrir e
  capturar telas) e `chrome-devtools` (Lighthouse, console e rede).
- Skill `angular-developer` (oficial do Angular) para padrões de código; a `testes-angular` continua valendo para testes.
- Referência visual: canvas "Rende — telas do app" (https://claude.ai/artifact/2YCdvbQmu9xU7UdnZdyfH6).

## Rotina de testes na máquina

- Durante o trabalho, rode só os testes relacionados à mudança.
- A suíte completa roda uma vez, no fim. Se algo mudar depois, repita só o que foi afetado.
- Repetição de 20 vezes só para teste novo ou corrigido que dependa de tempo, rede ou animação.

## Verificação visual (obrigatória em toda tela)

Ao terminar uma tela ou componente, antes de dar a tarefa por pronta:

1. Abra a tela no `ng serve` com o `playwright` e capture em 1280 px e em 390 px de largura. Componente de `shared/ui`
   é conferido no Storybook (captura da história em 1280 e 390 px). O shell é conferido contra os artboards `Main` e
   `CelularInicio` do canvas. As telas de conta (W8) não têm artboard: compare com o desenho da spec.
2. Compare com o artboard do canvas: hierarquia, espaçamento, textos e estados. Diferença só é aceita se o `DESIGN.md`
   mandar diferente.
3. Rode a auditoria de acessibilidade do Lighthouse pelo `chrome-devtools`. Nota abaixo de 100 precisa de justificativa.
4. Confira o console: nenhum erro ou aviso.
5. Registre o resultado na validação da fase, com as capturas.

## Fluxo

- Não faça `git add`, `git commit` nem `git push`. Commits são do Matheus.
- Não adicione dependência npm sem que a spec da fase a autorize.
