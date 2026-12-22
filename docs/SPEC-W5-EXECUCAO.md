# Spec de execução — W5 Indexadores e gráficos

Status: aprovada

Revisada pelo `revisor-arquitetura` e pelo `revisor-ux` em 15/12/2026. Os dois reprovaram o rascunho (2 bloqueantes
cada, um deles em comum). Todos os `bloqueante` e `importante` foram incorporados; a lista está em "Revisão da spec",
no fim. Aprovada pelo Matheus em 15/12/2026, com as 9 decisões como recomendado (decisão 1 em A; decisão 4 com a frase
do período usado).

## Contexto

A W4 fechou as telas de escrita. Sobram as peças da W5 no `ROADMAP.md`: a tela `/cdi-e-inflacao` com gráficos em SVG
próprio e tabela equivalente; o gráfico de projeção do Detalhe, que saiu da W3 (decisão 1 da spec da W3, de
30/11/2026); a decisão da lacuna L-05; a Apresentação (`/`) com seções por rolagem; e a Sobre o projeto com os números
gerados no build. As três rotas da W5 (`/`, `/cdi-e-inflacao` e `/sobre-o-projeto`) existem desde a W2 só com o `<h1>`.

Fontes: `ROADMAP.md` (W5, a pendência da W1 sobre a precisão do `rfPercent` e a da W4 sobre o texto de sem resposta da
tela de CDI e inflação), `ARQUITETURA.md` (D-03, D-04, D-05, D-06, D-07, D-08, D-09, D-10, D-11, D-13, D-14, D-16),
`ESPECIFICACAO.md` (Apresentação, CDI e inflação, Detalhe, Sobre o projeto, J-03, CA-03, CA-14, CA-21 a CA-26, UI-01,
UI-02, UI-04, UI-05, UI-09, L-05, L-07), `DESIGN.md` (seções 2, 4, 5, 7, 8, 9, 10, 11 e 12), a `ESPECIFICACAO.md` e o
`ROADMAP.md` da API (RN-12, RN-13, RN-14 e RN-20) e os artboards `Indexadores`, `Detalhe`, `Apresentacao` e
`SobreProjeto` do canvas.

Estado conferido em 15/12/2026:

- Branch `w5-indexadores-e-graficos`, no mesmo commit de `origin/main` (`b7c2869`), árvore limpa.
- W4 com todos os critérios marcados (`VALIDACAO-W4.md` aprovada, reverificação depois do QA aprovada).
- Linha de base da etapa 0: lint, Stylelint, testes e build verdes, sem aviso; **704 testes Vitest** (60 arquivos);
  bundle inicial **101.433 B** comprimido (limite de 250.000 B).
- A API local está no merge da **F15** (`4a78c1924e4f7742b2d4b613d4d1dc92fce30b08`, PR #24, 15/12/2026), que criou
  `GET /api/indexes/{indexType}/monthly?from=&to=` (RN-20). As imagens `renda-fixa-api:4a78c19…` e
  `renda-fixa-api:4a78c19…-migrator` existem no GHCR (conferido com `docker manifest inspect`). O snapshot do OpenAPI
  ainda é o da F14, e o `e2e/compose.yml` fixa a API no SHA `f79aaa5…`.
- Pontos do contrato que moldam esta spec (lidos no código da API e conferidos com chamadas reais):
  - `/accumulated` devolve `{ indexType, from, to, effectiveTo, accumulatedPercentage }`, em pontos percentuais com 6
    casas (`14.100037`). `effectiveTo` vem antes de `to` quando `to` passa da última cotação: no CDI, o **dia útil
    seguinte** à última cotação (o fim é exclusivo: com a última taxa em 14/12, `effectiveTo` é 15/12); no IPCA, o
    último dia do último mês publicado (`2026-11-30`). A API não diz qual foi a última cotação.
  - `/monthly` devolve `{ indexType, from, to, effectiveTo, months[] }`, cada mês com `month` (dia 1), `from`,
    `effectiveTo`, `variationPercentage` (6 casas) e `isPartial`. No CDI, "12 meses" até hoje dá 13 itens, os dois das
    pontas parciais. No IPCA, `isPartial` é sempre falso: o mês de `from` e o de `to` entram inteiros quando já saíram.
  - **Período sem cotação:** `/accumulated` responde **400** ("Não há cotação de CDI publicada no período de
    2026-12-20 a 2026-12-30."), e `/monthly` responde **200 com `months` vazio e `effectiveTo` nulo**. É o CA-23. Vale
    também para um período só de feriado no CDI (01/01 a 02/01) e para o mês corrente no IPCA.
  - Outros 400: `from` depois de `to`; no CDI, `from` igual a `to` ("O período de … está vazio: no CDI a data final não
    entra no acumulado, então to precisa ser posterior a from."); data fora do calendário ("Data 2019-06-01 fora do
    período coberto pelo calendário (2020-01-01 a 2050-12-31).", só no CDI); cotação ausente antes do início ("Cotação
    de IPCA ausente para 2019-01."); mais de 120 meses ("O período não pode passar de 120 meses: …", só no `/monthly`).
    Todos com datas ISO e termos técnicos (L-07). Repetir a chamada dá o mesmo 400.
  - A importação de cotações da API começa em 2020-01-02 no CDI e em janeiro de 2020 no IPCA.
  - `GET /api/assets/{id}/projection?referenceDate=` (RN-14) aceita qualquer data do calendário: depois de hoje, os
    itens vêm com `isProjected` (RN-12; nunca num prefixado); no IPCA+ com a inflação do mês ainda não publicada,
    `isEstimated`; antes de um depósito, o depósito fica de fora.

## Fora de escopo

- Endpoint de série para o gráfico de projeção na API (decisão 1, alternativa D). Se o Matheus escolher essa
  alternativa, o P7 sai desta fase e vira a lacuna L-08.
- "daqui a N dias" e "dias úteis" no Detalhe (decisão 2 da W3): continuam fora.
- Atalho "30 dias" do artboard `Indexadores`: a `ESPECIFICACAO.md` pede "12 meses" e "ano atual".
- Taxa diária do CDI (`GET /api/indexes/{indexType}`): a tela usa só o acumulado e o mês a mês. A pendência da W1 sobre
  a precisão do `rfPercent` para o CDI diário fica sem objeto (decisão 6).
- Validar no front o calendário da API (2020 a 2050) e o início das cotações: são configuração da API. O 400 dela
  aparece na tela, com saída para outro período (I4 da UX).
- Número que sobe nos acumulados: os dois aparecem já no valor final (diferença registrada na tabela do canvas).
- Pré-renderização da Apresentação e da Sobre o projeto, `meta description` (R-09) e a imagem de entrega: W6. A W6
  herda uma pendência desta fase: o build da imagem precisa dos `docs/` da API ou do JSON dos números pronto no contexto
  do `docker build` (P2).
- Pendências herdadas da W4 (R-01 a R-10, QA-W4-05, L-07 nas escritas): não são desta fase.
- Qualquer alteração em `../renda-fixa-api` (D-01).

## Decisões citadas

D-01; D-03 (o serviço dos indexadores, o período e os modelos em `features/cdi-e-inflacao/data`; o gráfico mensal em
`shared/ui`, com interface de entrada própria; o texto de sem resposta da tela no `core/http`; o rótulo de mês em
`shared/format`; as funções de datas da projeção em `features/investimentos/data`); D-04 (`httpResource` no `providers`
da página; nada no `PortfolioStore`); D-05 (snapshot e tipos da F15; SHA da F15 no ponta a ponta); D-06 (envelope,
`ApiError`, erro de leitura no lugar do conteúdo); D-07 (nenhuma conta de dinheiro; **extensão da exceção de
geometria**, decisão 9); D-08 (o "Escolher datas" com Signal Forms); D-09 (rotas; período da tela na URL, decisão 3);
D-10 (SVG próprio, tokens, `rf-monthly-bars` como 14º componente, `rf-choice` com pílula de escolha única); D-11
(tabela equivalente, `aria-label` curto); D-13 (Vitest, Playwright contra a API com `axe`); D-14 (orçamento do bundle;
o gerador antes do lint e do typecheck); D-16 (checkout dos `docs/` da API nos workflows); D-17.

## Dependências npm autorizadas

Nenhuma. SVG feito à mão (D-10), `<details>` nativo, `animation-timeline: view()` do CSS dentro de `@supports`
(`DESIGN.md` §9), Signal Forms de `@angular/forms` e `LiveAnnouncer` de `@angular/cdk`, já instalados. O gerador dos
números é um script Node só com `node:fs`, `node:path` e `node:test`.

## Regras de tela que valem para a fase

### Formatação

- Percentuais com o `rfPercent` em modo `fixed` (duas casas): acumulado "14,10%", mês "1,16%". Negativo como o `Intl`
  formata em pt-BR ("-0,32%"); a cor nunca é a única pista (`DESIGN.md` §4.3): o sinal vem junto.
- Datas `dd/mm/aaaa` pelo `rfDateOnly`. Mês: um formatador novo em `shared/format` (`rfMonth`), que lê `aaaa-mm` da
  string, sem `Date` (D-07), em três formas: curta para o eixo ("dez"), curta com ano ("dez/2025", na tabela) e por
  extenso para frase ("dezembro de 2025", `DESIGN.md` §5). O ano sozinho do eixo dos períodos longos ("2016") também sai
  da string.

### Período (decisões 3 e 8)

- O período fica na URL, para o link e o F5 abrirem a mesma visão (princípio da D-09):
  - sem query: **"12 meses"** (de hoje menos um ano até hoje);
  - `?periodo=este-ano`: **"Este ano"** (de 1º de janeiro até hoje), que continua "Este ano" num F5 de outro dia;
  - `?de=aaaa-mm-dd&ate=aaaa-mm-dd`: período escolhido.
- "Hoje" vem do `TODAY` do `core` (D-07). As contas de período são só com a string (troca de ano; 29/02 vira 28/02 no
  ano sem ele) e ficam em `features/cdi-e-inflacao/data/period.ts`, porque só esta tela as usa.
- Atalhos: `rf-choice` em pílula de **escolha única** (P3): rádios nativos com aparência de pílula, num grupo com rótulo
  "Período". Clicar na ligada não a desliga. Com período escolhido à mão, nenhum atalho fica ligado.
- **"Escolher datas"** é um botão à parte, fora do grupo, com `aria-expanded`. Abre um formulário (Signal Forms, D-08)
  com dois `rf-field` de data nativos, "De" e "Até", já preenchidos com o período atual, com `max` igual a hoje, e o
  botão "Ver o período". O front confere antes de chamar a API (D-08, retorno imediato), com a mensagem no campo:
  - "De" vazio: "Escolha a data de início.";
  - "Até" vazio: "Escolha a data final.";
  - "Até" igual ou anterior a "De" (string ISO): "Escolha uma data depois de dd/mm/aaaa.";
  - mais de 10 anos ("Até" depois de "De" com o ano mais dez, a regra dos 120 meses da RN-20; de 29/02/2016 vai até
    28/02/2026, como o `AddMonths(120)` da API): "Escolha um período de até 10 anos.".
- Na URL, `?de` e `?ate` inválidos (formato, dia que não existe, iguais, fora de ordem, mais de 10 anos), `?periodo`
  desconhecido e `?periodo` junto com `?de`/`?ate` (mesmo válidos, por ser ambíguo; QA-W5-B05) voltam para "12 meses" com
  `replaceState`, sem chamar a API com eles (como o `parseReferenceDate` da W3).
- "Este ano" em 1º de janeiro tem `from` igual a `to`: a tela mostra o estado vazio dos dois indicadores, sem chamar a
  API (que responderia o 400 técnico do período vazio no CDI).
- Depois de uma troca de período, um anúncio `polite` (`LiveAnnouncer`): "Valores de dd/mm/aaaa a dd/mm/aaaa.", com o
  período pedido. O foco fica no controle que a pessoa usou; depois de "Ver o período", o formulário continua aberto.
- **A linha do período escolhido** (17/12/2026, revisão de UX da etapa 4): com período escolhido à mão, o
  `period-picker` mostra ao lado de "Escolher datas" a linha "Você escolheu de dd/mm/aaaa a dd/mm/aaaa.", com as datas
  pedidas (`from` e `to` da URL). Nos atalhos ela não aparece. O texto não repete o "De … a …" do cartão, que mostra o
  período que a API usou, para não parecerem a mesma informação quando as datas diferem.

### A tela de CDI e inflação

- Cabeçalho: `<h1>` "CDI e inflação" e a frase do artboard ("Os dois números que mais mexem com a renda fixa. Os
  valores vêm do Banco Central e do IBGE e são atualizados sozinhos.").
- Dois cartões de mesmo peso, que juntos são o elemento dominante (`DESIGN.md` §2, princípio 1): "O CDI rendeu" e "A
  inflação foi de", com o acumulado da API em `--font-size-hero-fit`. Embaixo do número, nesta ordem:
  - **o período que a API usou**, nunca o pedido:
    - CDI: "De dd/mm/aaaa a dd/mm/aaaa.", com `from` e `effectiveTo`. Pelo fim exclusivo da RN-13, é o que rende quem
      aplica no primeiro dia e resgata no segundo.
    - Inflação: "De <mês> a <mês>.", por extenso, com o mês do primeiro item do `/monthly` e o mês de `effectiveTo`. A
      tela não diz "Nos últimos 12 meses", porque o IPCA conta meses de competência inteiros e, com o fim em hoje,
      "12 meses" cobre 11 ou 12 meses publicados conforme o dia (decisão 4);
  - **o que o número quer dizer** (`DESIGN.md` §2, princípio 2):
    - CDI: "Um investimento de 100% do CDI aplicado no início e resgatado no fim do período rendeu isso, antes do
      imposto.";
    - Inflação: "É quanto, em média, os preços subiram." Com o acumulado negativo (comparação de sinal, não conta):
      "É quanto, em média, os preços caíram.";
  - **CA-22, só com corte** (`effectiveTo` antes do `to` pedido, comparação da string ISO; sem corte, nada, UI-09):
    - CDI: "O Banco Central ainda não publicou o CDI de todos os dias até dd/mm/aaaa.", com o `to` pedido (alterado em
      17/12/2026, decisão do Matheus na etapa 4: a frase anterior, "Você pediu até…", acusava a pessoa mesmo nos
      atalhos, em que quem escolheu a data foi o app). Não diz qual dia tem taxa, porque a API não diz. Nos atalhos ("12
      meses" e "Este ano") fica em `--color-text-muted`; em "Escolher datas" mantém o destaque (`--color-text`). A frase
      da inflação é sempre em `--color-text-muted`;
    - Inflação: "A inflação mais recente divulgada pelo IBGE é a de <mês por extenso>.", com o mês de `effectiveTo`;
  - `<details>` "O que é o CDI?": "É a taxa que os bancos usam para emprestar dinheiro entre si por um dia. Quase toda
    a renda fixa é comparada a ela: "110% do CDI" quer dizer que o investimento rende 1,1 vez essa taxa.";
  - `<details>` "O que é o IPCA?": "É o índice oficial de inflação do Brasil. Os investimentos de inflação mais uma
    taxa (o IPCA+ do extrato) pagam a inflação do período mais uma taxa fixa, por isso protegem o poder de compra. A
    inflação é medida por mês inteiro, e o IBGE divulga cada mês no mês seguinte: por isso o período vai do primeiro ao
    último mês já divulgado."
- Duas seções de barras, "CDI mês a mês" e "Inflação mês a mês" (`<h2>`), cada uma com o `rf-monthly-bars` e o "Ver em
  tabela" logo abaixo (D-11).
- **Cada indicador tem estado próprio** (o CDI pode ter dados e a inflação não, num período só deste mês). Para cada
  um, a tela pede `/monthly` e `/accumulated` juntos e mostra **o par do mesmo período**:
  - carregando, na primeira leitura: esqueleto do cartão e do gráfico, no formato final;
  - troca de período: o par anterior fica na tela, com `aria-busy` na região, até os dois do período novo responderem.
    Barras de um período nunca aparecem com o acumulado de outro (CA-21);
  - **vazio (CA-23)** assim que o `/monthly` do período chega com `months` vazio, sem esperar o `/accumulated` (que
    nesse caso é o 400 de período sem cotação) e sem mostrar o erro dele. No cartão, o ícone da marca (`DESIGN.md` §8),
    uma frase e, quando o período não é "12 meses", o botão "Ver os últimos 12 meses":
    - CDI: "Não há CDI publicado neste período. O CDI só existe em dias úteis e sai no dia útil seguinte.";
    - Inflação: "A inflação deste período ainda não saiu. O IBGE divulga a de cada mês no mês seguinte.";
    - no lugar do gráfico, só "Sem barras para este período.", sem SVG nem tabela, sem botão;
  - erro quando o `/monthly` falha, ou quando ele traz meses e o `/accumulated` falha. No cartão, `rf-notice` de erro:
    - **400** (depende do período; repetir não resolve): a mensagem da API (D-06, L-07) e as ações "Escolher outras
      datas" (abre o formulário com o foco no "De") e "Ver os últimos 12 meses" (quando o período não é ele);
    - **sem resposta** (`ApiError.connection`): "Não conseguimos carregar o CDI agora. Tente de novo em alguns
      instantes." ou "Não conseguimos carregar a inflação agora. Tente de novo em alguns instantes.", com "Tentar de
      novo";
    - **500**: a mensagem genérica, com "Tentar de novo";
    - "Tentar de novo" repete as duas leituras do indicador;
    - na seção do gráfico: no **400** só "Sem barras para este período." (o mesmo texto do vazio: o período é que não
      vale, não houve falha; alterado em 17/12/2026, decisão do Matheus na etapa 4); na falha de rede e no **5xx** só
      "Não conseguimos carregar o gráfico.". Nos dois casos sem `role="alert"` e sem botão;
  - **os dois sem resposta**: um aviso só, no alto da área dos cartões, "Não conseguimos carregar o CDI e a inflação
    agora. Tente de novo em alguns instantes.", com um "Tentar de novo" que repete as quatro leituras. Assim o leitor de
    tela não ouve dois alertas iguais;
  - dados nos outros casos.
- Os textos de sem resposta da tela ficam no `core/http` (pendência da W4), com a forma do `writeErrorMessage`. Não
  falam em "seus dados" nem em "confira sua conexão": a tela não mostra dado da pessoa, e quem pode estar fora é a API.

### O gráfico mensal (`rf-monthly-bars`)

- Entrada: uma interface própria do componente (`MonthlyBar`: `month`, `value`, `partial`, `from`, `to`, como o
  `CompositionSegment` da W2), o nome do indicador e o rótulo da coluna da tabela. A feature faz o mapeamento do
  contrato (D-03: `shared` não importa `api`). Não pede nada à API.
- Geometria (decisão 9): a altura de cada barra é o valor dividido pelo maior valor absoluto da lista, vezes a altura
  útil. Barra negativa desce da linha de base. Com o maior absoluto zero (todos os meses em 0,00%), todas as barras têm
  altura zero e só a linha de base aparece. O resultado só desenha e nunca vira texto nem `aria-label`. Os rótulos são
  o `value` formatado.
- Cores e forma:
  - positivo em `--color-chart-yield`; negativo (deflação) em `--color-chart-tax`, que o `DESIGN.md` §4.1 reserva para
    deflação, com o sinal no rótulo e na tabela;
  - **mês parcial** muda de forma, não só de cor: só o contorno tracejado, sem preenchimento;
  - linha de base em `--color-border-field` (3,28:1, objeto gráfico), porque sem rótulo de valor é ela que separa
    positivo de negativo;
  - cores forçadas: barras em `CanvasText`, base em `CanvasText`, o parcial continua tracejado.
- Legenda acima do gráfico, em texto: "Em %." e, só quando houver, "Meses em que os preços caíram ficam abaixo da
  linha, em coral." (inflação) e "Contorno tracejado: mês contado só em parte.".
- **Leiaute pela largura disponível**, nunca pela contagem sozinha. O componente mede a própria largura
  (`ResizeObserver`) e a largura do rótulo mais largo na fonte atual, e escolhe:
  1. **colunas com rótulos**: quando cada coluna tem espaço para o rótulo de valor mais largo e para o mês ("dez"; o
     ano vai numa linha própria do eixo, uma vez por ano, para os meses vizinhos não disputarem espaço). Rótulo do
     valor em cima da barra positiva e embaixo da negativa, numa faixa reservada entre a barra e a linha dos meses;
  2. **barras horizontais**: quando as colunas não cabem e a lista tem até 24 meses: um mês por linha, o mês à
     esquerda ("dez/2025"), a barra e o valor à direita. Lê-se em 360 px e com a fonte em 200%;
  3. **colunas sem rótulo de valor**: acima de 24 meses (até 120): o eixo mostra só o ano ("2016"), pulando anos
     quando não cabem; a tabela tem os valores;
  4. **barras horizontais empilhadas** (QA-W5-B08, 21/12/2026): o quarto leiaute, uma variação do segundo. Quando a
     barra ao lado do mês e do valor ficaria com menos de 2 vezes a largura do valor mais largo
     (`MIN_ROW_BAR_IN_VALUES`; em múltiplos do valor, para crescer com a fonte), cada mês ocupa duas linhas: o mês e o
     valor na de cima e a barra, na largura toda, na de baixo. A barra fica a `--space-1` do rótulo do seu mês e a cerca de `--space-3` do mês
     seguinte, para não parecer do mês de baixo. A legenda segue a das barras horizontais ("à esquerda da linha"). O CDI
     e a inflação, lado a lado, podem cair em layouts diferentes na mesma largura, porque o valor com sinal da inflação
     (-0,32%) é mais largo: diferença aceita, com esse motivo.
  Os rótulos são texto HTML ou SVG que cresce com a fonte do navegador, nunca escalado pelo `viewBox`. Nenhum rótulo se
  sobrepõe a outro de 360 a 1440 px, com a fonte padrão e em 200%, sem rolagem horizontal (RNF-03).
- O SVG tem `role="img"` e um `aria-label` curto, sem valores: "Gráfico de barras do CDI mês a mês, de dezembro de 2025
  a dezembro de 2026. Os valores estão em Ver em tabela, logo abaixo." Os textos do gráfico ficam `aria-hidden`.
- "Ver em tabela": `<details>` com o nome completo para o leitor de tela ("Ver em tabela" visível e "o CDI mês a mês" em
  texto oculto, WCAG 2.4.6) e um `rf-table` com `<caption>` "CDI mês a mês" ou "Inflação mês a mês" e as colunas "Mês"
  e "CDI no mês" ou "Inflação no mês". No mês parcial, a célula do mês diz o pedaço, só com comparação das strings da
  API:
  - `from` diferente do dia 1 e fim no mês seguinte: "dez/2025, a partir de 15/12/2025";
  - começo no dia 1 e `to` antes do mês seguinte: "dez/2026, até 15/12/2026";
  - os dois: "dez/2026, de 14/12/2026 a 15/12/2026".
- Movimento: as barras crescem da base (`--duration-data`, `--ease-out`, atraso pequeno entre barras); com
  `prefers-reduced-motion: reduce`, nada se move (CA-26).
- Storybook: 13 meses de CDI com os dois parciais, 12 meses de inflação com deflação, um mês só, 24 meses, 120 meses e
  todos em zero, cada um em 1280 e 390 px; seção "Teclado" (o `<summary>` do "Ver em tabela" é o único foco). Com a
  lista vazia o componente não desenha nada (a página mostra o estado vazio).

### O gráfico de projeção do Detalhe (decisão 1, recomendação A)

- **Cada ponto é um valor que a API calculou**: `totalNetAmount` de `GET /api/Assets/{id}/projection` na data do ponto
  ("se você resgatasse naquele dia, receberia"). Nenhum valor sai de conta do front.
- **As datas dos pontos** saem da projeção do **vencimento** (que já é pedida e não depende da data da URL):
  - o eixo vai da data do depósito mais antigo ao vencimento, sempre o mesmo para o investimento;
  - sempre entram: o depósito mais antigo, o vencimento e a data usada pela projeção de hoje (`referenceDate` da
    resposta), esta só quando cai dentro do eixo;
  - cada depósito seguinte entra com **dois pontos, a véspera e o dia**, para a subida do depósito ficar vertical e
    não parecer rendimento. Até 5 depósitos seguintes, escolhidos por índice a intervalos iguais, sempre com o mais
    recente; os outros ficam só na tabela de depósitos;
  - o que sobra até **16 pontos** vai para o dia 1 de meses entre o primeiro depósito e o vencimento, escolhidos por
    índice a intervalos iguais;
  - datas repetidas contam uma vez. A véspera é o dia anterior pela string (troca de mês e de ano), não `Date`.
- Custo: até 14 leituras a mais por Detalhe, em paralelo (as de hoje e do vencimento são reaproveitadas). No
  `InvestmentDetail`, 14 vagas fixas de `httpResource` criadas no construtor, cada uma ligada por `computed` à data da
  posição `i`; vaga sem data não pede nada (D-04). "Tentar de novo" repete só as vagas em erro.
- **Projetado e estimado vêm da API**: um ponto é projetado quando algum item da resposta tem `isProjected`, e estimado
  quando algum tem `isEstimated` (CA-03, CA-14, UI-09). A linha é cheia entre pontos não projetados e tracejada a partir
  do primeiro projetado. Na tabela, "cerca de" nos pontos projetados ou estimados.
- Desenho:
  - linha cheia em `--color-chart-yield`, tracejada em `--color-text-muted` (5,56:1, acima do 3:1 de objeto gráfico);
  - o ponto do dia de cada depósito com outra forma (quadrado vazado), sem acento, e a legenda "depósito";
  - o marcador "hoje" (ou "em dd/mm/aaaa" com data escolhida) é o único em `--color-accent` (`DESIGN.md` §4.3), com o
    rótulo junto e o valor de hoje ao lado, igual ao do cartão; o vencimento com o valor dele ao lado, igual ao do
    cartão (com "cerca de" quando projetado);
  - as datas `dd/mm/aaaa` nas duas pontas do eixo;
  - cores forçadas: linha em `CanvasText`, marcador em `Highlight`.
- Geometria (decisão 9): a posição horizontal é a distância em dias entre a data do ponto e a do primeiro depósito,
  contada com aritmética inteira de dias civis sobre os números da string (`Date.UTC` sobre números, nunca
  `new Date(string)`), dividida pela distância total. A vertical vai do menor ao maior valor dos pontos (com o menor
  igual ao maior, a linha fica no meio). Só desenha; as funções ficam em
  `features/investimentos/data/projection-points.ts`.
- `<h2>` "Quanto você receberia ao longo do tempo", em seção própria logo abaixo dos dois cartões, em largura total.
- Nota embaixo: "Cada ponto é o que você receberia se resgatasse naquele dia. A linha só liga os pontos." e, só quando
  algum ponto é projetado: "A parte tracejada supõe que o CDI e a inflação mais recentes se mantêm até o vencimento. É
  uma estimativa, não uma garantia." Com ponto estimado, o aviso de estimativa do `DESIGN.md` §8. Tesouro antes do
  vencimento: a nota do asterisco (`DESIGN.md` §8) também vale para os pontos, citada embaixo do gráfico. Com o Tesouro
  **já vencido** na data usada, nenhum ponto leva asterisco e a nota não aparece, como nos cartões (decisão do Matheus,
  21/12/2026, QA-W5-B02).
- SVG com `role="img"` e `aria-label` curto ("Gráfico de quanto você receberia ao longo do tempo, de dd/mm/aaaa ao
  vencimento em dd/mm/aaaa. Os valores estão em Ver em tabela, logo abaixo."). "Ver em tabela" com `<caption>`, as
  colunas "Data" e "Receberia", e "dd/mm/aaaa, depósito de R$ x" na data de cada depósito (o `investedAmount` do item
  da API). Sem dica ao passar o mouse: não funciona no toque nem no teclado, e a tabela é o equivalente.
- Quando aparece: com depósitos e quando a projeção do vencimento chegou. Investimento vencido: a linha vai do primeiro
  depósito ao vencimento, toda cheia, e o marcador "hoje" some (a data está fora do eixo). Data escolhida antes do
  primeiro depósito ou depois do vencimento: o gráfico é o mesmo, sem marcador. Carregando: esqueleto do gráfico. Se
  algum ponto falhar: "Não conseguimos carregar o gráfico." com "Tentar de novo"; os cartões e a tabela de depósitos não
  mudam. Erro na projeção do vencimento: o gráfico não aparece (o cartão do vencimento já mostra o erro).
- Troca de data do Detalhe: só o ponto "hoje" muda (a projeção de hoje é a da página); as vagas não refazem pedido.
- Componente da feature (`features/investimentos/components/detail-projection-chart`), não do design system: só o
  Detalhe o usa, e a D-10 limita o design system a uns 15 componentes.

### Apresentação (`/`)

- Sem chamada à API. Conteúdo do artboard `Apresentacao`, com estes ajustes (`DESIGN.md` §7 e glossário):
  - "pra você" vira "para você";
  - o cartão de exemplo usa o `rf-composition-bar` da Início com valores fixos do artboard: total "No extrato" R$
    16.320,45, colocou R$ 15.000,00, ficou para você R$ 1.089,37 (R$ 1.320,45 do artboard menos o imposto; texto fixo,
    não conta do front), Imposto de Renda R$ 231,08, IOF R$ 0,00 e "se você resgatar hoje, recebe" R$ 16.089,37. A
    legenda é a da Início ("Ficou para você, já sem o imposto");
  - "O Rende avisa quando falta pouco para pagar menos." vira "O Rende mostra quando o imposto de cada depósito cai.",
    porque o app não avisa nada;
  - "usando o CDI e a inflação oficiais do Banco Central" vira "usando o CDI do Banco Central e a inflação do IBGE";
  - a dúvida "De onde vêm os números?" vira "O CDI vem do Banco Central e a inflação, do IBGE. O Imposto de Renda e o
    IOF seguem as tabelas da Receita Federal, e os dias úteis seguem o calendário da ANBIMA.";
  - "Na sua mão" vira "Você recebe";
  - acento só onde o §4.3 permite: os ícones dos três benefícios e os números "01" a "03" vão para
    `--color-text-muted`, e os números ficam `aria-hidden` (o `<ol>` já numera).
- `<h1>` "Saiba quanto o seu dinheiro rende de verdade." em `--font-size-hero-fit`; "Começar agora" (primário, para
  `/inicio`) e "Ver como funciona" (secundário, âncora); as seções "O extrato mostra um valor. Você recebe outro.",
  "Como o Rende ajuda você", "Começar leva poucos minutos" (lista ordenada), "Dúvidas comuns" (`<details>`) e a chamada
  final.
- **Cabeçalho próprio da Apresentação** (decisão 5): a marca (para `/`), `<nav aria-label="Nesta página">` com "Como
  funciona" e "Dúvidas" e o botão secundário "Abrir o Rende" (para `/inicio`), sem as abas do app. Em 360 px com a fonte
  em 200%, o cabeçalho quebra em linhas (marca em cima, links e botão embaixo), sem rolagem horizontal. O "Pular para o
  conteúdo" fica.
- Rodapé: o da Apresentação tem "Rende não é recomendação de investimento." e o link para a Sobre o projeto; nas
  outras rotas, o rodapé continua só com o link (o T-66 do `shell.spec.ts` passa a distinguir as duas).
- Âncoras com rolagem local da página (sem `withInMemoryScrolling`, que mudaria a rolagem de toda navegação e o foco da
  R2): `scrollIntoView` com `behavior: 'smooth'` só sem movimento reduzido, e o foco vai para a seção (`tabindex="-1"`).
- **Movimento**: as seções aparecem conforme a rolagem com `animation-timeline: view()`, dentro de
  `@supports (animation-timeline: view())` **e** de `@media (prefers-reduced-motion: no-preference)`. Anima só o
  contêiner da seção, terminando cedo (`animation-range: entry 0% entry 40%`), para nenhum texto ficar translúcido
  enquanto se lê. Fora dessas condições, tudo fica parado e visível; nenhum conteúdo tem opacidade 0 fora delas (CA-26).

### Sobre o projeto (`/sobre-o-projeto`)

- Sem chamada à API. Estrutura do artboard `SobreProjeto`: o rótulo "Sobre o projeto" escrito assim e mostrado em
  maiúsculas por `text-transform` (a única maiúscula permitida, `DESIGN.md` §5; o leitor de tela não soletra), em
  `--color-text-muted`; `<h1>` "Como o Rende foi feito"; os números; a arquitetura (bordas em `--color-border-strong`,
  sem a borda gelo do artboard); as decisões; "Como cada fase é feita"; "Entrega"; e os links para os dois
  repositórios no GitHub.
- **Os números** vêm do JSON gerado (P2, decisão 7) e a tela diz a data: "Números das fases concluídas até
  dd/mm/aaaa.", com a data da geração. São quatro cartões:
  - testes automatizados na API (os da última fase concluída da API);
  - mutation score do Domain na API (o da última fase concluída que o informa);
  - testes automatizados no front (os testes Vitest da última fase W concluída);
  - componentes no design system (as pastas `rf-*` de `src/app/shared/ui`).
- O "± R$ 0,01 de diferença para a Calculadora do Cidadão" do artboard sai dos cartões, porque não é contagem: entra
  como texto em "Decisões que valem contar", com a fonte no critério da F7 do `ROADMAP.md` da API. "Projeção honesta"
  passa a dizer "supõe o CDI e a inflação mais recentes" (`DESIGN.md` §8).
- **Toda frase da página precisa ter fonte** nos documentos dos dois repositórios, e a página só descreve o que já
  existe. A seção "Entrega" não cita o que é da W6 (imagem do front, compose de uso); "Terraform na AWS" só fica se a
  F11 da API estiver concluída. Alterado em 21/12/2026, decisão do Matheus antes do commit: a F11 está mergeada e
  validada em emulador, então a Entrega diz "Infraestrutura na AWS com Terraform, validada em emulador", sem dizer que
  está no ar; a abertura perde "para quem não é do mercado financeiro". O implementador lista no relatório a fonte de cada afirmação.

## Implementação

Os passos seguem a ordem das dependências. Cada um começa pelos testes. Todo texto novo da tela é português; nomes no
código em inglês.

### P1 — Contrato da F15 (mecânico)

- `npm run api:snapshot` com a API do Compose no merge da F15 e `npm run api:types`. O `schema.ts` ganha
  `IndexMonthlyVariationResponse`, `IndexMonthlyItemResponse` e a rota `/api/Indexes/{indexType}/monthly`.
- `e2e/compose.yml` e o comentário dele: SHA `4a78c1924e4f7742b2d4b613d4d1dc92fce30b08` na API e na `-migrator`.
- `api:types:check` verde.

### P2 — Gerador dos números da Sobre o projeto e CI

Vem cedo porque mexe em todos os jobs; a quebra, se houver, aparece já aqui.

- `scripts/project-numbers.mjs` gera `src/app/features/sobre/data/project-numbers.json` (no `.gitignore`) com
  `generatedAt` (hoje em São Paulo, `aaaa-mm-dd`) e os quatro números, lidos com expressões fixas por seção:
  - `docs/ROADMAP.md` deste repositório: a última seção `### Wn` com todos os critérios `- [x]`, e nela
    `(\d[\d.]*) testes Vitest`;
  - `docs/ROADMAP.md` da API (`RENDE_API_DOCS`, padrão `../renda-fixa-api/docs`): cada seção vai de `## Fn` até o
    próximo `## `; a última com `Status: **concluída**` que traz `(\d+) testes` no parágrafo do Status dá os testes; a
    última com `Mutation score do Domain[^\n]*\((\d+,\d+)%\)` dá o mutation score;
  - `src/app/shared/ui`: as pastas `rf-*`.
- Fonte ausente ou número não encontrado: o script sai com erro e diz o que faltou. Nada de número velho em silêncio.
- Local, ele lê os `docs/` da API como estão no disco, que podem estar à frente do SHA fixado (fase da API ainda sem
  merge). O CI lê o SHA fixado. A diferença é esperada e fica registrada no comentário do script.
- `npm run numbers` roda o script, e `prebuild`, `prestart`, `pretest`, `pretest:coverage`, `pretypecheck` e `prelint`
  o chamam, para o JSON existir antes de qualquer `tsc`, ESLint, teste ou build. O `e2e:full` passa a usar
  `npm run build`. O `storybook` não precisa dele (as histórias não importam a página).
- Workflows (`ci.yml` nos jobs `rapido` e `completo`, e `e2e-latest.yml`), logo depois do `npm ci`: um passo lê o SHA
  da API do `e2e/compose.yml` (um único lugar, por `scripts/api-sha.mjs`, que o `e2e-api.mjs` também pode usar), um
  `actions/checkout` da `renda-fixa-api` nesse SHA, só com `docs/` (`sparse-checkout`), com `persist-credentials:
  false` e a action fixada por SHA (D-16), e `npm run numbers` com `RENDE_API_DOCS` apontando para ele. `actionlint`
  e `zizmor` limpos.
- Testes do script com `node --test scripts/project-numbers.test.mjs` (`npm run test:scripts`, passo no `rapido`), sobre
  cópias dos dois ROADMAPs **reais** de hoje em `scripts/fixtures/`. Não contam nos testes Vitest do relatório.
- `ROADMAP.md`, W6: registrar que o build da imagem precisa dos `docs/` da API ou do JSON pronto no contexto.

### P3 — Formatação, texto de erro e `rf-choice` de escolha única

- `shared/format/rf-month.ts`: pipe `rfMonth` (`short`, `shortWithYear`, `long`, `year`) sobre `aaaa-mm-dd` ou
  `aaaa-mm`, sem `Date`, com a tabela fixa dos 12 meses em pt-BR. Entrada fora do formato devolve string vazia, como o
  `rfDateOnly`.
- `core/http`: os textos de sem resposta da tela de CDI e inflação (CDI, inflação, os dois), com a forma do
  `writeErrorMessage` da W4. `CONNECTION_ERROR_MESSAGE` continua valendo para a carteira.
- `rf-choice`: o modo `pills` ganha a escolha única (`selection: 'single'`): rádios nativos com aparência de pílula, num
  grupo com rótulo, com o `value` como nos cartões. O modo de filtros da W4 não muda. Testes, história no Storybook e
  `DESIGN.md` §10.2.

### P4 — `rf-monthly-bars` em `shared/ui`

- O componente da seção "O gráfico mensal", com testes Vitest e as histórias do Storybook.
- `e2e/componentes`: nenhum rótulo sobreposto e sem rolagem horizontal de 360 a 1440 px com 13, 24 e 120 meses, na
  fonte padrão e em 200%; cores forçadas com as barras visíveis e o parcial distinguível; movimento reduzido sem
  animação.

### P5 — Dados dos indexadores (`features/cdi-e-inflacao/data`)

- `index.models.ts`: `IndexAccumulation` e `IndexMonthly` derivados do `schema.ts`, com o desembrulho que confere os
  campos obrigatórios (`require-fields`, D-06); `effectiveTo` do `/monthly` pode ser nulo.
- `period.ts`: o período da URL (`?periodo`, `?de`, `?ate`), a validação, os atalhos, o período padrão e as funções de
  data da string (ano anterior, 1º de janeiro, mais dez anos).
- `IndexesApi` (`@Injectable()`, no `providers` da página, D-04): para CDI e IPCA, um `httpResource` do `/monthly` e um
  do `/accumulated`, ligados ao período; o par guardado por período e o estado de cada indicador pela regra da seção
  "A tela de CDI e inflação"; `reload(indexType)` e `reloadAll()`. Nenhuma leitura com `from` igual a `to`.

### P6 — Tela `/cdi-e-inflacao`

- `pages/cdi-and-inflation-page` e os componentes da feature (`components/index-card`, `components/period-picker`,
  `components/index-skeleton`), pela seção "A tela de CDI e inflação". `<h1>` com o foco da R2 (W3) na troca de rota.
- Troca de período: atualiza a URL e o `IndexesApi` reage; anúncio do período novo.
- Verificação visual contra o artboard `Indexadores` em 1280 e 390 px, com dados, vazio, erro 400, sem resposta, corte
  (CA-22), mês parcial e período de 10 anos.

### P7 — Gráfico de projeção do Detalhe (depende da decisão 1)

- `features/investimentos/data/projection-points.ts`: as datas dos pontos, a véspera e os dias entre datas (funções
  puras).
- `InvestmentDetail`: as 14 vagas de `httpResource`, `reloadPoints()` e o estado do gráfico.
- `components/detail-projection-chart`, pela seção "O gráfico de projeção do Detalhe", ligado ao
  `investment-detail-page` abaixo dos cartões.
- Verificação visual contra o artboard `Detalhe` em 1280 e 390 px: CDI com vários depósitos, prefixado, IPCA+ com
  estimativa, Tesouro, vencido, erro do gráfico.

### P8 — Apresentação (`/`)

- Cabeçalho e rodapé da Apresentação no shell (decisão 5): a rota `/` diz pelo `data` dela que usa o cabeçalho público;
  o shell troca o `rf-nav` pelos links da página e "Abrir o Rende", e o rodapé ganha a frase de recomendação.
- `pages/presentation-page` com as seções da seção "Apresentação", as âncoras locais e o movimento.
- Verificação visual contra o artboard `Apresentacao` em 1280 e 390 px, e uma passada com `reducedMotion:
  'no-preference'` depois de rolar até o fim, para conferir que nenhum texto ficou translúcido.

### P9 — Sobre o projeto (`/sobre-o-projeto`)

- `pages/about-page`, pela seção "Sobre o projeto". Os números entram por um `InjectionToken` (`PROJECT_NUMBERS`)
  fornecido no `sobre.routes.ts` a partir do JSON gerado (entra no chunk da rota, não no inicial). Os testes da página
  usam um valor fixo do token.
- Verificação visual contra o artboard `SobreProjeto` em 1280 e 390 px.

### P10 — Ponta a ponta

- **J-03** (`e2e/jornadas/acompanhar-cdi-e-inflacao.spec.ts`), no Chromium pelo teclado e no Firefox (o arquivo entra
  no `testMatch` do projeto `firefox` do `playwright.config.ts`): abre `/cdi-e-inflacao`, vê os dois acumulados de "12
  meses" iguais aos do `/accumulated` da API no mesmo período, as barras e a tabela iguais ao `/monthly`, troca para
  "Este ano" e para um período escolhido, e confere a URL e o F5.
- CA-22 contra a API real: período com `ate` depois da última cotação, sem mock (L-06).
- CA-23 contra a API real: um período só depois da última cotação, sem mock.
- `axe` sem violação em `/cdi-e-inflacao` (dados, vazio, erro), em `/`, em `/sobre-o-projeto` e no Detalhe com o
  gráfico (`e2e/api/axe-w5.spec.ts`; a Apresentação e a Sobre também no `axe.spec.ts` sem API).
- Sem rolagem horizontal de 360 a 1440 px nas três telas e no Detalhe, com a fonte padrão e em 200%.
- Movimento reduzido: nenhuma animação na Apresentação, nas barras e na linha (estende `movimento-reduzido.spec.ts`).

### P11 — Documentação (mecânico)

- `ARQUITETURA.md`:
  - D-07: a exceção de geometria passa a cobrir a altura das barras mensais (valor sobre o maior absoluto) e, com a
    decisão 1 em A, a posição dos pontos da projeção (dias civis entre datas, em aritmética inteira, e valor entre o
    menor e o maior), sempre só para desenhar, nunca texto (decisão 9, com a data);
  - D-10: `rf-monthly-bars` como 14º componente, a pílula de escolha única no `rf-choice`, o gráfico de projeção da
    feature e a lista dos gráficos (barra de composição, barras mensais, linha da projeção);
  - D-05: snapshot da F15 e SHA `4a78c19…`; D-16: o checkout dos `docs/` da API nos workflows e o gerador.
- `ESPECIFICACAO.md`:
  - L-05 **resolvida na API** (F15, PR #24, `/monthly`, RN-20);
  - UI-01 com as novas exceções de geometria;
  - CDI e inflação: a fonte passa a ser `/accumulated` e `/monthly` (sai `GET /api/indexes/{indexType}`), os atalhos
    "12 meses" e "Este ano" e o período na URL;
  - Detalhe: a fonte com os pontos do gráfico;
  - "Contrato consumido": um item F15.
- `DESIGN.md`: §2, princípio 3, com as exceções de geometria; §10.2 com o `rf-monthly-bars`, a pílula de escolha única
  e o gráfico de projeção; §8 com os estados novos (vazio do indicador, erro do gráfico, sem resposta da tela de CDI e
  inflação); §11 com as diferenças do canvas da W5 (tabela abaixo).
- `ROADMAP.md`: a pendência da W1 sobre o `rfPercent` fechada (decisão 6); a da W4 sobre o texto de sem resposta da
  tela de CDI e inflação fechada; a pendência da W6 do P2.

## Diferenças em relação ao canvas

| Artboard | Canvas | Spec | Motivo |
|---|---|---|---|
| `Indexadores` | atalho "30 dias" | "12 meses", "Este ano" e "Escolher datas" | `ESPECIFICACAO.md` (12 meses e ano atual) |
| `Indexadores` | "Nos últimos 12 meses, o CDI rendeu" | "O CDI rendeu" e a frase do período usado | o período é o que a API usou (decisão 4) |
| `Indexadores` | "Até 25/11/2026, a última taxa publicada" | frase só com corte (CA-22): "O Banco Central ainda não publicou o CDI de todos os dias até dd/mm/aaaa." | a API não diz a última cotação; UI-09 |
| `Indexadores` | "Um investimento que rende 100% do CDI acompanhou esse número" | "…aplicado no início e resgatado no fim do período rendeu isso" | diz o período |
| `Indexadores` | só o gráfico da inflação | barras do CDI e da inflação | `ESPECIFICACAO.md` e D-10 |
| `Indexadores` | rótulos "0,7" e "-0,32" | "0,70" e "-0,32" (duas casas) | `rfPercent` (decisão 6) |
| `Indexadores` | "meses com deflação em coral" | "Meses em que os preços caíram ficam abaixo da linha, em coral." | jargão; a cor não é a única pista |
| `Indexadores` | meses sem ano no eixo | ano em linha própria do eixo | períodos de mais de um ano |
| `Indexadores` | `aria-label` com todos os valores | `aria-label` curto e tabela | D-11 |
| `Indexadores` | tabela sem cabeçalho | `rf-table` com `<caption>`, "Mês" e "CDI no mês" | D-11 |
| `Indexadores` | número grande sem animação | sem número que sobe | o percentual mudaria a cada troca de período |
| `Detalhe` | linha curva com três pontos | linha reta entre até 16 pontos da API, depósito em degrau | princípio 4; decisão 1 |
| `Detalhe` | valores antes do imposto e dica no `:hover` | "receberia" (líquido) e tabela equivalente | glossário 7.1; teclado e toque |
| `Detalhe` | "Passe o mouse nos pontos" e "o CDI de hoje" | nota sem mouse; "o CDI e a inflação mais recentes" | sem dica no hover; `DESIGN.md` §8 |
| `Detalhe` | eixo "03/2025" e "03/2028" | `dd/mm/aaaa` | `DESIGN.md` §5 |
| `Detalhe` | gráfico dentro do cartão do vencimento | seção própria abaixo dos cartões | o cartão do vencimento continua com peso menor (princípio 1) |
| `Apresentacao` | "Entrar" | "Abrir o Rende" (secundário) | não há login (fora de escopo); botão é verbo |
| `Apresentacao` | `<h1>` de 56 px | `--font-size-hero-fit` | `DESIGN.md` §5 |
| `Apresentacao` | "Rendeu" no exemplo | "Ficou para você, já sem o imposto" e `rf-composition-bar` | glossário 7.1; mesma barra da Início |
| `Apresentacao` | "avisa quando falta pouco para pagar menos" | "mostra quando o imposto de cada depósito cai" | o app não avisa |
| `Apresentacao` | CDI e inflação "do Banco Central" | CDI do Banco Central, inflação do IBGE | fonte correta |
| `Apresentacao` | "pra você", "Na sua mão" | "para você", "Você recebe" | tom do §7; glossário |
| `Apresentacao` | ícones e "01" a "03" em gelo | `--color-text-muted` | acento único (§4.3) |
| `SobreProjeto` | números escritos | JSON gerado no build, com a data | `ESPECIFICACAO.md`; `DESIGN.md` §11 |
| `SobreProjeto` | cartão "± R$ 0,01" | texto em "Decisões que valem contar" | não é contagem gerada |
| `SobreProjeto` | rótulo e borda da API em gelo | `--color-text-muted` e `--color-border-strong` | acento único (§4.3) |
| `SobreProjeto` | "supõe o CDI de hoje" | "o CDI e a inflação mais recentes" | `DESIGN.md` §8 |
| `SobreProjeto` | "Clean Architecture e DDD" | sai | sem fonte nos docs dos dois repositórios |
| `SobreProjeto` | "Terraform na AWS" | vira "Infraestrutura na AWS com Terraform, validada em emulador" | F11 da API mergeada e validada em emulador; ainda não está na conta real (decisão do Matheus, 21/12/2026) |
| `SobreProjeto` | "tudo com um comando" | sai | sem fonte nos docs dos dois repositórios |
| `SobreProjeto` | "CDI e IPCA+" | "Prefixado, CDI e IPCA+" | o texto só diz o que os docs sustentam (a base 252 vale para os três) |
| `SobreProjeto` | "Importação agendada" | "Importação diária" | o texto só diz o que os docs sustentam |

## Testes

Numeração a partir de T-263. Valores de moeda com U+00A0 entre "R$" e o número, como antes.

P2 (`node --test`, fora da contagem Vitest):

- T-263 o gerador lê as cópias reais dos dois ROADMAPs e devolve os quatro números esperados
- T-264 o gerador falha dizendo o que faltou: fonte ausente, testes da API não achados, mutation score não achado,
  testes do front não achados

P3:

- T-265 `rfMonth` nas quatro formas, com janeiro e dezembro, e string vazia para entrada fora do formato
- T-266 textos de sem resposta da tela de CDI e inflação (CDI, inflação, os dois); o da carteira não muda
- T-267 `rf-choice` em pílula de escolha única: rádios nativos, clicar na ligada não desliga, sem nenhum ligado quando
  o valor não está nas opções; o modo de filtros não muda

P4:

- T-268 altura das barras proporcional ao valor sobre o maior absoluto; barra negativa abaixo da base; todos em zero
  sem divisão por zero
- T-269 deflação com a cor do token e o sinal no rótulo; legenda da deflação só quando há mês negativo
- T-270 mês parcial com contorno tracejado e a legenda só quando há parcial
- T-271 leiaute pela largura: colunas com rótulos quando cabem, barras horizontais até 24 meses quando não cabem,
  colunas sem rótulo de valor acima de 24 meses, com o passo dos anos
- T-272 `aria-label` curto sem valores; textos do gráfico `aria-hidden`
- T-273 "Ver em tabela" com `<caption>`, nome completo para o leitor de tela, um mês por linha e o pedaço do mês
  parcial nos três casos
- T-274 lista vazia não desenha SVG nem tabela
- T-275 (e2e componentes) nenhum rótulo sobreposto e sem rolagem horizontal de 360 a 1440 px com 13, 24 e 120 meses,
  na fonte padrão e em 200%
- T-276 (e2e componentes) cores forçadas: barras visíveis e o parcial distinguível
- T-277 (e2e componentes) movimento reduzido: as barras não animam

P5:

- T-278 período da URL: sem query é "12 meses"; `?periodo=este-ano`; `?de`/`?ate` válidos; inválidos (formato, dia,
  iguais, ordem, mais de 10 anos, `?periodo` desconhecido) voltam ao padrão
- T-279 validação do "Escolher datas": vazios, "Até" igual ou antes de "De", mais de 10 anos, 29/02/2016 até
  28/02/2026 aceito e 29/02/2016 até 01/03/2026 recusado
- T-280 `/monthly` e `/accumulated` pedidos com `from` e `to` do período, para CDI e IPCA; "Este ano" em 1º de janeiro
  não pede nada
- T-281 estado do indicador: carregando, dados, vazio com o `/monthly` vazio antes e depois do `/accumulated` em 400,
  erro do `/monthly`, erro só do `/accumulated` com meses
- T-282 troca de período: o par anterior fica até os dois novos chegarem; barras de um período nunca com o acumulado
  de outro, chegue primeiro o `/monthly` ou o `/accumulated`
- T-283 `reload(indexType)` repete só as leituras do indicador; `reloadAll()` as quatro

P6:

- T-284 cartões com os acumulados da API, a frase do período usado (CDI com `from` e `effectiveTo`, inflação com os
  meses por extenso) e a frase do que o número quer dizer, com "caíram" no acumulado negativo (CA-21)
- T-285 corte: no CDI a frase com o `to` pedido, na inflação o mês mais recente; sem corte, nenhuma frase (CA-22)
- T-286 período sem cotação: estado vazio no cartão (ícone, frase, "Ver os últimos 12 meses" fora do padrão) e "Sem
  barras para este período." no gráfico, sem SVG nem tabela (CA-23)
- T-287 erro 400: mensagem da API, "Escolher outras datas" com o foco no "De" e "Ver os últimos 12 meses"; sem
  "Tentar de novo"
- T-288 sem resposta num indicador: o texto dele com "Tentar de novo"; nos dois, um aviso só
- T-289 erro de um indicador não afeta o outro
- T-290 atalhos e "Escolher datas" trocam a URL; os campos vêm preenchidos com o período atual; anúncio do período
  novo; o foco fica no controle
- T-291 barras e tabela com os mesmos valores dos meses da API e datas em `dd/mm/aaaa` (CA-21)

P7:

- T-292 datas dos pontos: depósito mais antigo, véspera e dia dos seguintes (até 5, com o mais recente), hoje dentro
  do eixo, vencimento e meses intermediários, no máximo 16, sem repetição; depósitos no mesmo dia; um depósito só;
  vencimento em 25 anos
- T-293 a véspera pela string, com virada de mês e de ano; dias entre datas sem `new Date(string)`
- T-294 pontos projetados e estimados pelas flags da API, não pela data; prefixado sem tracejado e sem a frase da parte
  tracejada
- T-295 tabela equivalente com "cerca de" só nos projetados ou estimados e o depósito na data dele
- T-296 vencido: linha toda cheia e sem marcador; data escolhida fora do eixo: sem marcador e os mesmos pontos
- T-297 falha de um ponto: "Não conseguimos carregar o gráfico." com "Tentar de novo" só das vagas em erro; os cartões
  continuam
- T-298 troca de data do Detalhe não refaz as vagas; só o marcador muda

P8:

- T-299 a Apresentação não chama a API
- T-300 cabeçalho da Apresentação sem as abas do app, com "Abrir o Rende" para `/inicio` e a marca para `/`; as outras
  rotas com as abas; rodapé com a frase de recomendação só em `/` (T-66 ajustado)
- T-301 âncoras levam o foco à seção
- T-302 (e2e) com movimento reduzido nada anima e todo conteúdo fica visível; sem suporte a `animation-timeline`, o
  conteúdo fica visível; com `no-preference`, depois de rolar até o fim, nenhum texto translúcido

P9:

- T-303 a Sobre o projeto mostra os números do token e "Números das fases concluídas até dd/mm/aaaa."

P10:

- T-304 J-03 no Chromium pelo teclado e no Firefox
- T-305 CA-22 contra a API real
- T-306 CA-23 contra a API real
- T-307 `axe` sem violação nas telas da W5 e no Detalhe com o gráfico
- T-308 sem rolagem horizontal de 360 a 1440 px, com a fonte padrão e em 200%

| Critério | Testes |
|---|---|
| CA-21 | T-282, T-284, T-291, T-304 |
| CA-22 | T-285, T-305 |
| CA-23 | T-274, T-281, T-286, T-306 |
| CA-24 | T-267, T-275, T-287, T-290, T-301, T-304, T-307 |
| CA-25 | T-265, T-284, T-291 |
| CA-26 | T-277, T-302 e o `movimento-reduzido.spec.ts` estendido |
| CA-03 e CA-14 (gráfico) | T-294, T-295 |
| UI-01 e D-07 | T-268, T-293, T-294 |
| UI-04 e UI-05 | T-281, T-286, T-287, T-288, T-297 |
| UI-09 | T-285, T-294, T-295 |
| J-03 | T-304 |
| Sobre o projeto (JSON gerado, com a data) | T-263, T-264, T-303 |
| RNF-01 | `build:budget` |
| RNF-03 | T-275, T-308 |

## Revisão e QA nesta fase

- `revisor-arquitetura` e `revisor-ux` na spec (feito, abaixo) e na implementação.
- Verificação visual do `CLAUDE.md` em cada tela e estado: CDI e inflação (12 meses, este ano, período escolhido,
  vazio, erro 400, sem resposta, corte, parcial, 10 anos), Detalhe com o gráfico (CDI com vários depósitos, prefixado,
  IPCA+ estimado, Tesouro, vencido, erro do gráfico), Apresentação (também com `no-preference`) e Sobre o projeto, em
  1280 e 390 px (e 360 px com fonte em 200%), com Lighthouse de acessibilidade. `rf-monthly-bars` e o `rf-choice` de
  escolha única no Storybook.
- QA exploratório (roteiro aprovado pelo Matheus antes): períodos no limite (início das cotações, fim de semana,
  feriado, 1º do mês, 1º de janeiro, 29/02, 10 anos exatos), URL editada à mão, API desligada no meio da troca de
  período, leitor de tela no gráfico e na tabela, fonte em 200%, Apresentação sem suporte a `animation-timeline`
  (Firefox) e com movimento.

## Critérios

Os quatro do ROADMAP (CA-21 a CA-23 cobertos por testes; J-03 no Playwright com `axe` sem violação; os números da
Sobre o projeto de um JSON gerado no build, com a data; bundle inicial dentro do RNF-01), mais: L-05 decidida e
registrada; contrato da F15 no snapshot e SHA da F15 no ponta a ponta; as pendências da W1 (`rfPercent`) e da W4
(texto de sem resposta da tela de CDI e inflação) fechadas; a pendência da W6 registrada. Definição de pronto do
ROADMAP.

## Decisões para o Matheus

1. **Gráfico de projeção do Detalhe.** A API não tem série, e a W3 recusou a linha entre três pontos.
   - **A (recomendo):** até 16 pontos, cada um uma chamada à projeção que já existe, na data do ponto (depósitos com a
     véspera, hoje, vencimento e meses no meio). Todo valor vem da API; a linha só liga os pontos, o depósito aparece
     como degrau e a parte projetada vem da flag da API. Custo: até 14 leituras a mais por Detalhe, em paralelo, e a
     extensão da D-07 para a posição dos pontos (decisão 9).
   - B: só os pontos que a página já tem (hoje e vencimento), sem linha. Pouco acrescenta aos dois cartões.
   - C: cortar, como o plano de corte permite (item 2). Ficam os dois números.
   - D: abrir a lacuna L-08 (endpoint de série na API, uma fase nos moldes da F15) e tirar o P7 desta fase. É a mais
     limpa (uma chamada, a trajetória e o calendário ficam na API, a D-07 só precisa da posição horizontal), ao custo de
     uma fase da API antes do gráfico.
2. **L-05:** resolvida na API pela F15. A tela usa o `/monthly`; nenhuma composição de taxa no front. Só registrar.
3. **Período na URL**: sem query é "12 meses", `?periodo=este-ano` é "Este ano" (continua sendo num F5 de outro dia) e
   `?de=&ate=` é o período escolhido. **Recomendo.** Sem isso, o F5 volta para "12 meses" (como o R-07 da W4 no
   filtro).
4. **Frase do período usado em vez de "Nos últimos 12 meses"** nos cartões, porque o IPCA conta meses de competência
   inteiros e, conforme o dia do mês, "12 meses" cobre 11 ou 12 meses publicados. A pílula continua "12 meses".
   **Recomendo.** A alternativa é "12 meses" na inflação ser os 12 últimos meses divulgados (o número que sai no
   jornal): duas leituras em sequência (o `/monthly` acha o último mês, o `/accumulated` pede os 12 até ele), e os dois
   indicadores deixam de ter o mesmo período.
5. **Cabeçalho próprio da Apresentação**, sem as abas do app, com "Abrir o Rende" (secundário) no lugar do "Entrar" do
   canvas (o app não tem login) e a frase "Rende não é recomendação de investimento." só no rodapé da Apresentação.
   **Recomendo.**
6. **`rfPercent` com duas casas** em tudo da W5 (acumulado e mês). A pendência da W1 era o CDI diário, que a tela não
   mostra. **Recomendo fechar a pendência assim.**
7. **Números da Sobre o projeto gerados a partir dos ROADMAPs dos dois repositórios**, antes do lint, do typecheck, dos
   testes e do build, com o CI lendo os `docs/` da API no SHA do `e2e/compose.yml` e falhando se uma fonte faltar.
   **Recomendo.** Os números são os quatro da seção "Sobre o projeto"; "fases concluídas" fica de fora, porque o
   ROADMAP da API só marca o status das fases da v2 (a v1 está em prosa) e o número sairia enganoso. A alternativa é um
   snapshot versionado, atualizado por um comando como o `api:snapshot`: mais simples, sem checkout no CI, mas com a
   data do snapshot e não "gerado no build", como o critério pede.
8. **"De" antes de "Até" e no máximo 10 anos conferidos no front** (D-08, retorno imediato), e o 400 da API (calendário,
   início das cotações) com saída para outro período em vez de "Tentar de novo". As mensagens do 400 continuam as da
   API, com datas ISO (L-07). **Recomendo.**
9. **Extensão da exceção de geometria da D-07**, a registrar com a data: a altura das barras mensais é o valor dividido
   pelo maior valor absoluto, e (com a decisão 1 em A) a posição dos pontos da projeção é a distância em dias civis
   entre datas, em aritmética inteira, e o valor entre o menor e o maior. A mesma natureza da barra de composição:
   razão entre números da API, só para desenhar, nunca texto nem `aria-label`. **Recomendo.**

## Correções do QA exploratório (21/12/2026, `docs/QA-W5.md`)

Decisões do Matheus sobre os bugs do QA da W5 (os riscos QA-W5-K01 a K12 não entram aqui: vão para o ROADMAP).

- **QA-W5-B01 (alta):** os botões do aviso de 400 ("Escolher outras datas" e "Ver os últimos 12 meses") quebram de linha
  dentro do cartão; nenhuma largura de 360 a 1440 px, com a fonte padrão ou em 200%, rola na horizontal no estado 400
  (`rf-notice`: a ação encolhe até a largura do aviso).
- **QA-W5-B02 (média):** com o **Tesouro já vencido** o gráfico de projeção não mostra asterisco nem a nota "* Valor pela
  taxa contratada…": decisão do Matheus, 21/12/2026, QA-W5-B02. Fica igual aos cartões e ao `DESIGN.md` §8 ("Tesouro
  antes do vencimento"); o Tesouro ainda não vencido continua como está.
- **QA-W5-B03 (média):** um `%` malformado na query de qualquer rota abre a rota pedida, sem aviso no console
  (`TolerantUrlSerializer`, em `core/routing`: o `%` que não decodifica vale como o texto `%`). Reabre o QA-W3-02, que
  tinha sido aceito.
- **QA-W5-B05:** `?periodo` junto com `?de` e `?ate` é ambíguo e vale "12 meses" desde a primeira leitura (a regra que a
  página já aplicava depois de ler a API, que então lia 8 vezes em vez de 4).
- **QA-W5-B04, B06 a B10:** Ctrl, Cmd, Shift, Alt e o botão do meio nas âncoras da Apresentação ficam com o navegador;
  mensagem de 400 longa e sem espaço quebra; mensagem só com espaços vale o texto genérico; com a fonte em 200% e sem
  largura útil ao lado do mês e do valor, o gráfico mensal empilha (o mês e o valor numa linha, a barra na de baixo, colada ao seu mês: a `--space-1` dele e
  a cerca de `--space-3` do mês seguinte);
  páginas não encontradas não marcam nenhuma aba (`aria-current`); o servidor estático responde 400 a `//` sem cair.

## Relatório

Ao fim: arquivos criados, testes Vitest e Playwright antes e depois (704 Vitest) e os do `node --test`, bundle inicial
antes e depois (101.433 B) e os chunks `cdi-e-inflacao-routes`, `investimentos-routes`, `apresentacao-routes` e
`sobre-routes`, cobertura por pasta, capturas da verificação visual, a fonte de cada afirmação da Sobre o projeto e a
mensagem de commit sugerida (`W5: indexadores e gráficos`).

## Revisão da spec (15/12/2026)

`revisor-arquitetura`: reprovado com 2 bloqueantes, 10 importantes e 13 menores. `revisor-ux`: reprovado com 2
bloqueantes, 12 importantes e cerca de 20 menores. Um bloqueante era comum aos dois (a frase do corte do CDI).

Incorporados todos os `bloqueante` e `importante`:

- Arquitetura B1: gerador em passo próprio (P2), antes do lint, do typecheck, dos testes e do build; passos nos três
  workflows com o checkout dos `docs/` da API no SHA lido do `e2e/compose.yml`; números por `InjectionToken`; pendência
  da W6.
- Arquitetura B2 e UX B1: a frase do corte do CDI não diz qual dia tem taxa; usa o `to` pedido.
- UX B2: leiaute do gráfico mensal pela largura disponível, com barras horizontais e eixo por ano; rótulos que crescem
  com a fonte; faixa do rótulo negativo; teste de sobreposição de 360 a 1440 px em 100% e 200%.
- Arquitetura I1 e UX I6: `rf-choice` com pílula de escolha única; "Escolher datas" fora do grupo, com
  `aria-expanded`; anúncio da troca; foco.
- Arquitetura I2: o par do mesmo período; vazio decidido pelo `/monthly` assim que chega.
- Arquitetura I3 a I6 e UX I8: datas dos pontos da projeção do vencimento; eixo fixo; regra de até 5 depósitos com
  véspera e o teto de 16; `isEstimated`; depósito em degrau e com outra forma; vagas fixas de `httpResource`; rótulos,
  tokens e cores forçadas; nota condicional ao prefixado; custo honesto e a D como alternativa real.
- Arquitetura I7: decisão 9 explícita; P11 cobre UI-01 e o princípio 3; guarda do zero; lugar das funções.
- Arquitetura I8: funções de período na feature.
- Arquitetura I9 e I10: quatro números sem "fases concluídas"; expressões por seção na spec; teste com cópias reais
  dos ROADMAPs, em `node --test`.
- UX I1: as frases do que o número quer dizer.
- UX I2: o pedaço do mês parcial na tabela sem o fim exclusivo.
- UX I3 e arquitetura M8: textos de sem resposta por indicador e um aviso só quando os dois falham.
- UX I4: 400 com "Escolher outras datas" e "Ver os últimos 12 meses".
- UX I5 e arquitetura M6: 1º de janeiro e datas iguais.
- UX I7: textos dos campos vazios, legendas, vazios do CDI e da inflação, erro do gráfico, vazio sem duplicar.
- UX I9: dúvida do Banco Central, acento decorativo, "Abrir o Rende" secundário.
- UX I10: `?periodo=este-ano`.
- UX I11: "11 ou 12" na decisão 4, a frase dos meses inteiros no `<details>` e a alternativa do "12 meses" da inflação.
- UX I12: movimento só com `no-preference` e `@supports`, contêiner da seção, `entry 0% entry 40%`, verificação com
  movimento.

Menores incorporados: arquitetura M1 (interface própria), M2 (Signal Forms), M3 (valores fixos do exemplo), M4
(rodapé), M5 (âncoras locais), M7 (URL com mais de 10 anos), M9 (fonte da tela e "Contrato consumido"), M10 (testes
separados, CA-22 contra a API, 29/02 + 10 anos, `testMatch` do Firefox), M11 (gerador cedo), M12 (docs locais à
frente do SHA), M13 (só o que existe); UX: `--font-size-hero-fit`, sem número que sobe, base em
`--color-border-field`, `<caption>` e colunas da tabela, nome completo do "Ver em tabela", `aria-label`, textos do
`<details>`, `max` com hoje, casos do Detalhe (vencido, data fora do eixo, mais de 5 depósitos, título, Tesouro), IOF
e total do exemplo, "Você recebe", marca para `/`, `aria-label` da navegação, cabeçalho em 360 px, rodapé,
`text-transform` no rótulo, "Números das fases concluídas até", "± R$ 0,01" como texto, "Projeção honesta", ícone no
vazio e as linhas que faltavam na tabela de diferenças.

Nenhum achado ficou de fora.
