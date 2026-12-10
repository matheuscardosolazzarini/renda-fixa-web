# Spec de execução — W4 Títulos e aportes

Status: aprovada

Revisada pelo `revisor-arquitetura` e pelo `revisor-ux` e aprovada pelo Matheus em 08/12/2026, com as 8 decisões como
recomendado (seção "Decisões para o Matheus"). Os achados incorporados estão em "Revisão da spec", no fim. Na decisão
8, as mensagens da API ficam como estão nesta fase; a correção na API está nas pendências herdadas da W4 do
`ROADMAP.md`.

## Contexto

A W3 pôs dados na tela pela primeira vez (Início e Detalhe), com o `PortfolioStore`, a data na URL, o retry de rede e
a rota desconhecida. As rotas de escrita da W2 continuam só com o `<h1>`: `/investimentos`, `/investimentos/novo`,
`/investimentos/:id/editar`, `/depositos` e `/depositos/novo`. A W4 é a fase das telas de escrita: lista de
investimentos com filtros, cadastro com o primeiro depósito, edição, exclusão com confirmação, lista e registro de
depósitos, o campo de dinheiro da UI-10 e os erros da API nos formulários.

Fontes: `ROADMAP.md` (W4 e as duas pendências vindas da W3), `ARQUITETURA.md` (D-03, D-04, D-05, D-06, D-07, D-08,
D-09, D-10, D-11, D-13), `ESPECIFICACAO.md` (Meus investimentos, Cadastrar investimento, Depósitos, J-01, CA-06 a CA-13,
CA-18 a CA-20, CA-24 a CA-26, UI-01 a UI-11, L-02, L-07), `DESIGN.md` (seções 4, 7, 8, 10, 11 e 12), a
`ESPECIFICACAO.md` da API (RN-05, RN-06, RN-19, limite de escritas) e os artboards `Investimentos`,
`CelularInvestimentos`, `Depositos`, `NovoInvestimento` e `RegistrarDeposito` do canvas.

Estado conferido em 08/12/2026:

- Branch `w4-titulos-e-aportes`, no mesmo commit de `origin/main` (0a6572c). Alterações de preparação da fase:
  `.claude/`, `AGENTS.md`, `.gitignore` e `e2e/compose.yml` (`RateLimiting__WritesPerMinute: '1000'`).
- W3 com todos os critérios marcados (`VALIDACAO-W3.md` aprovada; correções do QA verificadas em 03/12/2026).
- Linha de base medida na etapa 0: lint, Stylelint, testes e build verdes; **555 testes Vitest**; bundle inicial
  **96.863 B** comprimido (limite de 250.000 B).
- A API local está no merge da F14 (`f79aaa58c3c2e2dd00a2cc90b4810627b2d18d36`, PR #23). As imagens
  `renda-fixa-api:f79aaa5…` e `renda-fixa-api:f79aaa5…-migrator` existem no GHCR (conferido com `docker manifest
  inspect`). O snapshot do OpenAPI ainda é o da F13, e o `e2e/compose.yml` fixa a API no SHA `4dcd63ac…`.
- Pontos do contrato que moldam esta spec (lidos no código da API):
  - `POST /api/assets` (201), `PUT /api/assets/{id}` (200), `DELETE /api/assets/{id}` (204 sem corpo) e
    `POST /api/positions` (201). `UpdateAssetRequest` não tem `assetType` nem `indexType` (CA-10).
  - `PositionResponse` traz só `id`, `assetId`, `investedAmount` e `applicationDate` (L-02).
  - **F14:** 409 em `POST /api/positions`, `PUT` e `DELETE /api/assets/{id}` quando duas escritas disputam o mesmo
    título (RN-06 sob concorrência), com a mensagem "O título foi alterado por outra requisição. Consulte-o de novo e
    repita a operação."; 429 em toda escrita acima do limite por IP (padrão 30 por minuto), com `Retry-After` e a
    mensagem "Limite de 30 escritas por minuto atingido. Tente novamente em instantes."; 400 da RN-19 (teto da taxa:
    `PreFixed` e `Ipca` até 100, `Cdi` até 500), com a mensagem "Rate deve ser no máximo 500 para títulos indexados a
    Cdi.".
  - As mensagens de 400 de domínio das escritas citam o campo em inglês: "Rate deve ser maior que zero.",
    "MaturityDate deve ser posterior a IssueDate.", "ApplicationDate deve estar entre a emissão e o vencimento do
    título.", "Não é possível alterar IssueDate ou MaturityDate de um título com aportes.", "Data de aporte … fora do
    período coberto pelo calendário …", "Título possui aportes e não pode ser removido.". As do model binding são "O
    valor do campo '<campo>' é inválido." e "O campo '<campo>' é obrigatório.", várias juntas por espaço. O 404 das
    escritas é "Título com id <GUID> não encontrado.". Ampliação da L-07 (decisão 8).
  - `rate` aceita até 6 casas; `investedAmount`, até 2. Nome e emissor: não vazios nem só espaços, até 120 caracteres.
  - Os decimais podem ir como string JSON: a API usa os padrões Web do ASP.NET Core, que leem número de string.
    Conferido em 08/12/2026 com `"rate":"110.5"` (201). O `schema.ts` tipa esses campos como `number`; o tipo do corpo
    da requisição na feature troca só esses campos por `string` (UI-10), com comentário que aponta para esta linha.

## Fora de escopo

- Resgate, edição e exclusão de depósito (a API não tem).
- Filtro por investimento na lista de depósitos e coluna "Imposto de Renda hoje" do artboard `Depositos`: não estão
  na `ESPECIFICACAO.md`, e a alíquota não vem em `GET /api/positions` (L-02). Decisão 5.
- "faltam N meses" na coluna de vencimento do artboard `Investimentos`: seria conta de data (decisão 2 da W3).
- Total em R$ no cabeçalho de Depósitos ("R$ 48.200,00 colocados ao todo") e "Já depositado" no painel do registro:
  seria soma no front (D-07). Decisão 5.
- Teto da taxa (RN-19) validado no front: o 400 da API aparece no campo da taxa (decisão do Matheus de 08/12/2026).
- Combobox com busca por nome (Angular Aria): decisão 1.
- Pílula "Saca quando quiser" do `CelularInvestimentos`: liquidez, que a API não tem (`DESIGN.md` §11).
- CDI e inflação, gráficos e "Sobre o projeto" (W5). `meta description` (R-09, W6).
- Qualquer alteração em `../renda-fixa-api` (D-01).

## Decisões citadas

D-01; D-03 (serviços de escrita e modelos em `features/<x>/data`; o que as duas features usam, em `core`; o diálogo, a
caixa de marcar e os parsers em `shared`); D-04 (o `PortfolioStore` agora também serve a Meus investimentos; recursos
de leitura no `providers` da página; escrita com `HttpClient` no serviço da feature; `reload()` depois de gravar); D-05
(snapshot e tipos da F14); D-06 (envelope, `ApiError`, 400 junto do formulário); D-07 (nenhuma conta de dinheiro;
comparação de datas pela string ISO); D-08 (Signal Forms; validação no front só espelha a API); D-09 (rotas e
`?data=` só como data de referência); D-10 (componentes novos em `shared/ui`; CDK para o diálogo); D-11; D-13 (Vitest,
Playwright contra a API com `axe`, SHA fixo da API no PR); D-14; D-16; D-17.

## Dependências npm autorizadas

Nenhuma. Signal Forms vem de `@angular/forms` 22.2.6 e o diálogo de `@angular/cdk` 22.2.6, os dois já instalados.

## Regras de tela que valem para todos os formulários

**Envio único (UI-11).** Enquanto a requisição está em andamento, o botão de envio fica em `loading` (`rf-button`:
`aria-disabled`, clique barrado na captura, rótulo mantido e "Carregando" para o leitor de tela), e o método de envio
da página também ignora uma segunda chamada (`saving()` verdadeiro). O Enter num campo cai no mesmo bloqueio, porque o
envio implícito do formulário dispara o clique no botão. Os campos continuam editáveis. Todo `<form>` tem `novalidate`:
as mensagens são as do front, nunca os balões do navegador.

**Nada do que foi digitado se perde** em nenhum erro: o formulário só sai da tela no sucesso (ou na falha parcial do
cadastro, que tem tela própria). Na caixa do primeiro depósito, desmarcar esconde valor e data sem apagá-los; o envio
ignora o depósito com a caixa desmarcada.

**Mensagens de erro de escrita** (UI-11). `writeErrorMessage(error, operation)` em `core/http` só monta o texto, por
status do `ApiError`; quem decide se vai para o campo ou para o topo é a tabela de campos da feature (abaixo).

| Caso | Formulários (cadastrar, editar, registrar) | Excluir |
|---|---|---|
| 400 | a `message` da API, como está | a `message` da API, como está |
| 404 | "Este investimento não existe mais. Ele pode ter sido excluído em outra aba." | o mesmo |
| 409 | "Outra alteração neste investimento chegou ao mesmo tempo. O que você digitou continua aqui: tente de novo." | "Outra alteração neste investimento chegou ao mesmo tempo. Ele não foi excluído: tente de novo." |
| 429 | "Muitas alterações em pouco tempo. Aguarde alguns instantes e tente de novo. O que você digitou continua aqui." | "Muitas alterações em pouco tempo. Aguarde alguns instantes e tente excluir de novo." |
| sem resposta | o texto da operação (abaixo) | o texto da operação |
| 500 e o resto | "Ocorreu um erro inesperado. Tente de novo." (W1) | o mesmo |

O 429 não mostra contagem: o `Retry-After` não é lido (decisão do Matheus: "aguardar alguns instantes").

Textos de sem resposta por operação (pendência da W3: nunca dizer que está salvo, ou que não está, quando a escrita pode
ter acontecido ou não):

| Operação | Texto |
|---|---|
| `create-investment` | "Não tivemos resposta ao salvar o investimento. Confira em Meus investimentos se ele já aparece antes de tentar de novo." |
| `edit-investment` | "Não tivemos resposta ao salvar as alterações. Confira o investimento antes de tentar de novo." |
| `delete-investment` | "Não tivemos resposta ao excluir. Confira em Meus investimentos se ele ainda aparece." |
| `create-deposit` | "Não tivemos resposta ao registrar o depósito. Confira em Depósitos se ele já aparece antes de tentar de novo." |

Para distinguir "sem resposta" sem comparar texto, o `ApiError` ganha `readonly connection: boolean`, verdadeiro nos
casos em que hoje `toApiError` devolve a `CONNECTION_ERROR_MESSAGE` (status 0, `TimeoutError`, 502 a 504 sem envelope).
As telas de leitura da W3 não mudam.

**400 no campo** (decisão do Matheus para a RN-19, estendida aos outros campos): a `message` da API vai para o campo
quando **começa** com um dos textos da tabela (a API junta várias mensagens com espaço: só o começo decide). Cada
feature tem a sua tabela em `data/`, testada:

| Começo da mensagem | Campo |
|---|---|
| "Rate ", "O valor do campo 'rate'", "O campo 'rate'" | taxa |
| "Name ", "O campo 'name'" | nome |
| "Issuer ", "O campo 'issuer'" | emissor |
| "IssueDate ", "O valor do campo 'issueDate'" | emissão |
| "MaturityDate ", "O valor do campo 'maturityDate'", "Não é possível alterar IssueDate" | vencimento |
| "InvestedAmount ", "O valor do campo 'investedAmount'" | valor do depósito |
| "ApplicationDate ", "O valor do campo 'applicationDate'", "Data de aporte " | data do depósito |

**Quando um erro some:** o erro de um campo (do front ou da API) some quando a pessoa altera aquele campo, e também
quando muda a causa: o da taxa ao trocar o indexador; os das datas ao mudar a emissão ou o vencimento; o da data do
depósito ao trocar o investimento (e a data, se já tocada, é validada de novo contra a nova vigência). O aviso do topo é
limpo no começo de cada envio, para que o mesmo erro repetido seja anunciado de novo.

**Foco no erro:** depois de um envio recusado, o foco vai ao primeiro campo com erro, na ordem da tela (o `rf-choice`
ganha `focus()`, P4). Quando o erro não é de campo, vai ao aviso do topo: o `rf-notice` ganha a entrada `focusable`
(põe `tabindex="-1"` no invólucro da mensagem) e o método `focus()`. A leitura dupla (foco mais `role="alert"`) é
conferida no QA.

**Validação no front** (D-08), no envio e depois no `blur` dos campos já tocados, antes de chamar a API:

| Regra | Mensagem |
|---|---|
| nome e emissor obrigatórios (só espaços conta como vazio) | "Preencha este campo." |
| nome e emissor com até 120 caracteres (contados no texto enviado, o mesmo para a API) | "Use até 120 caracteres." |
| tipo e como ele rende escolhidos | "Escolha uma opção." |
| investimento escolhido (registro) | "Escolha um investimento." |
| taxa no formato decimal pt-BR, maior que zero, até 6 casas (CA-08) | "Digite a taxa, como 110 ou 6,5." / "A taxa precisa ser maior que zero." |
| emissão, vencimento, data do depósito preenchidos e válidos | "Preencha a data." |
| vencimento depois da emissão (CA-08) | "O vencimento precisa ser depois da emissão (<emissão digitada em dd/mm/aaaa>)." |
| valor no formato da UI-10, maior que zero, até 2 casas | "Digite o valor, como 1.234,56." / "O valor precisa ser maior que zero." |
| data do depósito entre emissão e vencimento (RN-05, CA-20; decisão 7) | "A data do depósito (dd/mm/aaaa) é anterior à emissão do <nome> (dd/mm/aaaa). Confira a data no extrato e tente de novo." ou "A data do depósito (dd/mm/aaaa) é posterior ao vencimento do <nome> (dd/mm/aaaa). Confira a data no extrato e tente de novo." Sem nome digitado, "do investimento" |

Comparação de datas pela string ISO (D-07). As datas ficam `string` (`aaaa-mm-dd`) no modelo do formulário: nada de
`valueAsDate` nem `Date`. "Maior que zero" sem `number`: o texto normalizado tem algum dígito diferente de zero.

As regras do depósito (vigência, frase da RN-05, mensagens do valor) ficam em `core/deposits/deposit-rules.ts`, porque o
cadastro (`features/investimentos`) e o registro (`features/depositos`) as usam e uma feature não importa a outra
(D-03). Testadas uma vez.

**Confirmação depois de gravar** (UI-07): a navegação leva `state: { confirmation: '<texto>' }`; a página de destino
mostra um `rf-notice` de informação com `announce` acima do conteúdo e, logo depois de ler, retira o `confirmation` do
`history.state` (`replaceState` com a mesma URL), para não reaparecer ao recarregar nem ao voltar. Toda escrita
bem-sucedida (inclusive a do investimento na falha parcial) chama `PortfolioStore.reload()` quando o store já tem um
consolidado (D-04).

| Ação | Destino | Texto |
|---|---|---|
| cadastrar com o primeiro depósito | Detalhe | "Investimento cadastrado com o primeiro depósito." |
| cadastrar sem depósito | Detalhe | "Investimento cadastrado." |
| editar | Detalhe | "Alterações salvas." |
| excluir | Meus investimentos | "O investimento <nome> foi excluído." |
| registrar depósito | Detalhe do investimento escolhido | "Depósito registrado." |

**Campo de dinheiro** (UI-10): `parseMoney(text): string | null` em `shared/format`. Aceita "1.234,56", "1234,56",
"1234", "1.234" (milhar), "0,5", espaços nas pontas e um "R$" no começo (valor colado do extrato); devolve "1234.56",
"1234.56", "1234", "1234", "0.5". Recusa (`null`) ponto decimal ("1234.56"), mais de duas casas, grupo de milhar
irregular ("1.23,00"), sinal, outras letras e vazio. Nada passa por `number`. A taxa usa `parseDecimal(text,
maxPlaces)` do mesmo arquivo, sem separador de milhar ("110", "6,5", até 6 casas), que aceita e descarta um "%" no fim.
O caminho inverso, para preencher a edição, é `formatDecimalInput(value: number): string`: o número da API vira texto
pt-BR **sem arredondar**, sem separador de milhar e sem notação exponencial (6.123456 → "6,123456", 110 → "110").

## Implementação

Regras para todos os passos (as da W3 continuam):

- Teste antes do código, falhando pelo motivo certo. Sem `git add` nem commit.
- Ao fim de cada passo: `lint`, `lint:styles`, `typecheck`, `test`, `build` (sem warning) e `build:budget` verdes; a
  contagem de testes não cai.
- Nenhuma conta de dinheiro (D-07). Datas só como string ISO. Campo nulo não vira texto (UI-09).
- Signal Forms: antes do P4 (contrato de controle do `rf-choice` e da caixa de marcar) e do P7 (formulários),
  conferir a API exata do Angular 22.2 (`form`, a diretiva de ligação do campo, o contrato de controle próprio, os
  validadores e o envio) na documentação pelo MCP `angular-cli`; nada de `ReactiveFormsModule`.
- Textos de tela do glossário 7.1, das mensagens 7.2 e das Regras de tela acima.
- Fronteiras (D-03): `features/investimentos` e `features/depositos` não se importam. O que as duas usam (a lista de
  investimentos da API, a descrição do investimento, a regra do ganho, as regras do depósito, `writeErrorMessage`) fica
  em `core`.

### P1 — Contrato da F14 (mecânico)

- Com a API do Compose no merge da F14: `npm run api:snapshot` e `npm run api:types`. Conferir que o snapshot ganhou os
  409 e 429 e que nenhum tipo de resposta lido pela W3 mudou.
- `e2e/compose.yml`: o SHA padrão passa de `4dcd63ac…` para `f79aaa58c3c2e2dd00a2cc90b4810627b2d18d36`, na imagem e na
  `-migrator`, e o comentário passa a dizer "SHA do merge da F14 (PR #23)". A chave
  `RateLimiting__WritesPerMinute: '1000'` já está lá.
- `npm run e2e:api` verde com a imagem nova antes de seguir (a W3 inteira contra a F14).

Pronto quando: `api:types:check` verde; ponta a ponta da W3 verde contra a F14.

### P2 — Erros de escrita no `core/http`

- `ApiError` ganha `connection: boolean` (padrão `false`); `toApiError` marca `true` nos três casos de sem resposta.
- `writeErrorMessage(error: ApiError, operation: WriteOperation): string` em `core/http`, com a tabela das Regras de
  tela. `WriteOperation` = `'create-investment' | 'edit-investment' | 'delete-investment' | 'create-deposit'`.
- A `CONNECTION_ERROR_MESSAGE` continua só nas leituras; o comentário dela aponta para esta função.

Pronto quando: T-169 a T-175.

### P3 — Dinheiro e taxa em `shared/format` (mecânico)

`parseMoney`, `parseDecimal` e `formatDecimalInput`, como nas Regras de tela. Funções puras, sem Angular.

Pronto quando: T-176 a T-179, T-247.

### P4 — Componentes de formulário e diálogo em `shared/ui`

**`rf-choice` (cartões) para formulário:**

- Entrada `error` (como a do `rf-field`): mensagem abaixo da `<legend>`, com id ligado por `aria-describedby` ao
  `<fieldset>`, `aria-invalid` nos rádios e a borda coral do §8.
- Método `focus()`: vai ao rádio marcado ou, sem escolha, ao primeiro.
- Implementa o contrato de controle próprio dos Signal Forms (valor e "tocado"), além do `model()` atual, para ligar
  ao `form()` (importar `@angular/forms` em `shared` é permitido pela D-03). O modo `pills` não muda.
- Histórias novas no Storybook: com erro e ligado a um formulário.

**`rf-checkbox`** (13º componente, `DESIGN.md` §10.2): `<input type="checkbox">` nativo com rótulo clicável, área de
toque de `--touch-min`, foco visível do §12, cores só de tokens (marca em `--color-accent`, borda
`--color-border-field`), contrato de controle dos Signal Forms. Storybook: marcado, desmarcado, foco.

**`rf-notice`:** entrada `focusable` e método `focus()` (Regras de tela).

**`rf-confirm-dialog`** (12º componente), aberto por um serviço `RfConfirm` (`open({ title, message, confirmLabel,
cancelLabel }): Observable<boolean>`) sobre o `Dialog` do `@angular/cdk/dialog`. É o "diálogo de confirmação com CDK
(W4)" do `DESIGN.md` §10.2.

- `role="alertdialog"`, `aria-modal`, `aria-labelledby` no título e `aria-describedby` na mensagem.
- Foco inicial no botão de cancelar (ação destrutiva); foco preso no diálogo; Esc e clique fora cancelam; ao fechar, o
  foco volta a quem abriu (CDK).
- Botões: cancelar (`rf-button` secundário) e confirmar (`rf-button` primário), com os rótulos recebidos.
- Superfície `--color-surface`, borda `--color-border-strong`, raio `--radius-card`, sem sombra. Fundo atrás no token
  novo `--color-backdrop` (semântico; primitivo `--palette-ink-950` com opacidade alta, a definir na verificação
  visual para separar o diálogo da página em 390 px). Decorativo, sem texto sobre ele: a tabela 4.2 o marca
  "decorativa", como as bordas.
- `styles.scss` inclui o CSS estrutural do overlay do CDK (`@include cdk.overlay`).
- Com movimento reduzido, sem animação de entrada.
- Storybook: aberto, em 1280 e 390 px, e o uso por teclado.

Pronto quando: T-180 a T-183, T-248 a T-252.

### P5 — Serviços, modelos e regras compartilhadas

- `core/assets/assets.api.ts`: `AssetsApi` como `@Injectable()` **sem `providedIn`**, posto no `providers` de cada
  página que lista investimentos (como o `InvestmentDetail` da W3), com `list` como campo `httpResource` de
  `GET /api/assets`: o recurso nasce e morre com a página, e cada visita lê a lista de novo. Campos usados exigidos
  pelo `require-fields`; lista ordenada por nome (`localeCompare` pt-BR).
- A descrição do investimento (`core/portfolio`, W3) passa a aceitar o `AssetResponse` da lista.
- A regra do ganho da W3 (`investment-card`: "+" e `--color-positive` no positivo, "−" e `--color-negative` no
  negativo, sem sinal no zero) sai do componente da Início para `core/portfolio/gain.ts`, usada pela Início e por Meus
  investimentos.
- `core/deposits/deposit-rules.ts`: vigência pela string ISO, a frase da RN-05 e as mensagens do valor (Regras de tela).
- `features/investimentos/data/investment-writer.ts`: `create(request)`, `update(id, request)`, `remove(id)` com
  `HttpClient`, devolvendo `Observable` do desembrulhado (204 do `DELETE` é sucesso sem dado, D-06). Tipos de
  requisição derivados de `schema.ts` com `rate` como `string`.
- `features/depositos/data/deposit-writer.ts`: `create(request)` com `investedAmount` como `string`.
  `features/depositos/data/deposits.api.ts`: `GET /api/positions` como `httpResource`, no `providers` da página.
- O cadastro também grava o primeiro depósito: `features/investimentos/data/investment-writer.ts` ganha
  `createDeposit(request)` (a feature não importa a de depósitos).
- As tabelas "400 no campo" em `data/` de cada feature (`investment-field-errors.ts`, `deposit-field-errors.ts`).
- Nenhuma escrita é repetida pelo interceptor (já é assim desde a W3).

Pronto quando: T-184 a T-190, T-253, T-254.

### P6 — Meus investimentos (`/investimentos`)

Artboards `Investimentos` e `CelularInvestimentos`. Fontes: o `PortfolioStore` (o mesmo da Início, com o `?data=`; a
D-04 passa a dizer que duas páginas o leem) e `AssetsApi.list`.

- `<h1>` "Meus investimentos" desde o primeiro render (R2). Com investimentos, abaixo, "N investimentos" ("1
  investimento" no singular; contagem de `/api/assets`, não é dinheiro) e o botão primário "Cadastrar investimento".
- O seletor de data e a linha da data da W3 (`rf-reference-date` e os textos de `core/portfolio`), com as mesmas regras.
- Filtros em pílula (`rf-choice` `pills`, legenda "Filtrar"): "Sem Imposto de Renda" (`Lci`, `Lca`) e "Protege da
  inflação" (`Ipca`). Nenhum ligado mostra todos; ligados, os que atendem a qualquer um deles (união). Filtrar não chama
  a API (CA-13). Depois de cada troca, um `LiveAnnouncer` `polite` diz "Mostrando 2 de 5 investimentos" (ou "Mostrando
  todos os 5 investimentos" sem filtro; "Nenhum investimento com esse filtro." no zero). Resultado vazio: a frase
  "Nenhum investimento com esse filtro." e o botão de link "Limpar filtros", que desliga os filtros, leva o foco à
  primeira pílula e anuncia a contagem.
- Tabela (`rf-table`, cartões em largura estreita): "Investimento" (o nome é o link para o Detalhe com `?data=`, e
  abaixo a descrição da W3), "Vence em" (`dd/mm/aaaa`, "Venceu em" pela regra da W3), "Você colocou"
  (`totalInvestedAmount` do `byAsset`) e a coluna do valor com o rótulo da W3 ("Recebe hoje", "Recebia em…", "Recebe
  em…") com `totalNetAmount` e, abaixo, "ficou para você" com o `totalNetYield` pela regra do ganho (`core/portfolio/
  gain.ts`). "cerca de" (no valor e no "ficou para você") e asterisco do Tesouro pelas regras da W3, com a nota do
  Tesouro uma vez, depois da tabela.
- A lista é a de `/api/assets`, na ordem dela; cada investimento leva os totais do `byAsset` de mesmo `assetId`. Sem
  item no `byAsset`: a coluna "Você colocou" diz "Nenhum depósito ainda" (sem `?data=`) ou "Nenhum depósito até
  dd/mm/aaaa" (com `?data=`), e a coluna do valor tem o link "Registrar depósito" (com o texto oculto " em <nome>") para
  `/depositos/novo?investimento=<id>`.
- **Estados (UI-04):** esqueleto no formato da tabela; vazio sem nenhum investimento cadastrado (só a frase "Comece pelo
  seu primeiro investimento" e um botão "Cadastrar investimento", sem contagem, sem filtros e sem o botão do cabeçalho,
  §8). Erro de `/api/assets`: aviso no lugar da tabela com "Tentar de novo", que repete as duas leituras. **Erro só do
  consolidado** (por exemplo o 400 de cotação ausente): o aviso com "Tentar de novo" e, no 400, "Escolher outra data"
  (UI-05), **acima** de uma tabela só com "Investimento" e "Vence em", para que os links ao Detalhe (e daí à edição e à
  exclusão) continuem alcançáveis.
- A confirmação da exclusão aparece aqui (Regras de tela).
- Nota de rodapé, ajustada à data usada: com a data de hoje, "\"Recebe hoje\" já desconta o Imposto de Renda e o IOF
  que você pagaria se resgatasse agora."; com outra data, "\"<rótulo da coluna>\" já desconta o Imposto de Renda e o
  IOF que você pagaria se resgatasse nessa data." Seguida de "LCI e LCA não pagam Imposto de Renda."

Pronto quando: T-191 a T-201, T-255, T-256.

### P7 — Cadastrar investimento (`/investimentos/novo`)

Artboard `NovoInvestimento`. Signal Forms (D-08). O formulário fica num componente de
`features/investimentos/components`, usado também pela edição.

- "← Meus investimentos", `<h1>` "Cadastrar investimento" e a frase "Copie os dados do extrato do seu banco ou
  corretora."
- Campos, nesta ordem: "Como você quer chamar este investimento" (dica "Um apelido que faça sentido para você, como
  Reserva ou Viagem."); "Tipo" (`rf-choice` `cards`: CDB, LCI, LCA, Tesouro, UI-03); "Banco ou emissor"; "Como ele
  rende" (`rf-choice` `cards`: "Uma porcentagem do CDI", "Inflação mais uma taxa", "Taxa fixa ao ano"); a taxa; "Data
  da emissão" e "Data do vencimento" (`<input type="date">`, lado a lado acima de 640 px).
- **Taxa (CA-12):** `inputmode="decimal"`. Por indexador:

  | Indexador | Rótulo | Prefixo | Sufixo | `unitLabel` (leitor de tela) | Dica |
  |---|---|---|---|---|---|
  | `Cdi` | "Quanto do CDI" | — | "% do CDI" | ", em % do CDI" | "No extrato aparece como \"110% do CDI\"." |
  | `PreFixed` | "Taxa ao ano" | — | "% ao ano" | ", em % ao ano" | "No extrato aparece como \"12% a.a.\"." |
  | `Ipca` | "Taxa acima da inflação" | "inflação +" | "% ao ano" | ", em % ao ano acima da inflação" | "No extrato aparece como \"IPCA + 6%\"." |
  | nenhum | "Taxa" | — | "%" | ", em %" | — |

- **Primeiro depósito:** `rf-checkbox` "Registrar também o primeiro depósito", marcado por padrão (decisão 3);
  marcado, mostra "Valor" (dinheiro, UI-10, prefixo "R$", `unitLabel` ", em reais") e "Data do depósito", obrigatórios
  e validados pelas regras de `core/deposits` (a RN-05 contra as datas e o nome digitados no próprio formulário).
- Botões: "Cadastrar investimento" (primário, `type="submit"`) e o link "Cancelar" (volta a Meus investimentos).
- Painel "Onde achar cada dado" do artboard, ao lado acima de 640 px e depois do formulário no celular, com a última
  frase corrigida: "O tipo e como ele rende não mudam depois do cadastro. As datas também não, depois do primeiro
  depósito." (RN-06 e `UpdateAssetRequest`).
- **Envio (CA-06):** `POST /api/assets`; se a caixa estiver marcada, `POST /api/positions` com o `id` devolvido;
  sucesso leva ao Detalhe com a confirmação.
- **Falha parcial (CA-07, `DESIGN.md` §8):** o investimento foi criado e o depósito não teve sucesso. O formulário sai
  da tela (não pode ser reenviado, para não duplicar o investimento), o `<h1>` passa a "Investimento salvo" e recebe o
  foco, e `PortfolioStore.reload()` é chamado. Dois casos:
  - **Depósito recusado** (400, 409, 429, 500): aviso de erro "O investimento foi salvo, mas o depósito não. <motivo>
    Registre o depósito de novo.", com a causa antes da instrução: a `message` da API no 400; nos outros, os textos da
    tabela sem a frase "O que você digitou continua aqui" (o formulário saiu). No 404 o investimento foi excluído em
    outra aba: aviso "O investimento foi salvo, mas foi excluído antes do registro do depósito." e só o link "Meus
    investimentos" (sem "Registrar o depósito" nem "Ver o investimento"). Botão primário "Registrar o depósito" para
    `/depositos/novo?investimento=<id>&valor=<texto digitado>&dataDoDeposito=<aaaa-mm-dd>`; link "Ver o investimento"
    para o Detalhe.
  - **Sem resposta no depósito** (`connection`): aviso "O investimento foi salvo. Não tivemos resposta sobre o
    depósito: confira no investimento se ele já aparece antes de registrar de novo." A ação primária é "Ver o
    investimento" (Detalhe); "Registrar o depósito" (pré-preenchido) fica como link secundário.
- Erro no `POST /api/assets`: as Regras de tela (CA-09); nada é criado.

Pronto quando: T-202 a T-212, T-257.

### P8 — Editar e excluir (`/investimentos/:id/editar`)

O mesmo componente de formulário do P7.

- Carrega `GET /api/assets/{id}` (id que não é GUID é "não encontrado" sem chamar a API, como no Detalhe). Estados:
  esqueleto do formulário; 404 com `<h1>` "Investimento não encontrado" e o link para Meus investimentos; erro com
  "Tentar de novo".
- "← <nome do investimento>" volta ao Detalhe. `<h1>` "Editar investimento" (o nome fica no campo).
- Campos preenchidos com os valores da API; a taxa por `formatDecimalInput` (sem arredondar, P3).
- **Tipo e como ele rende (CA-10):** aparecem como texto, não como opção: "Tipo: CDB" e "Como ele rende: uma
  porcentagem do CDI", com a dica "Não mudam depois do cadastro.". Rótulo, prefixo, sufixo e `unitLabel` da taxa seguem
  o indexador gravado.
- Sem a caixa do primeiro depósito. Dica abaixo das datas: "Com depósitos registrados, as datas não podem mudar." (o
  400 da RN-06 vai para o vencimento pela tabela).
- "Salvar alterações" faz `PUT /api/assets/{id}` com nome, emissor, taxa, emissão e vencimento; sucesso leva ao
  Detalhe com a confirmação. 404 no `PUT`: o texto próprio e o link "Ver Meus investimentos" no aviso.
- **Excluir (CA-11, UI-06; decisão 4):** separado do formulário, depois dele, o botão secundário "Excluir
  investimento". Abre o `rf-confirm-dialog`: título "Excluir <nome>?", mensagem "O investimento sai da sua lista. Não
  dá para desfazer. Só é possível excluir um investimento sem depósitos.", botões "Excluir investimento" e "Cancelar".
  Confirmado, `DELETE`, com "Excluir investimento" em `loading`; 204 leva a Meus investimentos com a confirmação. Erro:
  o aviso fica **logo abaixo do botão** "Excluir investimento" (`role="alert"`), com o foco mantido no botão para onde o
  CDK o devolveu; a `message` da API no 400 de título com aportes (CA-11), o investimento continua existindo.

Pronto quando: T-213 a T-220, T-258.

### P9 — Depósitos (`/depositos`)

Artboard `Depositos`. Fontes: `deposits.api` e `AssetsApi.list` (L-02).

- `<h1>` "Depósitos"; com depósitos, abaixo "N depósitos" ("1 depósito"), e o botão primário "Registrar depósito".
- Tabela (`rf-table`): "Data" (`dd/mm/aaaa`, mono), "Investimento" (nome como link para o Detalhe; tipo abaixo) e
  "Valor" (`investedAmount`, à direita). Do mais recente para o mais antigo pela string `applicationDate`; empate pelo
  `id` (CA-18).
- Depósito cujo `assetId` não está em `/api/assets`: contrato violado, estado de erro genérico (não acontece na API:
  ela não exclui investimento com depósito).
- Estados: esqueleto; vazio "Nenhum depósito registrado ainda." com "Registrar depósito" (ou, sem nenhum
  investimento, "Cadastre um investimento antes de registrar um depósito." com "Cadastrar investimento"), sem contagem;
  erro com "Tentar de novo", que repete as duas leituras.
- Rodapé: "Depois de registrado, um depósito não pode ser apagado: confira o valor e a data antes de salvar."

Pronto quando: T-221 a T-225.

### P10 — Registrar depósito (`/depositos/novo`)

Artboard `RegistrarDeposito`.

- Link de voltar e `<h1>` "Registrar depósito", frase "Use o valor e a data que aparecem no extrato." O link de voltar
  e o "Cancelar" levam ao mesmo lugar: com `?investimento=` válido, "← <nome>" ao Detalhe dele; sem, "← Depósitos".
- "Investimento": `<select>` nativo dentro do `rf-field` (decisão 1), opção vazia "Escolha um investimento" e as
  opções "<nome> · <tipo>" na ordem da lista. "Valor" (dinheiro, prefixo "R$", `unitLabel` ", em reais") e "Data do
  depósito" lado a lado acima de 640 px.
- **Vindo de um investimento (CA-19):** `?investimento=<id>` escolhe a opção quando o id está na lista (senão é
  ignorado); `?valor=` passa pelo `parseMoney` e `?dataDoDeposito=` pelo `parseReferenceDate` da W3, e o que for
  inválido é ignorado. O nome não é `data` (achado de arquitetura 3): `?data=` é sempre a data de referência (D-09), e
  o shell a repassaria às abas Início e Meus investimentos.
- Painel "Investimento escolhido" (com um investimento escolhido): nome, descrição (W3), "Emissão" e "Vencimento" em
  `dd/mm/aaaa`; e a frase "Depois de registrado, o depósito não pode ser apagado." Sem escolha, só a frase. A dica do
  campo de data repete a vigência para quem não vê o painel: "Entre dd/mm/aaaa e dd/mm/aaaa." (só com investimento
  escolhido).
- **RN-05 (CA-20; decisão 7):** a validação do front usa a emissão e o vencimento do investimento escolhido e põe a
  frase do `DESIGN.md` §7.2 no campo da data. Se a API ainda responder o 400 da RN-05 (datas mudadas entre a leitura e
  o envio), a mensagem dela vai para o mesmo campo pela tabela.
- Botões "Registrar depósito" (primário) e o link "Cancelar".
- Envio: `POST /api/positions`; sucesso leva ao Detalhe do investimento com a confirmação.
- Estados da leitura da lista: esqueleto do formulário; erro com "Tentar de novo"; sem nenhum investimento, o vazio do
  P9.
- **Pendência da W3:** o "Registrar depósito" do Detalhe passa a levar `?investimento=<id>`. O da Início continua sem.

Pronto quando: T-226 a T-235, T-259.

### P11 — Ponta a ponta contra a API

**Projetos do Playwright** (a cadeia passa a ser `api-pronta` → `api-vazia` → `j01` → `api-dados` → `chromium-api` e
`firefox` → `escritas`; o comentário do topo da `playwright.config.ts` é atualizado):

| Projeto | Depende de | `testMatch` / `testIgnore` | O que roda |
|---|---|---|---|
| `api-vazia` | `api-pronta` | como hoje | mais o `axe` de Meus investimentos vazia e Depósitos vazia (os únicos momentos com a stack vazia) |
| `j01` (novo, Chromium, serial) | `api-vazia` | só `**/jornadas/do-zero-ao-primeiro-investimento.spec.ts` | J-01 |
| `api-dados` | `j01` (era `api-vazia`) | como hoje | os dados `E2E-` da W3 |
| `chromium-api` | `api-dados` | ignora o J-01, o `cadastrar-e-registrar` e `**/escritas/**` | as leituras da W3 e as leituras da W4 (lista, filtros, Depósitos, formulários sem enviar) |
| `firefox` | `api-dados` | só `**/jornadas/entender-um-investimento.spec.ts` e `**/jornadas/cadastrar-e-registrar.spec.ts` | J-02 e a jornada de escrita no Firefox |
| `escritas` (novo, Chromium, serial) | `chromium-api` e `firefox` | só `**/escritas/**/*.spec.ts` | tudo que grava de verdade na W4 |

As escritas reais da W4 rodam no `escritas`, depois das leituras, para não mudar o que as leituras comparam. A jornada
do Firefox grava, mas roda em paralelo só com leituras que usam a `FIXED_DATE` (abaixo).

**Datas:** todo depósito gravado pela W4 no ponta a ponta tem `applicationDate` **depois** de `FIXED_DATE`
(2026-09-01) e antes de hoje; o J-01 e a jornada do Firefox usam `2026-11-03` (dia útil com cotação de CDI). Assim as
leituras da W3 na `FIXED_DATE` não mudam.

**Testes que já existem e mudam** (achado de arquitetura 2):

- `e2e/api-dados/cadastrar.spec.ts`: em vez de exigir `GET /api/assets` vazio, exige que nenhum nome do `SEED_ASSETS`
  exista; compara só os itens do `SEED_ASSETS` (filtrados por nome) e conta `positionCount` só deles.
- `e2e/api/inicio.spec.ts:41`: o `byAsset` na `FIXED_DATE` continua com o tamanho do `SEED_ASSETS` (o J-01 deposita
  depois dela), e o teste passa a dizer isso num comentário.
- Qualquer outra asserção que dependa de a carteira ter só os dados `E2E-` da W3 é localizada e ajustada no P11.

**Testes novos:**

- **J-01** (`e2e/jornadas/do-zero-ao-primeiro-investimento.spec.ts`), **pelo teclado**: a Início vazia, o convite,
  "Cadastrar investimento", o formulário de um CDB a 100% do CDI com o primeiro depósito em 2026-11-03, o Detalhe com
  a confirmação, e de volta à Início com o valor de hoje e a data usada. Os valores conferidos vêm da API no próprio
  teste. Nome com o prefixo `E2E-`.
- **Firefox** (`e2e/jornadas/cadastrar-e-registrar.spec.ts`, decisão 6), com mouse: cadastrar sem depósito,
  registrar o depósito a partir do Detalhe (investimento já escolhido) e ver o depósito em Depósitos.
- No `chromium-api` (sem gravar): lista com filtros (nenhuma requisição nova ao filtrar); edição com tipo e indexador
  fixos e a taxa preenchida sem arredondar; validações do front sem chamar a API; 409, 429 e sem resposta com
  `page.route` respondendo o envelope da F14 ou `route.abort()` (a API real não reproduz a disputa de forma
  determinística), com os campos mantidos.
- No `escritas` (`e2e/escritas/`): exclusão confirmada de um investimento sem depósito e recusada de um com depósito
  (mensagem da API, continua na lista); 400 da RN-19 no campo da taxa (taxa 600 em CDI, resposta real); falha parcial
  com o `POST /api/positions` alterado por `route.continue({ postData })` trocando a `applicationDate` por uma anterior à
  emissão (o 400 vem da API real) e, num segundo teste, com `route.abort()` só no `POST /api/positions` (o caso sem
  resposta); nos dois, o investimento existe em `GET /api/assets` depois; duplo clique em "Cadastrar investimento" com
  a resposta atrasada gera um único `POST /api/assets` (contagem pelas requisições do Playwright).
- **`axe`** (WCAG 2.2 A e AA), em 1280 e 390 px: Meus investimentos (com dados, filtrada vazia, com erro só do
  consolidado), cadastro (limpo, com erros de campo, com falha parcial nos dois casos), edição, diálogo de exclusão
  aberto, Depósitos (com dados), registro (limpo, com o erro da RN-05). Meus investimentos vazia e Depósitos vazia, no
  `api-vazia`.

Pronto quando: T-236 a T-246, T-260 a T-262; J-01 verde.

### P12 — Documentação (mecânico)

- `ARQUITETURA.md`: D-03 (`core/assets`, `core/deposits`, os parsers em `shared/format`, `rf-confirm-dialog` e
  `rf-checkbox` em `shared/ui`); D-04 (o `PortfolioStore` lido pela Início e por Meus investimentos; `AssetsApi` no
  `providers` da página; a menção ao `debounceTime` na busca de títulos sai, pela decisão 1); D-05 (snapshot da F14,
  SHA do e2e); D-06 (`ApiError.connection` e as mensagens de escrita).
- `ESPECIFICACAO.md`: Depósitos com `<select>` (decisão 1); o primeiro depósito opcional (decisão 3); a exclusão na
  edição (decisão 4); a L-07 ampliada confirmada (decisão 8).
- `DESIGN.md`: §8 com os estados de escrita (envio em andamento, 409, 429, 404, sem resposta, os dois casos da falha
  parcial, confirmação); §10.2 com `rf-confirm-dialog` e `rf-checkbox`, e o `--color-backdrop` na tabela 4.2; §11 com
  as diferenças abaixo.
- `ROADMAP.md`: as duas pendências da W3 resolvidas; a nota da W2 de que o Angular Aria entra na W4 deixa de valer.

## Diferenças em relação ao canvas

Vão para o `DESIGN.md` §11:

| Artboard | Canvas | Spec | Motivo |
|---|---|---|---|
| `Investimentos` | "Adicionar investimento" | "Cadastrar investimento" | glossário 7.2 |
| `Investimentos` | "4 investimentos, R$ 51.913,12 se resgatar hoje" | "4 investimentos" | o número dominante é da Início (princípio 1); o rótulo dependeria da data |
| `Investimentos` | pílula "Todos" | sem ela; nenhum filtro ligado é "todos" | o `rf-choice` `pills` da W2 é de ligar e desligar |
| `Investimentos` | "03/2028" e "faltam 15 meses" | "dd/mm/aaaa" | §5 e conta de data |
| `Investimentos` | "sem IR" | "sem Imposto de Renda" | glossário 7.1 (por extenso) |
| `Investimentos` | sem seletor de data | `rf-reference-date` | UI-08 |
| `CelularInvestimentos` | botão redondo só com "+" | botão com texto "Cadastrar investimento" | botão é verbo (§7.2) |
| `CelularInvestimentos` | pílula "Saca quando quiser" | sai | liquidez (§11) |
| `CelularInvestimentos` | "Contra a inflação", "Sem IR" | "Protege da inflação", "Sem Imposto de Renda" | `ESPECIFICACAO.md` e glossário |
| `CelularInvestimentos` | "Colocou" | "Você colocou" | glossário |
| `CelularInvestimentos` | cartão inteiro como link | só o nome como link | `rf-table` (W3) |
| `Depositos` | filtro por investimento, coluna de IR, total em R$ | saem | decisão 5 |
| `NovoInvestimento` | "Tesouro Direto" | "Tesouro" | UI-03 |
| `NovoInvestimento` | "Cadastrar" | "Cadastrar investimento" | botão é verbo com objeto (§7.2) |
| `NovoInvestimento` | "pra você" | "para você" | tom do §7 |
| `NovoInvestimento` | "o tipo, o indexador e as datas" depois de ter depósitos | tipo e rendimento nunca mudam; datas, depois do primeiro depósito | RN-06 e `UpdateAssetRequest` |
| `NovoInvestimento` | checkbox nativo com `accent-color` | `rf-checkbox` | D-10 |
| `RegistrarDeposito` | "Já depositado R$ 5.000,00" | sai | seria soma (D-07) |
| `RegistrarDeposito` | aviso "Não deu para registrar" no topo e dica curta no campo | a frase da RN-05 no campo; a vigência na dica | decisão 7; o aviso do topo fica para os erros sem campo |

## Testes

Valores de moeda esperados com U+00A0 entre "R$" e o número, como antes.

| Critério | Testes |
|---|---|
| CA-06 | T-207, T-236 |
| CA-07 | T-209, T-210, T-240, T-257 |
| CA-08 | T-204, T-205 |
| CA-09 | T-206, T-208, T-216, T-239 |
| CA-10 | T-213, T-237 |
| CA-11 | T-217, T-218, T-238 |
| CA-12 | T-203 |
| CA-13 | T-195, T-196, T-237 |
| CA-18 | T-221, T-222 |
| CA-19 | T-226, T-227, T-234, T-245 |
| CA-20 | T-229, T-230 |
| CA-24 | T-183, T-196, T-236, T-244 |
| CA-25 | T-176, T-193, T-221 |
| CA-26 | T-252 |
| UI-10 | T-176 a T-178, T-231, T-247 |
| UI-11 | T-169 a T-175, T-206, T-211, T-219, T-233, T-239, T-241 a T-243, T-246, T-257 |
| J-01 | T-236 |

P2:

- T-169 `toApiError` com status 0, `TimeoutError` e 503 sem envelope marca `connection`; 400, 409 e 500 não
- T-170 `writeErrorMessage` com 409 devolve o texto de disputa dos formulários para as três operações de formulário e
  o texto próprio para `delete-investment`
- T-171 com 429, o texto de aguardar (o de formulário e o de excluir), sem número de segundos
- T-172 com `connection`, o texto da operação; nenhum dos quatro diz "salvo" nem "continuam salvos"
- T-173 com 400, a `message` da API; com 404, o texto próprio (sem GUID)
- T-174 com 500, a genérica
- T-175 as leituras da W3 continuam com a `CONNECTION_ERROR_MESSAGE` (a Início sem rede)

P3:

- T-176 `parseMoney` aceita "1.234,56", "1234,56", "1234", "1.234", "0,5", " 10,00 " e "R$ 8.000,00" e devolve as
  strings com ponto
- T-177 `parseMoney` recusa "1234.56", "1,234", "10,555", "1.23,00", "-5", "abc" e vazio
- T-178 `parseMoney("99.999.999.999,99")` devolve "99999999999.99" sem perda (nenhum `number` no caminho)
- T-179 `parseDecimal` com 6 casas aceita "6,123456" e "110%" e recusa "6,1234567" e separador de milhar
- T-247 `formatDecimalInput(6.123456)` é "6,123456"; `110` é "110"; `0.000001` é "0,000001" (sem notação exponencial)

P4:

- T-180 abrir o diálogo mostra título e mensagem com `role="alertdialog"`, `aria-labelledby` e `aria-describedby`
- T-181 o foco inicial é "Cancelar"; Tab e Shift+Tab ficam dentro do diálogo
- T-182 Esc e o clique fora emitem `false`; o botão de confirmar emite `true`; o foco volta ao botão que abriu
- T-183 (Playwright, Storybook) o diálogo pelo teclado em 1280 e 390 px, `axe` sem violação
- T-248 `rf-choice` com `error`: a mensagem ligada ao `<fieldset>` por `aria-describedby` e `aria-invalid` nos rádios;
  sem `error`, nenhum dos dois
- T-249 `rf-choice.focus()` vai ao rádio marcado; sem escolha, ao primeiro
- T-250 `rf-choice` ligado a um `form()` do Signal Forms: escolher atualiza o valor e marca "tocado"
- T-251 `rf-checkbox` ligado a um `form()`: marcar e desmarcar pelo clique no rótulo e pelo Espaço; área de toque de
  44 px (Playwright, Storybook)
- T-252 (Playwright, Storybook) com `reducedMotion: 'reduce'`, o diálogo aparece sem animação (CA-26)

P5:

- T-184 `rf-notice` com `focusable`: `focus()` leva o foco ao invólucro da mensagem
- T-185 `AssetsApi.list` ordena por nome em pt-BR ("Álcool" antes de "Banco") e recusa item sem `id` com `ApiError`
  genérico
- T-186 `InvestmentWriter.create` envia `rate` como string ("110.5") e devolve o investimento criado
- T-187 `InvestmentWriter.remove` trata o 204 sem corpo como sucesso
- T-188 `DepositWriter.create` e `InvestmentWriter.createDeposit` enviam `investedAmount` como string ("8000.00")
- T-189 a tabela de campos do investimento leva "Rate deve ser no máximo 500 para títulos indexados a Cdi." à taxa,
  "Não é possível alterar IssueDate…" ao vencimento, "O valor do campo 'issueDate' é inválido." à emissão e uma
  mensagem sem campo a nenhum
- T-190 a tabela de campos do depósito leva "ApplicationDate deve estar entre…" e "Data de aporte 2051-01-01 fora…" à
  data e "InvestedAmount deve…" ao valor
- T-253 `deposit-rules`: data antes da emissão, depois do vencimento, nos dois limites (aceita) e sem nome ("do
  investimento")
- T-254 `gain`: positivo com "+" e tom positivo, negativo com "−" e tom negativo, zero sem sinal; a Início continua
  igual (os testes da W3 do `investment-card` passam)

P6:

- T-191 um item por investimento de `/api/assets`, com os totais do `byAsset` de mesmo `assetId`
- T-192 investimento sem item no `byAsset`: "Nenhum depósito ainda" só na coluna "Você colocou" e o link "Registrar
  depósito" (nome acessível com o nome do investimento) para `/depositos/novo?investimento=<id>`; com `?data=`,
  "Nenhum depósito até dd/mm/aaaa"
- T-193 rótulo da coluna do valor, "Vence em"/"Venceu em" e a nota de rodapé pelas regras da W3 (hoje, antes, depois)
- T-194 "cerca de" no item estimado (valor e "ficou para você"); asterisco e nota do Tesouro antes do vencimento;
  "ficou para você" negativo com "−"
- T-195 "Sem Imposto de Renda" mostra só LCI e LCA; com "Protege da inflação" também ligada, mostra a união; nenhuma
  requisição nova
- T-196 filtro sem resultado: a frase e "Limpar filtros", que desliga os filtros, leva o foco à primeira pílula e
  anuncia a contagem; os anúncios "Mostrando 2 de 5 investimentos" e "Nenhum investimento com esse filtro."
- T-197 nenhum investimento: só a frase e um botão; sem contagem, sem filtros, sem o botão do cabeçalho
- T-198 erro de `/api/assets`: aviso com "Tentar de novo", que repete as duas leituras
- T-199 erro só do consolidado (400): aviso com "Tentar de novo" e "Escolher outra data" acima da tabela de nome e
  vencimento, com os links ao Detalhe
- T-200 a confirmação vinda do `state` aparece uma vez, é anunciada e não volta depois de recarregar
- T-201 o link do nome leva o `?data=` atual
- T-255 "1 investimento" no singular
- T-256 a regra do ganho vinda de `core/portfolio/gain.ts` na lista e na Início

P7:

- T-202 os campos na ordem, com rótulos, dicas e o painel "Onde achar cada dado"; o `<form>` com `novalidate`
- T-203 rótulo, prefixo, sufixo e nome acessível da taxa (com o `unitLabel`) mudam com o indexador (CA-12)
- T-204 vencimento igual ou anterior à emissão aponta o vencimento com a data da emissão na frase e não chama a API
  (CA-08); mudar a emissão limpa o erro
- T-205 taxa "0", "0,0" ou vazia aponta a taxa e não chama a API (CA-08); tipo sem escolha mostra "Escolha uma opção."
  no `rf-choice` e o foco vai a ele
- T-206 400 "Rate deve ser no máximo 500…" aparece no campo da taxa, com `aria-invalid`, o foco vai à taxa, o resto
  do formulário mantém o que foi digitado (CA-09, decisão do Matheus); trocar o indexador limpa o erro
- T-207 envio válido: `POST /api/assets` e depois `POST /api/positions` com o `id` devolvido, `investedAmount` e
  `applicationDate`; navega ao Detalhe com a confirmação e chama `reload()` (CA-06)
- T-208 400 sem campo reconhecido: aviso no topo com a mensagem, foco no aviso; um segundo envio com o mesmo erro limpa
  e mostra o aviso de novo
- T-209 depósito recusado (400): o formulário some, o `<h1>` "Investimento salvo" com o foco, o aviso da falha parcial
  com a mensagem da API e `reload()` chamado (CA-07)
- T-210 o botão "Registrar o depósito" leva a
  `/depositos/novo?investimento=<id>&valor=8.000,00&dataDoDeposito=2026-11-03` (o serializador de URL do Angular não
  codifica a vírgula; corrigido em 09/12/2026, antes estava `%2C`)
- T-211 com a requisição pendente, um segundo envio (clique ou Enter) não gera outra requisição; o botão fica com
  `aria-disabled`
- T-212 caixa do depósito desmarcada: só `POST /api/assets` e a confirmação "Investimento cadastrado."; desmarcar e
  marcar de novo mantém valor e data; a data fora da vigência digitada aponta a data com a frase da RN-05 e o nome
  digitado
- T-257 depósito sem resposta (`connection`): o aviso "O investimento foi salvo. Não tivemos resposta sobre o
  depósito…", "Ver o investimento" como ação primária e "Registrar o depósito" como link secundário; com 429, o motivo
  sem "O que você digitou continua aqui"

P8:

- T-213 tipo e indexador aparecem como texto e não há controle para eles (CA-10); os campos vêm preenchidos
- T-214 `PUT` com nome, emissor, taxa (string) e datas; navega ao Detalhe com "Alterações salvas."
- T-215 404 na leitura: "Investimento não encontrado"; id que não é GUID não chama a API
- T-216 400 da RN-06 vai ao vencimento (CA-09)
- T-217 excluir: o diálogo com "Excluir investimento" e "Cancelar"; "Cancelar" não chama a API; confirmar chama o
  `DELETE` e navega com "O investimento <nome> foi excluído."
- T-218 `DELETE` com 400: o aviso com a mensagem da API logo abaixo do botão, o foco no botão, sem navegar (CA-11)
- T-219 409 no `PUT`: o texto de disputa e os campos mantidos; 404 no `PUT`: o texto próprio com o link
- T-220 durante o `DELETE`, "Excluir investimento" fica em `loading`
- T-258 taxa 6.123456 vem preenchida "6,123456" e um `PUT` sem alterar a taxa envia `"6.123456"`

P9:

- T-221 cada linha com data `dd/mm/aaaa`, nome do investimento (link) e valor, do mais recente para o mais antigo
  (CA-18)
- T-222 empate de data ordenado pelo `id`
- T-223 depósito com `assetId` fora da lista: estado de erro, sem linha incompleta
- T-224 vazio com e sem investimentos cadastrados, sem contagem; "1 depósito" no singular
- T-225 erro de uma das leituras: "Tentar de novo" repete as duas

P10:

- T-226 `?investimento=<id>` escolhe a opção e mostra o painel com emissão e vencimento e a vigência na dica da data
  (CA-19)
- T-227 `?investimento=` desconhecido, `?valor=abc` e `?dataDoDeposito=2026-13-01` são ignorados
- T-228 `?valor=8.000%2C00&dataDoDeposito=2026-11-03` preenchem os campos
- T-229 data anterior à emissão: a frase "A data do depósito (15/07/2025) é anterior à emissão do Carro novo
  (20/08/2025). Confira a data no extrato e tente de novo." no campo, sem chamar a API (CA-20)
- T-230 data posterior ao vencimento: a frase do vencimento; 400 da RN-05 vindo da API vai ao campo da data; trocar o
  investimento valida a data de novo
- T-231 valor "1.234,56" chega à API como "1234.56" (UI-10)
- T-232 envio válido navega ao Detalhe do investimento escolhido com "Depósito registrado." e chama `reload()`
- T-233 429: o texto de aguardar e os campos mantidos
- T-234 o Detalhe: "Registrar depósito" leva `?investimento=<id>`
- T-235 sem nenhum investimento: o vazio do P9 no lugar do formulário
- T-259 as abas Início e Meus investimentos do shell não levam o `?dataDoDeposito=`; voltar e "Cancelar" levam ao mesmo
  lugar, com e sem `?investimento=`

P11 (Playwright contra a API):

- T-236 J-01 pelo teclado (projeto `j01`), do vazio à Início com o valor da API
- T-237 lista com filtros sem requisição nova; edição com tipo e indexador fixos e a taxa sem arredondar
- T-238 (`escritas`) exclusão de um sem depósito (some da lista) e de um com depósito (mensagem da API, continua na
  lista)
- T-239 (`escritas`) taxa 600 em CDI: a mensagem real da API no campo da taxa
- T-240 (`escritas`) falha parcial com o 400 real da API (`route.continue` com `postData`): a tela da falha e o
  investimento existe em `GET /api/assets`
- T-241 409 simulado no `PUT`: o texto de disputa e os campos mantidos
- T-242 429 simulado no `POST /api/positions`: o texto de aguardar e os campos mantidos
- T-243 sem resposta no `POST /api/assets`: o texto da operação
- T-244 `axe` em todas as telas e estados do P11, em 1280 e 390 px
- T-245 Firefox: cadastrar sem depósito, registrar a partir do Detalhe, ver em Depósitos
- T-246 (`escritas`) duplo clique em "Cadastrar investimento" com resposta atrasada: um único `POST /api/assets`
- T-260 (`escritas`) falha parcial sem resposta (`route.abort()` só no `POST /api/positions`): o aviso do caso
  `connection` e o investimento existe em `GET /api/assets`
- T-261 (`api-vazia`) `axe` em Meus investimentos vazia e Depósitos vazia
- T-262 `api-dados` e `inicio.spec` continuam verdes depois do `j01` (cadeia completa no `npm run e2e:api`)

## Revisão e QA nesta fase

- `revisor-arquitetura` e `revisor-ux` na spec (feito, abaixo) e na implementação.
- Verificação visual do `CLAUDE.md` em cada tela e estado (lista com dados, filtrada vazia, vazia, com erro só do
  consolidado; cadastro limpo, com erros, com falha parcial nos dois casos, com "Inflação mais uma taxa" escolhida;
  edição; diálogo; Depósitos; registro com erro), em 1280 e 390 px (e 360 px com fonte em 200%, inclusive o campo da
  taxa com prefixo e sufixo juntos), com Lighthouse de acessibilidade. `rf-choice` com erro, `rf-checkbox` e
  `rf-confirm-dialog` no Storybook.
- QA exploratório (roteiro aprovado pelo Matheus antes): teclado nos formulários, duplo clique e Enter repetido,
  valores de dinheiro estranhos e colados do extrato, datas no limite da vigência, API desligada no meio do envio, duas
  abas editando ou excluindo o mesmo investimento (409 e 404 reais), rajada de escritas acima do limite com a API do
  Compose padrão (429 real), fonte em 200%, leitura dupla do aviso focado com `role="alert"`.

## Critérios

Os dois do ROADMAP (CA-06 a CA-13 e CA-18 a CA-20 cobertos por testes; J-01 no Playwright com `axe` sem violação),
mais: as duas pendências vindas da W3 (investimento escolhido vindo do Detalhe; mensagem de sem resposta por operação),
as decisões da F14 (envio único, 409, 429, RN-19 no campo), contrato da F14 no snapshot e SHA da F14 no ponta a ponta.
Definição de pronto do ROADMAP.

## Decisões para o Matheus

1. **Escolha do investimento no registro:** `<select>` nativo (artboard, sem dependência; o navegador já pula pela
   primeira letra), em vez de combobox com busca por nome, que pediria `@angular/aria` (dependência nova). A
   `ESPECIFICACAO.md` troca "busca por nome" por "lista em ordem alfabética". **Recomendo o `<select>`.** Os dois
   revisores concordam.
2. **Textos do 409, do 429, do 404 e de sem resposta** nas escritas: próprios do front (tabela das Regras de tela),
   porque os da API falam em "requisição", "escritas por minuto" e mostram o GUID ("Título com id … não encontrado.").
3. **Primeiro depósito opcional** no cadastro, com a caixa marcada por padrão (artboard). A especificação já prevê
   investimento sem depósito na lista.
4. **Exclusão na tela de edição**, depois do formulário. A lista e o Detalhe ficam sem botão de excluir. Com o erro só
   do consolidado, Meus investimentos continua listando os nomes (P6), então a edição segue alcançável.
5. **Depósitos sem filtro, sem coluna de IR e sem total em R$** (fora da especificação, sem dado na API ou soma no
   front).
6. **J-01 só no Chromium** a partir da carteira vazia (projeto `j01` entre `api-vazia` e `api-dados`); no Firefox, a
   jornada de cadastrar e registrar com dados já existentes.
7. **RN-05 validada no front** com a frase do `DESIGN.md` §7.2 no campo, antes de chamar a API (a emissão e o
   vencimento já estão na lista de investimentos). Sem ela, a pessoa veria "ApplicationDate deve estar entre a emissão
   e o vencimento do título.".
8. **Mensagens de 400 das escritas aparecem como estão**, inclusive com o nome do campo em inglês ("Rate deve ser no
   máximo 500 para títulos indexados a Cdi.", "Título possui aportes e não pode ser removido."), como a L-07 já
   decidiu para as leituras. A L-07 é ampliada com elas (já escrito na `ESPECIFICACAO.md`, marcado "a confirmar na
   aprovação"); quem corrige é a API.

## Relatório

Ao fim: arquivos criados, testes Vitest e Playwright antes e depois (555 Vitest), bundle inicial antes e depois
(96.863 B) e os chunks `investimentos-routes` e `depositos-routes`, cobertura por pasta, capturas da verificação visual
e a mensagem de commit sugerida (`W4: títulos e aportes`).

## Revisão da spec (08/12/2026)

`revisor-arquitetura`: reprovado com 2 bloqueantes, 8 importantes e 9 menores. `revisor-ux`: reprovado com 2
bloqueantes, 12 importantes e 14 menores. Vários achados coincidiam (falha parcial sem resposta, taxa arredondada na
edição, 404 com GUID, lista escondida pelo erro do consolidado, `history.state` no recarregamento).

Incorporados todos os `bloqueante` e `importante`:

- Arquitetura B1 e B2, I9: cadeia de projetos com `j01` e `escritas`, `testMatch`/`testIgnore` explícitos, ajustes no
  `cadastrar.spec` e no `inicio.spec`, depósitos da W4 depois da `FIXED_DATE`, `axe` dos vazios no `api-vazia` (P11).
- Arquitetura I3: `?dataDoDeposito=` em vez de `?data=` no registro, com T-259.
- Arquitetura I4 e UX B1: os dois casos da falha parcial, com T-257 e T-260.
- Arquitetura I5: `AssetsApi` no `providers` da página.
- Arquitetura I6: `core/deposits/deposit-rules.ts`.
- Arquitetura I7 e UX B2: `formatDecimalInput`, T-247 e T-258.
- Arquitetura I8 e UX I3, I12: `rf-choice` com erro, foco e contrato de controle; `rf-checkbox` (P4).
- Arquitetura I10: T-252 (CA-26) e T-216 no CA-09.
- UX I4: `unitLabel` e `inputmode` da taxa (tabela do P7).
- UX I5: textos de 409 e 429 próprios da exclusão.
- UX I6: erro da exclusão logo abaixo do botão.
- UX I7: texto próprio para o 404 das escritas (decisão 2).
- UX I8, I9: foco e anúncio dos filtros, singular, legenda "Filtrar".
- UX I10: regra do ganho em `core/portfolio/gain.ts`.
- UX I11: nota de rodapé pela data usada.
- UX I13: quando um erro some.
- UX I14 e arquitetura M19: com erro só do consolidado, a lista de nomes continua.

Menores incorporados: arquitetura M11 (tabela de campos completa), M12 (Signal Forms antes do P4 e do P7; datas como
string), M13 (só espaços e 120 caracteres), M14 (`route.continue` com `postData`), M15 e UX M19 (`replaceState`), M16
(404), M17 (P12 completo), M18 (mapeamento); UX M15, M16, M17, M18 (rótulo do botão; opacidade do fundo na verificação
visual), M20 (aviso limpo a cada envio; `focusable` no `rf-notice`; leitura dupla no QA), M21 (`novalidate`), M22 ("R$"
e "%" colados), M23, M24, M25, M26 (vigência na dica da data), M27 (diferenças do `CelularInvestimentos`), M28 (campo da
taxa em 360 px com fonte em 200% na verificação visual).

Nenhum achado ficou de fora.
