# Roadmap — renda-fixa-web

## Objetivo

Interface em Angular para a renda-fixa-api, com o mesmo padrão de qualidade da API: decisões registradas, spec por fase,
testes antes do código, verificação independente e entrega contínua. Arquitetura em `ARQUITETURA.md`, escopo em
`ESPECIFICACAO.md`.

## Etapa 0 — Normalização (antes das fases)

- [x] Pesquisa do front-end Angular em 2026 (`PESQUISA-FRONTEND-2026.md`) incorporada à arquitetura
- [x] `ARQUITETURA.md` aprovada pelo Matheus (16/11/2026)
- [x] `ESPECIFICACAO.md` aprovada pelo Matheus (16/11/2026)
- [x] Referências visuais escolhidas e `DESIGN.md` escrito, com os tokens (27/11/2026)
- [x] Canvas "Rende — telas do app" com as telas de referência, e `ESPECIFICACAO.md` v2 para o público leigo
- [x] MCPs `angular-cli`, `playwright` e `chrome-devtools` no `.mcp.json` e skill oficial `angular-developer` (27/11/2026)
- [x] Lacunas L-01 a L-04 decididas: L-01 e L-03 resolvidas na API (PR #18), L-02 e L-04 aceitas
- [x] `.claude/` do front: agentes (`implementador`, `revisor-arquitetura`, `revisor-ux`, `verificador-de-fase`,
  `qa-exploratorio`), skill `testes-angular` e comando `/executar-fase` adaptados ao Angular
- [x] Fases abaixo definidas, com passos e critérios de conclusão

## Fases

Cada fase tem uma spec de execução (`docs/SPEC-Wx-EXECUCAO.md`) escrita e revisada pelo `/executar-fase` antes do
código. Os passos abaixo são o escopo; os critérios são o que a verificação precisa provar.

### W1 — Fundação

Passos: projeto Angular 22 com a estrutura da D-03; ESLint com fronteiras, Stylelint, Prettier, Husky com lint-staged;
Vitest; proxy do `ng serve` para a API do Compose (D-15); snapshot do OpenAPI e tipos gerados (D-05); envelope e erros
no `core` (D-06); `LOCALE_ID` pt-BR e pipes de formatação (D-07); shell de navegação com as rotas da D-09 (telas vazias);
CI no PR.

- [ ] `npm run lint`, `lint:styles`, `test` e `build` verdes no CI de um PR (pendente: depende do PR da fase; os
  mesmos comandos passam localmente, `VALIDACAO-W1.md`)
- [x] Violar uma fronteira da D-03 de propósito quebra o lint (testar uma vez e desfazer)
- [x] Os tipos gerados batem com o snapshot e o CI falha se divergirem
- [x] O desembrulho do envelope cobre sucesso, 204 sem corpo, 400, 404, 500 e falha de rede, com testes
- [x] Os pipes formatam moeda, percentual e data `DateOnly` em pt-BR sem `new Date()`, com testes
- [x] Bundle inicial abaixo de 250 KB comprimido (RNF-01): 73 385 bytes em gzip

Evidência em `VALIDACAO-W1.md` (17/11/2026). Pendências que a W1 deixa para as fases seguintes:

- W3: pipe de dias (D-03) e função "hoje" no fuso de São Paulo (D-07), quando a projeção precisar; `timeout` de
  requisição precisa virar a mensagem de conexão da D-06 (hoje um erro que não é HTTP recebe a genérica); avaliar
  limite de cobertura por pasta quando os serviços das features entrarem na conta.
- W5: o `rfPercent` tem duas casas fixas, e o CDI diário (`0.055131` % ao dia) sairia `0,06%`; decidir a precisão.
- Aceitos sem correção: o `rfDateOnly` valida o formato, não o calendário (a API só manda data válida); o aviso
  `install-scripts` do npm 11 no `npm ci` (não afeta o build; silenciar exige configurar `allowScripts`).

### W2 — Design system

Passos: rotas, pastas de feature e navegação da W1 renomeadas para a D-09 e a D-03 revistas; `DESIGN.md` vira tokens em
três níveis, só no modo escuro; fontes servidas pelo app; os 8 componentes da seção
10.1 do `DESIGN.md` em `shared/ui` com Aria e CDK; catálogo de movimento em CSS com `prefers-reduced-motion`; Storybook;
configuração do Playwright em pt-BR, fuso de São Paulo, escuro e movimento reduzido; contrato de verificação visual no
`CLAUDE.md` em uso.

- [ ] Nenhuma cor, medida ou fonte solta no SCSS (Stylelint)
- [ ] Os 8 componentes no Storybook, cada um com estados e uso por teclado
- [ ] Contraste dos tokens semânticos dentro do WCAG 2.2 AA (tabela 4.2 do `DESIGN.md`)
- [ ] Nenhuma requisição a CDN de fontes no build
- [ ] Com movimento reduzido, nenhuma animação roda (CA-26)

### W3 — Carteira e projeção

Passos: snapshot do OpenAPI e tipos atualizados para o contrato da F13; SignalStore da carteira (D-04); telas
`/inicio` e `/investimentos/:id`; data de referência na URL; retry com espera no interceptor de rede (D-04); tratamento
de rota desconhecida (os dois últimos decididos em 16/11/2026, na aprovação da spec da W1).

- [ ] CA-01 a CA-05 e CA-14 a CA-17 cobertos por testes
- [ ] J-02 no Playwright, com `axe` sem violação
- [ ] RNF-05 medido com a API local

### W4 — Títulos e aportes

Passos: `/investimentos`, cadastro e edição com o primeiro depósito, `/depositos` e `/depositos/novo` com Signal Forms;
campo de dinheiro da UI-10; falha parcial no cadastro; exclusão com confirmação; erros da API nos formulários.

- [ ] CA-06 a CA-13 e CA-18 a CA-20 cobertos por testes
- [ ] J-01 no Playwright, com `axe` sem violação

### W5 — Indexadores e gráficos

Passos: tela `/cdi-e-inflacao` com gráficos em SVG próprio e tabelas equivalentes; decisão da lacuna L-05;
Apresentação (`/`) com seções por rolagem; Sobre o projeto com os números gerados no build.

- [ ] CA-21 a CA-23 cobertos por testes
- [ ] J-03 no Playwright, com `axe` sem violação
- [ ] Os números da Sobre o projeto saem de um JSON gerado no build, com a data
- [ ] Bundle inicial continua dentro do RNF-01

### W6 — Entrega

Passos: imagem Nginx com proxy para a API; `docker-compose.yml` com PostgreSQL, API e front; release no GHCR com smoke
e `latest` só depois dele (D-16); README com o projeto.

- [ ] Um merge na `main` publica a imagem com a tag do SHA e move `latest` só depois do smoke
- [ ] `docker compose up` sobe a stack completa e as três jornadas passam contra ela
- [ ] `actionlint` e `zizmor` limpos, actions por SHA, Dependabot configurado

## Plano de corte

O escopo é grande para uma pessoa só. Se o tempo apertar, corta-se nesta ordem, sem trocar de arquitetura:

1. Seções por rolagem da Apresentação (a página fica estática)
2. Gráfico de projeção do Detalhe (ficam os dois números, hoje e no vencimento)
3. Componentes do design system além dos 8 iniciais
4. Atalhos de período nos indexadores (fica só o período personalizado)

Nunca se corta: testes antes do código, as jornadas J-01 a J-03 no Playwright, acessibilidade (CA-24) e a regra de não
calcular dinheiro no front.

## Definição de pronto (vale para toda tarefa)

1. Teste escrito antes do código, falhando pelo motivo certo
2. Build de produção sem warning e dentro do orçamento de tamanho
3. Lint, verificação de tipos e testes verdes
4. Nenhum cálculo financeiro no front (D-07)
5. Tela navegável por teclado e sem violação do `axe`
6. Tela capturada em 1280 px e 390 px e conferida com o canvas (contrato do `CLAUDE.md`)
7. Documentação atualizada quando a fase muda uma decisão
