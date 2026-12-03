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

- [x] `npm run lint`, `lint:styles`, `test` e `build` verdes no CI de um PR: PR #1, job "Build e testes", run
  https://github.com/matheuscardosolazzarini/renda-fixa-web/actions/runs/44011360924 (Success; confirmado pelo
  Matheus em 27/11/2026)
- [x] Violar uma fronteira da D-03 de propósito quebra o lint (testar uma vez e desfazer)
- [x] Os tipos gerados batem com o snapshot e o CI falha se divergirem
- [x] O desembrulho do envelope cobre sucesso, 204 sem corpo, 400, 404, 500 e falha de rede, com testes
- [x] Os pipes formatam moeda, percentual e data `DateOnly` em pt-BR sem `new Date()`, com testes
- [x] Bundle inicial abaixo de 250 KB comprimido (RNF-01): 73 385 bytes em gzip

Evidência em `VALIDACAO-W1.md` (17/11/2026). Pendências que a W1 deixa para as fases seguintes:

- W3: função "hoje" no fuso de São Paulo (D-07), quando a projeção precisar (o pipe de dias saiu da W3, decisão 2 da spec de 30/11/2026); `timeout` de
  requisição precisa virar a mensagem de conexão da D-06 (hoje um erro que não é HTTP recebe a genérica); avaliar
  limite de cobertura por pasta quando os serviços das features entrarem na conta.
- W5: o `rfPercent` tem duas casas fixas, e o CDI diário (`0.055131` % ao dia) sairia `0,06%`; decidir a precisão.
- Aceitos sem correção: o `rfDateOnly` valida o formato, não o calendário (a API só manda data válida); o aviso
  `install-scripts` do npm 11 no `npm ci` (não afeta o build; silenciar exige configurar `allowScripts`).

### W2 — Design system

Passos: rotas, pastas de feature e navegação da W1 renomeadas para a D-09 e a D-03 revistas; `DESIGN.md` vira tokens em
três níveis, só no modo escuro; fontes servidas pelo app; os 8 componentes da seção
10.1 do `DESIGN.md` em `shared/ui` com CDK (o Aria entra com o primeiro componente que o usar, na W4; decisão de
27/11/2026); catálogo de movimento em CSS com `prefers-reduced-motion`; Storybook;
configuração do Playwright em pt-BR, fuso de São Paulo, escuro e movimento reduzido; contrato de verificação visual no
`CLAUDE.md` em uso.

- [x] Nenhuma cor, medida ou fonte solta no SCSS (Stylelint): `lint:styles` verde; `#fff`, `12px`, `10dvh`, `Arial` e
  `200ms` num componente quebram o lint (violações temporárias desfeitas)
- [x] Os 8 componentes no Storybook, cada um com estados e uso por teclado: histórias dos estados da tabela 10.1 e
  seção "Teclado" nas 8 páginas; T-61 e T-68 a T-75 no Playwright
- [x] Contraste dos tokens semânticos dentro do WCAG 2.2 AA (tabela 4.2 do `DESIGN.md`): `check:contrast` com 31
  pares ok, e falha quando um primitivo escurece
- [x] Nenhuma requisição a CDN de fontes no build: `check:no-external` ok, e falha com um `@import` do Google Fonts;
  T-63 no navegador
- [x] Com movimento reduzido, nenhuma animação roda (CA-26, metade de animação): T-60 e T-62, com as contraprovas T-64
  e T-67. A metade dos números fica para a W3

Evidência em `VALIDACAO-W2.md` (28/11/2026, APROVADA; correções do QA conferidas em 30/11/2026) e `QA-W2.md`. Os
passos novos do `ci.yml` (contraste, recursos externos, Storybook, Chromium e ponta a ponta) só rodam no GitHub depois do
push da fase.

Pendências herdadas da W2 (detalhe em `QA-W2.md`; aceitas pelo Matheus em 30/11/2026 para depois do commit da fase):

- **Para decidir na W3:**
  - **R1** (risco): os tokens `--font-size-*` são em `px`, então o tamanho de fonte do navegador não muda o texto (o
    zoom atende o WCAG 1.4.4). Decidir se passam para `rem`.
    **Decidido em 30/11/2026:** os 7 tokens `--font-size-*` passam para `rem` (base 16px; espaçamento, raio e borda
    ficam em `px`). Teste novo no Playwright com `html { font-size: 200% }` na barra inferior em 360 e 320 px (quebra
    sem corte). Atualizar o `DESIGN.md` §5: tabela em px de referência, token em `rem`.
  - **R2** (risco): a troca de rota não anuncia a página nova nem move o foco. Decidir com as primeiras telas com
    conteúdo.
    **Decidido em 30/11/2026:** foco no `<h1>` da tela nova (`tabindex="-1"`), por um serviço em `core/layout` no
    `NavigationEnd`, depois da view transition. Não roda no carregamento inicial nem quando só mudam os query params
    (data na URL); roda no Voltar. Sem `LiveAnnouncer` na troca de rota, para não ler o título duas vezes.
- **Bugs baixos aceitos sem correção na W2:**
  - **QA-W2-05**: o `:hover` de `rf-button`, `rf-choice` e `rf-nav` fica preso depois do toque; levar as regras para
    `@media (hover: hover)`.
  - **QA-W2-07**: a história do `rf-nav` troca a URL do iframe do Storybook, e recarregar dá 404. Só afeta a
    ferramenta.
  - **QA-W2-09**: com o espaçamento de texto do WCAG 1.4.12, "Investimentos" passa da coluna da barra inferior em 360 e
    320 px, sem corte nem sobreposição.
  - **QA-W2-10**: as histórias "Como âncora" e "Link em frase" do `rf-button` ignoram os `args` do painel Controls.
- **Riscos aceitos:**
  - **R3**: no celular a barra de navegação vem antes do rodapé no `Tab` e depois dele na tela (ordem do DOM
    convencional).
  - **R4**: em `forced-colors` somem o traço do item ativo da barra do celular, a borda de erro do campo, o indicador
    de carregamento e o esqueleto. A informação continua legível e o foco visível; contraste forçado fica fora do AA.
  - **R5**: na `rf-composition-bar`, segmento menor que a separação fica invisível e soma diferente do total recorta
    sem aviso, como a spec manda; a legenda continua sendo o equivalente textual.
- **Firefox** (S17 do QA, fora da versão enxuta): entra no Playwright com as jornadas da W3 (RNF-02).
- **CA-26, metade dos números**: o número que sobe e "os números aparecem já no valor final" fecham na W3, com teste
  próprio (decisão de 27/11/2026).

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

Pendência vinda da W3: o botão "Registrar depósito" do Detalhe (`/investimentos/:id`) hoje leva a `/depositos/novo` sem
dizer o investimento. Na W4 ele precisa chegar com o investimento já escolhido no formulário (por exemplo,
`/depositos/novo?investimento=<id>`).

Pendência vinda da W3 (mensagem de erro): a `CONNECTION_ERROR_MESSAGE` (`core/http/api-error.ts`, "Não conseguimos carregar
seus investimentos. Seus dados continuam salvos.") vale hoje para qualquer chamada que não chega à API. Ela só serve às telas
de leitura da carteira. Nas telas de escrita (W4: cadastro, depósito, exclusão) e na de CDI e inflação (W5) a mensagem
precisa variar conforme a operação ("Não conseguimos salvar o depósito…", "Não conseguimos carregar o CDI e a
inflação…"), sem dizer que os dados continuam salvos quando a escrita pode não ter acontecido.

- [ ] CA-06 a CA-13 e CA-18 a CA-20 cobertos por testes
- [ ] J-01 no Playwright, com `axe` sem violação

### W5 — Indexadores e gráficos

Passos: tela `/cdi-e-inflacao` com gráficos em SVG próprio e tabelas equivalentes; gráfico de projeção do Detalhe, com a
extensão da exceção de geometria da D-07 (decisão 1 da spec da W3, de 30/11/2026); decisão da lacuna L-05;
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
