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
-  W5: o `rfPercent` tem duas casas fixas, e o CDI diário (`0.055131` % ao dia) sairia `0,06%`; decidir a precisão.
  **Fechada em 15/12/2026** (decisão 6 da spec da W5): duas casas em tudo da W5, acumulado e mês; a tela não mostra o
  CDI diário.
- Aceitos sem correção: o `rfDateOnly` valida o formato, não o calendário (a API só manda data válida); o aviso
  `install-scripts` do npm 11 no `npm ci` (não afeta o build; silenciar exige configurar `allowScripts`).

### W2 — Design system

Passos: rotas, pastas de feature e navegação da W1 renomeadas para a D-09 e a D-03 revistas; `DESIGN.md` vira tokens em
três níveis, só no modo escuro; fontes servidas pelo app; os 8 componentes da seção
10.1 do `DESIGN.md` em `shared/ui` com CDK (decisão de 27/11/2026: o Aria entra com o primeiro componente que o
usar, na W4. **Deixou de valer em 08/12/2026**: a escolha do investimento na W4 é um `<select>` nativo, e nenhum
componente da W4 usa o Aria); catálogo de movimento em CSS com `prefers-reduced-motion`; Storybook;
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
    `@media (hover: hover)`. **Corrigido em parte na W5 (15/12/2026 e 17/12/2026):** o hover do `rf-choice` está nela
    por inteiro, nas pílulas (`mode="pills"`, o que vale também para as pílulas do filtro da W4) e, desde 17/12/2026,
    nos cartões (`mode="cards"`). Na W9 (26/12/2026), também o `rf-button`. **Fechado em 28/12/2026** (rodada "Quatro acertos",
    abaixo): `rf-nav`, navegação pública, link do rodapé, cartão do investimento e botão do campo, com uma regra do Stylelint que impede a volta.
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

- [x] CA-01 a CA-05 e CA-14 a CA-17 cobertos por testes: T-126 a T-168 e os de P3 a P5, mapeados um a um na
  `VALIDACAO-W3.md`; 555 testes Vitest, cobertura de 80% por pasta respeitada
- [x] J-02 no Playwright, com `axe` sem violação: `e2e/jornadas/entender-um-investimento.spec.ts` no Chromium (pelo
  teclado) e no Firefox, com `axe` no Detalhe; `e2e/api/axe.spec.ts` sem violação nas telas e nos dois temas
- [x] RNF-05 medido com a API local: `npm run e2e:rnf05`, mediana de 304 ms com 50 depósitos (limite 2000 ms)

Evidência em `VALIDACAO-W3.md` (01/12/2026, APROVADA; verificação após as correções do QA em 03/12/2026, APROVADA) e
`QA-W3.md`. Também fechados na W3: R1 (fontes em `rem`), R2 (foco no `<h1>`), Firefox com as jornadas (RNF-02), a
metade dos números do CA-26, timeout com a mensagem de conexão e cobertura por pasta (W1). Os workflows novos
(`ci.yml` e `e2e-latest.yml`) só rodam no GitHub depois do push; `actionlint` 1.7.12 e `zizmor` 1.33.1 (modo offline) limpos nos dois em 03/12/2026, depois da
separação do CI em `rapido` e `completo` (D-16).

**QA exploratório da W3 (03/12/2026, `docs/QA-W3.md`), decisões do Matheus:**

- **Corrigidos:** QA-W3-04 (tabela de depósitos cortada com fonte em 200%: o `rf-table` vira cartões pelo espaço dele, por container query), QA-W3-01 (id que não é GUID é "não encontrado", sem chamar a API), a validação de calendário da `?data=` (parte do front do R-03), QA-W3-05 (régua de IR em cores forçadas), R-04 (erro do cartão do vencimento) e a guarda `hasValue()` do vencimento (mutação P9-a), com teste.
- **Aceitos, com o motivo:**
  - **QA-W3-02** (Baixa): um `%` solto ou percent-encoding inválido na query leva a `/`, com o aviso NG04018 no console. É o comportamento do Router do Angular com URL malformada (o `UrlSerializer` recusa a URL), sem perda de dados nem tela quebrada; um link cortado em `%` é raro e um serializador próprio seria código a manter por um caso que o navegador quase nunca gera. **Reaberto e corrigido em 21/12/2026 (QA-W5-B03):** o `TolerantUrlSerializer` mantém a rota pedida.
  - **QA-W3-03** (Baixa): valores de 10 a 11 dígitos (por exemplo R$ 9.999.999.999,99) quebram em três linhas o número dominante em 390 px e a legenda da barra em 1280 px, e com a fonte em 200% rolam na horizontal. São valores irreais para a carteira de uma pessoa (exigem as duas condições juntas: valor de 10 a 11 dígitos e, na rolagem, fonte em 200%); os valores de até sete dígitos não rolam em nenhuma largura.
  - **R-01**: o rótulo "hoje" envelhece com a página aberta na virada do dia (até trocar a data). Caso raro e sem efeito financeiro: os valores vêm da API na data pedida. Recalcular o "hoje" ao voltar o foco para a aba fica para quando houver uso real.
  - **R-02**: duplo clique em "Tentar de novo" dispara uma requisição a mais (a primeira é cancelada pelo `switchMap`). Sem efeito na tela.
  - **R-05**: (a) caminho com percent-encoding inválido não chega ao app no `serve-static`; em produção depende da hospedagem (fallback para o `index.html` ou 400/404 do servidor), a decidir na W6. **Fechado na W6 (22/12/2026):** o Nginx entrega o app com status 400, e a pessoa vê a "Página não encontrada"; (b) o `<input type="date">` mostra `mm/dd/aaaa` conforme o idioma do navegador, não do app (comportamento do navegador).
  - **R-06**: o esqueleto fica 15 s sem mensagem com a API lenta. Aprovado como risco pelo Matheus em 03/12/2026; a frase "está demorando mais que o normal" fica para depois, se a lentidão aparecer no uso.
  - **R-07**: a janela de retentativas (cerca de 2 s) é menor que o reinício de um contêiner da API; quem abre a tela nesse intervalo vê o erro e usa "Tentar de novo".
  - **R-08**: uma taxa com mais de 2 casas (dado de teste da API) aparece com 2 ("12,12% ao ano"). O front não calcula com a taxa; é só formato.
  - **R-09**: SEO 90 no Lighthouse por falta de `<meta name="description">`. Sem impacto na W3; **fica para a W6** (entrega e publicação). **Fechado na W6 (22/12/2026):** a frase de abertura da Apresentação, uma só para todas as rotas; SEO 100 no Lighthouse da Apresentação e da Início servidas pela imagem.
- **R-03** (mensagens de 400 da API com identificador em inglês, id da posição e datas ISO): a parte do front foi tratada (data impossível e id inválido nem chegam à API); a parte da API foi registrada na lacuna **L-07** da `ESPECIFICACAO.md`.

### W4 — Títulos e aportes

Passos: `/investimentos`, cadastro e edição com o primeiro depósito, `/depositos` e `/depositos/novo` com Signal Forms;
campo de dinheiro da UI-10; falha parcial no cadastro; exclusão com confirmação; erros da API nos formulários.

Pendência vinda da W3 (**resolvida na W4**): o botão "Registrar depósito" do Detalhe (`/investimentos/:id`) levava a
`/depositos/novo` sem dizer o investimento. Agora ele chega com o investimento já escolhido no formulário
(`/depositos/novo?investimento=<id>`; CA-19).

Pendência vinda da W3 (mensagem de erro; **resolvida na W4**): a `CONNECTION_ERROR_MESSAGE` (`core/http/api-error.ts`, "Não conseguimos carregar
seus investimentos. Seus dados continuam salvos.") vale hoje para qualquer chamada que não chega à API. Ela só serve às telas
de leitura da carteira. Nas telas de escrita (W4: cadastro, depósito, exclusão) e na de CDI e inflação (W5) a mensagem
precisa variar conforme a operação ("Não conseguimos salvar o depósito…", "Não conseguimos carregar o CDI e a
inflação…"), sem dizer que os dados continuam salvos quando a escrita pode não ter acontecido. Na W4, `ApiError.connection`
e `writeErrorMessage` (`core/http/write-error-message.ts`) dão um texto de sem resposta para cada operação de escrita
(D-06). A tela de CDI e inflação (W5) ainda precisa do texto dela. **Fechada na W5 (15/12/2026):** a tela tem os textos
de sem resposta por indicador, e um aviso só quando os dois falham (`DESIGN.md`, seção 8).

- [x] CA-06 a CA-13 e CA-18 a CA-20 cobertos por testes: mapeados um a um na `VALIDACAO-W4.md`; 704 testes Vitest
  (690 na verificação, mais 14 das correções do QA), cobertura por pasta acima de 80%
- [x] J-01 no Playwright, com `axe` sem violação: `e2e/jornadas/do-zero-ao-primeiro-investimento.spec.ts` (projeto
  `j01`, da lista vazia ao primeiro investimento com depósito) e `e2e/api/axe-escritas.spec.ts` nas telas de escrita

Evidência em `VALIDACAO-W4.md` (10/12/2026, APROVADA; as duas ressalvas, teste intermitente e capturas, resolvidas no
mesmo dia) e `QA-W4.md`. Reverificação depois das correções do QA (10/12/2026): reprovada só pela J-01, que dependia
da hora do dia. Com o teste corrigido, APROVADA: Vitest 704, `test:e2e` 289 mais o e2e do F5 (QA-W4-03), `e2e:api`
86, build sem aviso (inicial 101.433 B).

**QA exploratório da W4 (10/12/2026, `docs/QA-W4.md`, versão enxuta de 20 cenários):**

- **Corrigidos, com teste que falhou antes** (`e2e/qa-w4.spec.ts` e os specs das páginas):
  - QA-W4-01 (Alta): campo da taxa com largura 0 a 200%. A moldura do `rf-field` quebra em linhas.
  - QA-W4-02: foco caindo para o `<body>` na edição.
  - QA-W4-03 (Média por decisão do Matheus): na falha parcial a URL vira a do Detalhe do título salvo, então F5 e
    Voltar não oferecem mais o cadastro vazio.
  - QA-W4-04: diálogo de exclusão com nome longo. O texto quebra e o diálogo rola por dentro com fonte grande.
  - QA-W4-06: valores longos no cartão a 200%.
  - QA-W4-07: h1 com `--font-size-h1-fit`.
  - QA-W4-08: o erro da RN-06 aparece no campo de data que mudou.
- **Para depois:** QA-W4-05 e os riscos R-01 a R-10 estão em "Pendências herdadas da W4", logo abaixo (decisão do
  Matheus em 10/12/2026).

Pendências herdadas da W4 (decididas pelo Matheus em 08/12/2026, na aprovação da spec, e em 10/12/2026, no QA):

- **Mensagens de validação da API em português, sem nome de campo em inglês** (L-07 ampliada). Na W4 o front mostra as
  mensagens de 400 das escritas como a API manda ("Rate deve ser no máximo 500 para títulos indexados a Cdi.",
  "ApplicationDate deve estar entre a emissão e o vencimento do título.", "Título possui aportes e não pode ser
  removido."). A `renda-fixa-api` precisa de mensagens para a pessoa, como "A taxa pode ser no máximo 500% do CDI.", a
  tratar numa fase da API (D-01: fluxo da própria API, nunca a partir deste repositório). **Fechada na W7 (22/12/2026):** a
  F16 da API reescreveu as mensagens (RN-21).
- **QA-W4-05** (Baixa): valores a partir de 2^53 (16 dígitos ou mais) perdem dígitos na leitura do JSON. Um depósito
  de 9.999.999.999.999.999,99 aparece como R$ 10.000.000.000.000.000,00. O contrato manda `number`. A saída é a API
  ter um valor máximo (junto da L-07), ou o front ler decimais com mais precisão que o `number`.
- **Riscos do QA da W4** (`docs/QA-W4.md`, seção 4):
  - **R-01**: nenhum 409 saiu pela interface. O 409 só apareceu chamando a API direto, e os textos do 409 foram vistos
    com a resposta forçada.
  - **R-02**: sair de um formulário preenchido (Cancelar, Voltar) não avisa que os dados serão descartados.
  - **R-03**: sem idempotência. Quando o app diz "não tivemos resposta" e a API gravou, reenviar duplica. A chave de
    idempotência depende da API.
  - **R-04**: a mesma causa aparece com dois textos: o da API, em inglês, na falha parcial, e a frase do front, em
    português, no registro do depósito. Resolve-se com a L-07. **Fechado na W7 (22/12/2026):** os dois textos estão em
    português, sem nome de campo. A frase ainda difere: a da API diz o período, e a do front, qual limite a data passou.
  - **R-05**: possível leitura dupla do aviso que recebe o foco (inserção e foco com 1 ms de diferença). Não foi
    confirmada com leitor de tela, porque não havia NVDA.
  - **R-06**: o botão em "Carregando" não é anunciado no clique.
  - **R-07**: o filtro de Meus investimentos se perde no Voltar e no F5.
  - **R-08**: **o 429 real e o cabeçalho `Retry-After` não foram testados.** O cenário S29 ficou fora da versão
    enxuta e a stack com o limite padrão não foi subida. Só o texto do 429 foi visto, com a resposta forçada.
  - **R-09**: um GUID em maiúsculas em `?investimento=` é ignorado.
  - **R-10**: `?valor` aceita 5000 dígitos. A API recusa depois, com a mensagem no campo. **Fechado em 24/12/2026:** a tela
    não lê mais o valor da URL.

### W5 — Indexadores e gráficos

Passos: tela `/cdi-e-inflacao` com gráficos em SVG próprio e tabelas equivalentes; gráfico de projeção do Detalhe, com a
extensão da exceção de geometria da D-07 (decisão 1 da spec da W3, de 30/11/2026); decisão da lacuna L-05;
Apresentação (`/`) com seções por rolagem; Sobre o projeto com os números gerados no build.

- [x] CA-21 a CA-23 cobertos por testes: mapeados um a um na `VALIDACAO-W5.md` (T-263 a T-308); 1164 testes Vitest
  (1114 na verificação, mais 49 das correções do QA e 1 do ajuste da Sobre de 21/12/2026), cobertura por pasta acima de 80%; CA-22 e CA-23 também contra a
  API real (`e2e/api/cdi-e-inflacao.spec.ts`)
- [x] J-03 no Playwright, com `axe` sem violação: `e2e/jornadas/acompanhar-cdi-e-inflacao.spec.ts` (Chromium pelo
  teclado e Firefox) e `e2e/api/axe-w5.spec.ts` nas telas da fase
- [x] Os números da Sobre o projeto saem de um JSON gerado no build, com a data: `scripts/project-numbers.mjs` (pre-hooks
  e CI), lido pelo `PROJECT_NUMBERS` no chunk da rota; "Números das fases concluídas até dd/mm/aaaa."
- [x] Bundle inicial continua dentro do RNF-01: 102.920 B gzip (era 101.433 B; limite 250.000 B)

Evidência em `VALIDACAO-W5.md` (17/12/2026, APROVADA com ressalvas) e `QA-W5.md`. Reverificação depois das correções do
QA (21/12/2026): APROVADA com ressalvas. Vitest 1163, `test:scripts` 28, `test:e2e` 398, `e2e:api` 160, build sem
aviso, Lighthouse de acessibilidade 100 nas quatro telas. Ressalvas aceitas: o console mostra o 400 real da API nos
estados vazio e 400 da tela de CDI e inflação (encadear as leituras atrasaria todo caso com dados); o marcador do
gráfico de projeção mostra a data usada pela API, não "hoje" (D-07, como os cartões); `actionlint` e `zizmor` não
rodaram localmente nos workflows alterados (ficam para o CI e a W6); o TDD do P7 foi parcial (os testes foram julgados
suficientes nas revisões).

Nesta fase (15/12/2026 e 17/12/2026): o hover do `rf-choice` (pílula e cartões) passou a ficar dentro de `@media (hover:
hover)`. Vale também para as pílulas do filtro da W4 e resolve o `rf-choice` por inteiro no QA-W2-05 (ver W2); o
`rf-button` e o `rf-nav` seguem pendentes (o `rf-button` foi resolvido na W9).

**QA exploratório da W5 (21/12/2026, `docs/QA-W5.md`), decisões do Matheus:**

- **Corrigidos:** B01 a B10.
  - **B01** (Alta): os botões do aviso de 400 não estouram mais o cartão nem a largura da tela (entre 671 e 881 px e com a
    fonte em 200%).
  - **B02** (Média), com a decisão do Matheus: Tesouro já vencido fica sem asterisco e sem a nota "Vendendo antes do
    vencimento…" no gráfico e na tabela, como nos cartões (DESIGN §8: asterisco só no Tesouro antes do vencimento).
  - **B03** (Média): um `%` solto na URL abre a rota pedida, sem o aviso NG04018 (`TolerantUrlSerializer`).
  - **B04** a **B07** e **B09** a **B10** (Baixas): Ctrl+clique nas âncoras da Apresentação, `?periodo` junto com
    `?de`/`?ate` sem ler o período descartado, mensagem de 400 longa sem espaço e só com espaços, `aria-current` na
    página não encontrada e o servidor estático com `//`.
  - **B08** (Baixa): o gráfico mensal empilha o mês e o valor sobre a barra quando a barra ao lado ficaria estreita, com a
    barra mais perto do seu mês do que do seguinte.
- **Aceitos, com o motivo** (riscos K01 a K12 do QA):
  - **K01**: com os dois indicadores fora do ar, o alerta do CDI e o combinado chegam com 5,7 ms de diferença e um leitor
    de tela pode ler duas vezes. Não houve NVDA para confirmar.
  - **K02**: nenhum caso foi visto com leitor de tela real, por falta de NVDA (decisão 9); ficam a árvore de acessibilidade
    e o axe.
  - **K03**: as âncoras da Apresentação são locais e não mudam a URL nem o histórico: Voltar depois de "Como funciona" sai
    do app, e F5 no meio da página não restaura a rolagem. Nenhum dado se perde.
  - **K04**: Esc não fecha o formulário "Escolher datas"; ele se fecha pelo próprio botão.
  - **K05**: o valor digitado e não aplicado persiste ao fechar e reabrir o formulário de datas, e "Ver o período" o deixa
    aberto (comportamento já conhecido, o anúncio `polite` diz o período aplicado).
  - **K06**: a Sobre diz "Importação diária" (`ESPECIFICACAO.md`, linha 26) e a API importa a cada 6 horas (RN-12).
    Divergência de texto, sem efeito nos números.
  - **K07**: o nome completo do Matheus na Sobre só tem fonte no slug do GitHub, não nos docs. É o nome do próprio autor.
  - **K08**: o CDI do Compose do Matheus termina em 17/12/2026 e o da stack e2e em 21/12/2026; a frase de corte e os
    números dependem da importação do Banco Central, que não é do front.
  - **K09**: `Depósito no vencimento` não tem gráfico nem explicação, por desenho (sem ponto antes do vencimento).
  - **K10**: `Vence 2052`: o 400 do calendário é determinístico e "Tentar de novo" sempre falha nesse título; o texto cru
    do 400 é a L-07, já aceita. **Fechado na W7 (22/12/2026):** o cartão diz que o investimento vence depois do período que
    conseguimos calcular, sem o botão.
  - **K11**: a seção de destino de uma âncora recebe o foco por script, não por Tab, e fica sem anel (`outline: none`),
    como o `<main>`.
  - **K12**: alvos de 39 px nas pílulas e a barra de abas fixa (cerca de 16% da altura a 360x800) só com a fonte em 200%;
    o conteúdo segue utilizável.
  - O texto genérico do 400 forçado (B07) não combina com as ações do aviso ("Escolher outras datas"). Só acontece com
    resposta malformada, que a API não manda.
  - O servidor estático devolve 404 de texto para `/cdi%/x`, o que afeta só a verificação local (em produção depende da
    hospedagem, W6).
  - O "Pular para o conteúdo" ainda intercepta Ctrl+clique (o B04 é só das âncoras da Apresentação).
  - O formulário de datas continua aberto depois de "Ver o período" (já conhecido e aceito pelo roteiro do QA).

### W6 — Entrega

Passos: imagem Nginx com proxy para a API; `docker-compose.yml` com PostgreSQL, API e front; release no GHCR com smoke
e `latest` só depois dele (D-16); README com o projeto.

- [x] Um merge na `main` publica a imagem com a tag do SHA e move `latest` só depois do smoke: merge `c806b41`,
  [run 51167543372](https://github.com/matheuscardosolazzarini/renda-fixa-web/actions/runs/51167543372). Conferido em
  22/12/2026 com pull sem credencial: a `latest` e a tag `c806b41a5ac9794bd7ade6c61b668d38ecf15bb2` têm o mesmo digest,
  `sha256:c1b0e4007976ea849865b3b1f96b8c220a71e3426c5e77309e573a172028eb0e`
- [x] `docker compose up` sobe a stack completa e as três jornadas passam contra ela: `npm run smoke` com a imagem
  construída na máquina, J-01 a J-03 contra o `docker-compose.yml`
- [x] `actionlint` e `zizmor` limpos, actions por SHA, Dependabot configurado: as duas ferramentas rodam no CI

Evidência em `VALIDACAO-W6.md` (22/12/2026, APROVADA na reverificação; o critério do merge foi fechado depois):
1164 testes Vitest, 38 de scripts, `test:e2e` 399, `e2e:api` 160, seis smokes verdes em seis, bundle inicial de 102.918 B. A primeira
verificação reprovou: com a API parada e o endereço dela em cache, o Nginx segurava o pedido por 60 s. Corrigido com
`proxy_connect_timeout 3s` e teste. Uma das rodadas falhou porque o Banco Central não respondeu em 3 minutos (L-06): pode
acontecer na release, e "Re-run failed jobs" repete só o que falhou.

Pendência vinda da W5 (P2): o `npm run build` gera os números da Sobre o projeto a partir dos ROADMAPs dos dois
repositórios (`scripts/project-numbers.mjs`). O build da imagem (`docker build`) precisa dos `docs/` da API, lidos no
SHA do `e2e/compose.yml` (`RENDE_API_DOCS`), ou do `project-numbers.json` já gerado dentro do contexto do build; sem um
dos dois, o build da imagem falha. **Parte já fechada (P2, 15/12/2026):** o CI baixa os `docs/` da API no SHA do
`e2e/compose.yml` e o `scripts/project-numbers.mjs` roda nos pre-hooks. **Fechada na W6 (22/12/2026):** o
`project-numbers.json` entra pronto no contexto; sem ele, o `docker build` falha dizendo para rodar `npm run numbers`.

Pendências que a W6 deixa (22/12/2026):

- **Fechada (22/12/2026): pacote `renda-fixa-web` público no GHCR.** O pull da `latest` funciona sem login, e o
  `docker compose up` do README sobe a stack.
- **Fechada na W7: adotar a F16 da API**, logo em seguida (decisão 2 da spec): snapshot do contrato, `fields` do envelope no lugar dos prefixos de mensagem
  (`investment-field-errors.ts` e `deposit-field-errors.ts`), SHA novo nos dois Composes e o servidor falso do Banco
  Central no ponta a ponta (`Sgs:BaseUrl`, L-06), que substitui o reinício provisório da API (`scripts/index-import.mjs`). Até lá, depois que a F16 for publicada, o `e2e-latest.yml` falha em
  `taxa-acima-do-teto`, `exclusao` e `falha-parcial`, que comparam os textos antigos. O CI do PR, a release e o Compose não
  mudam, porque fixam a API pelo SHA da F15.

### W7 — Adoção da F16 da API

Escopo: a pendência "Adotar a F16 da API" da W6, com a API no SHA `d29710ba5109ecf4ce47625f04b774f020515a29`. A F16
(RN-21) reescreve as mensagens de erro, acrescenta `fields` ao envelope e lê o endereço do SGS de `Sgs:BaseUrl`.

Passos, nesta ordem: servidor falso do SGS, com cotações fixas, no ponta a ponta e no smoke, no lugar do reinício
provisório da API; SHA novo nos dois Composes, com snapshot e tipos; erros por campo lidos de `fields`, no lugar dos
prefixos de mensagem; cartão "No vencimento" sem pedir para escolher uma data (RA3 do QA da F16).

- [x] Nenhum teste do PR ou da release depende do Banco Central: `e2e:api`, `smoke` e `smoke -- --http` passam com o
  servidor falso e sem acesso a `api.bcb.gov.br`, e o reinício provisório (`scripts/index-import.mjs`) sai
- [x] O `docker compose up` de quem usa o app continua com o Banco Central real, sem o servidor falso
- [x] Os dois Composes usam a API no SHA `d29710b`, e o snapshot e os tipos são os dessa imagem
- [x] O erro 400 de formulário vai para os campos de `fields`, inclusive os da RN-06, e nenhum código do front
  decide pelo texto da mensagem da API. Exceção (decisão 4 da spec): na RN-06 sem nenhuma data alterada pela pessoa, a
  mensagem vai para o aviso do topo
- [x] O cartão "No vencimento" não pede para escolher uma data em nenhum erro da API
- [x] As jornadas J-01 a J-03 e os testes de escrita passam contra a API nova, com as mensagens da RN-21

Evidência em `VALIDACAO-W7.md` (23/12/2026, APROVADA, com reverificação depois do QA) e `QA-W7.md` (nove bugs corrigidos):
1229 testes Vitest, 70 de scripts, `test:e2e` 399, `e2e:api` 163, os dois smokes verdes, bundle inicial de 102.973 B. O
primeiro critério foi provado na máquina; no runner do GitHub, a prova é o CI do PR e a release.

Pendências que a W7 deixa (23/12/2026, achadas na revisão da spec e no QA; quase todas já existiam antes da fase):

- **Dica e erro que se contradizem na data do depósito:** num investimento emitido antes de 2020, a dica diz "Entre
  <emissão> e <vencimento>", e a API recusa datas antes de 2020.
- **Enter dentro do campo recusado:** quem usa leitor de tela e envia com Enter no próprio campo que a API recusa pode não
  ouvir o erro, porque o foco já está nele. Suspeita sem prova, por falta de leitor de tela.
- **RN-06 no topo até recarregar:** quando um depósito entra por outra aba, quem muda só o nome lê que as datas não podem
  mudar, e o aviso volta a cada envio até o F5. Aceito: é a decisão 4 da spec, e exige duas abas.
- **Investimento excluído continua na lista do depósito:** depois do "Este investimento não existe mais", a lista não é
  relida, porque isso apagaria o que a pessoa digitou (UI-11). Aceito: escolhê-lo de novo mostra o mesmo aviso.
- **Palavras que quebram no meio em 360 px com a fonte em 200%:** no texto novo do cartão "No vencimento" e na barra de
  baixo. Aceito: nada é cortado e não há rolagem horizontal.
- **Taxa com 7 casas:** a validação local diz "Digite a taxa, como 110 ou 6,5." e não cita o limite de 6 casas.
- **"De novo" repetido na falha parcial com erro 500:** é a soma dos dois textos previstos no `DESIGN.md` §8.
- **Título da aba na tela "Investimento salvo":** continua "Cadastrar investimento — Rende".
- **"Venceu em" com data futura:** no Detalhe, com uma data de cálculo depois do vencimento, o cabeçalho usa o passado.
- **Limite do período na API:** ela calcula até 02/01/2051, pelo menos, e a mensagem diz 31/12/2050. É do contrato (D-01):
  tratar na API.
- **`npm audit`:** 20 alertas (18 na W6, sem mudança no lock), nenhum em dependência de produção. Tratar com os PRs do
  Dependabot.

### Rodada de segurança — Adoção da F17 da API (23/12/2026)

Rodada curta, sem spec de fase: as quatro pendências do front na seção F17 do ROADMAP da API.

- [x] O Nginx só atende `localhost`, `127.0.0.1` e `[::1]`, em qualquer porta (`RENDE_ALLOWED_HOSTS`, D-15). Os outros
  nomes recebem 421, sem o app nem a API, e a lista vazia impede o contêiner de subir (T-337, T-340, T-341)
- [x] Um endereço malformado (`/cdi%`) recebe um 302 com `Location` relativo e mostra a "Página não encontrada"; com um
  nome recusado, termina no 421 depois de um redirecionamento só (T-315, T-337)
- [x] Os dois Composes usam a API no SHA `36a1f78`, e o snapshot e os tipos trazem o 429 das nove leituras
- [x] No cadastro, o depósito recusado com 400 sem campo (a carteira cheia) não pede para registrar de novo; o 400 com
  campo continua como estava (T-338, T-210, T-240, L-08)
- [x] O gráfico do Detalhe recusado pelo limite de leituras diz para esperar um minuto (T-339)

Evidência: 1232 testes Vitest, 73 de scripts, `test:e2e` 399, `e2e:api` 165, smoke completo verde (50 da imagem, 13 das jornadas e 3
com a API parada), bundle inicial de 103.580 B, acessibilidade 100 no Lighthouse nas duas telas. Na primeira passada do
`e2e:api`, com a máquina ocupada, `tabela-fonte-grande` não viu o gráfico em 5 s; repetido duas vezes sem outra carga,
passou inteiro. O limite de leituras não explica a falha: o pico medido foi de cerca de 530 por minuto, contra 1200.

Pendência: um código de erro no envelope da API (L-08), pelo fluxo dela.

### Rodada de segurança — Front (24/12/2026)

Rodada curta, sem spec de fase. As decisões estão na D-15.

- [x] Toda resposta do Nginx leva os quatro cabeçalhos de segurança: 200, 302, 400, 403, 404, 421, 502 ou 504, arquivos e
  API (T-342)
- [x] `/api` e `/health` respondem 403 a pedidos que o navegador marca como de outro site (T-343)
- [x] O valor e a data do depósito saíram da URL; o preenchimento depois da falha parcial continua, e um valor ou uma data
  inválidos viram campo vazio (T-344, T-210, T-227, T-228)
- [x] O `scripts/serve-static.mjs` só atende `localhost`, `127.0.0.1` e `[::1]` (T-345)

Evidência: cada item teve um teste que falhou antes do código. Vitest com 1.267 testes (99% das instruções e 96,95% dos
desvios), 90 testes dos scripts, 399 no navegador sem API, 166 contra a API e o smoke da imagem com 95 (79 da imagem, 13
das jornadas e 3 com a API parada), todos verdes. O smoke confere os cabeçalhos em cada tipo de resposta e o 403. Bundle
inicial em 103.578 B. A tela do depósito, conferida em 1280 e 390 px, teve 100 no Lighthouse e nenhum erro no console. Na
primeira passada contra a API, o T-344 falhou por um seletor do próprio teste; com ele corrigido, o conjunto rodou inteiro de
novo.

Pendência (vai para a W8): a `Content-Security-Policy` completa (origem de scripts, estilos, fontes e conexões). O build embute o CSS
crítico no `index.html` e aplica o resto por um `<script>` embutido, então a política precisa de um ajuste no build ou
de hashes, com teste em todas as telas.

### W8 — Login

Escopo: entrar, criar conta e sair, com a sessão no navegador, o `renda-fixa-auth` nas stacks e a `Content-Security-Policy`
completa. API no SHA `6236c39b627e8d74e5c734925675c68429af0536` (F18) e auth no SHA
`3764ab4adb2431aeadfa6afaa70ede52a4a607da`. Fora: login com Google, recuperação de senha, confirmação de e-mail, exclusão de
conta e AWS. Spec em `SPEC-W8-EXECUCAO.md`, aprovada pelo Matheus em 25/12/2026, com as dez decisões dele.

Passos: contratos da API e do auth; Nginx e Composes com o login; sessão (`core/session`); rotas protegidas e limpeza por conta;
telas de entrar e de criar conta; "Conta", sair e o formulário interrompido; ponta a ponta com duas contas; CSP; smoke e job
semanal; README e documentos.

- [x] A pessoa cria conta, entra, recarrega e sai, contra a stack real, no Chromium e no Firefox
- [x] Uma tela protegida pedida sem sessão abre depois de entrar, com a mesma consulta. O endereço de volta só aceita caminho
  interno do app, provado por uma tabela de casos
- [x] O token de acesso só existe em memória e só vai, na mesma origem, às operações que o contrato da API marca com `Bearer`.
  `localStorage`, `sessionStorage` e `IndexedDB` ficam vazios
- [x] Ao abrir ou recarregar com sessão, a tela de entrada não aparece em nenhum quadro
- [x] Só há uma renovação por vez, entre pedidos e entre abas. Um segundo 409 não derruba a sessão, uma renovação sem resposta
  não se repete sozinha, e só o 401 dela encerra a sessão
- [x] O 401 da API renova uma vez e repete o pedido, inclusive escrita. O 503 mostra que o login está fora do ar e mantém a
  sessão. O 429 na saída não mostra a pessoa como fora
- [x] Sair, trocar de conta ou perder a sessão tira da memória, em todas as abas, o que é da conta anterior. Uma resposta
  atrasada dela não aparece na conta nova. Provado com duas contas
- [x] A sessão que termina com um formulário preenchido não perde em silêncio o que foi digitado, e um envio sem resposta não vira
  convite para salvar duas vezes (decisão 3 da spec)
- [x] As duas telas têm o formulário com os atributos padrão que um gerenciador de senhas procura, aceitam colar, mostram a senha
  a pedido e põem cada erro do servidor no campo certo, com 100 de acessibilidade no Lighthouse e sem violação do `axe`.
  Oferecer guardar e preencher é do navegador e fica fora do critério (texto ajustado pelo Matheus em 26/12/2026)
- [x] `/api/auth/` chega ao auth e o resto de `/api/` à API. Pedidos de outro site são recusados. Só o Nginx tem porta publicada
- [x] O limite por IP vale para o IP real no auth e na API, e um `X-Forwarded-For` forjado não o contorna
- [x] Os dois Composes sobem com auth, banco e migração próprios, pelos SHAs acima; smoke, `e2e:api` e `e2e-latest` verdes com
  o login
- [x] A `Content-Security-Policy` completa vale em toda resposta, sem `unsafe-inline`, e nenhuma tela a viola, com e sem dados, no
  Chromium e no Firefox
- [x] O cookie de sessão funciona em `http://localhost`, `127.0.0.1` e `[::1]` no Chrome, no Edge e no Firefox, e o que não
  funcionar está registrado
- [x] O README diz como atualizar uma stack que já tem investimentos, e o procedimento foi repetido do zero, com a volta à versão
  anterior e a restauração da cópia

Evidência (26/12/2026, terceira verificação independente em `VALIDACAO-W8.md`: **aprovada**, com uma ressalva resolvida pela
decisão 14 da spec): 1816 testes Vitest (eram 1267), 208 de scripts (eram 90), `test:e2e` 435 (eram 399), `e2e:api` 221 (eram 166), smoke 162 (eram 95), smoke
`--http` 148, bundle inicial de 113.041 B (eram 103.579) e 100 de acessibilidade no Lighthouse nas telas da fase. O limite por
IP da API e o cookie em `[::1]`, no Chrome e no Edge foram provados na primeira verificação, e o Nginx e os Composes não
mudaram depois. O `e2e-latest` passou pelo equivalente local; o workflow só roda no GitHub depois do push.

**Os dois últimos critérios foram fechados por decisão do Matheus, em 26/12/2026** (decisões 14 e 15 da spec):

- **Gerenciador de senhas:** o critério passa a cobrir só o que está no nosso controle, provado pelo T-393. O comportamento de um
  gerenciador real não foi provado.
- **Formulário interrompido:** os casos raros de prazo vencido sem aviso, descritos abaixo, são risco aceito.

Pendência que a W8 deixa, de baixa prioridade: conferir o preenchimento automático da tela de entrada depois de "Sair", sem
recarregar a página. No teste manual do Matheus, numa stack `rende-dev`, o navegador não preencheu os campos, e ele não verificou se
a senha tinha sido salva.

**QA exploratório da W8 (26/12/2026, `docs/QA-W8.md`): sem bugs bloqueantes.** O roteiro passou pelos revisores de segurança e
de interface, no lugar da aprovação do Matheus, como ele autorizou.

- **Corrigidos, com teste antes:** QA-W8-01 (o aviso "Você já entrou em outra aba." ficava depois de a outra sair), QA-W8-02 (o
  rascunho do depósito voltava depois de "Sair", na mesma conta; agora recarregar também o perde), QA-W8-03 (a região do leitor
  de tela guardava o aviso da sessão anterior), QA-W8-04 (o prazo do formulário vencia sem aviso com a aba parada) e QA-W8-05 (a
  área principal vazia até a tela de entrada chegar).
- **Aceitos, com o motivo:**
  - **Primeiro instante com rede muito lenta** (resto do QA-W8-05): a própria espera vem num pedaço à parte, e até ele chegar a
    área fica vazia. No bundle inicial, passaria do teto de 10 KB da fase. O mesmo vale com sessão: a 3 s por pedido, Início e Depósitos
    ficaram vazios por cerca de 6 s, em parte pela espera e em parte pelo pedaço da própria tela (O2 da `VALIDACAO-W8.md`).
  - **Prazo do formulário vencido sem aviso, em três casos raros** (resto do QA-W8-04; risco aceito pelo Matheus em 26/12/2026,
    inclusive o clique perdido): com o computador dormindo mais de 30 minutos, quem já tinha e-mail e senha preenchidos e só
    aperta Enter, ou quem entra por outra aba, encontra o formulário em branco sem ler o motivo. O terceiro caso é o clique instantâneo em "Entrar"; no clique comum o aviso aparece, mas o
    texto mais curto sobe o botão 48 px (96 px no celular) e esse primeiro clique se perde (O1 da `VALIDACAO-W8.md`).
    Nada vaza.
  - **Saída presa na rede e recarga logo em seguida:** a página nova pode mostrar a Início até a próxima renovação. Exige uma
    ordem de rede forçada pelo teste, e só a própria pessoa vê os dados dela.
  - **503 da API numa escrita:** aparece a mensagem da API, sem "Nada foi salvo". É o que a spec pede.
  - **Conta de demonstração:** é pública, começa vazia, e 5 senhas erradas de qualquer pessoa a bloqueiam por alguns minutos. O
    README diz as duas primeiras coisas; o bloqueio é regra do serviço de login.
  - **Cores forçadas:** a dica e o erro da senha ficam com a mesma cor; o texto diz o erro (mesmo motivo do R4 da W2).
  - **Sem rede, tocar numa tela ainda não visitada não avisa nada:** anterior à W8. Fica como pendência.
- **Sem prova, e não seguram a fase:** leitor de tela real, celular e o "Voltar" com a página guardada pelo navegador (itens M2, M3
  e M5 do `QA-W8.md` e do roteiro).

### W9 — Menu "Conta" e esconder valores

Escopo: o desenho novo do botão e do painel "Conta", só visual e movimento, e o interruptor "Esconder valores", que troca os valores
em reais por "••••" nas telas com dinheiro da pessoa. Só front: a API e o login não mudam. Spec em `SPEC-W9-EXECUCAO.md`,
aprovada pelo Matheus em 26/12/2026.

Passos: variante do `rf-button` e hover sem prender no toque; painel e cabeçalho; preferência no navegador; componentes do valor e
interruptor; telas; interruptor no painel; ponta a ponta e documentos.

- [x] O botão mostra a inicial do e-mail, "Conta" e a seta, com o nome acessível "Conta". O painel mostra "Você entrou como", o e-mail
  inteiro e "Sair", sem corte nem rolagem de lado em 320 px e com a fonte em 200%
- [x] "Sair" tem contraste AA em repouso, hover, foco, pressionado e carregando, e nenhum hover fica preso no toque
- [x] Com movimento reduzido, nada se move aos poucos: a cor, a seta e o interruptor trocam na hora
- [x] Abrir, fechar, foco, carregamento e aviso de saída não confirmada funcionam como na W8, provado pelos mesmos testes
- [x] Com "Esconder valores" ligado, nenhum valor em reais da carteira aparece nas quatro telas com dinheiro: cartões, listas,
  tabelas, gráficos, textos e avisos
- [x] O valor escondido não está em `aria-label`, texto só para leitor de tela, anúncio, título da aba, atributo do DOM nem na
  animação do número, e o leitor de tela recebe "valor escondido". A geometria dos gráficos, sozinha, não permite recalculá-lo
- [x] Esconder vale em todas as abas, ao recarregar e depois de sair, e nenhum valor aparece nem por um instante, provado por um
  observador do DOM ligado antes do app. Mostrar numa aba não mostra nas outras (decisão 4 da spec)
- [x] O interruptor funciona por mouse, toque e teclado, age na hora e não fecha o painel, e as telas com valores escondidos dizem como
  mostrá-los (decisão 8 da spec)
- [x] O navegador guarda só a preferência, numa chave de valor fixo, sem dado da conta nem da carteira. Se ele a recusar, o
  app funciona e o painel avisa
- [x] Percentuais, taxas, datas, barras e linhas continuam visíveis, assim como o que a pessoa digita e os exemplos da Apresentação
- [x] Um teste impede que uma tela nova mostre reais por fora dos componentes que sabem escondê-los
- [x] 100 de acessibilidade no Lighthouse e nenhuma violação do `axe`, com o painel aberto e com os valores escondidos

Evidência (27/12/2026, verificação independente em `VALIDACAO-W9.md`: **aprovada**): 1938 testes Vitest (eram 1816), 217 de scripts (eram 208),
`test:e2e` 504 (eram 435), `e2e:api` 239 (eram 221), smoke 162 e smoke `--http` 148, 32 pares de contraste, bundle inicial de 114.095 B (teto da fase
115.089). O QA exploratório (`QA-W9.md`) não achou bugs. Falta o CI remoto, que só roda depois do commit. Sem prova: leitor de tela de verdade,
tema de contraste do Windows e "Voltar" com a página guardada no Firefox.

Pendência achada na W9, anterior a ela (W4), **resolvida em 28/12/2026** (rodada "Correção — Escrita gravada", abaixo): se a API grava e a
tela seguinte não abre, o cadastro, a edição, a exclusão e o registro de depósito mostravam um erro de escrita, e a pessoa podia registrar o
depósito duas vezes.

Pendência achada na W9, anterior a ela (W5), **resolvida em 28/12/2026** (rodada "Correção — Pulo das fontes", abaixo): na Apresentação, a troca
de fontes deslocava o texto no carregamento quando a máquina ou a rede estava lenta. Em 390 px, a página é desenhada com a fonte reserva; quando a do app chega, o título ganha uma linha e o que vem abaixo desce 48 px. O
T-300 a pega de vez em quando: o limite é 0,01 e ele mediu 0,0257 nas 2 execuções em contêiner Linux com 2 CPUs ocupadas (2 falhas em 2;
amostra pequena). Atrasando só as fontes em 700 ms, o deslocamento somou 0,076. O teste ficou como está.

### Correção — Escrita gravada (28/12/2026)

Rodada curta, sem fase. Spec em `SPEC-CORRECAO-ESCRITA-GRAVADA.md`. Só front: a API e o login não mudam.

- [x] Reproduzido no navegador, contra a API, antes da correção: 2 `POST` e 2 depósitos; 2 `POST` e 2 investimentos
- [x] Depois de a API confirmar, nenhuma falha de navegação vira erro de escrita, nos cinco fluxos (CA-54, UI-21)
- [x] A tela seguinte que não abre é carregada por inteiro, uma vez, com a confirmação de sempre
- [x] Se nem isso funciona, a tela diz o que foi salvo e traz o link do destino, sem formulário (`DESIGN.md`, seção 8)
- [x] Revisões de UX e de segurança sem bloqueante; os achados importantes foram corrigidos, com teste

Evidência: 1997 testes Vitest (eram 1938), 217 de scripts, `test:e2e` 504, `e2e:api` 251 (eram 239), bundle inicial de 114.532 B, 100 de
acessibilidade no Lighthouse. Os 12 testes novos de ponta a ponta passaram 240 de 240 (20 vezes cada, 2 workers, 8 processos ocupando as 8
threads da máquina, sem retry). A primeira bateria teve 48 falhas em 220, todas por tempo: a interceptação
de rede desligava o cache, cada recarga baixava o app inteiro, e um dos testes abria quatro documentos. Os testes mudaram; os prazos, não.
CI #79 verde no PR #27.

Ficou em aberto e foi **resolvido em 28/12/2026** (rodada "Quatro acertos", abaixo): enquanto o navegador ainda buscava o pedaço da tela seguinte, um F5
reabria o formulário vazio.

### Otimização do CI (28/12/2026)

Rodada curta, sem fase. Spec, medições e lista dos testes lentos em `SPEC-OTIMIZACAO-CI.md`. Não muda o código do app nem os testes.

- [x] Os testes pesados rodam em cinco jobs paralelos, junto com o `rapido`; "Build e testes" confere o resultado deles
- [x] Resultado `failure`, `cancelled` ou `skipped` reprova o check exigido, com teste; o check pulado no push de branch tem outro nome
- [x] Na `main`, o CI roda uma vez só, chamado pelo `release.yml`
- [x] Mesmos testes: `test:e2e` 504, `e2e:api` 251 e smoke `--http` 148, sem faltar nem repetir
- [x] PR em até 8 minutos, medido no GitHub: 4min34 (PR #28, CI #82)
- [x] Release em até 12 minutos: a #12 levou 7min02 (antes: 18min31). A #11 tinha levado 15min42, com o checkout de um job travado por 9min08 no GitHub

### Correção — Pulo das fontes (28/12/2026)

Rodada curta, sem fase. Spec, medições por tela e limites em `SPEC-CORRECAO-PULO-DAS-FONTES.md`. Textos, tamanhos e fontes finais não mudam.

- [x] Reproduzido antes da correção: a T-300 falhou com 0,0257 em contêiner Linux e, com as fontes seguradas, a troca deslocou 0,0762 em 390 px
- [x] Reservas com a medida das fontes do app (Arial, Liberation Sans, Roboto e as de largura fixa), calculadas dos arquivos por script (`DESIGN.md`, seção 5)
- [x] Na Apresentação, 0,0762 passou a 0,0000 em 390 px; nas cinco telas testadas, o maior deslocamento caiu de 0,0896 para 0,0015 (limite 0,01)
- [x] No Firefox, que não usava as reservas sozinho, os 104 px que a Apresentação descia em 390 px viraram zero
- [x] Tela final idêntica à de antes; nenhuma fonte pedida duas vezes; CSP e dependências iguais

Evidência: 2000 testes Vitest (eram 1997), 250 de scripts (eram 246), `test:e2e` 523 (eram 504), `e2e:api` 251, bundle inicial de 115.057 B e 100 de
acessibilidade no Lighthouse. Os testes novos e a T-300, 20 vezes cada com a CPU ocupada: 400 de 400 em contêiner Linux e 399 de 400 no Windows, onde
o próprio Firefox caiu uma vez, com a máquina quase sem memória livre (repetido, 20 de 20). CI #84 verde no PR #29 depois de repetir todos os jobs; na primeira tentativa, a instalação
dos navegadores travou por 22min56 e o job de carteira foi cancelado pelo limite de tempo.

Em aberto: Safari e Android de verdade não foram testados. O achado desta rodada, a linha de dados do Detalhe em 390 px que deslocava 0,0162, foi
**resolvido em 28/12/2026** na rodada seguinte, com dois limites aceitos.

### Quatro acertos (28/12/2026)

Rodada curta, sem fase. Spec, medições e decisão do Matheus em `SPEC-ACERTOS-FRONT.md`.

- [x] F5 ou "Voltar" depois de gravar não reabre o formulário vazio: o endereço já é o do destino assim que a API confirma, com um envio só
- [x] Nenhum `:hover` fica preso no toque, e o Stylelint reprova um novo fora de `@media (hover: hover)`
- [x] No Detalhe, a chegada dos dados não empurra o que vem abaixo em 360, 390 e 1280 px, vindo das listas com qualquer nome e por link direto com nome curto
- [x] O nome emprestado da lista fica só em memória, é da conta que a carregou e some com a edição e a exclusão
- [x] A instalação dos navegadores no CI tem 3 minutos por tentativa, até 3, com um script só nos três workflows
- [ ] Os três workflows verdes no GitHub com o script novo

Evidência (29/12/2026): 2024 testes Vitest (eram 2000), 276 de scripts (eram 250), `test:e2e` 548 (eram 523), `e2e:api` 267 (eram 251), 194 da carteira e 73 de
contas, e bundle inicial de 115.069 B. Format, lint, estilos, tipos e contrato sem erro. Os testes novos dos itens 1 e 3, 20 vezes cada com 2 workers: 620 de 620 (320
com a API e 300 do T-491). A suíte final achou três testes desatualizados, corrigidos sem mudar o app: o T-379 não conhecia o `PREVIOUS_ENTRY_PATH`, e o T-473 e o
T-474 simulavam a recusa do histórico no `Location.go`, que a navegação com `replaceUrl` não usa mais. Depois disso, só eles e os de scripts foram repetidos.

Limites aceitos pelo Matheus no Detalhe:

- Por F5 ou link direto, um nome de duas linhas ou mais ainda empurra (39 px o de duas linhas).
- LCI ou LCA com taxa longa e muitos depósitos ainda empurra 24 px no celular.

### Próximos passos, fora da W9

Dependem de mudança no `renda-fixa-auth`, pelo fluxo dele (D-01). Nenhum tem data.

- **Trocar senha**
- **Sair de todos os aparelhos**
- **Excluir conta**, que também precisa apagar a carteira na API
- **Login com Google**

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
