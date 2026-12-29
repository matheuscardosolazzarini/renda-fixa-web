# Arquitetura — renda-fixa-web

Status: **aprovada pelo Matheus em 16/11/2026** (revisada com a pesquisa `docs/PESQUISA-FRONTEND-2026.md`)

Front-end em Angular da [renda-fixa-api](https://github.com/matheuscardosolazzarini/renda-fixa-api). Este documento fixa
as decisões de arquitetura antes das fases. Cada decisão tem um número (D-xx) para ser citada nas specs. Mudar uma decisão
exige registrar a nova data e o motivo aqui.

Revisões da W8 (login): aprovadas pelo Matheus em 25/12/2026, com a `SPEC-W8-EXECUCAO.md`. A nova é a D-18; as revistas são D-03, D-04, D-05, D-06, D-09, D-13, D-15 e D-16.

## Visão geral

```
navegador ──> Nginx (imagem do front) ──┬── /            arquivos estáticos do Angular
                                        ├── /api/auth/   renda-fixa-auth ──> PostgreSQL do login
                                        │                     ▲ chave pública (JWKS)
                                        └── /api, /health  renda-fixa-api ──> PostgreSQL da carteira
```

O navegador só conhece uma origem. O Nginx do front entrega o app, repassa `/api/auth/` para o serviço de login e o resto de
`/api` para a API (W8). No desenvolvimento, o
`ng serve` faz o mesmo papel com o arquivo de proxy.

## Decisões

### D-01 — Repositório separado

`renda-fixa-web` tem CI, imagem, ROADMAP e specs próprios. A API é consumida só pelo contrato HTTP. As duas pastas ficam
lado a lado em `renda-fixa/` e abrem juntas pelo `renda-fixa.code-workspace`. O Claude Code do front lê a API
(`../renda-fixa-api`) para conferir o contrato, mas **nunca a altera**: mudança na API passa pelo fluxo da API.

### D-02 — Angular 22, standalone, zoneless e OnPush

- Angular 22 (versão atual; o próximo major sai em 2027).
- Componentes standalone, zoneless (padrão desde a v21) e `ChangeDetectionStrategy.OnPush` (padrão desde a v22).
- TypeScript em modo estrito e `strictTemplates` (padrão desde a v22).
- APIs de função: `input()`, `output()`, `model()`, `computed()`, `inject()`. Control flow `@if`, `@for`, `@switch`.
- Node na versão LTS suportada pelo Angular 22, fixada em `.nvmrc` e em `engines` no `package.json`.

### D-03 — Estrutura por feature, com fronteiras verificadas

```
src/app/
  api/          tipos gerados do contrato (D-05). Não editar à mão.
  core/         configuração, HTTP (envelope e erros), layout (shell, navegação), o store da carteira (D-04) e o
                que duas features usam (`assets`, `deposits`)
  shared/
    ui/         design system: componentes visuais próprios (D-10)
    format/     pipes de moeda, percentual, data, mês e inteiro (`rfCurrency`, `rfPercent`, `rfDateOnly`, `rfMonth`,
                `rfInteger`), e os parsers do campo de dinheiro e da taxa
  features/
    apresentacao/   página inicial pública (/)
    inicio/         quanto você recebe hoje e a lista de investimentos (/inicio)
    investimentos/  lista, cadastro, edição e detalhe de investimentos
    depositos/      lista e registro de depósitos
    cdi-e-inflacao/ acumulados e barras mensais
    sobre/          sobre o projeto
```

Nomes revistos em 27/11/2026 junto com as rotas da D-09. A W1 criou `carteira`, `titulos`, `aportes`, `projecao` e
`indexadores`; a W2 renomeia pastas, rotas e navegação.

Revisto em 09/12/2026 (W4): o que `features/investimentos` e `features/depositos` usam juntas fica em `core`, porque
uma feature não importa a outra:

- `core/assets`: `AssetsApi`, a lista de `GET /api/assets` como `httpResource` (D-04).
- `core/deposits`: `deposit-rules.ts`, as regras do depósito (vigência pela string ISO, a frase da RN-05 e as mensagens
  do valor).
- `core/http/write-error-message.ts`: o texto de cada falha de escrita (D-06).
- `core/http/form-fields.ts`: os campos da tela que um erro 400 aponta, lidos de `fields` (D-06, revisto em 22/12/2026, W7).
- `core/layout/focus-after-render.ts`: leva o foco ao campo recusado só depois de o erro estar ligado a ele (W7).
- `core/portfolio`: a descrição do investimento e a regra do ganho (`gain.ts`), que a Início e Meus investimentos usam.

Revisto em 25/12/2026 (W8): `core/session` guarda a sessão (D-18), porque o interceptor, as rotas, o shell e três features
dependem dela. As telas de entrar e de criar conta ficam em `features/conta`. O botão "Conta" fica em `core/layout`. Em `api/`
passam a existir dois arquivos gerados, `schema.ts` e `auth-schema.ts`.

Revisto em 27/12/2026 (W9): `core/preferences` guarda a preferência "Esconder valores" (D-04 e D-18) e a linha que diz como mostrar os
valores, usada por três features. `shared` não importa `core`, então os componentes leem a escolha por um token de injeção,
`AMOUNTS_HIDDEN`, em `shared/format`; `provideHiddenAmounts()` liga o token ao serviço, e o `app.config.ts` só o chama.

Revisto em 27/12/2026 (correção da escrita gravada, `SPEC-CORRECAO-ESCRITA-GRAVADA.md`): o caminho de uma escrita gravada até a tela
seguinte é um só, em `core/layout/after-write.ts`, usado por `features/investimentos` e `features/depositos`. A carga por inteiro saiu da
porta da sessão para `core/layout/whole-load.ts`, que os dois usam, e o aviso é o `core/layout/saved-notice`.

Em `shared`: os parsers do campo de dinheiro e da taxa (`parseMoney`, `parseDecimal` e `formatDecimalInput`, em
`shared/format/decimal-input.ts`, funções puras que nunca passam por `number`) e os componentes `rf-confirm-dialog`
(diálogo de confirmação sobre o `Dialog` do CDK) e `rf-checkbox`, em `shared/ui`. Os serviços de escrita de cada
feature (`investment-writer.ts`, `deposit-writer.ts`) ficam em `data/`, com a regra da RN-06 na edição
(`edit-error-fields.ts`, W7). As tabelas de erro por campo da W4, que liam o começo da mensagem, saíram na W7 (D-06).

Dentro de cada feature: `pages/` (componentes de rota), `components/` (componentes da feature) e `data/` (serviços e
modelos da feature). O store da carteira fica no `core` porque várias features o usam, e uma feature não importa outra.

Regras de dependência, verificadas pelo ESLint (`eslint-plugin-boundaries`), como o NetArchTest faz na API:

| Camada | Pode importar |
|---|---|
| `features/x` | `core`, `shared`, `api`, e só a própria feature |
| `core` | `shared`, `api` |
| `shared` | nada de `core`, `features` nem `api` |
| `api` | nada |

### D-04 — Estado: SignalStore na carteira, signals no resto

- **Carteira:** um `signalStore` do NgRx (`@ngrx/signals`) concentra o que várias telas compartilham: data de referência
  (D-09) e o resumo, que já traz as posições com projeção e título (L-01). Títulos e aportes pedem a ele para recarregar
  depois de gravar. Decisão de 16/11/2026: mostra NgRx moderno, que as vagas pedem, no único ponto em que há estado
  compartilhado de verdade.
- **Como ficou na W3** (`PortfolioStore`, em `core/portfolio`, `providedIn: 'root'`): o estado é a data pedida, o
  consolidado, a lista de investimentos (`byAsset` cruzado com `positions` pelo `assetId`), o status e o erro. Os
  derivados (`usedDate`, `isEmpty`, `isProjected`, `isEstimated`, `estimatedNames`) são `computed`. Os métodos são
  `load(referenceDate)`, um `rxMethod` com `switchMap` (uma troca de data cancela a anterior), e `reload()`, que repete
  com a data atual. O Detalhe não usa o store: lê o `?data=` da URL pelo `withComponentInputBinding()` e busca a
  projeção com o `InvestmentDetail`, que fica no `providers` da própria página. Assim, uma página não herda o estado
  da outra.
- **Como ficou na W4** (09/12/2026): o `PortfolioStore` passa a ser lido por duas páginas, a Início e Meus
  investimentos. Cadastro, edição, exclusão e registro de depósito não leem o store: depois de gravar, chamam
  `reload()`, e só quando o store já tem um consolidado. A lista de investimentos (`AssetsApi`, em `core/assets`) não é
  do store: é um `@Injectable()` sem `providedIn`, posto no `providers` de cada página que a usa. O recurso nasce e
  morre com a página, e cada visita lê a lista de novo.
- **O que as listas ensinam ao Detalhe (28/12/2026):** o `PortfolioStore` guarda também `known`, o nome, o tipo, a taxa e o vencimento de cada
  investimento que alguma tela já leu, para o cabeçalho do Detalhe não esperar a resposta. É a única coisa que o Detalhe lê do store: os valores e a data
  continuam só dele. Fica só em memória, some no fim da sessão, e a edição e a exclusão o apagam (`SPEC-ACERTOS-FRONT.md`, item 3).
- **Sessão (W8, 25/12/2026):** é um serviço com signals em `core/session`, e não um SignalStore. O token precisa ficar num campo
  privado, que nenhum estado inspecionável expõe, e a sessão está no bundle inicial, onde o SignalStore não entra. O
  `PortfolioStore` se inscreve no fim da sessão para se zerar; a sessão não conhece o store.
- **Preferência (W9, 27/12/2026):** "Esconder valores" é um serviço com signals em `core/preferences` (`HiddenAmounts`), e não um SignalStore:
  é um valor só, precisa existir antes do primeiro componente e fica no bundle inicial. É do navegador, e não da conta, e por isso não se
  zera no fim da sessão.
- **Resto:** `httpResource()` (estável desde a v22) nos serviços das features e signals no componente para estado local.
- **Escrita:** `HttpClient`, nos métodos do store ou do serviço da feature (`InvestmentWriter` e `DepositWriter`, no
  `providers` da página). Nenhuma escrita é repetida pelo interceptor de rede.
- **RxJS** onde ele é a ferramenta natural: retry com espera no interceptor de rede. A escolha do investimento no
  registro de depósito é um `<select>` nativo, sem busca por nome (`ESPECIFICACAO.md`), então não há `debounceTime`.
- NgRx Store clássico (actions, reducers, effects) fica de fora: o app não é orientado a eventos.

### D-05 — Contrato: tipos gerados de um snapshot do OpenAPI

- A API só expõe o Swagger em `Development`. O snapshot fica versionado em `openapi/renda-fixa-api.json`, baixado de
  `http://localhost:8080/swagger/v1/swagger.json` com a API do Compose rodando.
- Tipos gerados com `openapi-typescript` em `src/app/api/schema.ts` (`npm run api:types`). Só tipos: os serviços são
  nossos (D-04), o que evita código gerado grande e acoplado.
- O CI regenera os tipos a partir do snapshot e falha se o resultado diferir do arquivo versionado.
- Atualizar o snapshot é passo explícito quando a API muda. O teste de ponta a ponta com a imagem `latest` da API, num job
  agendado semanal (D-13), pega divergência entre o snapshot e a API publicada. Revisto em 01/12/2026: o CI do PR usa a
  imagem fixada por SHA, e a `latest` fica só no job agendado.
- Revisto em 09/12/2026 (W4): o snapshot passa a ser o da F14 da API (merge `f79aaa5`, 08/12/2026), com os 409 e 429
  das escritas e o teto da taxa (RN-19). O SHA da imagem no `e2e/compose.yml` passa a ser
  `f79aaa58c3c2e2dd00a2cc90b4810627b2d18d36`, na imagem da API e na `-migrator`. O ponta a ponta sobe a API com
  `RateLimiting__WritesPerMinute: '1000'`, para o limite de escritas não atrapalhar os testes.
- Revisto em 15/12/2026 (W5): o snapshot passa a ser o da F15 da API (PR #24, `GET /api/indexes/{indexType}/monthly`,
  RN-20). O SHA da imagem no `e2e/compose.yml` passa a ser `4a78c1924e4f7742b2d4b613d4d1dc92fce30b08`, na imagem da API
  e na `-migrator`.
- Revisto em 22/12/2026 (W7): o snapshot passa a ser o da F16 da API (PR #25), que acrescenta `fields` ao envelope. O SHA
  passa a ser `d29710ba5109ecf4ce47625f04b774f020515a29`, nos dois Composes. O snapshot sai da **imagem desse SHA**, num
  contêiner avulso (os comandos estão em `scripts/api-snapshot.mjs`), e não da API do Compose na 8080, que é construída na
  máquina e pode ser de outro commit.
- Revisto em 23/12/2026: o snapshot passa a ser o da F17 da API (PR #28), que só acrescenta o 429 das nove leituras. O SHA
  passa a ser `36a1f788764cc1136bfcec919a319b4b096fac01`, nos dois Composes.
- Revisto em 25/12/2026 (W8): o snapshot passa a ser o da F18 da API, no SHA `6236c39b627e8d74e5c734925675c68429af0536`, que
  acrescenta o 401, o 503 e o esquema `Bearer`. Há um segundo snapshot, `openapi/renda-fixa-auth.json`, da imagem
  `3764ab4adb2431aeadfa6afaa70ede52a4a607da` do auth. Os dois SHAs são conferidos nos dois Composes, e o job semanal roda com a
  `latest` dos dois.

### D-06 — Envelope `ApiResponse` e erros

A API responde sempre `{ statusCode, success, message, data, fields }` (`fields` desde a F16, W7).

- Uma função do `core` desembrulha `data` nas respostas de sucesso; nenhum componente lê o envelope.
- A exclusão de título responde 204 sem corpo: é sucesso sem `data`, e o desembrulho precisa aceitar isso.
- Erros viram um tipo `ApiError` com `status`, `message`, `connection` e `fields`. A `message` da API já vem em português
  e é mostrada ao usuário. `fields` são os nomes dos campos do pedido que causaram um 4xx; nulo, ausente ou fora do
  formato vira lista vazia. **Nenhum código decide pelo texto da mensagem** (revisto em 22/12/2026, W7).
- Sem resposta (rede, timeout, 502 a 504 sem envelope): mensagem própria em português e `ApiError.connection`
  verdadeiro (revisto em 09/12/2026, W4), para a tela distinguir "sem resposta" sem comparar texto. Nas leituras vale a
  `CONNECTION_ERROR_MESSAGE` ("Seus dados continuam salvos."). Nas escritas, `writeErrorMessage(error, operation)`, em
  `core/http/write-error-message.ts`, devolve o texto da operação (`create-investment`, `edit-investment`,
  `delete-investment` ou `create-deposit`), que não diz que os dados estão salvos nem que não estão, porque a escrita
  pode ter acontecido. A mesma função traz os textos do 404, do 409 e do 429. 500: mensagem genérica, sem detalhe
  técnico.
- Erro 400 de formulário aparece junto do formulário: em cada campo de `fields`, com o foco no primeiro na ordem da tela
  (`formFieldsForError`, em `core/http/form-fields.ts`), e no aviso do topo quando `fields` vem vazio ou traz algum campo
  que a tela não mostra. Revisto em 22/12/2026 (W7, F16 da API): antes, o campo era descoberto pelo começo da mensagem.
- Na edição, o erro da RN-06 aponta a emissão e o vencimento e vai só para a data que a pessoa mudou, ou para as duas se
  mudou as duas. Se não mudou nenhuma (outra aba mudou), vai para o aviso do topo (decisão 4 da spec da W7).
- **401 e 503 (W8, 25/12/2026).** O 401 da API não chega às telas: a sessão renova uma vez e repete o pedido (D-18). O 503 com
  envelope mostra a mensagem da API, que fala do acesso, e não encerra a sessão. É a única mensagem de 5xx mostrada; as outras
  continuam genéricas. Numa escrita, o 401 e o 503 querem dizer que nada foi gravado, porque a API recusa antes de ler o corpo.
- Erro de leitura aparece no lugar do conteúdo, com opção de tentar de novo. Exceção: o cartão "No vencimento" tem textos
  próprios, porque a mensagem da API pede para escolher uma data, e ele não tem campo de data (decisão 1 da spec da W7).

### D-07 — O front não calcula dinheiro e não converte datas com fuso

- Todo valor financeiro (bruto, IR, IOF, líquido, percentuais) vem pronto da API. O front só formata. Nenhuma soma,
  arredondamento ou rateio no front.
- Única exceção, de geometria: a largura de cada segmento da barra de composição é a parte dividida pelo total, os dois
  vindos da API. O resultado só desenha a barra e nunca vira texto na tela (`DESIGN.md`, princípio 3). Decisão de
  27/11/2026.
- Decisão de 15/12/2026 (decisão 9 da spec da W5), extensão dessa exceção: a altura de cada barra mensal é o valor
  dividido pelo maior valor absoluto da lista, e a posição dos pontos da projeção do Detalhe é a distância em dias civis
  entre as datas, em aritmética inteira, com o valor entre o menor e o maior. Mesma natureza da barra de composição:
  razão entre números da API, só para desenhar, nunca texto nem `aria-label`.
- Decisão de 26/12/2026 (W9), limite dessa exceção: com "Esconder valores" ligado, toda medida que nasce de dinheiro vai ao DOM com uma
  casa decimal (a posição e a largura dos segmentos e das linhas de separação da barra de composição, e a altura dos pontos do gráfico de
  projeção). Com todas as casas, a razão entre dois valores em centavos podia ser recuperada da largura.
- Decisão de 30/11/2026 (decisão 7 da spec da W3), duas leituras que não são cálculo e ficam registradas aqui:
  - **O número que sobe** (`rf-amount` com `animate`) só desenha. Os quadros intermediários da interpolação são
    `aria-hidden`, e o último quadro mostra o valor que a API mandou, não um resultado do front. O leitor de tela já
    recebe o valor final.
  - **A régua de IR** (`rf-tax-ruler`) repete as quatro faixas da RN-03 como texto ("até 180 dias", "de 181 a 360 dias",
    "de 361 a 720 dias", "depois de 720 dias"). A posição vem do `taxRate` do depósito, que a API calculou: o componente
    só procura a faixa de mesma alíquota. Não conta dias nem datas.
- Formatação com `Intl` em pt-BR: moeda `R$ 1.003,15`, percentual `12,50%`, data `09/11/2026`. `LOCALE_ID` = `pt-BR`.
- Datas da API são `DateOnly` (`"2026-11-09"`) e ficam **string** no front. Nunca passam por `new Date()`, que interpreta
  no fuso UTC e pode mostrar o dia anterior. É o mesmo bug que a API corrigiu no R-01 da F7. Comparação e ordenação de
  datas usam a própria string ISO.
- "Hoje", quando o front precisar, vem de uma função do `core` que usa o fuso `America/Sao_Paulo`.

### D-08 — Formulários com Signal Forms

- Signal Forms (estáveis desde a v22).
- Validações no front espelham as regras da API só para dar retorno imediato (campo obrigatório, taxa positiva, vencimento
  depois da emissão). A API continua sendo a fonte da verdade: o 400 dela aparece no formulário.

### D-09 — Rotas em português, com lazy load e data na URL

Revistas em 27/11/2026 para o público leigo (`DESIGN.md`, seções 7 e 11):

| Rota | Tela |
|---|---|
| `/` | Apresentação: o que o app faz e como ajuda |
| `/inicio` | Início: quanto você recebe hoje e a lista de investimentos (era `/carteira`) |
| `/investimentos` | Meus investimentos (era `/titulos`) |
| `/investimentos/novo`, `/investimentos/:id/editar` | cadastro e edição de investimento |
| `/investimentos/:id` | Detalhe do investimento, com os depósitos dele (substitui `/posicoes/:id`) |
| `/depositos`, `/depositos/novo` | lista e registro de depósitos (era `/aportes`) |
| `/cdi-e-inflacao` | CDI e inflação (era `/indexadores`) |
| `/sobre-o-projeto` | a parte técnica, para quem avalia o portfólio |
| `/entrar`, `/criar-conta` | entrar e criar conta (W8, 25/12/2026) |

- **Públicas (W8, decisão 1 da spec):** `/`, `/sobre-o-projeto`, `/cdi-e-inflacao`, `/entrar`, `/criar-conta` e a página não
  encontrada. As outras pedem sessão e levam a `/entrar?voltar=<caminho e consulta>`, com as regras da D-18.
- Cada feature é carregada sob demanda.
- A data de referência fica na query string (`?data=2026-11-09`). Sem ela, a API usa a data padrão dela. Assim um link
  abre exatamente a mesma visão.

### D-10 — Visual próprio, sem biblioteca de componentes visuais

- Nada de Angular Material, PrimeNG, Spartan ou similar: o visual é nosso. A pesquisa mostrou que o estilo shadcn virou o
  novo genérico, por isso também fica de fora.
- Comportamento e acessibilidade vêm de bibliotecas sem visual:
  - **Angular Aria** (disponível para produção desde a v22): select, combobox, listbox, menu, tabs e grid;
  - **Angular CDK**: dialog, overlay (popover e tooltip), `LiveAnnouncer` (avisos e toast) e foco.
- Datas com `<input type="date">` nativo, estilizado. Sem datepicker de biblioteca.
- **Tokens em três níveis**, todos em CSS custom properties: primitivos (paleta, escala de espaçamento), semânticos (fundo,
  texto, borda, destaque, positivo, negativo) e de componente. O app sai só no modo escuro (decisão de 26/11/2026); um
  modo claro futuro troca só os semânticos.
- **SCSS com BEM e Stylelint** nos componentes (decisão de 16/11/2026, pedida nas vagas da área). O SCSS serve para
  organização e mixins; os valores vêm sempre dos tokens, nunca de cor ou medida solta.
- O design system começa com 8 componentes, os que a W3 usa, e cresce sob demanda até no máximo uns 15, em `shared/ui`.
  Na W5 chega a 14, com o `rf-monthly-bars`, e o `rf-choice` ganha a pílula de escolha única (decisão de 15/12/2026). Na W9 chega a 15,
  o limite, com o `rf-money`: o valor em reais dentro de uma frase ou célula, que sabe se esconder.
- Regras de visual: números com `font-variant-numeric: tabular-nums`, uma única cor de destaque (azul gelo), sem verde e
  vermelho. Ganho e imposto se distinguem por cor, sinal e rótulo juntos.
- Fontes (Space Grotesk, Inter e JetBrains Mono) servidas pelo próprio app, só o subconjunto latino, sem CDN.
- Tokens, tipografia, movimento, linguagem e estados estão em `docs/DESIGN.md`, que é a fonte do visual.
- **Storybook** documenta cada componente do design system, navegável sem rodar o app.
- **Gráficos em SVG próprio**, sem biblioteca (revisto em 27/11/2026; antes era ECharts): barra de composição, barras
  mensais do CDI e da inflação (`rf-monthly-bars`, W5) e a linha da projeção do Detalhe (W5, componente da feature). São
  poucos, o tema e o movimento já estão nos tokens, e uma biblioteca de gráfico pesaria mais que o resto do app. Todo
  gráfico tem `aria-label` e tabela equivalente (D-11). O gráfico de projeção do Detalhe saiu da W3 e foi feito na W5,
  com os gráficos mensais (decisão 1 da spec da W3, 30/11/2026, e a recomendação A da spec da W5, de 15/12/2026): nenhum
  critério o pedia, e uma linha entre três pontos desenharia uma trajetória que a API não deu. Os dois números do
  Detalhe (hoje e no vencimento) ficam.

### D-11 — Acessibilidade

Meta WCAG 2.2 AA. Navegação completa por teclado, foco visível, contraste conferido nos tokens e `axe` rodando nos testes
de ponta a ponta (D-13). Todo gráfico tem tabela equivalente. `prefers-reduced-motion` desliga as animações, e o número
que sobe na tela fica escondido do leitor de tela, que lê só o valor final (`DESIGN.md`, seções 9 e 12).

Na barra de composição, a legenda em `<dl>` (rótulo e valor de cada parte) é o equivalente textual do gráfico, e o SVG
tem só um `aria-label` curto, sem valores; ela dispensa o "Ver em tabela". O gráfico mensal (W5) continua com tabela
equivalente. Decisão de 27/11/2026, na revisão da spec da W2, para o leitor de tela não ouvir os
valores duas vezes.

Com "Esconder valores" ligado (W9, 27/12/2026), a tabela equivalente do gráfico e a legenda da barra continuam, com as datas, os rótulos e
os sinais, e sem os reais: onde quem vê encontra "••••", o leitor de tela ouve "valor escondido".

### D-12 — Idioma

Só pt-BR, sem biblioteca de i18n. Textos da interface em português. Identificadores no código em inglês, como na API.

### D-13 — Testes

- **Unitários com Vitest** (padrão do Angular desde a v21): serviços, pipes, funções do `core` e componentes do design
  system e das features. HTTP testado com `provideHttpClientTesting`. Nomes dos testes em português, no padrão
  Arrange/Act/Assert, como na API.
- **Ponta a ponta com Playwright** contra a stack real do Compose: PostgreSQL, a imagem da API no GHCR e o app do front.
  Revisto em 01/12/2026 (a decisão original usava a `latest`): o CI do PR usa a imagem da API **fixada por SHA**
  (`e2e/compose.yml`), para o resultado ser reproduzível (a `latest` muda sem aviso e quebraria um PR sem relação com ela);
  o SHA é trocado a cada release da API. Um **job agendado semanal** (`.github/workflows/e2e-latest.yml`, também
  disparável à mão) roda o mesmo ponta a ponta com `RENDE_API_TAG=latest` e pega a divergência entre o snapshot do contrato
  e a API publicada (D-05). Inclui `axe` em cada tela. Roda com `locale: 'pt-BR'`, `timezoneId: 'America/Sao_Paulo'`,
  `colorScheme: 'dark'` e `reducedMotion: 'reduce'`, para que números, datas e capturas sejam iguais em qualquer máquina.
- **Cotações de um servidor falso do SGS (22/12/2026, W7).** O `e2e/compose.sgs.yml`, sempre como segundo `-f`, sobe o
  `e2e/sgs` no lugar do Banco Central e aponta a API para ele (`Sgs__BaseUrl`), com `api.bcb.gov.br` bloqueado. Vale para o
  `e2e:api`, o smoke e o job semanal. As cotações são reais, gravadas uma vez; as datas acompanham o dia do pedido, e o
  último valor gravado se repete depois dele. Motivo: o SGS real, que às vezes não responde, derrubou a primeira release.
  Consequência aceita: nenhum teste automático do front toca o Banco Central.
- **Duas contas e o Nginx de verdade (W8, 25/12/2026).** A stack do ponta a ponta ganha o login e um Nginx com o template do
  repositório, na porta 18080: os testes com a API passam pelo proxy e pela CSP reais, e não mais pelo servidor estático. Cada
  teste entra por conta própria, porque o token de renovação muda a cada uso e um estado de navegador compartilhado quebraria.
  O isolamento entre contas, a resposta atrasada e as abas são provados com as contas A e B. A mesma stack, com o nome
  `rende-dev` e na porta 18082, serve ao desenvolvimento e ao QA. O job agendado usa a `latest` da API e a do login, e cada
  migração sai do SHA lido do rótulo da imagem. Como o log do CI é público, um reporter próprio
  (`scripts/redacting-reporter.mjs`) troca senha, token e cookie por `[omitido]` na saída do Playwright; o trace e o
  `error-context.md`, que leva a mensagem de erro sem corte, ficam como estão, porque só há contas de teste numa stack
  descartada.
- **Verificação visual durante a construção:** o Claude Code usa três servidores MCP do `.mcp.json` (`angular-cli`,
  `playwright` e `chrome-devtools`) e a skill oficial `angular-developer`. Toda tela pronta é capturada em 1280 px e
  390 px, comparada com o artboard do canvas e passa por auditoria de acessibilidade do Lighthouse (`CLAUDE.md`).
- Cobertura mínima de 80% em `core`, `shared` e nos serviços das features.

### D-14 — Qualidade no CI e na máquina

- **CI:** ESLint (`angular-eslint` e fronteiras da D-03), Stylelint, Prettier, verificação de tipos, conferência do
  snapshot do contrato (D-05), testes, build de produção com o orçamento da RNF-01, build do Storybook e testes de ponta a
  ponta.
- **Antes de tudo no CI e na máquina (decisão de 15/12/2026, decisão 7 da spec da W5):** o gerador dos números da Sobre
  o projeto (`npm run numbers`, `scripts/project-numbers.mjs`) roda antes do lint, do typecheck, dos testes e do build,
  pelos pre-hooks do npm. Os jobs de CI que o rodam baixam os `docs/` da API no SHA do `e2e/compose.yml` (D-16).
- **Na máquina:** Husky com lint-staged roda lint e formatação nos arquivos alterados antes de cada commit.
- Mensagens de commit seguem o padrão já usado na API (`W1: descrição`), sem commitlint.

### D-15 — Mesma origem, sem CORS

O navegador fala só com o Nginx do front, que repassa `/api` e `/health` para a API. No desenvolvimento, o proxy do
`ng serve` aponta para a API do Compose (`localhost:8080`; desde a W8, para a stack `rende-dev`, ver abaixo). Como tudo é mesma origem, a API não precisa liberar CORS e a
URL da API não entra no build: a mesma imagem serve qualquer ambiente, mudando só o destino do proxy por variável de
ambiente no contêiner.

Como ficou na W6 (22/12/2026): a variável é `RENDE_API_URL`, sem barra final (padrão `http://api:8080`). O Nginx resolve o
nome a cada 10 segundos, então sobe sem a API e reencontra a API recriada. Um caminho com percent-encoding inválido
(`/cdi%`), que o Nginx recusa antes de escolher a rota, recebia o app com status 400 (decisão 3 da spec da W6).

Revisto em 23/12/2026 (F17 da API): o Nginx só atende os nomes de `RENDE_ALLOWED_HOSTS` (padrão `localhost 127.0.0.1
[::1]`), em qualquer porta. Os outros caem num servidor padrão, que responde 421 sem servir o app nem chamar a API. Com a
lista vazia, o contêiner não sobe. O `/cdi%` é recusado antes de o `Host` ser lido, então quem responde é o servidor
padrão: um 302 para `/pagina-nao-encontrada`, com `Location` sem host nem porta, porque a porta de fora não é a do
contêiner (decisão do Matheus). A pessoa vê a "Página não encontrada"; um nome recusado termina no 421. A API recebe `api`
como `Host`, que está na lista dela: quem mudar `RENDE_API_URL` precisa pôr o nome novo no `AllowedHosts` da API.

Revisto em 24/12/2026 (rodada de segurança do front):

- Toda resposta do Nginx, inclusive os erros e o que vem da API, leva `Content-Security-Policy: frame-ancestors 'none'`,
  `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` e `Referrer-Policy: same-origin`. Eles são declarados uma vez,
  no topo do template, e o `add_header_inherit merge` os soma aos dos `location`. A diretiva existe desde o Nginx 1.29.3:
  uma imagem base anterior não sobe.
- `/api` e `/health` respondem 403 quando o navegador diz, no `Sec-Fetch-Site`, que o pedido veio de outro site ou de
  outra origem do mesmo site. O próprio app, o endereço digitado e quem não manda o cabeçalho (`curl`, monitoramento)
  continuam passando.
- O valor e a data de um depósito não vão para a URL: seguem no `state` do roteador (`core/deposits/deposit-draft.ts`), que
  sobrevive ao recarregar, mas não a abrir o link em outra aba.
- O servidor dos testes (`scripts/serve-static.mjs`) aceita os mesmos nomes que o Nginx.

Revisto em 25/12/2026 (W8):

- **Login:** `RENDE_AUTH_URL` (padrão `http://auth:8080`) recebe `/api/auth/` e `/api/auth`. O auth e o banco dele não têm porta
  publicada, e o JWKS não sai pelo Nginx. O `Host` enviado é `auth`, que está no `AllowedHosts` do auth.
- **Outro site:** a recusa pelo `Sec-Fetch-Site` vale também para `/api/auth/`. O cabeçalho atravessa o proxy, então o auth faz a
  mesma conferência na renovação e na saída.
- **Caminho ambíguo:** `%2f`, `%5c`, `%2e` e segmentos `.` ou `..` em `/api` e `/health` recebem 400. O Nginx escolhe a rota pelo
  caminho decodificado e repassa o original; sem a regra, o JWKS do auth saía pelo proxy (provado em 25/12/2026).
- **IP real:** o Nginx fica num IP fixo da rede `borda`, e a API e o auth confiam só nele (`ForwardedHeaders:KnownNetworks`,
  `/32`). Com a sub-rede inteira, qualquer contêiner ou pedido da máquina poderia forjar o endereço. O Nginx não está na rede
  dos bancos. No Docker Desktop, todos os pedidos da própria máquina chegam com um IP só.
- **CSP completa:** `default-src 'none'`; scripts, estilos, fontes, imagens, conexões e `<base>` só da própria origem; nenhum
  formulário enviado pelo navegador (`form-action 'none'`); Trusted Types, com as políticas do Angular; e scripts e estilos
  embutidos só com um nonce que o Nginx gera a cada resposta (`$request_id`) e escreve no `index.html` (`sub_filter`). O
  nonce existe porque o Angular embute o CSS crítico e cria os `<style>` dos componentes. Consequência: o `index.html` não
  tem `ETag` e é baixado inteiro a cada visita.
- **Desenvolvimento:** o `ng serve` aponta para a stack `rende-dev` deste repositório. O Compose da API não é mais subido daqui.

### D-16 — Entrega igual à da API

- CI em duas camadas (decisão de 03/12/2026). O job `rapido` (formatação, lint, Stylelint, tipos, contrato, Vitest com
  cobertura, build, orçamento, contraste e recursos externos) roda em todo push de qualquer branch, para a branch de
  trabalho ter retorno antes de existir o PR. O job `completo` ("Build e testes": Storybook e ponta a ponta, sem e com a
  API) só roda no PR para a `main` e na `main`, que é protegida por ruleset como na API e exige esse check. (**Desde 28/12/2026,**
  os testes desse job rodam em jobs paralelos, ver abaixo.)
- Release em cada merge: imagem Nginx no GHCR com a tag do SHA, smoke test com a stack completa no runner e `latest` só
  depois do smoke, só na `main`.
- As mesmas práticas da F8 da API: actions fixadas por SHA, `persist-credentials: false`, permissões mínimas, `zizmor`
  limpo, Dependabot com npm e actions agrupados e sem major automático do Angular.
- Um `docker-compose.yml` no front sobe PostgreSQL, API e front. É o compose de uso e de smoke da release. (A decisão
  original seguia a API `latest`; **desde 22/12/2026 ele fixa a API pelo SHA**, ver abaixo.) Não é o `e2e/compose.yml` do ponta a ponta, que fixa a API por SHA no CI do PR
  (D-13, revisto em 01/12/2026) e só usa a `latest` no job agendado.
- Revisto em 15/12/2026 (W5): os jobs do `ci.yml` e o `e2e-latest.yml` baixam os `docs/` da API no SHA lido do
  `e2e/compose.yml` (`scripts/api-sha.mjs`), e o `scripts/project-numbers.mjs` gera os números da Sobre o projeto antes
  do lint, do typecheck, dos testes e do build (`RENDE_API_DOCS`, D-14).
- Revisto em 22/12/2026 (W6, decisões 1, 4, 5 e 6 da spec):
  - O `docker-compose.yml` fixa a API **pelo SHA**, o mesmo do `e2e/compose.yml`, e não pela `latest`. A API não aplica
    migrations ao subir, e a imagem de migração só existe como `<sha>-migrator`: com a API em `latest`, a stack não
    subiria. O `scripts/api-sha.mjs` falha se os dois arquivos divergirem.
  - Desde a W7 (22/12/2026), o smoke junta o `e2e/compose.sgs.yml` ao `docker-compose.yml`: as cotações vêm do servidor
    falso (D-13). Quem usa o app sobe só o `docker-compose.yml`, com o Banco Central real.
  - Os números da Sobre o projeto entram prontos no contexto do `docker build`.
  - O smoke da release são as jornadas J-01 a J-03 contra a imagem publicada. A `latest` recebe o mesmo digest que passou.
    No PR, o CI constrói a imagem e testa só o que o Nginx entrega e repassa.
  - Todo merge na `main` gera imagem, sem `paths-ignore`, porque os `docs/` mudam a página Sobre o projeto.

- Revisto em 25/12/2026 (W8): o `docker-compose.yml` passa a subir também o `renda-fixa-auth`, com o banco, a migração e a chave
  de assinatura dele. API e auth são fixados pelo SHA. A API da F18 recusa migrar um banco com investimentos, porque eles não têm
  dono: quem já usa o Compose apaga a carteira antes, seguindo o README. O smoke entra com uma conta nova e prova o limite de
  login pelo Nginx. Esse passo é o último, porque recria o login com os limites padrão dele e deixa o endereço um minuto sem
  poder entrar; ele roda também no smoke sem jornadas do PR (`--http`).
- Revisto em 28/12/2026 (`SPEC-OTIMIZACAO-CI.md`), com os mesmos testes:
  - O que era o `completo` roda em jobs que começam junto com o `rapido`, cada um numa máquina: `imagem` (`docker build` e smoke), `e2e-sem-api`
    (duas partes, por `--shard`) e `e2e-com-api` (`carteira` e `contas`, cada uma com a sua stack). Nenhum cancela outro. Cada um compila o que usa:
    passar o build por artefato poria um job a mais na frente de todos.
  - "Build e testes" virou o job final. Roda com `always()` e reprova se algum daqueles não terminou em `success`
    (`scripts/check-job-results.mjs`), porque o GitHub aceita um check exigido pulado como aprovado. Pelo mesmo motivo, no push de branch, em que é
    pulado, ele tem outro nome: o check pulado fica no mesmo commit do PR e liberaria o merge antes de os testes acabarem.
  - O push na `main` não dispara mais o `ci.yml`; só o `release.yml` o chama. Os merges ficam em fila: o segundo espera a release do
    primeiro acabar. Com três seguidos, o GitHub guarda só o mais novo na espera, e o commit do meio fica sem CI e sem imagem próprios; o mais
    novo contém as mudanças dele.
  - 2 workers por máquina, sempre: com a máquina cheia, os testes ficam instáveis. Para ganhar tempo, mais máquinas.

### D-17 — Processo

Spec-Driven Development, como na API: `docs/ESPECIFICACAO.md`, `docs/ROADMAP.md`, uma spec de execução por fase,
agentes do Claude Code adaptados ao Angular e o comando `/executar-fase`. Commits e pushes são do Matheus.

### D-18 — Sessão no navegador (W8, 25/12/2026)

O `renda-fixa-auth` devolve um token de acesso de 15 minutos no corpo e um token de renovação num cookie que o script não lê.

- **O token de acesso fica só na memória da aba,** num campo privado de `core/session`. Nunca em `localStorage`,
  `sessionStorage`, `IndexedDB`, `history.state`, URL, log ou mensagem entre abas. Cada aba tem o seu.
- **Só vai a quem precisa:** mesma origem e as operações que o contrato marca com `Bearer`. É uma lista de permissão, conferida
  com o snapshot por um teste.
- **Uma operação de sessão por vez, entre abas:** entrar, criar conta, renovar e sair rodam sob uma trava exclusiva do navegador
  (Web Locks). As quatro mexem no mesmo cookie, e duas ao mesmo tempo podem apagar o novo.
- **Só o 401 da renovação encerra a sessão.** O 409 espera e tenta de novo dentro dos 10 s que o auth tolera. Rede, 429 e 5xx são
  falhas passageiras e não se repetem sozinhas.
- **A renovação não é abortada** e usa `keepalive`: abandonar o pedido perde o cookie novo, e o antigo já não vale.
- **Renova quando a API responde 401,** e não por relógio.
- **Trocar de conta não deixa resto.** Cada sessão tem uma geração, e a resposta da carteira de uma geração anterior nunca é entregue. O fim
  da sessão destrói os componentes da tela, zera o store e avisa as outras abas (BroadcastChannel, sem token nem dado; o aviso diz de qual conta é, e uma aba de outra conta o ignora). Não
  recarrega a página, para poder devolver o formulário interrompido. A exceção é esse formulário: só o que a pessoa digitou, em
  memória, devolvido à mesma conta (decisão 3 da spec).
- **Endereço de volta** interpretado com `URL`, na mesma origem e numa rota conhecida, e aberto só pelo `Router`.
- **Uma recarga, e só uma.** Se a navegação feita pela própria sessão (sair, entrar, trocar de conta) não acha o pedaço da
  tela, porque a imagem do front mudou no ar, o endereço é carregado por inteiro, com uma marca no `history.state` sem dado
  de conta. Falhando de novo, a tela para em "Não deu para abrir agora".
  Desde 27/12/2026, a tela que gravou usa a mesma carga quando a seguinte não abre (UI-21). Nesse caso vão também, no `history.state`, a
  confirmação e o id da conta, como já iam na navegação comum, e o tipo do que foi gravado, um de três valores fixos. O aviso só aparece para
  essa conta, e o tipo sai do histórico quando a tela abre. Antes de recarregar, o app confere com um `HEAD` se o servidor entrega a página.

- **O app não grava nada em `localStorage`, `sessionStorage` nem `IndexedDB`,** com uma exceção (W9, 27/12/2026): a preferência "Esconder valores", numa chave do `localStorage`
  (`rende-esconder-valores`) com um valor fixo, sem dado da conta nem da carteira. Só um arquivo pode usar o `localStorage`
  (`core/preferences/hidden-amounts.ts`), e o ESLint e um teste de script recusam qualquer outro. A preferência continua depois da saída, de
  propósito. O que chega de outra aba só esconde; mostrar é um clique na própria aba, ou a recarga. O
  `history.state` é outra coisa: leva o rascunho do depósito que falhou no cadastro, preso à conta e à sessão, e ele sai no envio.

O que isso não resolve: um script malicioso na própria origem usa a sessão enquanto a aba está aberta. A defesa é a CSP (D-15).

## Alternativas descartadas

| Alternativa | Por que ficou de fora |
|---|---|
| Angular Material, PrimeNG, NG-ZORRO | Visual reconhecível como "mais um app" com a biblioteca. O objetivo é um visual próprio (D-10). |
| Spartan UI e outras no estilo shadcn | O estilo shadcn virou o novo genérico de 2025 e 2026, e o Spartan ainda está em "Assess" no Thoughtworks Radar. |
| Tailwind | Bom para estilo rápido, mas as vagas da área pedem SCSS, BEM e Stylelint, e os tokens já cumprem o papel (D-10). |
| NgRx Store clássico (actions, reducers, effects) | Código repetitivo sem retorno: o app não é orientado a eventos. O SignalStore mostra NgRx moderno onde há estado compartilhado (D-04). |
| Nx monorepo | Ferramenta para muitos apps e bibliotecas. Aqui é um app só, e juntar a API .NET no Nx complicaria o CI (D-01). |
| Microfrontends (Module Federation) | Resolvem a independência de vários times. Com um time e um domínio, o custo de integração não se paga. |
| SSR | O app não precisa de SEO nem de carregamento indexável. Entrega estática pelo Nginx basta. A Apresentação e a Sobre o projeto podem ser pré-renderizadas no build, se o deploy pedir. |
| Apache ECharts | Previsto na D-10 até 27/11/2026. Os gráficos do app são três e simples; SVG próprio pesa menos e já segue os tokens. |
| Token no `localStorage` ou no `sessionStorage` (W8) | Sobrevive à aba e é lido por qualquer script da origem. A sessão já é retomada pelo cookie (D-18). |
| Biblioteca de autenticação (OIDC) (W8) | O auth não é um provedor OIDC. Quatro chamadas e uma trava não pagam a dependência. |
| Uma aba renova e passa o token às outras (W8) | Menos renovações, mas põe o token numa mensagem. Cada aba renova o seu (D-18). |
| `style-src 'unsafe-inline'` (W8) | Dispensa o nonce, mas aceita qualquer estilo injetado (D-15). |
| Cliente gerado completo (hey-api, ng-openapi-gen) | Geraria chamadas que devolvem o envelope inteiro. Só os tipos bastam, e os serviços desembrulham o envelope num lugar só (D-05, D-06). |

## Pendências antes das fases

- [x] Matheus aprova este documento e a `ESPECIFICACAO.md` (16/11/2026)
- [x] Referências visuais escolhidas e `docs/DESIGN.md` escrito (tokens), 27/11/2026
- [x] Decisão sobre as lacunas do contrato da API (`ESPECIFICACAO.md`, seção "Lacunas da API")
- [x] Fases definidas no `ROADMAP.md`
