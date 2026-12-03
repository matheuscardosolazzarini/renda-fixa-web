# Spec de execução — W3 Carteira e projeção

Status: aprovada

Revisada pelo `revisor-arquitetura` e pelo `revisor-ux` e aprovada pelo Matheus em 30/11/2026. Os achados incorporados e
o não incorporado estão em "Revisão da spec", no fim; as decisões, em "Decisões do Matheus".

## Contexto

A W2 entregou o visual: tokens, fontes, os 8 componentes de `shared/ui`, Storybook e Playwright. As páginas ainda têm
só o `<h1>`. A W3 põe dados na tela pela primeira vez: a Início (`/inicio`) e o Detalhe do investimento
(`/investimentos/:id`), o SignalStore da carteira com a data de referência na URL, o contrato da F13 nos tipos, o retry
de rede e a rota desconhecida. Antes das telas, entram as duas decisões herdadas da W2 (R1 e R2, decididas em
30/11/2026).

Fontes: `ROADMAP.md` (W3 e "Pendências herdadas da W2"), `ARQUITETURA.md` (D-03, D-04, D-05, D-06, D-07, D-09, D-10,
D-11, D-13), `ESPECIFICACAO.md` (Início, Detalhe, J-02, CA-01 a CA-05, CA-14 a CA-17, CA-24 a CA-26, UI-01 a UI-05,
UI-08, UI-09, RNF-02, RNF-03, RNF-05), `DESIGN.md` (seções 2, 5, 7, 8, 9, 10.2 e 12), a `ESPECIFICACAO.md` da API
(RN-02, RN-03, RN-08, RN-11, RN-12, RN-14 a RN-18) e os artboards `Main`, `CelularInicio`, `Detalhe`, `Estados` e
`Vazio` do canvas.

Estado conferido em 30/11/2026:

- A árvore local está em `w2-design-system` (igual ao remoto), com `ROADMAP.md` e `ESPECIFICACAO.md` alterados
  (decisões de R1, R2 e L-06) e esta spec. O PR #3 já foi mergeado: antes do P1 o Matheus atualiza a `main` e cria a
  branch `w3-carteira-e-projecao`.
- W2 com todos os critérios marcados (`VALIDACAO-W2.md`, aprovada; correções do QA conferidas em 30/11/2026).
- Linha de base (da `VALIDACAO-W2.md`, a confirmar na etapa 0 na máquina do Matheus): **180 testes Vitest**, **108
  Playwright** (só Chromium), bundle inicial **73,98 kB** comprimido (273,47 kB bruto).
- O snapshot `openapi/renda-fixa-api.json` ainda é o contrato anterior à F12: não tem `isProjected`, `effectiveTo`,
  `netYield`, `totalNetYield`, `nextTaxRate`, `nextTaxRateDate`, `iofFreeDate` nem `byAsset`.
- A API local está no commit da F13 (`3cde311`). Pontos do contrato que moldam esta spec:
  - `byAsset` traz só `assetId`, `positionCount` e totais. Nome, tipo, indexador, taxa e vencimento vêm do `asset` de
    cada item de `positions`. A Início cruza os dois pelo `assetId`: é busca, não conta.
  - O consolidado tem `isProjected` na raiz, mas não `isEstimated`, que vem por posição. A projeção por título não tem
    nenhum dos dois na raiz: "o front detecta pelos itens" (comentário do DTO).
  - Com `referenceDate` informada, os depósitos posteriores a ela ficam fora do consolidado e da projeção por título
    (RN-14). `positions` vazio com data escolhida **não** é primeira visita.
  - Sem `referenceDate`, a API usa a data padrão dela (dia útil seguinte à última cotação de CDI), que pode não ser
    hoje.
  - `taxRate`, `iofRate` e `rate` vêm em pontos percentuais (`17.5`, `100`).
  - Numa posição vencida, `referenceDate` é a data pedida e os valores são os do vencimento (RN-02): quem exibe compara
    as datas.
  - A projeção no vencimento tem motivos próprios para 400 (cotação de CDI parada, menos de 12 meses de IPCA no IPCA+,
    vencimento fora do calendário; RN-08 e RN-12), mesmo com a projeção de hoje funcionando.

## Fora de escopo

- `/investimentos` (lista e filtros), cadastro, edição, exclusão e depósitos: W4. Os botões "Cadastrar investimento",
  "Registrar depósito" e "Editar" já aparecem e levam às rotas da W2, que continuam com só o `<h1>`.
- Gráfico de projeção do Detalhe: vai para a W5, com os gráficos mensais (decisão 1).
- "daqui a N dias (N dias úteis)" do artboard `Detalhe`: sai (decisão 2). O pipe de dias que a W1 deixou para a W3
  sai do ROADMAP: só volta se os dias vierem prontos da API.
- O painel lateral do artboard `Main` ("Próximo passo" e "Como está o mercado"): não está na `ESPECIFICACAO.md`
  (decisão 3). A lista de investimentos ocupa a largura.
- Explicação de IOF e Imposto de Renda em `<details>`: o princípio 2 só a exige para termo de mercado sem tradução, e
  o glossário 7.1 já define os dois rótulos. Fica como observação para o QA.
- Edge no Playwright: é Chromium, já coberto. Firefox entra só com as jornadas (pendência da W2).
- QA-W2-05, 07, 09 e 10 e os riscos R3 a R5: continuam aceitos (ROADMAP).
- Qualquer alteração em `../renda-fixa-api` (D-01). Lacuna de contrato encontrada vira registro na `ESPECIFICACAO.md`.

## Decisões citadas

D-01; D-03 (o store e o que a Início e o Detalhe compartilham em `core/portfolio`, serviço do Detalhe em
`features/investimentos/data`, página não encontrada em `core/layout`); D-04 (SignalStore só na carteira,
`httpResource` no resto, RxJS no retry); D-05 (snapshot e tipos); D-06 (envelope, `ApiError`, mensagem de conexão);
D-07 (nenhuma conta de dinheiro; datas como string; "hoje" no fuso de São Paulo); D-09 (`?data=`); D-10 (componentes da
seção 10.2 em `shared/ui`); D-11 (WCAG 2.2 AA, número que sobe com `aria-hidden`); D-13 (Vitest, Playwright contra a
API real com `axe`, cobertura de 80%); D-14; D-16 (actions por SHA, permissões mínimas); D-17.

## Dependências npm autorizadas

Versões exatas, conferidas no registro npm em 30/11/2026 (e de novo pelo `revisor-arquitetura`). Regra da W2: pelo
menos duas semanas de publicação.

| Pacote | Versão | Tipo | Motivo |
|---|---|---|---|
| `@ngrx/signals` | 22.0.1 | produção | SignalStore da carteira (D-04). Publicado em 10/09/2026; peers `@angular/core ^22` e `rxjs ^6.5.3 \|\| ^7.4`, compatíveis. Usa `rxMethod` de `@ngrx/signals/rxjs-interop`, do mesmo pacote |
| `@axe-core/playwright` | 4.14.0 | desenvolvimento | `axe` nos testes de ponta a ponta (D-11, D-13). Publicado em 15/10/2026; a 4.14.1 saiu em 24/11/2026. Traz `axe-core ~4.14.0` |

Navegador novo no Playwright: Firefox (`npx playwright install firefox`; no CI, `--with-deps chromium firefox`).
`Intl.ListFormat` é nativo; o proxy do servidor estático usa só `node:http`.

## Regras de tela que valem para a Início e o Detalhe

Estas regras resolvem os achados dos dois revisores sobre data, rótulos e foco, e valem nos passos P8 e P9.

**Data usada e rótulos (glossário 7.1: "hoje, ou a data escolhida").** A data usada é o `referenceDate` da resposta. A
tela compara com `todayInSaoPaulo()` (string):

| Data usada | Número dominante | Coluna da tabela | Linha da data |
|---|---|---|---|
| igual a hoje | "Se você resgatar tudo hoje, recebe" (no Detalhe, "Se você resgatar hoje, recebe") | "Recebe hoje" | "valores de hoje, dd/mm/aaaa" |
| antes de hoje | "Se você tivesse resgatado tudo em dd/mm/aaaa, teria recebido" (Detalhe: sem "tudo") | "Recebia em dd/mm/aaaa" | "valores de dd/mm/aaaa" |
| depois de hoje | "Em dd/mm/aaaa, se resgatar tudo, você recebe" (Detalhe: sem "tudo") | "Recebe em dd/mm/aaaa" | "valores de dd/mm/aaaa" |

O `label` da `rf-composition-bar` segue a mesma regra ("Composição do valor de hoje" ou "Composição do valor em
dd/mm/aaaa"). Os textos ficam numa função de `core/portfolio`, testada uma vez.

**Seletor de data** (componente `rf-reference-date` em `shared/ui`, burro: entra a data, sai o pedido de troca):

- `rf-field` com `<input type="date">`, rótulo "Ver os valores em outra data", e o botão secundário "Ver valores". A
  data só é aplicada pelo botão ou pelo Enter (formulário nativo), nunca a cada tecla: o `<input type="date">` do
  Chromium dispara `change` a cada ano parcial digitado.
- Aplicar navega com `?data=` (`replaceUrl: false`, para o Voltar funcionar). Data igual à atual não navega.
- "Ver os valores mais recentes": aparece só com `?data=` na URL e o remove. Depois dele, o foco vai para o campo de
  data (o botão some).
- Fica fora dos ramos `@if` de estado: o mesmo elemento em carregando, dados, vazio com data e erro, para a troca de
  `?data=` não destruir o campo nem tirar o foco dele.
- Existe na Início e no Detalhe (decisão 6). Na Início vazia sem data (primeira visita), não
  aparece.

**Troca de data em tela já carregada:** o esqueleto só aparece no primeiro carregamento. Nas trocas, os valores
anteriores ficam, com `aria-busy="true"` na região dos valores, até a resposta chegar. Ao terminar um carregamento pedido
pela pessoa (troca de data ou "Tentar de novo"), um `LiveAnnouncer` `polite` diz "Valores de dd/mm/aaaa", seguido do
texto do aviso de estimado ou projetado, se houver. Isso não contradiz a R2, que só dispensa o anúncio na troca de rota.

**`<h1>` sempre presente** (R2): as duas páginas têm o `<h1>` desde o primeiro render, em todos os estados, como o mesmo
elemento (o texto muda, o elemento não é recriado):

| Página e estado | Texto do `<h1>` |
|---|---|
| Início, carregando, com dados, com erro, vazia com data | "Início" (visível, em `--font-size-h2`, acima do número dominante) |
| Início, primeira visita | "Comece pelo seu primeiro investimento" |
| Detalhe, carregando | "Investimento" |
| Detalhe, com dados | o nome do investimento |
| Detalhe, erro de leitura | "Investimento" |
| Detalhe, 404 | "Investimento não encontrado" |

**Estimado e projetado ("cerca de"):** "cerca de" só aparece quando o campo vem verdadeiro (UI-09), em cada valor
afetado: no número dominante e no "ficou para você" quando algum item da resposta tem `isEstimated` ou `isProjected`;
"Você colocou" nunca leva "cerca de". Nos cartões da Início, por investimento, pelos itens de `positions` daquele
`assetId`; nas linhas da tabela do Detalhe, pelo próprio depósito. Avisos em `rf-notice` de informação:

- Estimado: "A inflação mais recente ainda não saiu. Usamos a última publicada para estimar Aposentadoria." Com dois
  ou mais investimentos, os nomes ligados por `Intl.ListFormat` pt-BR (decisão 4). No Detalhe, o nome do próprio
  investimento.
- Projetado, na Início ou no "hoje" do Detalhe (data depois da última cotação): "Para dd/mm/aaaa, supomos que o CDI e
  a inflação mais recentes se mantêm até lá. É uma estimativa, não uma garantia."
- Projetado, no cartão do vencimento: "Supomos que o CDI e a inflação mais recentes se mantêm até o vencimento. É uma
  estimativa, não uma garantia."

O `DESIGN.md` §8 é atualizado com esses textos no P12.

**Tesouro antes do vencimento** (CA-17, `DESIGN.md` §8, vale para toda tela): investimento `TreasuryBond` com data
usada anterior ao vencimento. O `rf-amount` ganha a entrada `note` (P6): desenha "*" no bloco visual (`aria-hidden`) e
acrescenta " (veja a nota)" ao texto só para leitor de tela. A nota vem logo depois, na ordem de leitura: "* Valor pela
taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor." Na Início, o cartão do Tesouro
e o número dominante (quando a carteira tem um Tesouro nessa situação) levam o asterisco, e a nota fica uma vez, depois
da lista.

**Vencido:** comparação de string entre `maturityDate` e a data usada. "vence em dd/mm/aaaa" vira "venceu em
dd/mm/aaaa" quando `maturityDate` é anterior ou igual à data usada.

**Formato de taxas:** o `rfPercent` da W1 ganha o modo `compact` (até duas casas, sem zeros à direita): "17,5%", "15%",
"100% do CDI", "12,5% ao ano". Taxa do investimento, alíquota de IR e de IOF usam `compact`. O padrão de duas casas
fixas continua para os outros percentuais (a precisão do CDI diário segue para a W5).

**Descrição do investimento** (UI-03), função em `core/portfolio`: "CDB · 100% do CDI", "CDB · 12,5% ao ano", "Tesouro
· inflação + 6% ao ano", "LCI · 92% do CDI · sem Imposto de Renda" (LCI e LCA).

## Implementação

Regras para todos os passos (as da W2 continuam):

- Teste antes do código, falhando pelo motivo certo. Sem `git add` nem commit.
- Ao fim de cada passo: `lint`, `lint:styles`, `typecheck`, `test`, `build` (sem warning) e `build:budget` verdes; a
  contagem de testes não cai.
- Nenhuma conta de dinheiro (D-07, UI-01). Comparação de datas só pela string ISO. Campo nulo não vira texto (UI-09).
- Textos de tela do glossário 7.1, das mensagens 7.2 e da seção "Regras de tela" acima.
- Valores nos testes de componente vêm de fixtures que imitam a resposta da API, nunca de conta feita no teste.
- Fronteiras (D-03): o que a Início e o Detalhe compartilham (descrição do investimento, textos de data, aviso de
  estimado, validação de `?data=`) fica em `core/portfolio`, que pode importar `api`. `shared` continua sem `api`.

### P1 — R1: tamanhos de fonte em `rem`

- Os 7 tokens `--font-size-*` de `_primitives.scss` passam para `rem` com base 16 px: `display` 4rem (2.5rem no
  celular), `hero` 2.75rem, `h1` 2.125rem, `h2` 1.25rem, `body` 0.9375rem, `small` 0.8125rem, `micro` 0.6875rem.
- `--nav-bar-height` deixa de ser 61 px fixo: passa a ser um `calc` dos tokens da barra (preenchimento, ícone e duas
  linhas de `--font-size-micro` × `--line-height-micro`), em `rem` onde a parte depende do texto. A barra aceita o
  rótulo em duas linhas, sem corte, e a reserva do rodapé (decisão da W2) usa o mesmo token.
- O `rf-amount` em `display` e `hero` não pode criar rolagem horizontal: o número quebra entre "R$" e o valor
  (`overflow-wrap` e espaço quebrável no texto visual) e o tamanho `display` usa `min()` com o token e uma fração da
  largura da tela, para caber em 360 px com fonte em 200%.
- Nada mais muda de unidade (espaço, raio, borda, `--content-max`, `--touch-min`, breakpoints).
- `DESIGN.md` §5: nota de que a tabela está em px de referência e os tokens em `rem`, com data e motivo (R1).
- Com a fonte padrão nada muda na tela: o verificador confere que nenhuma captura de referência mudou.

Pronto quando: T-79 a T-81.

### P2 — R2: foco no `<h1>` na troca de rota

- Serviço `RouteFocus` em `core/layout`, iniciado pelo shell. No `NavigationEnd`, espera a renderização da página nova
  (`afterNextRender`) e, quando há View Transition, o `updateCallbackDone` dela; então leva o foco ao `<h1>` dentro do
  `<main>`, que ganha `tabindex="-1"`.
- Como o `<h1>` existe desde o primeiro render (Regras de tela), não depende da resposta da API.
- Não roda: no carregamento inicial; quando a navegação muda só a query string ou o fragmento; quando a página não tem
  `<h1>` (aviso só em desenvolvimento). Roda no Voltar e no Avançar.
- Sem `LiveAnnouncer` na troca de rota.
- O `<h1>` focado por script não mostra anel quando o foco não é `:focus-visible`.
- O link "Pular para o conteúdo" da W2 continua como está.

Pronto quando: T-82 a T-88.

### P3 — Contrato da F13 (mecânico)

- Com a API do Compose rodando no commit da F13: `npm run api:snapshot` e `npm run api:types`. O CI confere os tipos
  como antes (D-05).
- Tipos de leitura em `core/portfolio/portfolio.models.ts` (consolidado, posição, investimento) e
  `features/investimentos/data/investment.models.ts` (projeção por título), derivados de `schema.ts`, com os campos
  usados marcados obrigatórios pelo `require-fields` da W1. Os anuláveis da F13 (`nextTaxRate`, `nextTaxRateDate`,
  `iofFreeDate`) ficam `| null`.

Pronto quando: `api:types:check` verde; T-89.

### P4 — "Hoje", retry e timeout no `core`

- `todayInSaoPaulo(): string` em `core/time`, com `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })`
  sobre o instante atual (relógio injetável). Devolve `aaaa-mm-dd`. Nenhum `new Date(string)` (D-07).
- `networkRetryInterceptor` em `core/http`, **interno** ao de envelope:
  `withInterceptors([apiEnvelopeInterceptor, networkRetryInterceptor])`. Assim ele vê o `HttpErrorResponse` bruto, e o
  `catchError` do envelope converte tudo, inclusive o `TimeoutError`.
  - Só em `GET` para `/api/`.
  - Repete falha de rede (`HttpErrorResponse` com status 0) e 502, 503 e 504, até 2 vezes, com espera de 500 ms e
    1.500 ms.
  - Nunca repete 4xx, 500, escrita (`POST`, `PUT`, `DELETE`) nem tempo esgotado.
  - Cada requisição tem `timeout` de 15 s (pior caso de espera ≈ 15 s; com falhas rápidas, ≈ 2 s a mais). O prazo vale
    para a **chamada inteira, repetições incluídas** (o `timeout` envolve o `retry`, e só a resposta final conta como
    evento): as duas repetições e as esperas de 500 ms e 1,5 s cabem dentro dos 15 s, não somam a eles. É o que o código
    faz (decisão de 01/12/2026, rodada 3).
- `toApiError` ganha o caso do `TimeoutError`: `ApiError` com a `CONNECTION_ERROR_MESSAGE` (pendência da W1).

Pronto quando: T-90 a T-97.

### P5 — SignalStore da carteira

`PortfolioStore` em `core/portfolio`, `providedIn: 'root'`, com `@ngrx/signals`. Só a Início o usa nesta fase; o
Detalhe lê a data da própria URL (UI-08 se cumpre pela URL, não pelo store).

- Estado: `referenceDate: string | null` (a pedida; `null` = padrão da API), `summary` (resposta já validada ou
  `null`), `status` (`idle`, `loading`, `loaded`, `error`) e `error: ApiError | null`.
- `load`: `rxMethod<string | null>` com `switchMap` sobre `GET /api/portfolio/summary` (`referenceDate` na query só
  quando não é `null`). Uma resposta antiga nunca sobrescreve a mais nova. O `summary` anterior fica durante o
  carregamento.
- **Validação e cruzamento dentro do `map`, antes do `patchState`:** cada item de `byAsset` precisa do `asset`
  correspondente em `positions`; se faltar, o `status` vira `error` com o `ApiError` genérico (contrato violado). O
  resultado já sai com a lista `investments` montada (um item por `byAsset`, na ordem dele, com os totais dele e o
  `asset`), nada que lance exceção dentro de `withComputed`.
- `reload()`: repete com a data atual. Ponto que a W4 chama depois de gravar (D-04, UI-07).
- Derivados (`withComputed`), sem conta e sem exceção: `usedDate`, `isEmpty` (`summary` carregado com `positions`
  vazio; `false` com `summary` nulo), `isProjected` (raiz), `isEstimated` (algum item), `estimatedNames`.
- Padrão de uso: a página recebe `data` por input de rota (`withComponentInputBinding()` no `app.config`) e chama
  `store.load(this.referenceDate)` no construtor, com o signal já validado, para a assinatura ficar no contexto da
  página.
- `parseReferenceDate(raw: string | undefined): string | null` em `core/portfolio`: só aceita `aaaa-mm-dd`. Valor
  inválido é tratado como ausente e a página o retira da URL com `replaceUrl`. Usada pela Início e pelo Detalhe.
- Cobertura: limite de 80% por pasta (o `coverageThresholds` do Vitest por glob) em `core/**`, `shared/**` e
  `features/**/data/**`, em vez de só ampliar o `coverageInclude` com o limite global (pendência da W1). Se o builder
  do Angular não aceitar limite por glob, o passo para e reporta.
  Decidido pelo Matheus em 30/11/2026: o builder não aceita glob em `coverageThresholds`; limite por pasta via
  `runnerConfig`.

Pronto quando: T-98 a T-107.

### P6 — `rf-amount`: número que sobe e nota (CA-26, metade dos números)

- Entrada `animate` (booleano, padrão `false`). Ligada, o bloco visual vai de zero até `value` em `--duration-data`
  com `--ease-out`, por `requestAnimationFrame`. Duração e curva são lidas dos tokens (`getComputedStyle`), não
  copiadas em constante.
- O texto para leitor de tela tem só o valor final desde o primeiro quadro. Os intermediários existem só no bloco
  `aria-hidden`. O último quadro mostra o `value` recebido, formatado, e não o resultado da interpolação. A
  interpolação é a única aritmética e só desenha, como a geometria da barra (decisão 7).
- Com `prefers-reduced-motion: reduce`, nenhum quadro. Anima na primeira exibição e quando `value` muda; `null` não
  anima.
- Entrada `note` (booleano): "*" visual e " (veja a nota)" para leitor de tela (Regras de tela, Tesouro).
- Histórias novas: "Sobe até o valor", "Movimento reduzido" e "Com nota".
- No Vitest, `requestAnimationFrame` falso (`vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'performance'] })`).

Pronto quando: T-108 a T-114.

### P7 — Componentes: tabela, régua de IR e seletor de data

- **`rf-table`** (seção 10.2): moldura de uma `<table>` nativa projetada, com `<caption>` visível ou só para leitor.
  Desktop: tabela do artboard `Detalhe`. Até 640 px: cada linha vira um cartão.
  - Mecanismo: cada `<td>` do consumidor leva `data-label` com o nome da coluna; o rótulo visível no celular sai de
    `content: attr(data-label) / ""` (texto alternativo vazio, para não ser lido junto com o cabeçalho).
  - No layout de cartão, `role="table"`, `row`, `columnheader` e `cell` explícitos (o `display` muda a semântica no
    Chromium e no WebKit), postos pelo componente na tabela projetada.
- **`rf-tax-ruler`** (seção 10.2): régua da tabela regressiva com as faixas da RN-03 no texto: 22,5% "até 180 dias",
  20% "de 181 a 360 dias", 17,5% "de 361 a 720 dias", 15% "depois de 720 dias" (os dias da RN-03, não meses
  aproximados). Entrada `currentRate: number` (o `taxRate` da API). A faixa igual a `currentRate` recebe o acento e
  "você está aqui"; as anteriores têm "já passou" e as seguintes "ainda vai chegar", só para leitor (a cor não é a única
  pista). Sem faixa igual, nenhuma marcada (degradação segura se a lei mudar). `<ol>` com quatro itens. Subtítulo
  visível "quanto mais tempo, menos imposto".
- **`rf-reference-date`**: o seletor das Regras de tela, burro (`value: string | null`, `showLatest: boolean`,
  saídas `apply` e `latest`).
- Cada um com `.spec.ts`, `.stories.ts` e a seção "Teclado".

Pronto quando: T-115 a T-125.

### P8 — Início (`/inicio`)

Componentes da feature em `features/inicio/components`. A página lê `data` da URL e o `PortfolioStore`.

- **Sempre:** o `<h1>` e o `rf-reference-date` (exceto primeira visita), fora dos ramos de estado.
- **Carregando (primeira vez):** esqueleto no formato da tela, `aria-busy` na região dos valores.
- **Com dados** (CA-01, artboard `Main`):
  - `rf-amount` `display` com o rótulo das Regras de tela, `totalNetAmount`, `animate` e, quando cabe, `note`;
  - linha de apoio: "Você colocou R$ X e ficou para você R$ Y, já sem o imposto." Com `totalNetYield` negativo:
    "Você colocou R$ X e, já sem o imposto, perdeu R$ Y." com o valor sem sinal (o `rf-amount` não é usado aqui; os
    valores vêm da API e só a palavra muda);
  - botões "Cadastrar investimento" (primário) e "Registrar depósito" (secundário);
  - "Para onde vai o seu dinheiro" (`<h2>`) com `rf-composition-bar`: `total` = `totalGrossAmount`; segmentos
    `totalInvestedAmount`, `totalNetYield`, `totalTaxAmount` e `totalIofAmount`;
  - linha da data (Regras de tela);
  - "Seus investimentos" (`<h2>`): um cartão por item de `investments`. O link é só o nome do investimento (com a área
    de clique estendida ao cartão por CSS), para o nome acessível ser curto. Descrição (UI-03), "vence em" ou "venceu
    em", e à direita, com rótulos visíveis curtos: "recebe" com o `totalNetAmount` e "ficou para você" com "+ R$ …"
    do `totalNetYield` em `--color-positive` (ou "−" em `--color-negative`). "cerca de" e asterisco pelas Regras de
    tela. O link leva a `/investimentos/:id` com o `?data=` atual.
- **Avisos** (CA-03): estimado e projetado pelas Regras de tela; os dois, quando os dois.
- **Primeira visita** (CA-02, artboard `Vazio`): `positions` vazio **e** sem `?data=`. Símbolo da marca, o `<h1>`
  "Comece pelo seu primeiro investimento" e o botão "Cadastrar investimento". Nenhum total, barra ou seletor.
- **Vazio com data:** `positions` vazio com `?data=`: "Nenhum investimento seu tinha depósito até dd/mm/aaaa.", com o
  seletor e "Ver os valores mais recentes".
- **Erro** (CA-05, UI-04, UI-05): `rf-notice` de erro no lugar dos valores com a `message` do `ApiError` e "Tentar de
  novo" (`reload`). O seletor continua visível acima. Depois de "Tentar de novo", o foco vai para o `<h1>`; se o erro
  voltar, o aviso novo é anunciado pelo `role="alert"`.
- **Navegação** (UI-08): o shell lê o `?data=` da URL pelo Router (não pelo store, para não pôr `@ngrx/signals` no
  bundle inicial nem depender de a Início ter carregado). As abas Início e Meus investimentos e o link da marca levam o
  `?data=` atual; Depósitos e CDI e inflação não. O `rf-nav` ganha `queryParams` opcional por item.

Pronto quando: T-126 a T-139 e a verificação visual do `CLAUDE.md` registrada (1280 e 390 px contra `Main` e
`CelularInicio`; vazio contra `Vazio`; também com fonte em 200% em 360 px).

### P9 — Detalhe do investimento (`/investimentos/:id`)

Serviço `InvestmentDetail` em `features/investimentos/data`, declarado em `providers` da página (não `root`), para os
`httpResource` ficarem no injetor da página e serem descartados ao sair (D-04):

- `asset`: `GET /api/assets/{id}`;
- `today`: `GET /api/assets/{id}/projection?referenceDate=` com a data da URL;
- `maturity`: a mesma chamada com `referenceDate` = `maturityDate`, pedida assim que o `asset` chega (guardado com
  `hasValue()`, sem ler `value()` de recurso em erro). Não espera a projeção de hoje.

Tela (artboard `Detalhe`, com a hierarquia do `DESIGN.md`):

- "← Início" (leva o `?data=`); o `<h1>` (Regras de tela); a linha "CDB · 100% do CDI · vence em dd/mm/aaaa · 2
  depósitos" (singular "1 depósito"; sem a parte dos depósitos quando zero); botões "Editar" e "Registrar depósito";
  o `rf-reference-date` e a linha da data (Regras de tela).
- **Data usada** (CA-14): `rf-amount` `hero` com o rótulo das Regras de tela, `totalNetAmount`, `animate`, "cerca de"
  e `note` quando cabem; `rf-composition-bar` com os totais da projeção (como na Início); avisos de estimado e
  projetado.
- **No vencimento** (CA-14), num cartão com `<h2>` "No vencimento", em peso menor que o número dominante (princípio 1):
  `rf-amount` `body` com o rótulo "Se você esperar até o vencimento, recebe" (sem "cerca de" no rótulo), o
  `totalNetAmount` da projeção no vencimento e "em dd/mm/aaaa". `approximate` e o aviso de projeção do vencimento só
  quando algum item tem `isProjected` ou `isEstimated` (UI-09; um prefixado não é projetado). O cartão só aparece
  quando a data usada é anterior ao vencimento. Quando a data usada é igual ou posterior: "Venceu em dd/mm/aaaa. Os
  valores acima são os do vencimento." (RN-02). As duas condições são complementares.
- **Erro só do vencimento:** fica no cartão, com a mensagem da API e "Tentar de novo" daquele recurso. O resto da tela
  continua.
- **Seus depósitos** (CA-15, CA-16): `<h2>` e `rf-table` com caption "Seus depósitos", do mais antigo para o mais
  recente (string `applicationDate`; empate pelo `positionId`). Colunas, com `data-label`:
  - Depósito: `investedAmount` e "em dd/mm/aaaa";
  - Imposto de Renda: `taxRate` (`compact`) ou "sem Imposto de Renda" quando 0; "o imposto cai para X% em dd/mm/aaaa"
    só com `nextTaxRate` e `nextTaxRateDate` preenchidos;
  - Rendeu: "+ `grossYield`"; "− `taxAmount` de Imposto de Renda" quando maior que zero; "− `iofAmount` de IOF
    (`iofRate`% do rendimento)" sempre que `iofAmount` for maior que zero, e a dica "o IOF deixa de ser cobrado em
    dd/mm/aaaa" só com `iofFreeDate` preenchido (RN-17: pode vir nulo com IOF cobrado, quando o fim cairia depois do
    vencimento);
  - a coluna do valor final, com o nome das Regras de tela: `netAmount`, com "cerca de" quando o depósito é estimado
    ou projetado.
- **Régua**: `rf-tax-ruler` com o `taxRate` do depósito mais antigo, só quando maior que zero. `<h2>`: "Em dd/mm/aaaa
  o imposto do seu primeiro depósito cai para X%" quando o `nextTaxRate` dele vem preenchido; senão "O imposto do seu
  primeiro depósito".
- **Sem depósito na data:** a projeção vem sem itens. Sem `?data=`: "Nenhum depósito ainda" e o botão "Registrar
  depósito". Com `?data=`: "Nenhum depósito deste investimento até dd/mm/aaaa.", com o seletor. Sem totais.
- **Estados:** esqueleto; erro do `asset` ou de `today` com "Tentar de novo" (recarrega os dois); 404 do investimento:
  o `<h1>` "Investimento não encontrado", "Não encontramos este investimento." e o link para a Início.
- **Título da aba:** a rota não tem `title` fixo (o `TitleStrategy` o reporia a cada troca de `?data=`). A página põe
  "Investimento — Rende" ao carregar, o nome ("Reserva de emergência — Rende") quando chega e "Investimento não
  encontrado — Rende" no 404.

Pronto quando: T-140 a T-157 e a verificação visual registrada (1280 e 390 px contra `Detalhe`).

### P10 — Rota desconhecida (mecânico)

- `**` por último em `app.routes.ts`, com página em `core/layout/not-found`: `<h1>` "Página não encontrada", uma frase
  e o link "Ir para o início". `title` "Página não encontrada — Rende". Sem redirecionar.

Pronto quando: T-158 e T-159.

### P11 — Ponta a ponta contra a API

- **Stack:** `e2e/compose.yml` com PostgreSQL 16 (sem volume nomeado: cada subida começa vazia) e a API pela **tag do
  SHA da F13** publicada pelo release da API no GHCR, não `latest`, para o teste ser reproduzível. O passo confere no
  GHCR a tag exata e se o pacote é público; se não for, o P12 inclui login com `packages: read`. Importação de
  cotações ligada.
- `scripts/serve-static.mjs` ganha `--proxy <url>`: `/api` e `/health` vão para a API (D-15). Sem dependência nova.
- **Projetos do Playwright** (os 108 testes atuais não passam a depender da stack):

  | Projeto | Depende de | O que roda |
  |---|---|---|
  | `chromium` (o atual) | — | Storybook, shell, movimento, fontes, teclado dos componentes, e os novos testes de componente e de R1/R2 que não precisam da API |
  | `api-pronta` | — | espera `GET /health` e as cotações de CDI **e** IPCA do período (`GET /api/indexes/{indexType}`), até 3 minutos; senão falha dizendo que a importação do Banco Central não terminou |
  | `api-vazia` | `api-pronta` | a Início sem investimentos (primeira visita), com `axe` |
  | `api-dados` | `api-vazia` | cadastra pela API os dados `E2E-`: um CDB a 100% do CDI com dois depósitos, uma LCI e um Tesouro IPCA+ com vencimento dentro do calendário |
  | `chromium-api` | `api-dados` | Início, Detalhe e J-02 |
  | `firefox` | `api-dados` | só `e2e/jornadas/` |

  `api-vazia` e `api-dados` rodam em série (`fullyParallel: false` nesses projetos). Localmente, `npm run e2e:api`
  faz `docker compose down -v`, sobe a stack, roda os projetos com API e derruba com `down -v`, para nunca cadastrar em
  cima de dados antigos.
- **Data fixa:** todas as comparações usam um `?data=` fixo no passado, com cotação conhecida, exceto o passo que testa
  a data padrão. A importação a cada 6 horas pode mudar a data padrão entre a chamada à API e a tela.
- Os testes comparam a tela com a resposta da API pedida no próprio teste, formatada em pt-BR: nenhum valor esperado
  escrito à mão.
- **J-02** (`e2e/jornadas/entender-um-investimento.spec.ts`), **pelo teclado** no Chromium (CA-24): Início, abrir o CDB,
  ver o valor na data e no vencimento, depósitos com a data em que o imposto cai, mudar a data no Detalhe, ver os
  valores mudarem, recarregar e ver a mesma visão, Voltar.
- **`axe`** (`@axe-core/playwright`, WCAG 2.2 A e AA): Início com dados, vazia (primeira visita), com aviso de
  projetado (data futura) e com erro; Detalhe com dados em 1280 e 390 px, sem depósito na data e 404; página não
  encontrada.
- **Erro no ponta a ponta:** a API completa não tem um 400 de "data sem cotação" reproduzível. O estado de erro no
  navegador é provado com `page.route(..., route => route.abort())` (mensagem de conexão), que não falsifica valor
  nenhum; a mensagem da API no erro é provada pelo T-136 (Vitest).
- **RNF-05**: projeto `rnf-05`, fora do CI, numa stack própria (`npm run e2e:rnf05`, que também sobe e derruba com
  `down -v`): cadastra 50 depósitos, mede da navegação até o número dominante visível cinco vezes e registra a mediana
  na `VALIDACAO-W3.md`.
- Dependência do Banco Central aceita (decisão 5). Se o CI falhar por causa dele, entra a lacuna L-06.

Pronto quando: T-160 a T-168 passam; J-02 também no Firefox.

### P12 — CI e documentação (mecânico)

- `ci.yml`: sobe o `e2e/compose.yml` antes do ponta a ponta, instala Chromium e Firefox, roda todos os projetos menos o
  `rnf-05`, derruba a stack no fim (`if: always()`). `timeout-minutes` do job de 30 para 45 (pull das imagens, espera
  da importação e Firefox). Actions por SHA, permissões mínimas (D-16).
- `ARQUITETURA.md`:
  - D-04: o `PortfolioStore` como feito, e o Detalhe lendo a data da URL;
  - D-07: a interpolação do número que sobe ao lado da geometria da barra, e a régua de IR com as faixas da RN-03 no
    texto (posição vinda do `taxRate`), com data e motivo (decisão 7);
  - D-10 e D-11: o gráfico de projeção passa para a W5 (decisão 1).
- `ESPECIFICACAO.md`:
  - UI-01: a interpolação ao lado da geometria (item 2);
  - CA-02: primeira visita só sem data escolhida; CA-14: "cerca de" no vencimento só com projeção ou estimativa;
    J-02: a data muda no Detalhe (decisões 6, 8 e 9);
  - contrato consumido: `isEstimated` só por posição; sem estado na raiz da projeção por título; `positions` vazio com
    data escolhida.
- `DESIGN.md`: §5 (R1); §8 (textos de estimado, projetado e Tesouro das Regras de tela); §10.2 (os três componentes
  novos; o gráfico de projeção na W5); §11 (diferenças do canvas, abaixo).
- `ROADMAP.md`: gráfico de projeção na W5; pipe de dias retirado (decisão 2).

## Diferenças em relação ao canvas

A verificação visual compara com os artboards. Estas diferenças são intencionais e vão para o `DESIGN.md` §11:

| Artboard | Canvas | Spec | Motivo |
|---|---|---|---|
| `Main` | "Adicionar investimento" | "Cadastrar investimento" | glossário 7.2 ("Cadastrar investimento") |
| `Main` | "ganhou R$ …" | "ficou para você R$ …, já sem o imposto" | glossário 7.1 (`totalNetYield`) |
| `Main` | legenda "Rendeu" (bruto) na barra | "Ficou para você" (`totalNetYield`) | segmentos da `rf-composition-bar` da W2 |
| `Main`, `CelularInicio` | "Ver todos" | sai | a lista da Início já tem todos; `/investimentos` é W4 |
| `Main` | painel lateral | sai | decisão 3 |
| `Main` | botões "Cadastrar investimento" e "Registrar depósito" ao lado do número | sempre na linha de baixo do número, em qualquer largura (01/12/2026) | o número sobe de zero e muda de largura, e a fonte mono pode chegar depois: com os botões ao lado, eles mudavam de linha no meio da subida (CLS). Embaixo, nada depende da largura do número nem da fonte |
| `Main`, `Detalhe` | "vence em 03/2028" | "vence em dd/mm/aaaa" | §5: datas `dd/mm/aaaa` |
| `Main` | valores do cartão sem rótulo | "recebe" e "ficou para você" | achado do `revisor-ux` |
| `Main`, `Detalhe` | sem seletor de data | `rf-reference-date` | D-09, UI-08, J-02 |
| `Detalhe` | "← Meus investimentos" | "← Início" | `/investimentos` é W4; o Detalhe é aberto da Início |
| `Detalhe` | barras separadas e "Imposto de Renda (17,5%)" | `rf-composition-bar` | o mesmo componente da Início; a alíquota fica por depósito, na tabela |
| `Detalhe` | dois números de 44 px | vencimento em peso menor | princípio 1 |
| `Detalhe` | gráfico e "daqui a 470 dias" | só a data | decisões 1 e 2 |
| `Detalhe` | régua "até 6 meses / 1 ano / 2 anos" | dias da RN-03 | os meses eram aproximação |
| `Detalhe` | "Em cerca de 3 meses…" e o parágrafo da régua | título com a data do `nextTaxRateDate` | seria conta de data |
| `Vazio` | parágrafo e "Ver como funciona" | uma frase e um botão | §8 ("uma frase, um botão") |

## Testes

Valores de moeda esperados com U+00A0 entre "R$" e o número, como na W1 e na W2.

| Critério | Testes |
|---|---|
| CA-01 | T-126, T-127, T-130, T-160 |
| CA-02 | T-128, T-129, T-161 |
| CA-03 | T-131, T-132, T-133 |
| CA-04 | T-134, T-135, T-162 |
| CA-05 | T-136, T-137, T-166 |
| CA-14 | T-140 a T-145 |
| CA-15 | T-146, T-147 |
| CA-16 | T-148, T-149, T-150 |
| CA-17 | T-151, T-152, T-139 |
| CA-24 | T-85 a T-88, T-124, T-125, T-162, T-163, T-164 |
| CA-25 | T-121, T-130, T-146, T-160 |
| CA-26 (números) | T-108 a T-112 |
| J-02 | T-162, também no Firefox |
| UI-08 | T-138, T-155, T-162 |
| RNF-05 | T-168 (medição registrada) |

P1:

- T-79 (Playwright) com `html { font-size: 200% }`, o corpo passa de 15 para 30 px e o `h1` de 34 para 68 px
- T-80 (Playwright) com fonte em 200% em 360 e 320 px, nenhum rótulo da barra inferior cortado ou sobreposto, e o
  rodapé não fica sob a barra
- T-81 (Playwright) com fonte em 200% em 360 px, a Início e o Detalhe sem rolagem horizontal (`scrollWidth ==
  clientWidth`)

P2:

- T-82 depois de navegar para outra rota, o `document.activeElement` é o `<h1>` da página nova
- T-83 no carregamento inicial o foco não muda
- T-84 navegação que só troca a query string não move o foco
- T-85 (Playwright) navegar pelo teclado na barra e apertar Enter leva o foco ao `<h1>`; o Tab seguinte vai para o
  primeiro focável do conteúdo
- T-86 (Playwright) Voltar do navegador leva o foco ao `<h1>` da página anterior
- T-87 (Playwright) com `reducedMotion: 'no-preference'` (View Transition rodando), o foco chega ao `<h1>` novo
- T-88 (Playwright) da Início para o Detalhe com a resposta da API atrasada, o foco chega ao `<h1>` "Investimento"
  e continua nele quando o nome chega

P3:

- T-89 os tipos de leitura recusam um consolidado sem `byAsset` ou sem `totalNetYield` com `ApiError` genérico

P4:

- T-90 `todayInSaoPaulo` às 01:30 UTC de 01/12/2026 devolve `2026-11-30`
- T-91 às 03:00 UTC devolve o mesmo dia em UTC
- T-92 GET com falha de rede é repetido duas vezes, com 500 e 1.500 ms de espera, e o erro final é a mensagem de
  conexão
- T-93 GET com 503 que responde 200 na segunda tentativa entrega os dados
- T-94 GET com 400, 404 ou 500 não é repetido
- T-95 POST com falha de rede não é repetido
- T-96 GET sem resposta em 15 s vira `ApiError` com a mensagem de conexão e não é repetido
- T-97 a ordem dos interceptors: um 400 com envelope chega ao chamador como `ApiError` com a mensagem da API, sem
  repetição

P5:

- T-98 `load(null)` pede o consolidado sem `referenceDate`
- T-99 `load('2026-10-30')` pede com `referenceDate=2026-10-30`
- T-100 duas chamadas seguidas: só a resposta da segunda entra no estado
- T-101 `investments` tem um item por `byAsset`, na ordem dele, com nome, tipo, indexador, taxa e vencimento do `asset`
  certo
- T-102 `byAsset` com `assetId` ausente de `positions` deixa `status` em `error`, sem item incompleto e sem exceção na
  leitura
- T-103 `isEstimated` com um único item estimado; `estimatedNames` com os nomes na ordem de `investments`
- T-104 `isEmpty` com `positions` vazio; `false` com `summary` nulo
- T-105 erro da API deixa `status` em `error` com o `ApiError`; `reload()` repete com a mesma data
- T-106 `parseReferenceDate` aceita `2026-10-30` e recusa `30-10-2026`, `2026-10-3` e vazio
- T-107 a Início com `?data=30-10-2026` retira o parâmetro com `replaceUrl` e pede o consolidado sem data

P6:

- T-108 `animate` ligado: o primeiro quadro mostra um valor menor que o final só no bloco `aria-hidden`, e o texto
  para leitor já tem o valor final
- T-109 o último quadro mostra exatamente o `value` formatado
- T-110 com movimento reduzido nenhum `requestAnimationFrame` é pedido e o valor final aparece de imediato
- T-111 mudar `value` reinicia a animação; `null` não anima
- T-112 (Playwright) com `reducedMotion: 'reduce'` a Início mostra o número final no primeiro quadro após os dados
- T-113 a duração vem do token `--duration-data` (mudar o token no teste muda o número de quadros)
- T-114 `note` desenha "*" em `aria-hidden` e acrescenta "(veja a nota)" ao texto acessível

P7:

- T-115 `rf-tax-ruler` com `17.5` marca a terceira faixa com "você está aqui" no texto
- T-116 `rf-tax-ruler` com `15` marca a última; com `0` ou um valor fora da tabela, nenhuma
- T-117 `rf-tax-ruler` é uma `<ol>` com quatro itens na ordem, com "já passou" e "ainda vai chegar" para leitor
- T-118 `rf-table` mantém a `<table>` projetada e o `<caption>`
- T-119 `rf-reference-date` não emite `apply` ao digitar; emite com o botão e com Enter
- T-120 `rf-reference-date` não emite `apply` com a mesma data; "Ver os valores mais recentes" só com `showLatest`
- T-121 `rfPercent` `compact`: `17.5` vira "17,5%", `15` vira "15%", `100` vira "100%"; sem o modo, continua "17,50%"
- T-122 a descrição do investimento para CDB/CDI, CDB/prefixado, Tesouro/IPCA, LCI e LCA (UI-03)
- T-123 os textos de data das Regras de tela para hoje, antes e depois
- T-124 (Playwright) `rf-table` em 390 px: cada linha em cartão, rótulos visíveis, papéis `table`, `row` e `cell` na
  árvore de acessibilidade, rótulo não repetido no nome acessível da célula (Chromium e Firefox)
- T-125 (Playwright) `rf-table` em 1280 px: cabeçalhos `columnheader` e números alinhados à direita

P8:

- T-126 com o consolidado de fixture, mostra `totalNetAmount`, `totalInvestedAmount`, `totalNetYield`, Imposto de
  Renda e IOF
- T-127 um cartão por item de `byAsset`; o link é o nome e leva a `/investimentos/:id?data=…`; "recebe" e "ficou
  para você" visíveis
- T-128 `positions` vazio sem `?data=`: o convite, o `<h1>` dele, nenhum valor em R$ e nenhum seletor
- T-129 `positions` vazio com `?data=`: "Nenhum investimento seu tinha depósito até dd/mm/aaaa." e o seletor
- T-130 rótulos e linha da data com a data usada igual a hoje e diferente de hoje (passada e futura)
- T-131 `isProjected` verdadeiro: "cerca de" no número e no "ficou para você", não no "Você colocou", e o aviso com a
  data
- T-132 um depósito estimado: o aviso com o nome do investimento; dois investimentos: os dois nomes ligados por "e";
  os dois indicadores falsos: nenhum aviso
- T-133 o cartão do investimento estimado tem "cerca de"; o dos outros, não
- T-134 aplicar outra data navega para `?data=aaaa-mm-dd`, pede o consolidado com ela e mantém o foco no campo de data
  (mesmo elemento)
- T-135 depois da troca, o `LiveAnnouncer` recebe "Valores de dd/mm/aaaa"; "Ver os valores mais recentes" tira o
  `?data=` e leva o foco ao campo
- T-136 400 da API: aviso com a mensagem dela e "Tentar de novo", com o seletor visível e o foco ainda no campo
- T-137 "Tentar de novo" chama `reload()` e leva o foco ao `<h1>`
- T-138 o `rf-nav` e a marca levam o `?data=` atual em Início e Meus investimentos, e não em Depósitos e CDI e inflação
- T-139 carteira com Tesouro antes do vencimento: asterisco no cartão e no número dominante, nota depois da lista

P9:

- T-140 mostra o `totalNetAmount` da data usada e o do vencimento; todos os "R$" da tela estão nas fixtures
- T-141 a projeção no vencimento é pedida com `referenceDate` igual ao `maturityDate`, assim que o investimento chega
- T-142 vencimento com `isProjected`: "cerca de" e o aviso do vencimento; prefixado sem projeção: sem "cerca de"
- T-143 data usada igual ou depois do vencimento: sem cartão do vencimento e com "Venceu em dd/mm/aaaa"
- T-144 400 só na projeção do vencimento: erro no cartão com "Tentar de novo" próprio; o resto da tela continua
- T-145 erro na leitura do investimento ou da projeção da data: aviso com "Tentar de novo", que recarrega os dois
- T-146 depósitos do mais antigo para o mais recente (empate pelo `positionId`), com data, valor, alíquota, rendeu e o
  valor final
- T-147 `nextTaxRate` preenchido mostra "o imposto cai para X% em dd/mm/aaaa"; nulo, nenhum texto de próxima faixa
- T-148 `iofAmount` maior que zero com `iofFreeDate` preenchido: linha do IOF com a alíquota e a dica com a data
- T-149 `iofAmount` maior que zero com `iofFreeDate` nulo: linha do IOF sem a dica
- T-150 `iofAmount` zero: nenhuma linha nem dica de IOF
- T-151 Tesouro antes do vencimento: asterisco, "(veja a nota)" no texto acessível e a nota; CDB, não
- T-152 Tesouro depois do vencimento: sem asterisco e sem nota
- T-153 aviso de estimado com o nome deste investimento
- T-154 título da régua com `nextTaxRate` preenchido e nulo; sem régua com `taxRate` 0
- T-155 "← Início" leva o `?data=`
- T-156 404: o `<h1>` "Investimento não encontrado", a frase e o título da aba; o título com o nome quando carrega
- T-157 sem depósito na data: "Nenhum depósito ainda" sem `?data=`, "Nenhum depósito deste investimento até
  dd/mm/aaaa." com `?data=`; "1 depósito" no singular

P10:

- T-158 URL desconhecida mostra "Página não encontrada" com o título e mantém a URL
- T-159 o link "Ir para o início" leva a `/inicio`

P11 (Playwright contra a API):

- T-160 Início com dados bate com o consolidado da API na mesma data fixa
- T-161 Início vazia (projeto `api-vazia`), com `axe` sem violação
- T-162 J-02 pelo teclado (Chromium) e com mouse (Firefox)
- T-163 `axe` sem violação na Início com dados e com aviso de projetado, no Detalhe em 1280 e 390 px, sem depósito na
  data e no 404, e na página não encontrada
- T-164 da Início, abrir o Detalhe pelo teclado leva o foco ao `<h1>` com o nome
- T-165 Detalhe com dados bate com a projeção da API na mesma data fixa, incluindo o vencimento
- T-166 Início com a rede da API cortada (`route.abort()`) mostra a mensagem de conexão e "Tentar de novo", com `axe`
- T-167 a data padrão: sem `?data=`, a linha da data mostra o `referenceDate` que a API devolveu
- T-168 RNF-05: mediana de cinco medições com 50 depósitos (projeto `rnf-05`, fora do CI)

## Revisão e QA nesta fase

- `revisor-arquitetura` e `revisor-ux` na spec (feito, abaixo) e na implementação.
- Verificação visual do `CLAUDE.md` nas duas telas, no vazio, no vazio com data, no erro e na página não encontrada,
  em 1280 e 390 px (e 360 px com fonte em 200%), com Lighthouse de acessibilidade. Componentes novos no Storybook.
- QA exploratório (roteiro aprovado pelo Matheus antes): teclado na Início e no Detalhe, troca de data com Voltar e
  recarga, digitação da data pelo teclado, fonte do sistema em 200%, leitor de tela na troca de rota, no número que
  sobe e na troca de data, API desligada no meio do uso (retry e mensagem), data anterior ao primeiro depósito.

## Critérios

Os três do ROADMAP (CA-01 a CA-05 e CA-14 a CA-17 cobertos por testes; J-02 no Playwright com `axe` sem violação;
RNF-05 medido com a API local), mais os itens herdados que a W3 fecha: R1, R2, Firefox com as jornadas, a metade dos
números do CA-26, timeout com a mensagem de conexão e cobertura por pasta (W1). Definição de pronto do ROADMAP.

## Decisões do Matheus (30/11/2026)

1. **Gráfico de projeção do Detalhe:** fora da W3. Entra na W5 com os gráficos mensais, que trazem o SVG e a tabela
   equivalente, e a extensão da exceção de geometria da D-07 é decidida lá. Motivo: nenhum CA o pede, e uma linha
   entre três pontos desenharia uma trajetória que a API não deu (princípio 4). Na W5, avaliar um endpoint de série na
   API.
2. **"daqui a N dias":** fora. O cartão mostra "em dd/mm/aaaa". Se voltar, os dias vêm prontos da API (o calendário é
   dela), nunca de conta no front.
3. **Painel lateral da Início:** fora, por não estar na especificação. Se voltar, entra primeiro na
   `ESPECIFICACAO.md`, depois da W5.
4. **Aviso de estimativa:** sem mês e com o nome do investimento estimado. `DESIGN.md` §8 atualizado no P12.
5. **Ponta a ponta com o Banco Central real:** aceito, com espera de até 3 minutos e falha clara. Plano B registrado
   como L-06 na `ESPECIFICACAO.md`. Descartados o mock no Playwright (tira o valor do teste contra a API real, D-13) e a
   carga direta no PostgreSQL (acopla o front ao esquema da API).

Decididos na aprovação da spec revisada (pontos levantados pelos revisores):

6. **Seletor de data no Detalhe:** o mesmo `rf-reference-date` da Início (P9). Um 400 de data tem saída na própria
   tela, e a J-02 muda a data no Detalhe.
7. **D-07 e UI-01:** registrar que a interpolação do número que sobe só desenha (intermediários em `aria-hidden`,
   último quadro é o valor da API) e que a régua repete as faixas da RN-03 como texto, com a posição vinda do
   `taxRate` (P12).
8. **CA-14:** "cerca de" no vencimento só com `isProjected` ou `isEstimated` (UI-09); o texto do CA-14 é ajustado.
9. **CA-02:** primeira visita só sem data escolhida; com data e carteira vazia, o estado "vazio com data".

## Relatório

Ao fim: arquivos criados, dependências instaladas com versão, testes Vitest e Playwright antes e depois (180 e 108),
bundle inicial antes e depois (73,98 kB) e o tamanho dos chunks `inicio` e `investimentos`, cobertura por pasta, a
mediana do RNF-05, capturas da verificação visual e a mensagem de commit sugerida (`W3: carteira e projeção`).

## Revisão da spec (30/11/2026)

`revisor-arquitetura`: reprovado com 2 bloqueantes, 13 importantes e 10 menores. `revisor-ux`: reprovado com 5
bloqueantes, 12 importantes e 8 menores. Vários achados coincidiam.

Incorporados todos os `bloqueante` e `importante`:

| Achado | Onde entrou |
|---|---|
| `positions` vazio com data não é primeira visita (arq. B1, ux B5) | P8, P9, decisão 9; T-129, T-157 |
| Início vazia impossível depois do cadastro; paralelismo; dados repetidos; testes atuais presos à stack (arq. B2) | P11 (projetos com dependências, `down -v`, stack própria do RNF-05) |
| "hoje" no rótulo com outra data (ux B1) | Regras de tela; T-123, T-130 |
| Detalhe sem data visível nem seletor (ux B2, arq. I9) | Regras de tela, P9, decisão 6 |
| `<h1>` ausente na Início e durante o carregamento do Detalhe (ux B3, arq. I4) | Regras de tela, P2 (`afterNextRender`); T-88, T-164 |
| Seletor recriado na troca de estado (ux B4) | Regras de tela; T-134, T-136 |
| "cerca de cerca de" e "cerca de" sempre no vencimento (ux I1, arq. I1) | P9, decisão 8; T-142 |
| Dois números `hero` do mesmo peso (ux I1) | P9 (vencimento em `body` dentro de cartão) |
| Erro do vencimento derrubando a tela (ux I10, arq. I2) | P9; T-144, T-145 |
| Texto de projeção errado fora do vencimento e no IPCA+ (ux I2) | Regras de tela |
| Cartões sem rótulo, nome acessível longo, sem "cerca de", "vence em" passado (ux I3) | P8, Regras de tela; T-127, T-133 |
| `aria-describedby` em elemento não focável; Tesouro na Início (ux I4) | P6 (`note`), Regras de tela; T-114, T-139, T-151 |
| Linha do IOF presa ao `iofFreeDate`; alíquota do IOF ausente (ux I5) | P9; T-148 a T-150 |
| Seletor dispara a cada tecla (ux I6) | Regras de tela (botão e Enter); T-119 |
| Troca de data sem retorno ao leitor de tela (ux I7) | Regras de tela; T-135 |
| Foco perdido no "Voltar para hoje" e no "Tentar de novo" (ux I8) | Regras de tela, P8; T-135, T-137 |
| Mecanismo do `rf-table` no celular (ux I9) | P7; T-124 |
| Número dominante com fonte em 200% (ux I11) | P1; T-81 |
| Diferenças do canvas sem registro (ux I12) | seção "Diferenças em relação ao canvas" |
| `httpResource` encadeado e escopo do serviço (arq. I3) | P9 (`providers` da página, `hasValue()`, vencimento sem esperar o hoje) |
| Ordem dos interceptors e `TimeoutError` (arq. I5) | P4 (retry interno, sem repetir timeout); T-96, T-97 |
| Exceção em `withComputed`, `rxMethod` fora do contexto, T-103 no store (arq. I6) | P5; T-102, T-106, T-107 |
| O que a Início e o Detalhe compartilham, contra a D-03 (arq. I7) | Implementação, regra de fronteiras (`core/portfolio`) |
| D-07 e UI-01 (arq. I8) | P12, decisão 7 |
| IPCA na espera, imagem `latest`, GHCR, tempo do CI (arq. I10) | P11, P12 |
| T-142 não reproduzível (arq. I11) | P11 (`route.abort()`); T-166 |
| Origem do `?data=` no shell e testes (arq. I12) | P8; T-138, T-155 |
| `--nav-bar-height` fixo (arq. I13) | P1 |

Dos menores, incorporados: formato das alíquotas (`compact`), UI-03 com prefixado, singular e plural, "cerca de" fora
do "Você colocou", `totalNetYield` negativo, marca com `?data=`, texto para leitor na régua, cobertura do `axe`,
título durante o carregamento, condição de vencido complementar, título fixo da rota, tokens no número que sobe,
`requestAnimationFrame` falso, rótulos da régua pelos dias da RN-03, desempate do depósito mais antigo, data fixa no
ponta a ponta, cobertura por pasta, D-10 e D-11 com o gráfico na W5, destino do pipe de dias, J-02 pelo teclado, e os
testes que faltavam (estimado no Detalhe, título da régua, Tesouro depois do vencimento).

Não incorporado:

- **Explicação de IOF em `<details>` (ux M4):** o princípio 2 vale para termo de mercado sem tradução, e o glossário
  7.1 já define os rótulos. Fica registrado em "Fora de escopo" como observação para o QA.

## Revisão da implementação, rodada 1 (01/12/2026)

Desvios da spec aceitos pelo Matheus, registrados aqui para o verificador não os tratar como falha:

- **P1, barra inferior:** a reserva do rodapé e do foco (`--nav-bar-height`) soma o ícone e **três** linhas de
  `--font-size-micro`, não duas: com a fonte em 200% e 320 px, "Investimentos" e "CDI e inflação" ocupam três linhas. A
  barra em si continua com 61 px de altura mínima e cresce com o texto. Por isso o "com a fonte padrão nada muda na
  tela" do P1 acabou no celular: a reserva abaixo do conteúdo ficou maior que a barra com a fonte padrão, e o fim da página no
  celular tem mais espaço que antes.
- **P12 e W1, cobertura:** o limite global de 80% (`coverageThresholds` do `angular.json`) foi removido em favor do limite de
  80% **por pasta** (`core`, `shared` e `features/**/data`), em `vitest-base.config.mts` (`runnerConfig`), porque o builder
  não aceita chaves de glob. Os globs são só de `.ts`, para um run parcial não tentar interpretar `.html` e `.scss`.
- **P11, projeto `firefox-componentes`:** novo, sem a stack, para o T-124 e o T-125 (a tabela em cartão) rodarem também no
  Firefox (RNF-02), lendo a tabela no Storybook. Fora a tabela, o Firefox roda só `e2e/jornadas/` (projeto `firefox`).
- **P11, porta 4208:** o app do ponta a ponta serve em `127.0.0.1:4208` (Storybook em 6107), para não colidir com o `ng
  serve` e com outras portas da máquina; a API da stack fica em `127.0.0.1:18080`.
- **P11, `npm run test:e2e`:** roda só os projetos sem stack (`chromium` e `firefox-componentes`), para continuar sem
  Docker; os projetos com a API rodam com `npm run e2e:api`. O T-81 (Início e Detalhe), o T-85 e o T-88 saíram do
  `chromium` e foram para `chromium-api`, contra a API de verdade (sem `route.fulfill`); os valores de sete dígitos do T-81
  seguem provados pelas histórias do `rf-amount`. O `e2e/detalhe.spec.ts` (400 de "data sem cotação" com resposta
  inventada) foi apagado: o 400 está provado no T-145 (Vitest).
- **P11 e P12, imagem da API:** o CI do PR usa a imagem pelo **SHA fixo** (reprodutível), e um workflow semanal
  (`.github/workflows/e2e-latest.yml`) roda o ponta a ponta com `RENDE_API_TAG=latest` para pegar divergência entre o
  snapshot do contrato e a API publicada. O SHA é trocado a cada release da API. Decisão de 01/12/2026, em D-05, D-13 e
  D-16 da ARQUITETURA. A imagem de migração só existe como `<sha>-migrator`; com `latest`, o `scripts/e2e-api.mjs` descobre o
  SHA pelo rótulo da imagem.

## Revisão da implementação, rodada 3 (01/12/2026)

Decisões do Matheus (opção A) e desvios aceitos, para o verificador não os tratar como falha:

- **`rf-amount`, sem reserva de largura:** o wrapper `.rf-amount__number`, as variáveis `--rf-amount-main-chars`,
  `--rf-amount-cents-chars`, `--rf-amount-reserve-cap` e `--rf-amount-reserve-cap-outer`, o `reserve()` e os tokens
  `--char-advance` e `--viewport-inline` saíram. O `shared/ui` não conhece mais o recuo do shell, e o número quebra só
  depois do "R$" (`<wbr>`), com `overflow-wrap: anywhere` como último recurso. O T-81 das histórias voltou a passar e
  ganhou a história "Dentro de um cartão" (sete dígitos e nota, em 390 e 360 px, fonte padrão e 200%).
- **Início, botões sempre embaixo:** "Cadastrar investimento" e "Registrar depósito" ficam na linha de baixo do número em
  qualquer largura (diferença do artboard `Main` registrada na tabela acima e no `DESIGN.md` §11). O Detalhe não tem o
  mesmo padrão: o número dominante mora numa coluna, sem nada ao lado que possa ser empurrado.
- **CLS:** medido com a JetBrains Mono atrasada em 800 ms (só o arquivo da fonte, API real). Não há reserva de altura de
  duas linhas no número em tela estreita: ela deixaria uma linha em branco para quem tem menos de R$ 1 milhão. O número só
  quebra em duas linhas a partir de sete dígitos em até ~400 px, e o deslocamento medido nesse caso fica abaixo de 0,1.
- **Vitest, estabilidade:** esquenta global (`src/app/shared/testing/vitest-setup.ts`, `setupFiles`) que paga em `beforeAll`
  o custo do primeiro render, da primeira navegação e do primeiro `HttpClient`; as rotas lazy do `app.routes.spec.ts` são
  carregadas em `beforeAll`; `isolate: true` (cada arquivo no próprio ambiente); o `TestBed` é zerado antes e depois de
  cada teste, para um teste que estoura o prazo não sujar os seguintes; `testTimeout` de 15 s e `hookTimeout` de 30 s, só
  como complemento (a folga de 15 vezes sobre o pior teste normal). Custo: o `isolate` leva a execução de ~17 s para
  ~36 s nesta máquina.
- **Tabela de depósitos:** "cerca de" em Rendeu, Imposto de Renda e IOF dos depósitos estimados ou projetados (mesmo
  critério da legenda da barra, sem o valor depositado e sem zeros); valor, data e asterisco não se partem; em cartão com
  a fonte grande (abaixo de 17 vezes o tamanho da fonte (17em) de largura útil) o rótulo vai para cima do valor.
- **Sinal:** o menos é U+2212 e o espaço depois dele é U+00A0 em todos os lugares (legenda da barra, tabela de depósitos e
  cartão da Início, que usava espaço comum). O `rfCurrency` mantém o hífen comum no modo `signed` (formato fixado na W1,
  T-11); nenhuma tela mostra esse modo para o menos, pois cada consumidor usa `unsigned` e põe o sinal dele.
- **L-07:** aceita na W3 (ESPECIFICACAO). **Timeout de 15 s:** vale para a chamada inteira, repetições incluídas (P4).
