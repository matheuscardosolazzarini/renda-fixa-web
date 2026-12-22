# Roteiro de QA exploratório — W5 Indexadores e gráficos

Status: **aprovado pelo Matheus em 17/12/2026, versão enxuta (os 28 casos ★ da seção 7), em duas sessões.** Decisões: (1) executar
os 28 casos ★, primeiro a sessão de leitura (Compose só `GET` e Apresentação/Sobre) e depois a da stack e2e semeada; (2) as capturas ficam só no
`scratchpad`, com o prefixo `qa-w5-`, e o relatório descreve como reproduzir cada uma; (3) não há NVDA: vale a árvore de acessibilidade e o
`axe`; o Edge está instalado e entra onde o roteiro prevê; (4) a `node_modules` foi refeita e o `npm run build` passa. O relatório da execução vai para
`docs/QA-W5.md`, no formato da seção 4.

Fontes: `SPEC-W5-EXECUCAO.md` (Regras de tela, P1 a P11, tabela de diferenças do canvas, "Revisão e QA nesta fase" e as
decisões de 17/12/2026), `ESPECIFICACAO.md` (CDI e inflação, Detalhe, Apresentação, Sobre o projeto, J-03, CA-21 a CA-26,
UI-01 a UI-11, RNF-01 a RNF-05, L-05 a L-07), `DESIGN.md` (§4 cor, §8 estados, §9 movimento, §10.2, §11 diferenças da W5,
§12 acessibilidade), `VALIDACAO-W5.md` (o que já está provado, ressalvas e pendências), `ROADMAP.md` e `CLAUDE.md`. O
modelo de formato é o `QA-W4-ROTEIRO.md`; os fragmentos F1 a F10 (`QA-W2-ROTEIRO.md`), F11, F12, F15, F16, F18 e F19
(`QA-W3-ROTEIRO.md`) e F20 a F24 (`QA-W4-ROTEIRO.md`) valem como estão e são citados por número. Os fragmentos novos (F26 a
F32) estão na seção 2.7.

## 1. Objetivo e limites

A W5 é a fase dos **números que se desenham**: o app passa a mostrar gráficos (barras mensais de CDI e inflação, linha de
projeção no Detalhe) e três telas de leitura sem dado da pessoa (CDI e inflação com período na URL, Apresentação, Sobre o
projeto). O que existe para usar:

- **`/cdi-e-inflacao`:** dois acumulados, duas séries de barras mês a mês com "Ver em tabela", atalhos "12 meses" e "Este
  ano", "Escolher datas", período na URL (`?periodo=este-ano`, `?de=&ate=`), URL inválida voltando para 12 meses, e os
  estados vazio, 400, sem resposta de um ou dos dois indicadores e corte depois da última cotação;
- **Detalhe `/investimentos/:id`:** o gráfico de projeção (até 16 pontos, depósitos em degrau, "hoje", linha cheia ou
  tracejada, "cerca de", erro com "Tentar de novo");
- **Apresentação `/`:** cabeçalho e rodapé públicos, âncoras "Como funciona" e "Dúvidas" (também abertas direto em `/#como`),
  seções que aparecem pela rolagem;
- **Sobre o projeto `/sobre-o-projeto`:** números gerados no build, com a data;
- **`rf-choice` de escolha única** (as pílulas do período).

O objetivo é achar o que a spec, os 1.114 testes Vitest, os 385 Playwright sem stack e os 150 com stack não previram,
**fora do caminho feliz**: URL editada à mão, datas nos limites, rede que cai no meio, respostas fora de ordem, teclado e
leitor de tela, zoom e fonte em 200%, 360 a 1440 px, movimento reduzido, cores forçadas, F5, Voltar e Avançar, âncoras
abertas em outra aba, investimento vencido, Tesouro, IPCA+ e muitos depósitos. Quatro famílias de dano merecem atenção
especial, porque só existem quando o app **desenha** número: **barra ou ponto que não bate com a API**, **par errado**
(barras de um período com o acumulado de outro; ponto de um investimento no gráfico de outro), **texto que afirma o que a
API não disse** (a frase do corte, "cerca de", "hoje") e **conteúdo invisível ou translúcido em repouso** (animação por
rolagem).

O roteiro é **caixa-preta**: quem executa não lê `src/` antes de reproduzir o comportamento (só abre o código para
entender um bug já reproduzido; listar nomes de pasta com `ls` para contar componentes é permitido). Quem executa **não
corrige nada** e só cria `docs/QA-W5.md`.

**Já decididos e aceitos (não reabrir como bug; anotar como `OBSERVADO` quando aparecer):**

- Decisões do Matheus de 17/12/2026: a frase neutra do corte do CDI ("O Banco Central ainda não publicou o CDI de todos os
  dias até dd/mm/aaaa."), o "Sem barras para este período." no gráfico com 400, e o `renda-fixa-api` público.
- **L-07** (mensagens de 400 da API como vêm, com datas ISO e termos técnicos): "Data 2019-06-01 fora do período coberto
  pelo calendário (2020-01-01 a 2050-12-31).", "Cotação de IPCA ausente para 2019-06.", "O período não pode passar de 120
  meses: …". Só é achado novo se vier GUID, chave de configuração, JSON cru, "Bad Request", stack, ou se aparecer **sem** o
  cartão e as saídas que o front acrescenta.
- O console com `Failed to load resource ... 400 (Bad Request)` nos estados vazio e 400 (é a resposta real do `/accumulated`;
  `VALIDACAO-W5.md`, ressalvas). Contar quantos aparecem; só é achado se vier erro **além** desse 400 (exceção, `NG0…`).
- O marcador do gráfico de projeção mostra a data que a API usou ("em 16/12/2026"), não "hoje".
- "704 testes automatizados no front" na Sobre o projeto (número da W4; vira 1.114 quando o ROADMAP marcar a W5).
- Sem número que sobe nos acumulados e sem dica ao passar o mouse nos gráficos (decisão da spec). App só escuro (D-10).
- SEO 90 por falta de `meta description` (W6) e CLS de 0,047 no Detalhe em celular (só vira achado acima de 0,1).
- **Pendência aberta, fora da spec:** o formulário de datas continua aberto depois de "Ver o período". Registrar como
  `OBSERVADO` com a recomendação (R08); não é bug.
- Pendências da W4 (R-01 a R-10 do `ROADMAP.md`), hover do `rf-button` e do `rf-nav` (QA-W2-05).

**Fora do alcance (não é bug se faltar):** imagem do front, compose de uso, pré-renderização, `meta description` (W6);
escritas, edição e exclusão (W4); resgate e liquidez; Safari/WebKit; teclado virtual e seletor de data de um celular de
verdade (`NÃO EXECUTADO`, vai como Risco); `npm run numbers` com fonte ausente (coberto por T-263 e T-264 em `node --test`,
e reescreveria o JSON do repositório).

## 2. Preparação

### 2.1 Ambientes (regra absoluta: **o Compose de `../renda-fixa-api` só recebe `GET`**)

| Id | O quê | Onde | Pode escrever? |
|---|---|---|---|
| **L** | **Compose do Matheus** (`../renda-fixa-api`, contêineres `fixedincome-api` e `fixedincome-db`, volume `fixedincome-db-data`), F15 no ar (`/monthly` responde) | API em `http://localhost:8080`; app em `http://127.0.0.1:4340` | **Não. Só `GET`.** Nunca `docker compose` (nem `stop`, `restart`, `up`, `down`) nele |
| **E** | **Stack do ponta a ponta** (`e2e/compose.yml`, projeto `rende-e2e`): PostgreSQL 16 sem volume nomeado + API no SHA da F15 (`4a78c19…`), 1000 escritas por minuto, importação de CDI e IPCA do Banco Central ligada | API em `http://127.0.0.1:18080`; app em `http://127.0.0.1:4350` | **Sim**, só para semear os investimentos `QA-W5 …` (R28 a R38), e pode receber `down -v` (só ela, com `-f e2e/compose.yml -p rende-e2e`) |
| **I** | **Interceptação do Playwright** (`page.route`) sobre L ou E: atraso (resposta real depois), corte (`abort`), resposta fabricada (`fulfill`), relógio e fuso falsos | no navegador | Não toca na API. Rede caindo **é sempre I**, nunca `stop` no Compose |
| **C** | Storybook estático, só para o R52 | `http://127.0.0.1:6120` | Não grava nada |

**Quais casos exigem escrita na API.** Só a **semeadura da stack E** escreve (`POST /api/Assets` e `POST /api/Positions`,
dados `QA-W5 …`), e ela é pré-condição dos casos do Detalhe: **R28 a R38**, a regressão do filtro no **R52** e o Detalhe
no Firefox (**R56**); **R57, R58 e R59** só leem o que a semeadura deixou. Nenhum caso escreve por meio da interface (a W5 não tem formulário que grave). Todos os outros
casos são **só leitura** e rodam em L (ou em qualquer ambiente, no caso de Apresentação e Sobre, que não chamam a API). A
coluna "Grava na API" do quadro da seção 7 diz isso caso a caso.

**Por que ler no Compose (L) e semear na stack (E).** As telas de CDI e inflação só leem cotações públicas (`/accumulated` e
`/monthly`), que o Compose já tem de 2020 em diante: usar L evita esperar a importação do Banco Central na E. O Detalhe precisa
de investimentos de formas conhecidas (vencido, Tesouro, IPCA+, 100 depósitos), que só se criam escrevendo, e isso só na E.

**Como a regra é garantida (não depende de cuidado):**

- O servidor do app de L é iniciado com `--proxy http://localhost:8080` e o de E com `--proxy http://127.0.0.1:18080`. O
  `serve-static` repassa **qualquer método**, então quem protege L é o **F26**, obrigatório em **todo** contexto que abrir a
  4340: aborta e registra qualquer método diferente de `GET` em `/api/`, qualquer porta 8080 direta e qualquer origem que não
  seja a do app. Sem F26 instalado, **não abrir a 4340**.
- Todo contexto que abrir a 4350 instala o **F20** (da W4; trocar a origem para `http://127.0.0.1:4350`): aborta a porta 8080
  e origens externas e registra as escritas.
- Em todo handler de página (`page.route`), terminar com `route.fallback()`, **nunca** com `route.continue()`: o `continue`
  pula a guarda do contexto (o Playwright dá precedência às rotas de página).
- O script de semeadura (`seed-qa-w5.mjs`) **recusa** qualquer endereço que não seja `127.0.0.1:18080`.
- Nenhum comando Docker toca `../renda-fixa-api`, `fixedincome-db-data`, `-p renda-fixa-api` nem `docker compose` sem `-f` e
  `-p` explícitos; o projeto da E é `rende-e2e`.
- Nas telas abertas em L, **não** entrar em `/investimentos/novo`, `/investimentos/:id/editar` nem `/depositos/novo` e **não**
  enviar formulário. O Detalhe de um investimento real (R38, opcional) é só leitura, e o relatório **não copia nome, valor nem
  id** do Matheus: descreve o formato ("um investimento CDB com 3 depósitos").
- Antes do primeiro passo e no fechamento (R01 e R60), contar `Assets` e `Positions` do Compose por `GET` e comparar: o número
  tem de ser o mesmo. Isso é a prova de que nada foi escrito.

**Estado conferido ao escrever este roteiro (17/12/2026; 14 `GET` de leitura em `localhost:8080`, nenhuma escrita, nenhum
`docker compose`):** `localhost:8080/health` e `127.0.0.1:8080/health` respondem 200 (nas fases W3 e W4 a 8080 chegou a ser
ocupada por outro serviço; **conferir de novo no R01**: a resposta de `/health` é o texto `Healthy` e `GET /api/Assets` devolve
o envelope da API). A F15 está no ar. Fatos da API que ancoram os casos (reconferir no dia, as datas andam):

| Chamada | Resposta em 17/12/2026 |
|---|---|
| CDI, `from=2025-12-17&to=2026-12-17` | 200; `effectiveTo` 2026-12-16 (antes de `to`); primeiro mês parcial; 13 itens |
| IPCA, mesmo período | 200; `effectiveTo` 2026-11-30; `isPartial` falso em todos; mês de `from` inteiro |
| CDI `/accumulated`, `from=2026-12-20&to=2026-12-30` | **400** "Não há cotação de CDI publicada no período de 2026-12-20 a 2026-12-30." |
| CDI `/monthly`, mesmo período; IPCA `/monthly`, `2026-12-01` a `2026-12-17`; CDI `2026-01-01` a `2026-01-02` | **200 com `months` vazio e `effectiveTo` nulo** |
| CDI `/accumulated`, `from` igual a `to` | **400** "O período de … está vazio: no CDI a data final não entra no acumulado, …" |
| CDI, `from` depois de `to` | **400** "A data inicial não pode ser posterior à data final." |
| CDI, `2019-06-01` a `2019-12-31`; `2016-02-29` a `2026-02-28` | **400** de calendário ("fora do período coberto pelo calendário (2020-01-01 a 2050-12-31)") |
| CDI `/monthly`, `2016-02-29` a `2026-03-01` | **400** "O período não pode passar de 120 meses: com início em 2016-02-29, a data final vai até 2026-02-28." |
| CDI, `2020-01-01` a `2020-01-31` e `2020-01-02` a `2020-01-03` | 200 (a importação cobre desde janeiro de 2020) |

### 2.2 Build e servidores

O app é o artefato de produção, não o `ng serve`. Na raiz do `renda-fixa-web`:

```bash
npm run build              # app -> dist/renda-fixa-web/browser   (escreve em dist/, ignorado pelo Git; precisa de aprovação)
npm run build-storybook    # só para o R52                       (escreve em storybook-static/)

# app contra o Compose, SÓ LEITURA (ambiente L):
node scripts/serve-static.mjs dist/renda-fixa-web/browser 4340 --spa --proxy http://localhost:8080
# app contra a stack de teste (ambiente E):
node scripts/serve-static.mjs dist/renda-fixa-web/browser 4350 --spa --proxy http://127.0.0.1:18080
# Storybook (ambiente C):
node scripts/serve-static.mjs storybook-static 6120
```

- Cada servidor em segundo plano, guardando o PID para encerrar só os que o QA iniciou. Antes: `netstat -ano | findstr :4340`,
  `:4350`, `:6120` e `:18080` vazios. As portas 4208 e 6107 são do Playwright do projeto (**nada de `npm run test:e2e` nem
  `npm run e2e:api` ao mesmo tempo**), e 4300, 4310, 4321 e 4330 foram de outras sessões: não reutilizar sem conferir de quem são.
- **Pré-condição da `node_modules`:** a `VALIDACAO-W5.md` registrou a `node_modules` do repositório incompleta (um `ng serve` na
  4321 segurava o diretório do Sass). Se ainda estiver, o `npm run build` falha. Opções: (a) o orquestrador refaz o `npm ci`;
  (b) usar o `dist/` mais recente **se** for do commit atual, registrando a data dele. Ponto de aprovação 1.
- O build roda `npm run numbers` (pre-hook), que regrava `src/app/features/sobre/data/project-numbers.json` (ignorado pelo Git).
  A **data do build** é o que a Sobre mostra: registrá-la (2.5).

**Subir a stack E.** O nome do projeto é `rende-e2e`, o mesmo do `npm run e2e:api`, e a porta 18080 também: **os dois não rodam
ao mesmo tempo** (conferir `docker ps` e `docker compose ls`).

```bash
docker compose -f e2e/compose.yml -p rende-e2e up -d      # puxa a imagem da API do GHCR (rede); banco começa vazio
curl -s http://127.0.0.1:18080/health                      # esperado: Healthy (a migração roda antes; pode levar segundos)
curl -s http://127.0.0.1:4350/health                       # esperado: Healthy, vindo do proxy
```

Esperar a importação do Banco Central (até 3 minutos; internet necessária) até `GET /api/Indexes/Cdi/monthly?from=2025-12-17&to=2026-12-17`
trazer `months` e o IPCA também. Sem importação em 5 minutos, os casos do Detalhe que precisam de cotação ficam `NÃO
EXECUTADO: Banco Central fora do ar (L-06)`; os que não precisam (erros, vazios, Apresentação, Sobre, teclado) continuam.

**Parar e subir a API da stack (opcional, R19)**, só na E: `docker compose -f e2e/compose.yml -p rende-e2e stop api` e
`... start api`. O servidor do app devolve então um **502 de verdade** em texto puro, que a spec trata como "sem resposta".
**Nunca** no Compose do Matheus: lá a queda é sempre interceptação (I).

**Derrubar** (só ao final, e só assim):

```bash
docker compose ls                                                                   # conferir os nomes
docker compose -f e2e/compose.yml -p rende-e2e down -v --remove-orphans
```

### 2.3 Dados da stack E (semeadura; única escrita do roteiro)

A stack começa **vazia de propósito**: o que depende dela vazia (Detalhe 404, `/investimentos` vazio) roda **antes** da
semeadura. "HOJE" é a data de hoje em São Paulo no dia da execução (calcular no começo e anotar). Todos os nomes têm o
prefixo `QA-W5` para não se confundir com os `QA-` das fases anteriores. Se a API recusar um cadastro (400), anotar a
mensagem e seguir: a recusa é `OBSERVADO`, não do front.

| Nome | Tipo / indexador / taxa | Emissão → vencimento | Depósitos (data: valor) | Para quê |
|---|---|---|---|---|
| `QA-W5 CDB 3 depósitos` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 1000,00; 2025-08-01: 500,00; 2026-08-03: 750,00 | caminho feliz do gráfico (R28, R32, R33, R34, R36) |
| `QA-W5 Prefixado` | Cdb / PreFixed / 12.5 | 2025-03-03 → 2030-03-03 | 2025-04-01: 2500,00 | nunca projetado (R29) |
| `QA-W5 CDB IPCA+` | Cdb / Ipca / 6 | 2025-03-03 → 2032-03-03 | 2025-04-01: 3000,00 | estimado (R29) |
| `QA-W5 Tesouro IPCA+` | TreasuryBond / Ipca / 6 | 2025-03-03 → 2040-05-15 | 2025-04-01: 3000,00 | asterisco e nota (R29) |
| `QA-W5 CDB vencido` | Cdb / Cdi / 100 | 2024-01-02 → 2026-06-01 | 2024-02-01: 5000,00 | vencido (R30) |
| `QA-W5 Tesouro vencido` | TreasuryBond / Ipca / 6 | 2024-02-15 → 2026-08-15 | 2024-03-01: 4000,00 | Tesouro depois do vencimento: sem asterisco (R29) |
| `QA-W5 Vence ontem`, `Vence hoje`, `Vence amanhã` | Cdb / Cdi / 100 | HOJE−400 dias → HOJE−1, HOJE, HOJE+1 | HOJE−100 dias: 1000,00 | "hoje" colado no fim do eixo (R30, R35) |
| `QA-W5 Depósito no vencimento` | Cdb / Cdi / 100 | 2026-06-01 → 2027-06-01 | 2027-06-01: 100,00 (se a API aceitar) | eixo de 0 dias (R30) |
| `QA-W5 Um depósito recente` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | HOJE−7 dias: 100,00 | "hoje" colado ao primeiro depósito (R30, R35) |
| `QA-W5 Dep. mesmo dia` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2026-03-02: 100,00, 200,00, 300,00; 2026-03-03: 50,00 e 60,00 | depósitos repetidos no dia (R31) |
| `QA-W5 Dep. virada` | Cdb / Cdi / 100 | 2023-12-01 → 2034-12-01 | 2023-12-31: 100,00; 2024-01-01: 100,00; 2024-02-29: 100,00; 2024-03-01: 100,00; 2025-01-01: 100,00 | véspera com virada de mês, de ano e 29/02 (R31) |
| `QA-W5 Depósitos 06`, `07`, `30`, `100` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 6, 7, 30 e 100 depósitos semanais de 100,00 a partir de 2025-01-06 (o 100º cai em 2026-11-30) | regra dos "até 5 seguintes" e do teto de 16 pontos (R31) |
| `QA-W5 Sete dígitos` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 1234567,89 | rótulos largos (R35) |
| `QA-W5 Dez dígitos` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 9999999999,99 (a API pode recusar) | extremo (R35) |
| `QA-W5 Centavo` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | HOJE−30 dias: 0,01 | valores quase iguais (R35) |
| `QA-W5 Taxa mínima` | Cdb / PreFixed / 0.000001 | 2025-01-02 → 2035-01-02 | 2025-02-03: 100,00 | menor igual a maior: linha no meio (R35) |
| `QA-W5 Vence 2050` | Cdb / Cdi / 100 | 2026-01-02 → 2050-12-31 | 2026-02-02: 1000,00 | último dia do calendário (R33) |
| `QA-W5 Vence 2052` | Cdb / Cdi / 100 | 2026-01-02 → 2052-01-02 | 2026-02-02: 1000,00 | projeção do vencimento recusada pela API: gráfico não aparece (R33) |
| `QA-W5 Sem depósito` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | nenhum | sem gráfico (R38) |
| `QA-W5 ` + 113 caracteres sem espaço (120 no total) | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 100,00 | `<h1>` com nome longo (R36) |
| `QA-W5 <img src=x onerror=alert(1)> & "x" 😀 עברית` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 100,00 | HTML e RTL no `<h1>` (R36) |

**Script de semeadura** (grava em arquivo no `scratchpad`, **não** no repositório):

```js
// scratchpad/seed-qa-w5.mjs   —   node seed-qa-w5.mjs
const API = 'http://127.0.0.1:18080';
if (new URL(API).origin !== 'http://127.0.0.1:18080') throw new Error('Só a stack de teste (18080).');
const HOJE = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });          // aaaa-mm-dd
const soma = (iso, dias) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10); };
const post = async (path, body) => {
  const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) console.error('RECUSADO', path, JSON.stringify(body).slice(0, 120), j.message); return j.data;
};
const asset = (name, assetType, indexType, rate, issueDate, maturityDate, issuer = 'Banco QA') =>
  post('/api/Assets', { name, issuer, assetType, indexType, rate: String(rate), issueDate, maturityDate });
const deposit = (a, investedAmount, applicationDate) => a && post('/api/Positions', { assetId: a.id, investedAmount, applicationDate });
// ... uma chamada por linha da tabela; os 100 semanais com soma('2025-01-06', 7 * i)
```

### 2.4 Ferramentas

| Ferramenta | Para quê |
|---|---|
| MCP `playwright` (Chromium): `browser_navigate`, `browser_resize`, `browser_press_key`, `browser_snapshot`, `browser_take_screenshot`, `browser_evaluate`, `browser_run_code_unsafe` | Teclado, viewport, rede (F29), relógio (F32), preferências (F6), capturas |
| MCP `chrome-devtools`: `emulate` (viewport, toque, CPU, rede), `take_snapshot` (árvore de acessibilidade), `list_console_messages`, `list_network_requests`, `get_css_styles`, `lighthouse_audit` | Acessibilidade, console, rede, estrangulamento, Lighthouse |
| **Firefox do Playwright** (já em `%LOCALAPPDATA%\ms-playwright`; **não instalar nada**), por script Node no `scratchpad` (F16) | R56 e as conferências de RNF-02 |
| `@axe-core/playwright` e `axe-core` (já em `node_modules`) | R59 |
| Leitor de tela (NVDA, Narrador), se existir | R26, R46. Sem ele: árvore do Chrome, espião F12 e `NÃO EXECUTADO: sem leitor de tela` para o que só ele mostra |
| `curl` e `fetch` direto em `localhost:8080` (**só `GET`**) e `127.0.0.1:18080` | Conferir a tela contra a API (F27, F28) e semear a E |

Capturas e scripts temporários vão para o `scratchpad` da sessão (nunca para o repositório; guardar no repositório as que
sustentam um bug é o ponto de aprovação 4). O MCP `playwright` recria `.playwright-mcp/` na pasta do projeto: usar caminhos do
`scratchpad` nos nomes de arquivo e, no fim, apagar só essa pasta e registrar.

### 2.5 Registro do ambiente (primeira seção do `QA-W5.md`)

Data e hora (e o fuso da máquina), `git rev-parse --short HEAD` e `git status --short | wc -l` (o trabalho da W5 está sem
commit; a `VALIDACAO-W5.md` contou 96 entradas), nome do `main-*.js` e do `styles-*.css` do `dist` testado, **data e hora do
build** (é a data que a Sobre deve mostrar), versões do Chromium e do Firefox, versão do Node, tag da imagem da API da stack
E (`docker compose -f e2e/compose.yml -p rende-e2e images`), o que responde em `localhost:8080/health` e `127.0.0.1:8080/health`
(é a única requisição ao Compose antes de qualquer guarda), a **contagem de `Assets` e `Positions` do Compose** (só os
números), as portas usadas, e, **no começo e no fim da sessão**, `effectiveTo` do CDI e do IPCA para o período de 12 meses (a
importação a cada 6 horas pode mudá-los no meio).

### 2.6 Como provocar cada estado difícil (e o que fica `REAL` ou `FORÇADO`)

Cada caso diz a coluna **Modo**. `REAL` = a resposta vem da API do ambiente. `REAL, relógio falso` = a API responde de verdade
a pedidos feitos com a data falsa do navegador (F32). `FORÇADO` = `page.route` fabrica a resposta (F21). Atraso e corte (F29)
não fabricam dado: o atraso devolve a resposta real depois e o corte é falha de rede.

| Estado | Como | Modo |
|---|---|---|
| Período sem cotação (CA-23) | `?de=2026-12-20&ate=2026-12-30`; só feriado `?de=2026-01-01&ate=2026-01-02`; IPCA do mês corrente `?de=2026-12-01&ate=2026-12-17` | REAL (L) |
| Corte (CA-22) | "12 meses" (hoje depois da última cotação), `ate` no futuro | REAL (L) |
| Deflação (acumulado negativo) | IPCA de jul a set de 2022 (`?de=2022-07-01&ate=2022-09-30`); conferir antes pelo `/accumulated` que é negativo | REAL (L); FORÇADO se a API não der negativo |
| 400 do calendário | `?de=2019-06-01&ate=2019-12-31` | REAL (L) |
| 400 de 120 meses | só o `/monthly`; a tela barra antes (R06); fabricar para ver o texto | FORÇADO |
| Sem resposta | F29 `cortar` (`connectionreset`, `connectionrefused`, `internetdisconnected`), `setOffline(true)` | FORÇADO (queda), REAL (502 da stack E parada, R19) |
| Prazo de 15 s estourado | F29 `atrasar` com 20 s, resposta real depois | FORÇADO (atraso), resposta REAL |
| 500, 502, 503, 404, 429 em leitura; 200 com corpo malformado | F21 (envelope) e variantes sem envelope | FORÇADO |
| Resposta fora de ordem | F29 com atraso por contador (a 1ª chamada mais lenta que a 2ª) | REAL com atraso |
| 1º de janeiro, 29/02, virada de ano e de mês, fuso | F32 (`page.clock`) e `timezoneId` | REAL, relógio falso |
| Chunk de rota que não carrega | `route.abort()` no arquivo `*-routes-*.js` | FORÇADO |
| API que cai no meio | F29 `cortar` ligado depois da primeira tela (L e E); `stop api` só na E | FORÇADO / REAL (E) |

### 2.7 Fragmentos novos (F1 a F10, F11, F12, F15, F16, F18, F19 e F20 a F24 valem como estão)

**F26. Guarda de somente leitura do Compose, guarda de origem e registro de bloqueios** (obrigatório em **todo** contexto que
abrir a 4340; instalar **antes** de `goto`; `browser_run_code_unsafe`, função `async (page) => { ... }`)

```js
const ORIGEM = 'http://127.0.0.1:4340';
globalThis.__bloqueios = [];
await page.context().route('**/*', (route) => {
  const r = route.request(); const u = new URL(r.url());
  if (u.port === '8080') { __bloqueios.push(['PORTA 8080 DIRETA', r.method(), u.href]); return route.abort(); }
  if (u.protocol.startsWith('http') && u.origin !== new URL(ORIGEM).origin) { __bloqueios.push(['ORIGEM EXTERNA', r.method(), u.href]); return route.abort(); }
  if (u.pathname.toLowerCase().startsWith('/api/') && r.method() !== 'GET') { __bloqueios.push(['ESCRITA TENTADA', r.method(), u.href]); return route.abort(); }
  return route.fallback();
});
```

Qualquer `ESCRITA TENTADA` ou `PORTA 8080 DIRETA` é achado **Alta** e a sessão em L para até entender. `ORIGEM EXTERNA` é **Alta**
(D-10). Os `curl` do QA não passam por aqui: valem as regras da 2.1.

**F27. Cruzar a tela de CDI e inflação com a API** (nenhum valor esperado escrito à mão; só formatação). Abrir antes as duas
tabelas ("Ver em tabela"), porque `innerText` não inclui `<details>` fechado. Editar `from` e `to` com o período que a tela usou
(da URL; nos atalhos, o par que o F29 registrou):

```js
async () => {
  const [from, to] = ['AAAA-MM-DD', 'AAAA-MM-DD'];
  const pct = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const norm = (s) => s.replace(/[  ]/g, ' ');
  const texto = norm(document.body.innerText + ' ' + document.body.textContent);
  const ausentes = [];
  for (const idx of ['Cdi', 'Ipca']) {
    const get = async (rota) => (await (await fetch(`/api/Indexes/${idx}/${rota}?from=${from}&to=${to}`)).json());
    const acc = await get('accumulated'); const mon = await get('monthly');
    if (acc.data) { const t = `${pct.format(acc.data.accumulatedPercentage)}%`; if (!texto.includes(t)) ausentes.push([idx, 'acumulado', t]); }
    for (const m of mon.data?.months ?? []) { const t = `${pct.format(m.variationPercentage)}%`; if (!texto.includes(t)) ausentes.push([idx, m.month, t]); }
    ausentes.push([idx, 'resumo', acc.data ? 'acc 200' : `acc ${acc.statusCode}`, `${mon.data?.months?.length ?? 'sem'} meses`, `effectiveTo ${mon.data?.effectiveTo ?? acc.data?.effectiveTo ?? 'nulo'}`]);
  }
  return { ausentes };
}
```

As linhas `resumo` não são falhas: dizem o que a API devolveu (estado, nº de meses, `effectiveTo`) para comparar com o que a tela
mostrou (dados, vazio, 400, corte). Todo o resto de `ausentes` é falha.

**F28. Cruzar o gráfico de projeção do Detalhe com a API** (abrir antes o "Ver em tabela" do gráfico):

```js
async () => {
  const id = location.pathname.split('/').filter(Boolean).pop();
  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const norm = (s) => s.replace(/[  ]/g, ' ');
  const tabela = [...document.querySelectorAll('table')].find((t) => /receberia/i.test(t.textContent));
  const linhas = [...tabela.querySelectorAll('tbody tr')].map((tr) => [...tr.cells].map((c) => norm(c.textContent)));
  const out = [];
  for (const [data, valor] of linhas) {
    const [, d, m, a] = /(\d{2})\/(\d{2})\/(\d{4})/.exec(data);
    const r = await (await fetch(`/api/Assets/${id}/projection?referenceDate=${a}-${m}-${d}`)).json();
    const projetado = /"isProjected":true|"isEstimated":true/.test(JSON.stringify(r.data));
    const cerca = /cerca de/i.test(valor);
    out.push({ data, valorBate: valor.includes(norm(BRL.format(r.data.totalNetAmount))), cerca, projetado });
  }
  return { pontos: out.length, datas: out.map((x) => x.data), falhas: out.filter((x) => !x.valorBate || x.cerca !== x.projetado) };
}
```

**F29. Registro de leituras, atraso e corte por padrão de URL** (só `fallback` e `abort`; `fulfill` só pelo F21)

```js
globalThis.__leituras = [];
page.on('request', (r) => { const u = new URL(r.url()); if (/^\/api\//i.test(u.pathname))
  __leituras.push({ t: Date.now(), m: r.method(), url: u.pathname.replace(/^\/api/i, '') + u.search }); });
const atrasar = (re, ms) => page.route(re, async (route) => { await new Promise((ok) => setTimeout(ok, ms)); await route.fallback(); });
const cortar = (re, motivo = 'connectionreset') => page.route(re, (route) => route.abort(motivo));
// só o /monthly do CDI lento na 1ª chamada e rápido na 2ª (resposta velha chega depois da nova):
let n = 0; await page.route(/\/api\/indexes\/cdi\/monthly/i, async (route) => { const i = ++n; await new Promise((ok) => setTimeout(ok, i === 1 ? 4000 : 200)); await route.fallback(); });
// cortar um indicador:  await cortar(/\/api\/indexes\/ipca\//i);     todos:  await page.unrouteAll({ behavior: 'ignoreErrors' });
// zerar e ler o que a tela pediu depois de uma ação:  () => { const e = [...__leituras]; __leituras.length = 0; return e.map((x) => `${x.m} ${x.url}`); }
```

Usar para provar: quantas leituras uma ação fez, com que `from` e `to`, que **nenhuma** leitura saiu com data inválida, com `from`
igual a `to` ou com `from` depois de `to`, e que as 13 vagas do gráfico não refazem pedido na troca de data.

**F30. Opacidade e movimento da Apresentação** (rodar a cada passo de rolagem, ou uma vez no fim)

```js
() => {
  const efetiva = (e) => { let o = 1; for (let n = e; n; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; };
  const secoes = [...document.querySelectorAll('main section')].map((s) => { const r = s.getBoundingClientRect(); const cs = getComputedStyle(s);
    return { id: s.id || (s.querySelector('h2')?.textContent ?? '').slice(0, 24), topoPct: Math.round(r.top / innerHeight * 100), opacidade: +(+cs.opacity).toFixed(2), transform: cs.transform }; });
  const textos = [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main summary, main a, main button, main dd, main dt')]
    .filter((e) => e.getClientRects().length && e.textContent.trim() && e.getBoundingClientRect().bottom > 0 && e.getBoundingClientRect().top < innerHeight)
    .map((e) => [e.tagName, e.textContent.trim().slice(0, 26), +efetiva(e).toFixed(2)]).filter(([, , o]) => o < 0.99);
  return { rolagem: Math.round(scrollY), suporta: CSS.supports('animation-timeline: view()'), animacoes: document.getAnimations().length, secoes, translucidos: textos.slice(0, 15) };
}
```

**F31. Sobreposição de rótulos de um gráfico** (rodar com o gráfico à vista; ignora pares em que um contém o outro)

```js
() => {
  const raiz = document.querySelector('svg[role="img"]')?.closest('section') ?? document.body;
  const itens = [...raiz.querySelectorAll('text, [class*="label"], [class*="axis"], [class*="marker"]')].filter((e) => e.getClientRects().length && e.textContent.trim());
  const colisoes = [];
  for (let i = 0; i < itens.length; i++) for (let j = i + 1; j < itens.length; j++) {
    if (itens[i].contains(itens[j]) || itens[j].contains(itens[i])) continue;
    const a = itens[i].getBoundingClientRect(), b = itens[j].getBoundingClientRect();
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 1 && h > 1) colisoes.push([itens[i].textContent.trim().slice(0, 18), itens[j].textContent.trim().slice(0, 18), Math.round(w), Math.round(h)]);
  }
  const svg = document.querySelector('svg[role="img"]')?.outerHTML ?? '';
  return { rotulos: itens.length, colisoes: colisoes.slice(0, 20), temNaNNoSvg: /NaN|Infinity|undefined/.test(svg) };
}
```

**F32. Relógio e fuso do navegador** (não toca na API; muda o que o front acha que é "hoje" e a API responde de verdade ao pedido
feito com essa data)

```js
await page.clock.setFixedTime(new Date('2028-02-29T15:00:00-03:00'));      // antes do goto
// meia-noite de São Paulo: 2026-12-31T23:59:59-03:00  e  2027-01-01T00:00:00-03:00
// fuso do aparelho diferente: novo contexto com { timezoneId: 'Asia/Tokyo', locale: 'en-US' } (F16)
// atravessar a meia-noite com a página aberta:  await page.clock.install({ time: ... }); await page.clock.fastForward('00:02:00');
```

## 3. O que fica de fora por já estar coberto

Não se repete aqui (Vitest, Playwright e `VALIDACAO-W5.md`). O roteiro só **estende** nas bordas da coluna da direita.

| Já provado | O roteiro faz diferente |
|---|---|
| CA-21 a CA-23 (T-274, T-281, T-282, T-284 a T-291, T-305, T-306), em componente e contra a API real | URL editada, bordas de calendário, relógio falso, respostas fabricadas, **corrida** com atraso por chamada, queda no meio (R04 a R07, R12, R15 a R19) |
| J-03 pelo teclado no Chromium e no Firefox com `axe`, URL e F5 (T-304) | Voltar e Avançar **dentro** da jornada, estados de erro e vazio, formulário com erro, períodos de 84 meses (R03, R08 a R11, R26) |
| Geometria das barras e leiaute por largura em componente (T-268 a T-275, `grafico-mensal.spec.ts`) | Combinações de largura × fonte × número de meses **na página**, redimensionar ao vivo, valores de borda fabricados (R22, R24) |
| `axe` nas telas da W5 nos estados iniciais (`axe-w5.spec.ts`, `axe.spec.ts`), Lighthouse 100 | `axe` **depois de interação**, no meio da animação, com tabela e formulário abertos (R59) |
| Sem rolagem horizontal de 360 a 1440 px nas telas da W5 (`rolagem-horizontal-w5`) e movimento reduzido nas barras, na linha e na Apresentação | **Fonte em 200% real do navegador, zoom 400%, espaçamento de texto, paisagem**; trocar a preferência com a página aberta (R27, R36, R45, R25, R37, R44) |
| Gráfico do Detalhe: datas dos pontos, véspera, tracejado, "cerca de", erro (T-292 a T-298, `detalhe-grafico.spec.ts`) | Dados hostis (100 depósitos, mesmo dia, 29/02, eixo de 0 dias), **troca de investimento com resposta atrasada**, valores de 10 dígitos, colisão de rótulos (R30 a R35) |
| Apresentação: sem chamada à API, âncoras levam o foco, sem texto translúcido ao fim (T-299 a T-302) | **Hash em recarga fria e em nova aba, mesma âncora duas vezes, cabeçalho fixo cobrindo o título, janela alta, impressão, JS desligado** (R41 a R44) |
| A Sobre mostra os números do token e a data (T-303); o gerador com as cópias reais (T-263, T-264) | **Conferir cada número e cada frase contra a fonte à mão**, a data contra o build (R48, R49) |
| `rf-choice` de escolha única em componente (T-267) | Dois grupos na mesma página, valor fora das opções, toque, foco no Firefox, regressão do filtro (R52) |

## 4. Severidade, status e formato do relatório

### 4.1 Severidade

| Severidade | Definição | Exemplos específicos da W5 |
|---|---|---|
| **Alta (bloqueante)** | Uma pessoa não consegue usar, ou o app mostra algo **errado sem avisar**. Falha de WCAG 2.2 A ou AA em fluxo principal. Toda escrita ou requisição direta ao Compose do Matheus | Barra, acumulado ou ponto do gráfico diferente da API; barras de um período com o acumulado de outro (CA-21); ponto de um investimento no gráfico de outro; "cerca de" ausente num ponto projetado ou presente num que não é (UI-09); frase de corte que afirma o que a API não disse; `NaN`, `undefined`, `null`, `Invalid Date` ou valor inventado na tela; tela em branco ou exceção por URL editada, resposta estranha ou chunk que não carrega e não deixa saída; texto **translúcido ou invisível em repouso** na Apresentação (CA-26); animação com movimento reduzido (CA-26); rolagem horizontal entre 360 e 1440 px; foco preso ou perdido; seção que some atrás do cabeçalho fixo e não dá para ler; número ou frase da Sobre sem fonte; escrita ou porta 8080 direta |
| **Média** | Falha de WCAG AA com contorno, desvio claro da spec, do `DESIGN.md` ou do canvas sem perder a função, quebra de layout em borda realista, mensagem técnica **além** do aceito na L-07, erro de console além do 400 aceito | Rótulos sobrepostos; texto cortado a 200%; alerta duplicado; anúncio ausente ou repetido; foco que vai ao `<body>`; botão "Tentar de novo" sem nome que o distinga; front e API discordando do limite de 10 anos; âncora que não rola na segunda vez; nova aba que não chega na seção; frase da Apresentação fora da spec ("pra você", "Entrar") |
| **Baixa** | Cosmético, borda extrema irreal, inconsistência de texto, melhoria | 1 px; "De novembro de 2026 a novembro de 2026."; "-0,00%"; rótulo do eixo a 120 meses que pula um ano a mais do que precisa |
| **Risco** | Não é defeito comprovado: limitação de ferramenta, decisão de projeto com custo ou comportamento que a spec deixa em aberto. Vai com a recomendação de quem decide | Leitor de tela real não usado; Edge ausente; JS desligado; chunk que falha (spec cala); formulário de datas que fica aberto; leitura dupla do alerta com foco; Voltar que não restaura a rolagem |

Qualquer achado **Alta** dá `COM BUGS BLOQUEANTES`. Só Média, Baixa e Risco dá `SEM BUGS BLOQUEANTES`, com a lista do que o
Matheus deve decidir. Diferença Chromium × Firefox: se o Firefox quebra função ou mostra dado errado, é Alta (RNF-02); se só
difere no visual com contorno, Média.

### 4.2 Status de cada caso

`OK`, `BUG` (com o número), `RISCO`, `OBSERVADO` (comportamento aceito ou que a spec não decide, só anotado) ou `NÃO EXECUTADO`
(com o motivo). Cada linha de resultado leva o **ambiente** (L, E, I, C) e o **modo** (`REAL`, `REAL, relógio falso`,
`FORÇADO`). Não invente resultado.

### 4.3 Identificadores e formato de cada bug no `docs/QA-W5.md`

Casos: `QA-W5-R01` a `QA-W5-R60`. Bugs: `QA-W5-B01…` (Alta, Média, Baixa). Riscos: `QA-W5-K01…`. (Não reaproveitar o `R-nn` dos riscos
da W4, para não colidir com os casos.)

```
### QA-W5-Bnn  <título curto, no sintoma>
- **Severidade:** Alta | Média | Baixa     **Caso:** QA-W5-Rnn     **Navegador:** Chromium | Firefox | ambos     **Frequência:** sempre | às vezes (n de m)     **Modo:** REAL | REAL, relógio falso | FORÇADO
- **Ambiente:** L, E, I ou C; navegador e versão; viewport (largura x altura x escala); preferências (movimento, cores, fonte, zoom); URL exata
- **Passos:** 1. ... 2. ... (executáveis por outra pessoa; teclas como `Tab`, `Shift+Tab`, `Enter`; fragmentos usados)
- **Esperado:** o que deveria acontecer, com a fonte (CA-xx, UI-xx, RNF-xx, D-xx, Regras de tela, DESIGN §x, WCAG x.x.x ou bom senso)
- **Obtido:** o que aconteceu, com o valor medido (px, texto lido na árvore, URL final, instantes das requisições, `from` e `to` enviados)
- **Captura:** caminho absoluto (e a saída do fragmento)
- **Teste que provaria a correção:** nome em português e onde viveria (Vitest `...spec.ts` ou Playwright `e2e/...spec.ts`)
```

O relatório tem: ambiente; uma seção por caso com status, ambiente, modo e o que foi visto (inclusive o que passou, em uma
linha); bugs por severidade; **dados criados** (nomes `QA-W5` na stack E, destruída no fim, e "nenhum" no Compose, com a
contagem antes e depois); riscos e `NÃO EXECUTADO`; estado final do que foi derrubado; veredito `SEM BUGS BLOQUEANTES` ou
`COM BUGS BLOQUEANTES`.

## 5. Convenções de execução

- **Ordem recomendada:** R01 → casos de **L** (R02 a R27, R39 a R51, R53, R55, R57, R58) → a stack E: antes da semeadura os casos
  que dependem dela vazia (Detalhe 404 do R38) → **semear** → R28 a R38 → R19 opcional com `stop api` **por último** na E →
  R52 (C) → R54, R56, R59 → R60. A stack recomeça do zero a cada sessão (`down -v`, `up`, esperar a importação, semear de novo).
- Console e rede abertos o tempo todo: ao fim de cada caso, `list_console_messages` e `list_network_requests` e `__bloqueios`
  (F26) ou `__escritas` (F20). Qualquer erro além do 400 aceito, aviso do Angular (`NG0…`), requisição fora da origem do app
  ou escrita **que o caso não pediu** é achado.
- **Padrão** = Chromium, 1280x720, escuro, movimento permitido (`no-preference`), sem `forced-colors`, fonte padrão,
  armazenamento vazio, aba única, F26 (L) ou F20 (E) instalado. Voltar ao padrão antes de cada caso. **Atenção:** o
  Playwright do projeto roda com movimento **reduzido** (DESIGN §12); o MCP, não. Casos de movimento dizem qual usar.
- **Teclado e mouse** nos casos de interação. Rótulos e textos esperados vêm da spec: conferir a **frase inteira**, o U+00A0
  depois de "R$", o sinal de menos que o `Intl` pt-BR usa, "dd/mm/aaaa" e mês por extenso em minúsculas.
- **Cada número da tela é conferido contra a API** (F27 e F28), nunca contra um valor escrito à mão. A conferência é de texto
  formatado: nenhuma conta.
- **A data de "hoje" muda.** Antes de cada sessão, registrar a data de São Paulo, o `effectiveTo` do CDI e do IPCA e o número de
  meses do "12 meses"; todo esperado que dependa deles (frase do corte, "De dd/mm a dd/mm") é lido da API **naquele dia**.
- Toda captura de caso que sustenta um bug.

---

## 6. Casos

Cada caso traz: **Amb.**, **Grava na API**, **Modo**, **Fonte**, objetivo, passos, **Esperado** e a severidade se falhar.
Larguras do RNF-03: **320** (extra), **360**, **390**, **640**, **641**, **768**, **1024**, **1280**, **1440**. "Fonte 200%"
= fonte padrão do navegador em 32 px (F16), não zoom.

### Área A — Linha de base

#### QA-W5-R01. Linha de base e proteções (15 min) ★
**Amb.:** L e E | **Grava na API:** não | **Modo:** REAL | **Fonte:** regras da seção 2.1, D-10, D-14
**Objetivo:** provar o que está sendo testado e que as proteções funcionam **antes** de abrir qualquer tela.
**Passos:** (1) registrar o ambiente (2.5), inclusive o que responde em `localhost:8080/health` e `127.0.0.1:8080/health`. (2)
`curl -s localhost:8080/api/Assets`: o envelope da API (e **só a contagem** de `Assets` e de `Positions` vai ao relatório). (3)
Confirmar a F15 no Compose: `GET /api/Indexes/Cdi/monthly?from=...&to=...` com `months`. Se der 404, todo caso de L fica
`NÃO EXECUTADO: Compose antes da F15`. (4) Subir as 4340 e 4350 (2.2) e `curl` em `/health` das duas. (5) Instalar F26 num
contexto e, de dentro da página em 4340: `fetch('/api/Assets', { method: 'POST', body: '{}' })`, `fetch('http://127.0.0.1:8080/health')` e
`fetch('https://example.com/')` têm de ser **abortados** e aparecer em `__bloqueios`. Mesma prova do F20 na 4350. (6) Abrir as
cinco rotas (`/`, `/cdi-e-inflacao`, `/sobre-o-projeto`, `/inicio`, `/investimentos`): `list_network_requests` (só `GET`
à API; Apresentação e Sobre sem nenhuma chamada), console, `localStorage`, `sessionStorage`, cookies, `lang` do `<html>`, `<meta
name="viewport">`.
**Esperado:** nenhuma requisição à 8080 direta, a outra origem ou de escrita; console limpo; `lang="pt-BR"`; sem
`user-scalable=no`; armazenamento vazio. **Se falhar:** requisição externa ou de escrita (Alta); `viewport` bloqueando zoom (Alta,
WCAG 1.4.4); erro de console (Média).

### Área B — CDI e inflação: período e URL

#### QA-W5-R02. "12 meses" contra a API, campo a campo (25 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** CA-21, CA-25, Regras de tela (A tela de CDI e inflação; Formatação), UI-01, UI-02, D-07
**Objetivo:** a visão padrão mostra exatamente o que a API devolve, formatado, e nada mais.
**Passos:** (1) abrir `/cdi-e-inflacao` sem query. `<h1>` "CDI e inflação" e a frase "Os dois números que mais mexem com a renda fixa. Os
valores vêm do Banco Central e do IBGE e são atualizados sozinhos."; dois cartões "O CDI rendeu" e "A inflação foi de" com o
acumulado em destaque. (2) F29: exatamente **quatro `GET`** (`/api/indexes/cdi/monthly`, `/cdi/accumulated`, `/ipca/monthly`,
`/ipca/accumulated`) com `from` = hoje menos um ano e `to` = hoje (São Paulo), **nenhuma** a `/api/Indexes/{tipo}?from=` (a
chamada antiga saiu). (3) Abrir as duas tabelas e rodar F27 com esse par: `ausentes` vazio. (4) Frases do cartão: CDI "De
dd/mm/aaaa a dd/mm/aaaa." (com `from` e `effectiveTo` **da API**, não o pedido) e "Um investimento de 100% do CDI aplicado no
início e resgatado no fim do período rendeu isso, antes do imposto."; inflação "De <mês> a <mês>." por extenso e "É quanto, em
média, os preços subiram."; nenhuma frase "Nos últimos 12 meses". (5) Os dois `<details>` "O que é o CDI?" e "O que é o IPCA?" com os textos da spec,
fechados por padrão. (6) `<title>` da aba. (7) Duas casas em todo percentual ("0,70%"); vírgula decimal; sem "NaN".
**Esperado:** tudo bate com a API; nenhum valor aparece sem origem na API. **Se falhar:** valor diferente (Alta, CA-21);
frase do período com o pedido em vez do usado (Alta, decisão 4); "Nos últimos 12 meses" (Média).

#### QA-W5-R03. "Este ano" e período escolhido contra a API; URL e F5 (25 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** CA-21, J-03, Regras de tela (Período), D-09
**Passos:** (1) clicar "Este ano": URL `?periodo=este-ano`; F29 mostra `from=2026-01-01` e `to` = hoje; "Este ano" ligada e "12 meses"
desligada; F27 sem `ausentes`. (2) "Escolher datas": o formulário abre com **o período atual** nos dois campos; digitar `02/03/2026` e
`30/09/2026`, "Ver o período": URL `?de=2026-03-02&ate=2026-09-30`; nenhum atalho ligado; linha "Você escolheu de 02/03/2026 a
30/09/2026."; cartões, barras e tabela batem com a API (F27) e o período do cartão é o que a API usou (`from` e
`effectiveTo`), que pode ser diferente do pedido. (3) F5 em cada uma das três: mesma visão, mesmos valores. (4) Voltar a "12
meses" pelo atalho: a URL fica sem query e a linha "Você escolheu" some. (5) Colar a URL do período escolhido em **outra aba** e
em um contexto novo: igual. (6) A tabela do período escolhido: o mês parcial do começo ("mar/2026, a partir de 02/03/2026") e o do fim
no formato da spec.
**Esperado:** o período vive na URL e só nela (D-09); F5 não perde nada. **Se falhar:** F5 que volta a "12 meses" com período
escolhido (Média, decisão 3); valores diferentes da API (Alta).

#### QA-W5-R04. URL editada à mão: matriz (35 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Período: "voltam para '12 meses' com `replaceState`, sem chamar a API com eles"), T-278, D-09, UI-04
**Objetivo:** nenhuma URL esquisita derruba a tela, chama a API com lixo ou deixa o histórico preso.
**Passos:** abrir cada URL **por recarga fria** (e depois por colagem na barra com a tela já aberta) e anotar: URL final, se
`history.length` mudou (esperado: não, é `replaceState`), as leituras (F29: nenhuma com a data inválida), qual atalho está
ligado, o que a tela mostra, o console e se **Voltar** sai sem ficar preso.

| # | Query | Esperado |
|---|---|---|
| 1 | `?periodo=ano`, `?periodo=`, `?periodo=ESTE-ANO` | desconhecido: volta a 12 meses (`?periodo=este-ano` exato é o único válido) |
| 2 | `?periodo=este-ano&de=2026-03-02&ate=2026-09-30` | a spec não diz quem vence: **OBSERVADO** com a regra real e a recomendação |
| 3 | `?de=2026-03-02` (sem `ate`), `?ate=2026-09-30` (sem `de`), `?de=2026-03-02&ate=` | incompleto: volta a 12 meses |
| 4 | `?de=abc&ate=def`, `?de=2026-3-2&ate=2026-9-30`, `?de=20260302&ate=20260930`, `?de=02/03/2026&ate=30/09/2026` | formato inválido: volta a 12 meses |
| 5 | `?de=2026-02-30&ate=2026-09-30`, `?de=2026-13-01&ate=2026-09-30`, `?de=2026-00-10&ate=2026-09-30`, `?de=2026-02-29&ate=2026-09-30` (2026 não é bissexto) | dia que não existe: volta a 12 meses |
| 6 | `?de=2028-02-29&ate=2028-06-30` | data válida (2028 é bissexto), no futuro: **não** é inválida; a tela mostra o que a API disser (vazio) |
| 7 | `?de=2026-09-30&ate=2026-03-02` (invertidas), `?de=2026-03-02&ate=2026-03-02` e `?de=2026-12-17&ate=2026-12-17` (iguais) | volta a 12 meses, **sem** chamar a API (que responderia o 400 técnico de período vazio) |
| 8 | `?de=2016-02-29&ate=2026-03-01` (mais de 10 anos), `?de=2020-01-01&ate=2030-01-02` | volta a 12 meses |
| 9 | `?de=2020-01-01&ate=2030-01-01` (10 anos exatos, `ate` no futuro) | válida (R06) |
| 10 | `?de=2026-03-02&ate=2026-09-30&ate=2026-10-31`, `?de[]=2026-03-02`, `?de[x]=1&ate=2026-09-30` | o Angular entrega array: nunca exceção; volta a 12 meses ou usa o primeiro, de forma estável |
| 11 | `?DE=2026-03-02&ATE=2026-09-30`, `?Periodo=este-ano` | outros nomes: ignorados, 12 meses |
| 12 | `?de=2026-03-02&ate=2026-09-30&x=1&y=%` e `#abc` no fim | o resto da query é preservado ou descartado de forma estável; `%` solto sem exceção; âncora sem efeito |
| 13 | `?de=<script>alert(1)</script>&ate=2026-09-30`, `?de=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E` | formato inválido; **nada** executado nem refletido na tela |
| 14 | `?de=2026-03-02%0A&ate=2026-09-30`, `?de=%202026-03-02&ate=2026-09-30`, dígitos arábico-índicos `٢٠٢٦-٠٣-٠٢` e de largura total `２０２６-０３-０２` | formato inválido: 12 meses |
| 15 | `?de=0000-01-01&ate=2026-09-30`, `?de=9999-12-31&ate=9999-12-31`, `?de=` com 300 caracteres | sem exceção; 12 meses |
| 16 | `/cdi-e-inflacao/?de=2026-03-02&ate=2026-09-30` (barra final) | anotar: abre ou página não encontrada |

**Esperado:** nunca tela em branco nem exceção; nenhum HTML refletido; a data inválida nunca vai à API; a reescrita da URL não cria
entrada de histórico (o botão Voltar não fica preso na URL inválida). **Se falhar:** exceção ou branco, HTML executado,
leitura com data inválida ou Voltar preso (Alta); data inválida mantida na URL (Média).

#### QA-W5-R05. Limites do calendário e das cotações (30 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** CA-22, CA-23, Regras de tela (A tela), UI-09, L-07, "Fora de escopo" (calendário e início das cotações são da API)
**Objetivo:** para cada período válido na URL, a tela mostra o **mesmo estado** que a API dá (dados, vazio ou 400) e nunca inventa.
**Passos:** para cada URL abaixo, rodar F27 (e `curl` direto na API) e comparar **estado, número de meses e `effectiveTo`** com o que a tela mostra:

| Período | Para quê |
|---|---|
| `?de=2020-01-01&ate=2020-01-31` e `?de=2020-01-02&ate=2020-01-03` | início do calendário e das cotações (uma cotação só) |
| `?de=2019-12-31&ate=2020-01-31`, `?de=2019-06-01&ate=2019-12-31` | antes do calendário (400 do CDI) e cotação ausente do IPCA (R16) |
| `?de=2026-12-12&ate=2026-12-14` | só fim de semana |
| `?de=2026-01-01&ate=2026-01-02` | só feriado (200 com `months` vazio) |
| `?de=2026-12-01&ate=2026-12-17` | 1º do mês até hoje: IPCA vazio, CDI com dados |
| `?de=2026-06-01&ate=2027-06-01` | `ate` no futuro por URL (o `max` do campo não vale na URL): corte |
| `?de=2026-12-20&ate=2026-12-30` | só depois da última cotação |
| `?de=2026-12-16&ate=2026-12-17` | `de` = `effectiveTo` do 12 meses (fronteira) |
| `?de=2049-01-01&ate=2050-12-31`, `?de=2050-12-01&ate=2051-01-01` | fim do calendário (400 do CDI) |

**Esperado:** cada estado igual ao da API (CA-22, CA-23); mensagem do 400 como vem (L-07); nenhum "NaN", "undefined", "null" ou "Invalid
Date"; console só com o 400 aceito. **Se falhar:** estado diferente do da API (Alta); texto inventado (Alta, UI-09); texto técnico além
do aceito (Média).

#### QA-W5-R06. Dez anos e 120 meses: o front concorda com a API? (25 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Período: "de 29/02/2016 vai até 28/02/2026, como o `AddMonths(120)` da API"), RN-20, T-279
**Objetivo:** o limite de 10 anos do front e o de 120 meses da API caem no mesmo dia, em todas as viradas.
**Passos:** para cada par `de`/`ate`, pelo **formulário** e pela **URL**, anotar se o front aceita, volta a 12 meses ou mostra
"Escolha um período de até 10 anos.", e comparar com a API direta (`/monthly`: 200 ou 400 "O período não pode passar de 120
meses"). Pares (sempre `de` ≥ 2020 para a API não cair no calendário): `2020-01-01`/`2030-01-01` (válido) e `2030-01-02`
(inválido); `2020-01-31`/`2030-01-31`; `2020-02-29`/`2030-02-28` (válido) e `2030-03-01` (inválido); `2024-02-29`/`2034-02-28`
e `2034-03-01`; `2020-03-31`/`2030-03-31`; `2020-08-31`/`2030-08-31`; `2020-12-31`/`2030-12-31`. Para comparar com o caso
da spec, também `2016-02-29`/`2026-02-28` (o front aceita; a API recusa por **calendário**, não por 120 meses: o 400 aparece na tela, R16).
Em dia útil real, `de=2020-01-02` até hoje (84 meses) não pode ser recusado.
**Esperado:** o front e a API **concordam em todos os pares**. **Se falhar:** o front aceita e a API recusa (a pessoa vê um 400 técnico para
um período que a tela deixou escolher: Média); o front recusa o que a API aceitaria (Média, a pessoa não alcança um período válido).

#### QA-W5-R07. Relógio: 29/02, 1º de janeiro, virada de mês e de ano, F5 em outro dia (25 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL, relógio falso | **Fonte:** Regras de tela (Período: "29/02 vira 28/02 no ano sem ele", "Este ano em 1º de janeiro tem `from` igual a `to`"), D-07
**Passos:** com F32 e F29 (a API responde de verdade ao pedido feito com a data falsa): (a) hoje = 2028-02-29: "12 meses" pede
`from=2027-02-28&to=2028-02-29`; (b) hoje = 2027-03-01: `from=2026-03-01`; (c) hoje = **2027-01-01 00:00 em São Paulo**: "Este ano" tem `from`
igual a `to` e a tela mostra o **estado vazio dos dois indicadores, sem nenhuma leitura de índice** (F29 vazio) e sem o 400 técnico
do período vazio; o botão "Ver os últimos 12 meses" aparece; "12 meses" no mesmo dia funciona; (d) `?periodo=este-ano` aberto em 2026-12-31
23:59:59-03:00 e recarregado depois da meia-noite: `from` passa de 2026-01-01 para 2027-01-01 (o atalho **continua** "Este ano"); (e)
2026-12-31 e 2027-12-31: "Este ano" vai de 1º de janeiro a hoje; (f) virada de mês (30/11 para 1/12; 28/02 para 01/03 de 2027); (g) **atravessar a
meia-noite com a página aberta** (`fastForward`): a tela não muda sozinha; F5 muda; registrar; (h) contexto `Asia/Tokyo` com o relógio em
2026-12-31T20:00:00Z (já é 1º de janeiro em Tóquio, ainda 31/12 em São Paulo): "hoje" é o de **São Paulo** (D-07), o `max` dos campos de data
também; (i) relógios de 1970, 2019 e 2051: a tela continua decente.
**Esperado:** as contas de período usam só a string e a data de São Paulo. **Se falhar:** `from` errado em 29/02 ou na virada (Alta, D-07); leitura com
`from` igual a `to` ou 400 técnico no 1º de janeiro (Média, spec); data do aparelho em vez da de São Paulo (Alta).

#### QA-W5-R08. "Escolher datas": regras, mensagens, foco e `aria-expanded` (35 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Período), D-08, UI-04, CA-24, T-279, T-290
**Passos:** (1) "Escolher datas" é um botão **fora** do grupo "Período", com `aria-expanded` falso e depois verdadeiro. O formulário traz
"De" e "Até" preenchidos com o período atual, `max` no DOM igual a hoje, e "Ver o período". Como fecha (clicar de novo, Esc)? Anotar. (2) Validações, com a mensagem
**exata** no campo, `aria-invalid`, o foco no **primeiro** campo com erro e **nenhuma leitura** (F29): "De" vazio "Escolha a data de início."; "Até"
vazio "Escolha a data final."; os dois vazios (quais mensagens, em que ordem?); "Até" igual a "De" e anterior: "Escolha uma data depois de dd/mm/aaaa." (com a data digitada em
"De"); mais de 10 anos: "Escolha um período de até 10 anos."; datas antes de 2020: o front **não** valida (a API devolve 400, R16). (3) Período válido: "Ver o período"
troca a URL, o anúncio "Valores de dd/mm/aaaa a dd/mm/aaaa." sai **uma vez**, `polite` (F12), o **foco fica no botão "Ver o período"**; o formulário **continua aberto**
(pendência: `OBSERVADO` com a recomendação, `aria-expanded` continua verdadeiro). (4) Fechar e reabrir com outro período aplicado: os campos refletem o período atual? e o
que foi digitado e não aplicado? Anotar. (5) Corrigir o erro: a mensagem some quando? (6) Enter em qualquer campo envia; **duplo clique** em "Ver o período" = uma troca (F29: um par de leituras
por indicador); Espaço no botão. (7) `aria-describedby` do campo com erro; lido uma vez. (8) 360 px e fonte 200%: os dois campos de data nativos não estouram.
**Esperado:** mensagens e foco como na spec. **Se falhar:** mensagem diferente ou no campo errado (Média); leitura enviada com campo inválido (Alta); foco no `<body>` depois de enviar (Média, WCAG 2.4.3).

#### QA-W5-R09. Campos de data hostis (25 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** D-08, UI-04, CA-24; Chromium e Firefox (o `<input type="date">` difere)
**Passos:** no formulário de R08: (1) digitar segmento a segmento; setas ↑ e ↓ mudam o dia, o mês e o ano; Backspace limpa um segmento (data parcial = valor vazio): "Escolha a data de início." (2) ano
com 5 ou 6 dígitos (`20260`, `275760`): o campo entrega um valor que o front **não pode** mandar à API (F29: nenhuma leitura com ano de 5 dígitos); mensagem decente. (3) `0001-01-01` a hoje (mais de 10 anos). (4) "Até" **amanhã** digitado à mão (o `max` é hoje, mas o `<form>` pode ter `novalidate`):
o front aceita? a API responde? O que a tela diz? **OBSERVADO** com a regra real. (5) Colar "17/12/2026" (o input date não aceita). (6) Botão de limpar e calendário nativos: escolher no calendário dispara o mesmo que digitar. (7) Idioma do navegador `en-US` mostra mm/dd/aaaa: **não é do app**, só anotar. (8) Nome acessível "De" e "Até" na árvore.
**Esperado:** nenhuma exceção; nenhuma leitura com valor inválido; mensagens coerentes. **Se falhar:** exceção, leitura com data impossível ou tela em branco (Alta).

#### QA-W5-R10. Atalhos (`rf-choice` de escolha única) e a linha "Você escolheu" (30 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Período: atalhos, linha do período escolhido), D-10, CA-24, T-267, T-290
**Passos:** (1) a árvore: um grupo nomeado "Período" com dois **rádios** ("12 meses", "Este ano"); "Escolher datas" é um botão separado, não um rádio. (2) Mouse: **clicar na ligada não a desliga** e não faz leitura nova
(F29); clicar na outra liga e desliga a primeira; o foco **fica** no controle usado. (3) Teclado: `Tab` entra no grupo; **setas** mudam a seleção (rádio nativo: cada seta já troca o período e
dispara leitura e anúncio): observar o que acontece com quatro setas seguidas (fila de leituras e de anúncios; a resposta velha não pode vencer, R12); `Espaço` seleciona; `Home` e `End`. (4) Com período escolhido à mão, **nenhum rádio** fica ligado: `Tab`
entra pelo primeiro; as setas ligam. (5) A linha "Você escolheu de dd/mm/aaaa a dd/mm/aaaa." só com período escolhido, com as datas **pedidas** (da URL), não as da API; some no atalho; não é anunciada à parte. (6) O estado ligado se vê **sem cor** (marca de
seleção); hover só onde há `hover: hover` (emular toque: o hover não gruda); alvo de 44 px em 390 (F3); quebra de linha em 360 e fonte 200%. (7) Sincronia: F5, Voltar e URL editada à mão com o atalho certo.
**Esperado:** como a spec. **Se falhar:** clicar na ligada desliga ou relê (Média); nenhum anúncio ou duplo (Média); foco no `<body>` (Média, WCAG 2.4.3); estado só pela cor (Média, WCAG 1.4.1).

#### QA-W5-R11. Voltar, Avançar, F5 e nova aba (30 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** D-09, Regras de tela (Período), UI-08 (espírito), T-134 (W3)
**Passos:** (1) sequência: sem query → "Este ano" → período escolhido A (`2026-03-02` a `2026-09-30`) → período escolhido B (`2026-06-01` a `2026-06-30`) → "12 meses". **Voltar** quatro vezes e **Avançar**
quatro: a cada passo, a URL, o atalho ligado, a linha "Você escolheu", os campos do formulário (se aberto), os cartões, as barras e a tabela (F27) **concordam entre si**; o `<h1>` certo; o foco não vai ao `<body>`. (2)
`history.length` por troca: **a troca válida cria entrada** (a reescrita de URL inválida, não, R04). (3) F5 em cada passo; duplicar a aba; colar a URL em outra aba. (4) **F5 e Voltar durante a carga** (atraso de 4 s numa leitura): a resposta atrasada do período antigo
**não** sobrescreve a tela. (5) Entrar em `/inicio` e voltar: o período volta (a URL carrega). (6) Abrir uma URL inválida (R04), depois **Voltar**: não fica preso. (7) Abrir o formulário, digitar sem aplicar, Voltar: o campo
mostra o da URL ou o digitado? Anotar.
**Esperado:** a URL manda sempre. **Se falhar:** campo, atalho ou valores fora de sincronia com a URL (Alta); resposta antiga na tela (Alta, CA-21); Voltar preso (Alta).

#### QA-W5-R12. Troca rápida e corrida entre respostas (30 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL com atraso (F29) | **Fonte:** CA-21, Regras de tela ("troca de período: o par anterior fica na tela, com `aria-busy`…"), T-282
**Passos:** (1) 10 trocas seguidas entre os atalhos, por teclado e por mouse. Ao final, o que está na tela é o do **último** período e URL, atalho, linha, cartões, barras e tabela contam a mesma história. (2) Atraso por contador (F29): a 1ª chamada do
`/monthly` do CDI lenta (4 s) e a 2ª rápida; depois o contrário; depois `/accumulated` lento e `/monthly` rápido. Com um observador a cada 100 ms (registrar: texto do hero, "De dd/mm a dd/mm" do cartão e a primeira linha da tabela), **nunca** aparecem barras de um período
com o acumulado de outro. (3) Durante a espera: o par anterior continua na tela, a região tem `aria-busy="true"`, **sem** esqueleto e **sem** cartão em branco. (4) **Estado por indicador:** atraso só no IPCA: o cartão do CDI já troca; o do IPCA mantém o par antigo com `aria-busy`, sem
misturar. (5) Trocar com o formulário aberto. (6) Trocar e **sair da rota** antes da resposta: nenhum erro de console, nenhuma atualização. (7) A resposta do período antigo chega **depois** do erro do período novo: não ressuscita. (8) Quantos anúncios saem em 10 trocas (F12): um por troca, `polite`, nada atrasado.
**Esperado:** o par é sempre do mesmo período. **Se falhar:** barras com acumulado de outro período ou resposta velha vencendo (Alta, CA-21); esqueleto na troca (Média); erro de console depois de sair (Média).

### Área C — CDI e inflação: estados e conteúdo

#### QA-W5-R13. O corte (CA-22) (30 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** CA-22, UI-09, Regras de tela (A tela: "CA-22, só com corte"), DESIGN §8 e §11 (decisão de 17/12/2026)
**Passos:** (1) "12 meses": `effectiveTo` do CDI antes de `to`: o cartão diz "O Banco Central ainda não publicou o CDI de todos os dias até 17/12/2026." (com o **`to` pedido**), em `--color-text-muted` (computed) nos atalhos; **não** diz "Você pediu", **não** diz qual dia tem taxa. (2) Mesmo corte em "Escolher datas" (`ate` = hoje): a frase
em `--color-text` (destaque). (3) Inflação: "A inflação mais recente divulgada pelo IBGE é a de novembro de 2026." (mês de `effectiveTo`), sempre muted. (4) **Sem corte** não há frase nenhuma (UI-09): período todo no passado (`?de=2026-03-02&ate=2026-09-30`). (5) **Fronteira:** descobrir pela API o último `to` com
`effectiveTo` igual a `to` e o dia seguinte: a frase aparece **se e só se** `effectiveTo` < `to` (comparação de string ISO); `ate` num sábado ou domingo; no IPCA, `ate` = último dia do último mês publicado (sem frase) e o dia seguinte (com frase). (6) Um indicador com corte e o outro sem: cada cartão com a sua frase (F27 `resumo`).
(7) Frase em 360 px e fonte 200%: quebra sem cortar.
**Esperado:** a frase aparece exatamente quando a API cortou. **Se falhar:** frase sem corte ou corte sem frase (Alta, UI-09); texto antigo "Você pediu até" (Média, decisão do Matheus); cor errada (Baixa).

#### QA-W5-R14. Período do cartão, "o que o número quer dizer" e o sinal negativo (30 min)
**Amb.:** L (+ I) | **Grava na API:** não | **Modo:** REAL; FORÇADO para o zero | **Fonte:** Regras de tela (A tela), decisão 4, CA-21, CA-25
**Passos:** (1) CDI: "De dd/mm/aaaa a dd/mm/aaaa." com `from` e `effectiveTo` da API em três períodos: 12 meses (com corte), um no passado (`effectiveTo` = `to`: "De 02/03/2026 a 30/09/2026."), um de 1 dia útil. (2)
IPCA: "De <mês por extenso> a <mês>."; período de **um mês só** (`?de=2026-11-01&ate=2026-11-30`): o texto "De novembro de 2026 a novembro de 2026." (Baixa se parecer estranho). (3) Relógio (F32, REAL com relógio falso): hoje = 2026-11-10 e 2026-12-01 com "12 meses": o
IPCA mostra 12 ou 13 meses conforme o dia e **a frase não promete "12 meses"**; o gráfico do IPCA tem 13 barras quando o mês de `to` já saiu. (4) **Deflação REAL:** `?de=2022-07-01&ate=2022-09-30` (conferir pela API que o acumulado é negativo): "É quanto, em média, os preços **caíram**.", o número com o sinal do `Intl` pt-BR ("-1,31%"), cor
**não** é a única pista; o hero não perde o sinal. (5) FORÇADO (F21): acumulado `0`, `-0.001` ("-0,00%": o que diz a frase?) e `0.004`. (6) CDI nunca diz "caíram".
**Esperado:** frase do período usado, não do pedido; o sinal sempre presente. **Se falhar:** "subiram" com número negativo (Alta, CA-21); sinal que some (Alta); período pedido no lugar do usado (Alta).

#### QA-W5-R15. Vazio (CA-23): um e dois indicadores (30 min) ★
**Amb.:** L e I | **Grava na API:** não | **Modo:** REAL; FORÇADO onde dito | **Fonte:** CA-23, UI-04, Regras de tela (A tela: vazio), DESIGN §8, T-281, T-286
**Passos:** (1) **Os dois vazios** (`?de=2026-12-20&ate=2026-12-30`): dois cartões com ícone da marca e as frases exatas ("Não há CDI publicado neste período. O CDI só existe em dias úteis e sai no dia útil seguinte." / "A inflação deste período ainda não saiu. O IBGE
divulga a de cada mês no mês seguinte."), o botão "Ver os últimos 12 meses" (o período não é o padrão); no lugar de **cada** gráfico só "Sem barras para este período.", **sem** SVG, tabela, "Ver em tabela" nem botão; o 400 do `/accumulated` **nunca** aparece. (2) **Só um vazio** (`?de=2026-12-01&ate=2026-12-17`: IPCA vazio, CDI com dados): o outro indicador segue com cartão e barras. (3) No padrão, **sem** o botão (FORÇADO: `months` vazio no 12 meses). (4)
**O `/monthly` decide:** atraso de 6 s só no `/accumulated`: o vazio aparece quando o `/monthly` chega, sem esperar. (5) FORÇADO: `/monthly` vazio com `/accumulated` 200 (decide o `/monthly`: vazio); `/monthly` com meses e `/accumulated` 400 (erro, não vazio). (6)
Clicar "Ver os últimos 12 meses": URL limpa, anúncio do período, **para onde vai o foco** quando o botão some (WCAG 2.4.3; anotar). (7) Só feriado, só fim de semana, um dia útil só. (8) O vazio **não** tem `role="alert"` (não é falha). (9) Sair do vazio por outro atalho: o cartão volta com dados.
**Esperado:** vazio sem gráfico quebrado. **Se falhar:** SVG ou tabela vazios (Alta, CA-23); 400 técnico no lugar do vazio (Alta); foco perdido no `<body>` (Média).

#### QA-W5-R16. 400 da API e as saídas (30 min) ★
**Amb.:** L e I | **Grava na API:** não | **Modo:** REAL; FORÇADO para o texto hostil | **Fonte:** Regras de tela (A tela: erro 400), UI-05 (espírito), D-06, L-07, DESIGN §8 e §11, T-287
**Passos:** (1) `?de=2019-06-01&ate=2019-12-31`: cada cartão mostra a **mensagem que a API deu àquele indicador**; anotar o texto de cada um (CDI do calendário, IPCA "Cotação de IPCA ausente…"). As **ações**: "Escolher outras datas" (abre o formulário, `aria-expanded` verdadeiro, **foco no "De"**) e "Ver os últimos 12 meses" (só com período diferente do padrão); **nenhum** "Tentar de novo" (repetir
não resolve). (2) No lugar de cada gráfico só "Sem barras para este período." (o mesmo texto do vazio), sem `role="alert"`, sem botão. (3) Quantos `role="alert"` há e o que o F12 anuncia (dois cartões, dois textos: aceitável, mas
registrar). (4) Um 400 só num indicador: o outro com dados (REAL se achar; senão FORÇADO). (5) "Ver os últimos 12 meses": sai do erro, foco. (6) Console: o 400 aceito, **quantos** por troca. (7) FORÇADO: 400 com `message` de 500 caracteres, com HTML (`<img src=x onerror=alert(1)>`), quebras de linha e emoji: quebra
de linha sem estourar, escapado, sem executar. (8) 400 com `message` nula ou vazia: um texto decente, não "null" nem cartão vazio. (9) O erro some quando o período muda para um bom.
**Esperado:** mensagem como vem (L-07), saída para outro período, sem repetir. **Se falhar:** GUID, JSON cru, "Bad Request" ou stack (Média, além do aceito); "Tentar de novo" num 400 (Média, spec); sem saída (Alta); HTML executado (Alta).

#### QA-W5-R17. Sem resposta: um indicador, o outro, os dois (30 min) ★
**Amb.:** L e I | **Grava na API:** não | **Modo:** FORÇADO (queda) | **Fonte:** Regras de tela (A tela: sem resposta, "os dois sem resposta"), UI-04, DESIGN §8, T-288, T-289
**Passos:** com F29 `cortar` por padrão de URL. (a) só o CDI (`/api/indexes/cdi/`): "Não conseguimos carregar o CDI agora. Tente de novo em alguns instantes." com "Tentar de novo"; o IPCA com dados; o gráfico do CDI só "Não conseguimos carregar o gráfico." (sem
`role="alert"` e sem botão). (b) só o IPCA ("…a inflação agora…"). (c) **os dois**: **um aviso só** no alto da área dos cartões, "Não conseguimos carregar o CDI e a inflação agora. Tente de novo em alguns instantes.", com **um** "Tentar de novo" que repete as quatro leituras; contar `role="alert"` = 1 (F12). (d)
só o `/monthly` cortado, e só o `/accumulated` cortado com meses presentes: erro do indicador (CA-21: barras novas nunca com acumulado velho). (e) Tipos de falha: `connectionreset`, `connectionrefused`, `internetdisconnected`, `timedout`, `setOffline(true)`, 502 de texto puro (R19 na E). (f) "Tentar de novo": F29 mostra que repete só as leituras do **indicador** (ou as quatro, no aviso dos dois); `unroute` e clicar:
os dados voltam sem F5; **para onde vai o foco**; com a falha ainda ligada, o aviso é mostrado e **anunciado de novo**. (g) Nenhum texto fala em "seus dados" nem em "conexão". (h) Troca de período com um indicador caído e depois voltar a um período bom.
**Esperado:** textos e botões exatos; um alerta só para os dois. **Se falhar:** dois alertas iguais (Média, UI-04 da spec); "Tentar de novo" que refaz leituras demais (Baixa) ou não faz nada (Alta); gráfico em branco sem texto (Média).

#### QA-W5-R18. 500, 502 e corpos estranhos (30 min)
**Amb.:** L e I | **Grava na API:** não | **Modo:** FORÇADO (F21) | **Fonte:** D-06 (desembrulho e `require-fields`), UI-09, UI-04, Regras de tela (500 e erro de leitura)
**Passos:** fabricar respostas em `/monthly` e `/accumulated`: (a) 500 com envelope e 500 com HTML: "a mensagem genérica" e "Tentar de novo"; 502, 503 e 504 de texto puro; 404 e 429 em leitura. (b) 200 com `data: null`, `months: null`, `months` ausente, mês sem `variationPercentage`, `variationPercentage` string ("1,5", "abc") e 1e21, `accumulatedPercentage` nulo,
`effectiveTo` malformado (`31/12/2026`), `month` malformado (`2026-13-01`, `abc`), `from` depois de `effectiveTo`, meses fora de ordem ou **repetidos**, 600 meses, `isPartial` ausente, ano `0000`. (c) `success: false` com 200; corpo HTML com 200 (portal cativo). (d) Cada caso em cada indicador e nos dois.
**Esperado:** nunca tela em branco; nunca "NaN", "undefined", "null", "Invalid Date" nem "[object Object]"; erro tratado como erro de leitura; console sem exceção não tratada. **Se falhar:** valor inventado ou exceção (Alta, UI-09, D-06); texto técnico (Média).

#### QA-W5-R19. A API cai e volta no meio da troca; prazo de 15 s (30 min)
**Amb.:** L e I; E opcional | **Grava na API:** não (na E só para e religa a API) | **Modo:** FORÇADO; REAL na E | **Fonte:** CA-21, Regras de tela (troca de período, sem resposta), D-06 (prazo de 15 s da chamada inteira), W3 S34/S36
**Passos:** (1) Dados na tela; ligar `cortar` em tudo de `/api/indexes/` e trocar o período: o par anterior fica com `aria-busy`, depois **erro por indicador**; o que sobra do par antigo? Anotar. (2) A queda depois de **uma** das duas leituras do período novo ter respondido (`/monthly` responde,
`/accumulated` cortado): erro do indicador, **sem** mostrar barras novas com acumulado velho. (3) `/accumulated` com atraso de **20 s** com `/monthly` já com meses: aos 15 s a leitura falha como "sem resposta"; `aria-busy` não fica preso para sempre; "Tentar de novo" existe; a resposta que chega aos 20 s **não ressuscita** a tela. (4) Cair e voltar
(`unroute`) e trocar de novo: ok. (5) `context.setOffline(true)` e `false`: nada acontece sozinho (OBSERVADO). (6) **E, opcional e REAL:** `docker compose -f e2e/compose.yml -p rende-e2e stop api` com a 4350 aberta e trocar o período: o 502 em texto puro do servidor do app é tratado como "sem resposta"; `start api` e "Tentar de novo" recupera.
**Esperado:** nenhum estado preso. **Se falhar:** `aria-busy` eterno ou resposta tardia vencendo (Alta); barras novas com acumulado velho (Alta, CA-21).

#### QA-W5-R20. Carregando, rede lenta e CPU lenta (25 min)
**Amb.:** L e I | **Grava na API:** não | **Modo:** REAL com atraso | **Fonte:** UI-04, DESIGN §8 ("nada pula de lugar"), R2 (W3), F19
**Passos:** (1) primeira leitura com atraso de 3 s: **esqueleto** do cartão e do gráfico **no formato final**, `<h1>` já presente, `aria-busy`. (2) `emulate` com 3G e CPU 6x e F19: registrar o CLS (esperado perto de zero); nada pula quando os dados chegam. (3) Atraso só no IPCA: o CDI já mostra dados e o IPCA, esqueleto, **cada um com o seu**.
(4) Clicar um atalho enquanto carrega. (5) Voltar durante a carga. (6) O esqueleto some também quando vira erro e quando vira vazio. (7) Esqueleto com movimento reduzido: sem brilho. (8) 390 e 1280.
**Esperado:** como o DESIGN §8. **Se falhar:** salto de layout visível (Média); `<h1>` ausente na carga (Alta, R2).

### Área D — Gráfico mensal e tabela

#### QA-W5-R21. Barras e legenda contra a API (30 min)
**Amb.:** L (+ I) | **Grava na API:** não | **Modo:** REAL; FORÇADO se a API não der deflação | **Fonte:** CA-21, CA-25, O gráfico mensal (cores e forma, legenda), D-07 (exceção de geometria), DESIGN §4.1
**Passos:** (1) CDI de 12 meses: tantas barras quanto `months` (12 ou 13), em ordem cronológica; os **dois meses das pontas** com contorno **tracejado e sem preenchimento**; legenda "Em %." sempre e "Contorno tracejado: mês contado só em parte." só quando há parcial. (2) IPCA de 12 meses: **sem** tracejado (a API nunca
marca parcial) e **sem** a frase do tracejado. (3) **Deflação REAL** (`?de=2022-06-01&ate=2022-12-31`): a barra negativa **desce da linha de base**, em coral (`--color-chart-tax`), com o sinal no rótulo ("-0,68%"); a legenda "Meses em que os preços caíram ficam abaixo da linha, em coral." **só** quando há mês negativo (nunca no CDI). (4) Alturas **proporcionais**: medir os `rect` e conferir
altura/|valor| igual para todas (±1 px) e o maior absoluto na altura útil (geometria é a exceção permitida). (5) Rótulos = F27, duas casas. (6) Eixo: mês curto ("dez") e o **ano em linha própria, uma vez por ano**. (7) Hover: nada muda e nenhum `title` (decisão). (8) A linha de base visível (`--color-border-field`, 3,28:1) e é ela que separa positivo de negativo.
**Esperado:** barras e rótulos = API. **Se falhar:** barra com valor diferente (Alta); negativo acima da linha ou sem sinal (Alta); tracejado no IPCA (Média).

#### QA-W5-R22. O leiaute pela largura (45 min) ★
**Amb.:** L e I | **Grava na API:** não | **Modo:** REAL (3, 12 a 13, 24, 25, 60 e 84 meses); FORÇADO (1 e 120 meses) | **Fonte:** O gráfico mensal (leiaute pela largura disponível), RNF-03, T-271, T-275
**Passos:** matriz de **número de meses** {1, 3, 12/13, 24, 25, 60, 84, 120} × **largura** {320, 360, 390, 640, 641, 768, 1024, 1280, 1440} × **fonte** {padrão, 200%}. Em cada célula: F1 (rolagem horizontal), F31 (sobreposição), o leiaute escolhido (1 colunas com rótulos, 2 barras horizontais até 24 meses, 3 colunas sem rótulo de valor
acima de 24), rótulos legíveis, "Ver em tabela" presente. Reais: 12 a 13 meses (padrão), 24 (`?de=2024-12-01&ate=2026-11-30`), 25, 60 e 84 (`?de=2020-01-02` até hoje). Conferir: (a) o leiaute depende da **largura medida**, **não só da contagem**: mudar a fonte para 200% muda onde a troca acontece; (b) acima de 24 meses o eixo mostra só o ano e **pula anos**
quando não cabem; (c) o texto do gráfico **não é escalado pelo `viewBox`**: redimensionar a janela mantém o tamanho do rótulo; (d) **redimensionar ao vivo** de 1440 a 320 em passos (ResizeObserver): sem piscar, sem erro, sem rolagem horizontal; (e) rótulo do valor mais largo (maior valor e sinal) em 360 px; (f) 25 meses em 360 px: o valor não aparece no gráfico, e está na tabela.
**Esperado:** nenhum rótulo sobreposto, sem rolagem horizontal, de 360 a 1440, nas duas fontes. **Se falhar:** rolagem horizontal (Alta, RNF-03); rótulos sobrepostos (Média); leiaute que não segue a largura (Média).

#### QA-W5-R23. "Ver em tabela" (30 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** D-11, CA-21, CA-25, O gráfico mensal ("Ver em tabela"), WCAG 2.4.6, T-273
**Passos:** (1) o `<details>` fechado por padrão; nome para o leitor de tela "Ver em tabela" mais "o CDI mês a mês" (texto oculto); abre por clique, `Enter` e `Espaço`; o `<summary>` é o **único foco** do gráfico. (2) `rf-table` com `<caption>` "CDI mês a mês" ou "Inflação mês a mês" e as colunas "Mês" e "CDI no mês" ou "Inflação no mês"; um mês por linha; "dez/2025" curto com ano. (3) O **pedaço do mês parcial** nas três formas: "dez/2025, a partir de 15/12/2025" (`from` fora do dia 1), "dez/2026, até 15/12/2026"
(fim antes do mês seguinte), "dez/2026, de 14/12/2026 a 15/12/2026" (os dois): produzir cada uma com períodos reais (`?de=2026-12-03&ate=2026-12-10` dá a terceira) e conferir **sem o fim exclusivo** da API. (4) Valores = F27 e = rótulos das barras. (5) Abrir, trocar o período: a tabela fica aberta ou fecha? Anotar. (6) 84 linhas: altura, rolagem da página, `Tab`. (7) 360 px e 200%: sem rolagem
horizontal (a tabela vira cartões?). (8) A árvore: `table`, `caption`, `columnheader`, `cell`; o sinal negativo na célula. (9) Dois `<details>` de tabela independentes.
**Esperado:** tabela = barras = API. **Se falhar:** valor diferente (Alta); sem `<caption>` ou nome ambíguo (Média, WCAG 2.4.6); rolagem horizontal (Alta).

#### QA-W5-R24. Valores de borda das barras (30 min)
**Amb.:** L e I | **Grava na API:** não | **Modo:** FORÇADO (F21 em `/monthly`) | **Fonte:** O gráfico mensal (geometria: "com o maior absoluto zero…", "o resultado só desenha e nunca vira texto"), T-268, T-274, UI-09
**Passos:** fabricar `months` com: todos em `0.000000` (13 meses); um mês só; um mês gigante e o resto minúsculo (barras de 0 px: visíveis?); um negativo grande; `-0.001` (rótulo "-0,00%"); `1e6` ("1.000.000,00%" estoura o rótulo?); `0.004`; 6 casas; 120 meses; mês de 1 dia (`from` = `effectiveTo`); meses fora de ordem. Para cada: F31 (`temNaNNoSvg` deve ser falso), console
(nenhum "Error: <rect> attribute height: Expected length, 'NaN'"), rolagem horizontal, legenda correta (tracejado só com parcial), tabela coerente.
**Esperado:** só a linha de base quando tudo é zero; nenhum `NaN` em atributo; nada da geometria vira texto. **Se falhar:** `NaN` ou `Infinity` no SVG ou erro no console (Alta); rótulo estourando (Média); "-0,00%" (Baixa).

#### QA-W5-R25. Movimento e cores forçadas do gráfico mensal (25 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** CA-26, T-276, T-277, DESIGN §4, §9, §12, F5, F6
**Passos:** (1) `no-preference`: as barras crescem da base com atraso pequeno entre elas (`getAnimations`), na primeira carga e **a cada troca de período**; nada pisca na troca. (2) `reduce`: `getAnimations()` vazio e as barras já na altura final no primeiro quadro. (3) **Trocar a preferência com a página aberta** (F6), durante uma animação e antes da troca de período seguinte. (4)
`forced-colors: active`: barras e base em `CanvasText`, o **parcial continua tracejado e distinguível**, a deflação distinguível pelo sinal e pela posição, foco do `<summary>` visível, a pílula selecionada visível sem cor, o ícone do vazio. (5) Esquema claro: o app continua escuro e legível. (6) `prefers-contrast: more`. (7) A legenda e "Em %." com contraste.
**Esperado:** como CA-26. **Se falhar:** animação com `reduce` (Alta, CA-26); parcial indistinguível ou barras invisíveis em `forced-colors` (Média; Alta se ilegível).

#### QA-W5-R26. Acessibilidade e teclado da tela de CDI e inflação (35 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** CA-24, RNF-04, D-11, WCAG 2.4.3, 2.4.6, 4.1.2, 4.1.3, J-03
**Passos:** (a) a árvore (`take_snapshot`): `<h1>` único "CDI e inflação", `<h2>` das seções, sem pulo de nível; o SVG com `role="img"` e `aria-label` curto **sem valores** ("Gráfico de barras do CDI mês a mês, de dezembro de 2025 a dezembro de 2026. Os valores estão em Ver em tabela, logo abaixo."); os textos do gráfico `aria-hidden` (a árvore **não** lista 13 vezes "0,70%"). (b) **Anúncios** (F12): troca de período
"Valores de dd/mm/aaaa a dd/mm/aaaa." **uma vez**, `polite`; erro uma vez; vazio; "Tentar de novo" de novo; **nenhum** anúncio velho na troca de rota. (c) Foco depois de cada ação (pílula, "Ver o período", "Escolher outras datas", "Ver os últimos 12 meses", "Tentar de novo"). (d) **J-03 só com teclado** (`Tab`, `Shift+Tab`, `Enter`, `Espaço`, setas): ordem de Tab = ordem visual, sem armadilha, foco visível
(F2) em cada controle, `Esc`. (e) A **leitura dupla** do alerta que recebe o foco (F12: inserção e foco no mesmo elemento): medir a diferença em ms (Risco, como o R-05 da W4). (f) Dois botões "Tentar de novo" na tela (um por cartão): o nome acessível os distingue? (g) Contraste dos textos muted, da legenda e do corte (F10).
**Esperado:** como a spec. **Se falhar:** erro sem anúncio (Média, WCAG 4.1.3); foco preso (Alta); nome ambíguo (Média, 2.4.6).

#### QA-W5-R27. Zoom e fonte em 200% na tela de CDI e inflação (40 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL e FORÇADO (F21) | **Fonte:** R1 (fontes em `rem`), RNF-03, WCAG 1.4.4, 1.4.10, 1.4.12; lição do QA-W4-01 e QA-W4-06
**Passos:** fonte do navegador em 32 px (F16; conferir `getComputedStyle(document.documentElement).fontSize === '32px'`, senão **método B**: `html { font-size: 200% }`, registrando), em 360x800 e 1280x720; zoom 200% e 400% (F7); espaçamento de texto (F8). Estados: dados de 12 meses; "Escolher datas" aberto com os dois erros; vazio; 400; sem resposta dos dois; "Ver em tabela" aberto; `<details>` abertos; 84 meses.
Conferir: F1; **o grupo "Período" mais "Escolher datas" e os dois campos de data lado a lado** (o análogo do campo da taxa que quebrou na W4); o número do hero (`--font-size-hero-fit`) **sem quebrar no meio** nem cortar, nem com `1.234,56%` (FORÇADO); pílulas que quebram sem sair da tela; cartão; botões; a linha "Você escolheu"; sem texto cortado ou sobreposto; alvos.
**Esperado:** reflow sem rolagem em duas dimensões. **Se falhar:** texto cortado ou controle inalcançável (Média; Alta se "Ver o período" ou "Tentar de novo" ficar inalcançável); rolagem horizontal (Alta, 1.4.10).

### Área E — Detalhe: gráfico de projeção

Todos os casos desta área usam a **stack E semeada** (2.3), e por isso **gravam na API** na semeadura (nunca na interface). Instalar o F20 (origem
`http://127.0.0.1:4350`). Conferir cada tela contra a API com o F28.

#### QA-W5-R28. CDB com vários depósitos: cada ponto contra a API (40 min) ★
**Amb.:** E | **Grava na API:** sim (semeadura) | **Modo:** REAL | **Fonte:** O gráfico de projeção do Detalhe (pontos, desenho, nota), CA-14, UI-01, D-07, T-292, T-295
**Passos:** em `QA-W5 CDB 3 depósitos`: (1) a seção `<h2>` "Quanto você receberia ao longo do tempo", em **largura total, abaixo dos dois cartões**; o `aria-label` "Gráfico de quanto você receberia ao longo do tempo, de 03/02/2025 ao vencimento em 02/01/2035. Os valores estão em Ver em tabela, logo abaixo." (2) Abrir "Ver em tabela" e rodar o **F28**:
**cada** linha bate com `totalNetAmount` da API na data da linha, e "cerca de" aparece **se e só se** a resposta tem item `isProjected` ou `isEstimated`. (3) As datas: o primeiro depósito (2025-02-03) e o vencimento (2035-01-02) **sempre**; o dia da projeção de hoje (a data da resposta) **dentro do eixo**; cada depósito seguinte com **dois pontos, a véspera e o dia**
(2025-07-31 e 2025-08-01; 2026-08-02 e 2026-08-03); dias 1 de meses no meio até no máximo **16 pontos**; sem repetidos; crescentes. (4) **Degrau:** a subida do depósito é quase vertical (medir os pontos do SVG: véspera e dia a x muito próximos). (5) Legenda "depósito" com o **quadrado vazado**; o marcador "hoje" é o **único** em `--color-accent` (computed) com rótulo e valor iguais
aos do cartão "se você resgatar hoje, recebe"; o vencimento com valor igual ao cartão do vencimento, com "cerca de". (6) Linha cheia em `--color-chart-yield` e **tracejada** em `--color-text-muted` a partir do primeiro ponto projetado. (7) Datas `dd/mm/aaaa` nas **duas pontas** do eixo. (8) A nota "Cada ponto é o que você receberia se resgatasse naquele dia. A linha só liga os pontos." e, só com projetado, "A parte tracejada supõe que o CDI
e a inflação mais recentes se mantêm até o vencimento. É uma estimativa, não uma garantia."; **nenhum** "passe o mouse". (9) F29: **no máximo 14 leituras `/projection` a mais** que o Detalhe sem gráfico, em paralelo, nenhuma repetida (a de hoje e a do vencimento são reaproveitadas). (10) Esqueleto da seção e CLS (F19).
**Esperado:** todo ponto vem da API. **Se falhar:** ponto diferente da API (Alta, CA-14); "cerca de" trocado (Alta, UI-09); mais de 16 pontos ou repetidos (Média); "hoje" fora do eixo mostrado (Média).

#### QA-W5-R29. Prefixado, IPCA+ e Tesouro: o que a API marca (30 min) ★
**Amb.:** E | **Grava na API:** sim (semeadura) | **Modo:** REAL | **Fonte:** CA-03, CA-14, UI-09, DESIGN §8 (Estimado, Projetado, Tesouro), O gráfico de projeção (nota), T-294, T-295
**Passos:** (1) `QA-W5 Prefixado`: a API **nunca** marca projetado: linha toda cheia, **sem** "cerca de" na tabela, **sem** a frase da parte tracejada. (2) `QA-W5 CDB IPCA+`: onde a inflação do mês não saiu, `isEstimated`: "cerca de" nos pontos estimados e o aviso de estimativa do DESIGN §8 ("A inflação mais recente ainda não saiu. Usamos a última publicada para estimar <nome>."); a
frase da parte tracejada quando há projetado. (3) `QA-W5 Tesouro IPCA+` antes do vencimento: o asterisco no "hoje" (no bloco visual `aria-hidden`; para o leitor " (veja a nota)") e a nota "* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor." **citada embaixo do gráfico**; `QA-W5 Tesouro vencido` e `?data=` depois do vencimento: **sem**
asterisco. (4) CDB comum: sem asterisco. (5) F28 em todos: o "cerca de" de cada linha = flag da API; ponto **na data exata da última cotação** (fronteira). (6) Os valores = API.
**Esperado:** "projetado" e "estimado" vêm só da API, nunca da data. **Se falhar:** "cerca de" por data e não por flag (Alta, UI-09); asterisco no CDB ou no Tesouro vencido (Alta, informa errado); frase do tracejado no prefixado (Média).

#### QA-W5-R30. Vencido, vencendo hoje ou amanhã, eixo de 0 dias, depósito único (35 min) ★
**Amb.:** E | **Grava na API:** sim (semeadura) | **Modo:** REAL | **Fonte:** O gráfico de projeção ("Quando aparece": vencido, data fora do eixo), T-296, UI-09
**Passos:** (1) `QA-W5 CDB vencido`: a linha vai do primeiro depósito ao vencimento, **toda cheia**, o marcador "hoje" **some**, nenhuma frase do tracejado, o vencimento = "Venceu em …" do cartão, sem "cerca de". (2) `Vence ontem`, `Vence hoje`, `Vence amanhã`: onde a API põe a fronteira de "vencido"; "hoje" colado ao fim do eixo: F31 sem sobreposição entre "hoje" e
"vencimento". (3) **`QA-W5 Depósito no vencimento`** (se a API aceitar): eixo de **0 dias**: sem divisão por zero (`temNaNNoSvg` falso, console limpo), a tabela com uma data e uma mensagem decente. (4) Depósito único antigo e `QA-W5 Um depósito recente` (hoje a 7 dias do depósito: marcador e quadrado do depósito colados). (5) Investimento vencido há anos (`QA-W5 Tesouro vencido`).
**Esperado:** sem `NaN`, sem marcador fora do eixo. **Se falhar:** `NaN` ou exceção (Alta); marcador "hoje" fora do gráfico (Média); gráfico em branco sem explicação (Média).

#### QA-W5-R31. Muitos depósitos e datas difíceis (40 min) ★
**Amb.:** E | **Grava na API:** sim (semeadura) | **Modo:** REAL | **Fonte:** O gráfico de projeção (as datas dos pontos: "até 5 depósitos seguintes… sempre com o mais recente", teto de 16), T-292, T-293
**Passos:** em `QA-W5 Depósitos 06`, `07`, `30`, `100`, `Dep. mesmo dia`, `Dep. virada`: (1) o número de pontos da tabela **≤ 16**, sem datas repetidas e em ordem crescente. (2) Os depósitos **escolhidos** (até 5 seguintes ao primeiro, por índice a intervalos iguais) e o **mais recente sempre**; os outros ficam só em "Seus depósitos", que mostra **todos**. (3) A **véspera pela string**: 2023-12-31/2024-01-01
(virada de ano), 2024-02-28/2024-02-29 e 2024-02-29/2024-03-01 (bissexto), 2024-03-01 (virada de mês). (4) Vários depósitos no **mesmo dia**: um ponto só na data; o que a tabela diz de cada depósito ("dd/mm/aaaa, depósito de R$ x": um por depósito?). (5) Depósito no **dia 1 de um mês** que também é ponto mensal: não duplica. (6) F28 em todos. (7) F29: contagem de leituras ≤ 14 a mais; tempo até o gráfico com 100 depósitos; "Seus depósitos" com 100 linhas, `Tab`, F1. (8) A rolagem e a altura da seção.
**Esperado:** regra do teto e da véspera sem exceção. **Se falhar:** mais de 16 pontos ou data repetida (Média); véspera errada na virada (Alta, D-07); depósito mais recente fora do gráfico (Média).

#### QA-W5-R32. Data escolhida no Detalhe e vagas que não refazem pedido (30 min)
**Amb.:** E | **Grava na API:** sim (semeadura) | **Modo:** REAL | **Fonte:** O gráfico de projeção ("Troca de data do Detalhe: só o ponto 'hoje' muda"), UI-08, T-296, T-298
**Passos:** em `QA-W5 CDB 3 depósitos`, com `?data=`: (a) antes do primeiro depósito (`2025-01-15`): o gráfico é o mesmo, **sem** marcador; (b) no dia do primeiro depósito; (c) no meio, com o marcador "em dd/mm/aaaa" e o valor igual ao do cartão; (d) no dia de um depósito (o marcador sobre o quadrado: F31); (e) depois do vencimento: mesmo gráfico, sem marcador; (f) futuro (`2027-03-03`): marcador e tracejado, "cerca de"; (g)
inválida e 400 (`2099-12-31`, fora do calendário): o cartão mostra o erro; o gráfico? (h) trocar a data pelo seletor **cinco vezes**: F29 mostra **nenhuma** leitura de ponto nova (só a projeção da data), a tabela do gráfico é idêntica e **só o marcador muda**; (i) Voltar e Avançar entre as datas.
**Esperado:** pontos fixos; só o marcador anda. **Se falhar:** vagas refazendo pedido (Média); pontos que mudam com a data (Alta); marcador fora do eixo (Média).

#### QA-W5-R33. Falha de pontos e "Tentar de novo" (35 min) ★
**Amb.:** E e I | **Grava na API:** sim (semeadura) | **Modo:** FORÇADO (queda e resposta fabricada); REAL (calendário) | **Fonte:** O gráfico de projeção ("Se algum ponto falhar", "Erro na projeção do vencimento"), UI-04, UI-05, T-297
**Passos:** (1) cortar **uma** leitura de ponto (por `referenceDate`): "Não conseguimos carregar o gráfico." com **um** "Tentar de novo"; a seção mantém a altura; **os cartões e a tabela de depósitos não mudam**. (2) "Tentar de novo": F29 mostra que repete **só as vagas em erro**; `unroute` e o gráfico completo. (3) Falhar 3 e depois uma continuar falhando: o aviso fica. (4) 400, 404 e 500 fabricados numa vaga. (5)
`QA-W5 Vence 2052` (a API recusa a projeção do vencimento por **calendário**, REAL) e `Vence 2050`: erro na projeção do vencimento: **o gráfico não aparece** e o cartão do vencimento mostra o erro. (6) Erro só na projeção de hoje. (7) `/api/Assets/{id}` com erro: a tela de erro do Detalhe. (8) O aviso do gráfico tem `role="alert"`? E **o nome de "Tentar de novo"** se distingue do dos cartões? Foco depois do clique. (9) Falha durante a troca de data.
**Esperado:** erro só do gráfico, resto intacto. **Se falhar:** cartão ou tabela afetados (Alta, spec); "Tentar de novo" que refaz tudo (Baixa); gráfico incompleto **sem aviso** (Alta, é um gráfico errado).

#### QA-W5-R34. Corrida e troca de investimento no Detalhe (35 min) ★
**Amb.:** E e I | **Grava na API:** sim (semeadura) | **Modo:** REAL com atraso | **Fonte:** O gráfico de projeção (14 vagas fixas de `httpResource`, D-04), CA-21 (espírito), T-298
**Passos:** (1) abrir `QA-W5 CDB 3 depósitos` com **atraso de 5 s** nas leituras de ponto e **navegar para `QA-W5 Prefixado` antes da resposta**: as respostas do primeiro **nunca** viram pontos do segundo (conferir a tabela do segundo: datas só dele e F28). (2) Voltar e Avançar rápidos entre os dois (10 vezes) e F5. (3) Trocar a data
do Detalhe durante a carga das vagas. (4) Atrasos desencontrados (a vaga 3 mais lenta que a 12): os pontos saem **ordenados por data**. (5) Um ponto a 20 s: o que a seção mostra (esqueleto, aviso aos 15 s?). (6) 3G e CPU 6x. (7) Sair da rota antes da resposta: console limpo. (8) Dois Detalhes em duas abas.
**Esperado:** nenhum ponto de outro investimento. **Se falhar:** ponto de outro investimento no gráfico (Alta); ordem trocada (Alta); erro de console depois de sair (Média).

#### QA-W5-R35. Valores extremos e colisão de rótulos (35 min)
**Amb.:** E | **Grava na API:** sim (semeadura) | **Modo:** REAL | **Fonte:** O gráfico de projeção (desenho, geometria "com o menor igual ao maior, a linha fica no meio"), RNF-03, UI-01
**Passos:** (1) `QA-W5 Sete dígitos` e `Dez dígitos`: os rótulos do valor de hoje e do vencimento ao lado da linha com 8 a 14 dígitos: não cortam, não saem da tela em 360 px, não se sobrepõem. (2) `Centavo`: valores quase iguais. (3) `Taxa mínima`: **menor igual a maior** (os valores iguais em duas casas): a linha no meio, **sem divisão por zero**. (4) `Um depósito recente` (hoje colado ao
primeiro depósito) e `Vence amanhã` (hoje colado ao vencimento): os rótulos "hoje", "vencimento", os valores e o rótulo do depósito **não colidem** (F31) em 360, 390, 640 e 1280. (5) Sem rolagem horizontal. (6) Quando os rótulos competem, quem perde o espaço?
**Esperado:** sem sobreposição nem corte. **Se falhar:** `NaN` no SVG (Alta); rolagem horizontal (Alta, RNF-03); rótulos sobrepostos (Média).

#### QA-W5-R36. Larguras, fonte 200% e zoom no Detalhe (40 min)
**Amb.:** E | **Grava na API:** sim (semeadura) | **Modo:** REAL | **Fonte:** RNF-03, R1, WCAG 1.4.4, 1.4.10, 1.4.12
**Passos:** `QA-W5 CDB 3 depósitos`, `QA-W5 Tesouro IPCA+`, `QA-W5 CDB vencido`, o de nome longo e o hostil: 320, 360, 390, 640, 768, 1280, 1440 e fonte 200% (F16); zoom 200% e 400% (F7); F8. A seção do gráfico: a proporção do SVG e a altura mínima legível, os rótulos de data nas duas pontas, "hoje" e "vencimento" **crescem com a fonte**, a tabela dentro do `<details>` com até 16 linhas em 360 e 200%,
a legenda, a nota, "Tentar de novo". O `<h1>` com 120 caracteres sem espaço e com HTML/RTL (regressão do QA-W4-04). F1 em cada.
**Esperado:** sem rolagem horizontal e sem texto cortado. **Se falhar:** rolagem horizontal (Alta); rótulos cortados (Média).

#### QA-W5-R37. Acessibilidade, cores forçadas e movimento do gráfico de projeção (35 min)
**Amb.:** E | **Grava na API:** sim (semeadura) | **Modo:** REAL | **Fonte:** D-11, CA-24, CA-26, DESIGN §4, §9, §12, O gráfico de projeção (cores forçadas, sem dica ao passar o mouse)
**Passos:** (a) a árvore: `role="img"` e `aria-label` curto; o texto do gráfico fora da árvore; a tabela completa, navegável, com "dd/mm/aaaa, depósito de R$ x" na data de cada depósito. (b) **Forma sem cor:** quadrado vazado (depósito) × círculo; o marcador "hoje" identificado pelo rótulo; tracejado × cheia distinguíveis sem cor.
(c) `forced-colors: active`: linha em `CanvasText`, marcador em `Highlight`, tracejado continua. (d) `no-preference`: a linha **se desenha da esquerda para a direita** (`reveal-x`); `reduce`: nenhuma animação e a linha completa; trocar a preferência com a página aberta; a troca de data **não** re-anima a linha. (e) Hover e toque: **nada** muda, sem `title`. (f) Foco: o SVG não é focável;
o `<summary>` é o único foco; ordem de Tab. (g) Contraste do tracejado (5,56:1) e do marcador. (h) Espião F12 na chegada do gráfico e no erro. (i) `axe` com a tabela aberta e com o erro.
**Esperado:** equivalente em texto sem depender de cor ou de mouse. **Se falhar:** animação com `reduce` (Alta, CA-26); forma ou cor como única pista (Média, WCAG 1.4.1); tabela incompleta (Alta, D-11).

#### QA-W5-R38. Regressões do Detalhe (25 min)
**Amb.:** E (leitura real opcional em L) | **Grava na API:** sim (semeadura); na parte de L só leitura | **Modo:** REAL | **Fonte:** UI-04, CA-14, J-02, CLAUDE.md (verificação visual)
**Passos:** (1) **com a stack ainda vazia**, o `/investimentos/<GUID qualquer>` e um id malformado: 404 como na W3; depois da semeadura: (2) `QA-W5 Sem depósito`: **sem gráfico** e sem esqueleto eterno; "Nenhum depósito ainda" intacto. (3) `?data=` + F5 e Voltar. (4) "Tentar de novo" dos cartões. (5) **CLS** do Detalhe em 390 px (F19): registrar; só é achado
acima de 0,1 (a VALIDAÇÃO mediu 0,047). (6) Lighthouse de acessibilidade desktop e mobile = 100; console limpo. (7) J-02 manual (Início, Detalhe, mudar a data, os valores mudam, F5 mantém). (8) **L, opcional e só leitura:** o Detalhe de **um** investimento real do Matheus, com F26 e F28; relatório sem nome, valor nem id.
**Esperado:** nada mudou fora do gráfico. **Se falhar:** gráfico em investimento sem depósito (Média); CLS acima de 0,1 (Média).

### Área F — Apresentação (`/`)

#### QA-W5-R39. Textos e exemplo da Apresentação (30 min)
**Amb.:** L (sem chamada à API) | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Apresentação), DESIGN §7 (glossário, mensagens) e §11, T-299
**Passos:** copiar o `innerText` e conferir. **Presenças:** `<h1>` "Saiba quanto o seu dinheiro rende de verdade."; "Começar agora" (primário, `/inicio`) e "Ver como funciona" (secundário, âncora); "O extrato mostra um valor. Você recebe outro."; "Como o Rende ajuda você"; "Começar leva poucos minutos" (lista ordenada); "Dúvidas comuns"
(`<details>`); a chamada final; "para você"; "Você recebe"; "O Rende mostra quando o imposto de cada depósito cai."; "usando o CDI do Banco Central e a inflação do IBGE"; a dúvida "De onde vêm os números?" com "O CDI vem do Banco Central e a inflação, do IBGE. O Imposto de Renda e o IOF seguem as tabelas da Receita Federal, e os dias úteis seguem o calendário da ANBIMA."; "Exemplo com dados
fictícios.". **Ausências:** "pra você", "Na sua mão", "Entrar", "avisa" (do "O Rende avisa quando…"), "Rendeu" no exemplo, "oficiais do Banco Central"; termos técnicos (API, endpoint, Swagger, RN-, `effectiveTo`). **O exemplo:** R$ 16.320,45 no extrato, colocou R$ 15.000,00, ficou para você R$ 1.089,37, Imposto de Renda R$ 231,08, IOF R$ 0,00,
"se você resgatar hoje, recebe" R$ 16.089,37, legenda "Ficou para você, já sem o imposto", com U+00A0 depois de "R$". **Fechar as contas à mão** (16.320,45 menos 231,08 dá 16.089,37; 15.000,00 mais 1.089,37 dá 16.089,37; 16.320,45 menos 15.000,00 dá 1.320,45) e dizer se alguém **sem contexto** entenderia por que "No extrato" e "recebe" diferem. As barras do exemplo com larguras proporcionais. Ícones e "01" a "03" em
`--color-text-muted` e `aria-hidden`; o acento em poucos elementos (DESIGN §4.3). Outline de títulos e `<title>`. Nenhuma requisição à API.
**Esperado:** textos como na spec. **Se falhar:** frase fora da spec ou do glossário (Média); conta que não fecha (Alta); termo técnico (Média, "Público e linguagem").

#### QA-W5-R40. Cabeçalho e rodapé públicos (30 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** decisão 5, Regras de tela (Apresentação: cabeçalho próprio, rodapé), T-300, D-09
**Passos:** (1) em `/`: a marca (link para `/`), `<nav aria-label="Nesta página">` com "Como funciona" e "Dúvidas", e o botão secundário "Abrir o Rende" (para `/inicio`); **sem** as abas do app e **sem** a barra inferior no celular; "Pular para o conteúdo" é o primeiro `Tab` e leva ao `main`. (2) Rodapé: "Rende não é recomendação de investimento." e o link para a Sobre **só em `/`**; em `/inicio`, `/cdi-e-inflacao`, `/sobre-o-projeto` e
na página não encontrada, **só o link**. (3) `/` para "Abrir o Rende" para `/inicio`: o cabeçalho passa para o do app (abas, `aria-current`), o foco no `<h1>` (R2); **Voltar** traz `/` com o cabeçalho público, **sem piscar o cabeçalho errado** (capturas em sequência). (4) A marca de `/inicio` leva a `/inicio`; a da Apresentação, a `/`. (5) `/sobre-o-projeto`: **qual cabeçalho** usa? (a spec só diz que o público é de `/`): anotar. (6) 390 px: o cabeçalho, o rodapé não coberto pela barra,
alvos de 44 px. (7) `lang` e `title` por rota.
**Esperado:** cabeçalho público só em `/`. **Se falhar:** abas do app na Apresentação (Média); frase de recomendação fora de `/` ou ausente em `/` (Média); piscar de cabeçalho (Baixa).

#### QA-W5-R41. Âncoras por teclado e mouse, foco, rolagem e cabeçalho fixo (35 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Apresentação: "Âncoras com rolagem local… o foco vai para a seção"), CA-24, CA-26, WCAG 2.4.3, 2.4.11, T-301
**Passos:** em 1280x720 e 390x844, com `no-preference` e com `reduce`: (1) "Como funciona" (cabeçalho) e "Ver como funciona" (herói): a página rola até a seção; **anotar qual seção cada âncora marca**; `behavior: smooth` **só** sem movimento reduzido (medir os quadros da rolagem: vários sem e um só com `reduce`). (2) O foco vai para a **seção** (`tabindex="-1"`; F2): o anel de foco no contêiner inteiro depois de clique com o mouse
é indevido (`:focus-visible`); depois de teclado é esperado. (3) Teclado: `Tab` até o link, `Enter`: rola e foca; o **próximo `Tab` vai ao primeiro foco dentro da seção**, não volta ao topo; `Shift+Tab` sai para o anterior. (4) **O título da seção não fica coberto pelo cabeçalho** (se for fixo): `top` do `<h2>` ≥ altura do cabeçalho (WCAG 2.4.11), em 390x844, em paisagem
844x390 e com fonte 200% (cabeçalho em 2 ou 3 linhas). (5) **A mesma âncora duas vezes**, rolando para longe entre os cliques; "Como funciona", "Dúvidas", "Como funciona": rola **sempre**. (6) A URL passa a ter `#como`? `history.length` e **Voltar** depois das âncoras: volta ao topo, ao estado anterior ou sai do app? (`OBSERVADO` com recomendação). (7) A seção focada é lida (F12; `aria-labelledby`). (8) Trocar `reduce` e `no-preference` ao vivo.
(9) Clicar durante uma rolagem suave em curso. (10) `#duvidas` com `<details>` abertos ou fechados (a altura muda).
**Esperado:** rola, foca e não esconde o título. **Se falhar:** âncora que não rola na 2ª vez (Média); título coberto pelo cabeçalho (Média, 2.4.11); smooth com `reduce` (Alta, CA-26); foco que vai ao `<body>` (Média).

#### QA-W5-R42. Âncora direta e nova aba (30 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (âncoras "também abertas direto em `/#como`"), D-09
**Passos:** (1) recarga fria em `/#como` e `/#duvidas` (F5, colar a URL, abrir em nova aba): chega na seção, com o foco? **A página é lazy**: o hash só resolve depois que o chunk `apresentacao-routes` renderiza; com atraso de 3 s no chunk e CPU 6x, ainda chega? ou fica no topo? (2) F5 no meio da página **sem** hash: restaura a rolagem? (3) `Ctrl+clique`, botão do meio e "Abrir link em nova aba" nos links "Como
funciona", "Dúvidas" e **"Ver como funciona"**: se for botão e não link, **não abre em aba** e não tem "Copiar endereço do link" (Risco; checar `href` no DOM e `role`); a nova aba chega na seção **com a animação já em estado final** (nada translúcido, F30). (4) Hash estranho: `/#abc`, `/#COMO`, `/#como%20`, `/#Dúvidas`, `/#como#duvidas`, `/#`, `/?x=1#como`: sem exceção e sem tela em branco; sem seção, o topo. (5) De `/#como` clicar "Dúvidas": a URL
acompanha. (6) De `/#como` para `/inicio` e Voltar: volta na seção? (7) `/sobre-o-projeto#x` e `/inicio#como`: ignorados. (8) Firefox.
**Esperado:** o link da âncora funciona como link. **Se falhar:** `/#como` que não chega na seção (Média); nova aba em branco ou com seção translúcida (Alta); botão no lugar de link (Risco).

#### QA-W5-R43. Animação por rolagem e o texto translúcido (40 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Movimento), DESIGN §9 (`animation-range: entry 0% entry 6rem` e `view(block 0)`; "com o topo da seção a 85% da altura da tela a opacidade já é 1"), CA-26, T-302
**Passos:** Chromium com `no-preference` (conferir `CSS.supports('animation-timeline: view()')`). (1) F30 em 1280x720, 1280x400, 390x844, 360x640 e fonte 200%, rolando em passos de 5%: **com o topo da seção a 85% da altura da tela ou acima, a opacidade é 1**; nenhum texto lido com opacidade menor que 1. (2) No **fim da rolagem** (`End`): **nenhum texto com opacidade efetiva abaixo de 1** (a lista `translucidos` do F30 vazia) e nenhum
`transform` deslocado. (3) Rolar **rápido** (`End`, `Espaço`, `Ctrl+Home`, âncoras, roda): ao parar, nada translúcido. (4) **A última seção** (chamada final) e as que **já nascem inteiras na tela** (janela alta 1280x1600 e 360x2000): em 1, não fica esperando uma rolagem que não existe. (5) Seção mais alta que a tela no celular. (6) Zoom 200%. (7) Redimensionar com a página rolada.
(8) `reduce` ligado com a página rolada. (9) `Ctrl+F` por um texto de seção ainda não revelada. (10) A animação é só do contêiner da seção (`getAnimations()` por elemento).
**Esperado:** nada translúcido em repouso. **Se falhar:** texto com opacidade menor que 1 em repouso (Alta, CA-26 e spec: "para nenhum texto ficar translúcido enquanto se lê"); seção que nunca aparece (Alta); `transform` preso (Média).

#### QA-W5-R44. Movimento reduzido, sem suporte, impressão e JS desligado (30 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** CA-26, T-302, Regras de tela (Movimento), RNF-02, DESIGN §9 e §12
**Passos:** (1) `reduce`: `getAnimations()` vazio na carga e depois de rolar tudo; nenhuma seção com `opacity` menor que 1 ou `transform` **no primeiro quadro** (captura imediata); rolagem de âncora instantânea. (2) Trocar `no-preference` e `reduce` com a página aberta em três posições de rolagem (F6). (3) **Sem `animation-timeline`:** Firefox da Playwright (conferir `CSS.supports('animation-timeline: view()')` nele): F30
na carga e no fim: tudo visível e parado. (4) `forced-colors` e esquema claro. (5) **Impressão** (`emulateMedia({ media: 'print' })` e captura): seções visíveis e sem translúcido (a spec não pede: `OBSERVADO`/Risco). (6) **JS desligado** (`javaScriptEnabled: false`): o app é SPA; o que aparece (branco? `<noscript>`?) (`OBSERVADO`: pré-renderização é da W6).
**Esperado:** fora das condições de `@supports` e `no-preference`, tudo parado e visível. **Se falhar:** animação com `reduce` (Alta); conteúdo invisível sem suporte (Alta, CA-26).

#### QA-W5-R45. Larguras, fonte 200% e o cabeçalho em linhas (40 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Apresentação: "em 360 px com a fonte em 200%, o cabeçalho quebra em linhas"), RNF-03, WCAG 1.4.4, 1.4.10, 1.4.12
**Passos:** 320, 360, 390, 640, 641, 768, 1024, 1280 e 1440 × fonte padrão e 200% × zoom 200% e 400%: F1; **cabeçalho** em 360 px com fonte 200%: marca em cima, links e botão embaixo, sem rolagem horizontal e sem sobreposição; **a altura do cabeçalho** (se fixo, quanto da tela em 360x640 e em 640x360); "Pular para o conteúdo" visível ao foco; o `<h1>`
(`--font-size-hero-fit`) **não quebra no meio da palavra** em 320 e 200% ("dinheiro", "verdade"); os dois botões do herói com 44 px, lado a lado ou empilhados; o cartão do exemplo e a `rf-composition-bar` com a legenda de 5 itens; "O extrato mostra um valor…" em uma coluna no celular; a lista ordenada; `<details>` com texto longo; o rodapé; F3 e F8. Comparar com `Apresentacao` (1280) e a versão do celular, aceitando a tabela de diferenças do DESIGN §11.
**Esperado:** sem rolagem horizontal, sem texto cortado. **Se falhar:** rolagem horizontal (Alta, RNF-03); cabeçalho que cobre mais da metade da tela e não deixa ler (Alta); palavra quebrada no meio (Baixa).

#### QA-W5-R46. Teclado e leitor de tela na Apresentação (30 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** CA-24, RNF-04, D-11, WCAG 1.3.1, 2.4.3, 4.1.2, T-301
**Passos:** (1) `Tab` de ponta a ponta: ordem = ordem visual; sem armadilha; foco visível (F2) em cada controle (pular, marca, links, botão, herói, `<summary>`s, chamada final, rodapé). (2) `<details>` das dúvidas: `Enter` e `Espaço` abrem e fecham, várias abertas, o foco fica no `<summary>`, conteúdo lido. (3) A árvore: landmarks (`banner`, `nav` "Nesta página", `main`, `contentinfo`), `h1` e `h2` sem pulo; a **lista ordenada com 3 itens, sem "01" duplicado** (numerais `aria-hidden`); ícones decorativos fora da árvore; o exemplo
lido com sentido ("Exemplo com dados fictícios", cada valor com o seu nome) e a barra de composição com alternativa em texto. (4) Dois destinos iguais com nomes diferentes ("Começar agora" e "Abrir o Rende") estão bem. (5) `axe` (F10) em: carga; **depois de abrir todas as dúvidas**; **no meio da rolagem, durante a animação** (contraste com opacidade menor que 1); no fim; 390 e 1280. (6) Lighthouse de acessibilidade desktop e mobile = 100; console.
**Esperado:** como a spec. **Se falhar:** violação `serious` ou `critical` (Alta); numeral lido em duplicidade (Média); landmark ausente (Média).

#### QA-W5-R47. Sem API e sem rede: `/` e `/sobre-o-projeto` (25 min)
**Amb.:** L e I | **Grava na API:** não | **Modo:** FORÇADO (queda) | **Fonte:** Regras de tela ("Sem chamada à API"), T-299, UI-04
**Passos:** (1) com **todas** as requisições a `/api/` e a `/health` cortadas e depois `setOffline(true)` **depois** de a página carregar: `/` e `/sobre-o-projeto` carregam e funcionam inteiras, sem aviso de erro, **zero** requisições a `/api/`. (2) Offline **antes** de abrir a Sobre: navegar de `/` para `/sobre-o-projeto` com o chunk ainda não baixado (R54). (3) "Começar agora" com a API fora: `/inicio` mostra o **seu** erro de leitura (regressão). (4) API de volta: tudo ok. (5) O app servido com `--proxy` para uma porta morta: as páginas estáticas funcionam. (6) Nenhum cookie ou armazenamento.
**Esperado:** as duas telas independem da API. **Se falhar:** chamada à API na Apresentação ou na Sobre (Alta, spec); aviso de erro numa tela sem dado (Alta).

### Área G — Sobre o projeto (`/sobre-o-projeto`)

#### QA-W5-R48. Os números e a data (30 min) ★
**Amb.:** L (sem chamada à API) | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Sobre: "Os números"), decisão 7, T-263, T-264, T-303, `ESPECIFICACAO.md` (Sobre o projeto)
**Passos:** (1) os **quatro cartões** e a frase "Números das fases concluídas até dd/mm/aaaa.". **Conferir cada valor contra a fonte à mão:** testes da API e mutation score do Domain em `../renda-fixa-api/docs/ROADMAP.md` (a última seção `## Fn` com `Status: **concluída**` e "(\d+) testes" no Status; "Mutation score do Domain … (94,48%)"); testes do front em `docs/ROADMAP.md` (a última seção `### Wn` com **todos** os critérios marcados e "N testes Vitest"); os
**componentes** com `ls src/app/shared/ui` (14 pastas `rf-*`). Hoje o front mostra 704 (número da W4): **OBSERVADO**, vira 1.114 quando o ROADMAP marcar a W5. (2) **A data é a do build**, não a de hoje: comparar com a data e hora do build do `dist` (2.5); um build de ontem mostra a data de ontem (é o esperado: "gerada no build"). (3) Formatação pt-BR ("1.135", "94,48%"); nenhum "NaN" ou "undefined". (4) Nenhuma chamada à API. (5) O JSON vem no chunk `sobre-routes`, **não** no inicial (R58). (6) Os números não mudam
sem novo build.
**Esperado:** cada número = fonte; data = build. **Se falhar:** número que não bate com a fonte (Alta, "nada de número velho em silêncio"); data de hoje em vez da do build (Média); formato errado (Média).

#### QA-W5-R49. Auditoria das afirmações: toda frase com fonte (40 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Sobre: "Toda frase da página precisa ter fonte nos documentos dos dois repositórios"), DESIGN §11, `ESPECIFICACAO.md` ("Público e linguagem")
**Passos:** copiar o `innerText` e, para **cada afirmação de fato**, achar a fonte nos `docs/` e no README dos dois repositórios; a tabela entra no relatório (frase, fonte, `OK` ou `SEM FONTE`). Verificações específicas: **ausentes** "Clean Architecture", "DDD", "Terraform", "AWS", "tudo com um comando", "Importação agendada", imagem Docker do front, `docker compose` de uso, W6; **presentes** "Prefixado, CDI e IPCA+", "Importação diária", "supõe o CDI e a inflação mais recentes"
(Projeção honesta); o "± R$ 0,01 de diferença para a Calculadora do Cidadão" **como texto** em "Decisões que valem contar", com a fonte (critério da F7 do ROADMAP da API); "Entrega" só com o que existe; contagens de fases; nomes dos repositórios; promessas que o app não cumpre (login, notificações). A Sobre é o **único** lugar onde o lado técnico aparece: conferir que nenhum termo técnico vazou para as outras telas da W5.
**Esperado:** toda frase com fonte. **Se falhar:** frase sem fonte ou que descreve o que não existe (Alta, spec); termo técnico fora da Sobre (Média).

#### QA-W5-R50. Links do GitHub (20 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Sobre: "links para os dois repositórios"), D-10, a decisão de 17/12/2026 (a API é pública)
**Passos:** (1) os dois links: texto, `href` exato, `target` e `rel` (`noopener noreferrer` se `_blank`), **nome acessível distinto** ("repositório da API" × "do front"). (2) **Sem clicar:** `curl -sI` nos dois `href` fora do navegador: 200 (o front também é público? se for 404, anotar: um link que leva a página inexistente). (3) Abrir por teclado e `Ctrl+clique`; o foco visível; `forced-colors`. (4) Um clique, com a guarda
**desligada só para esse passo** num contexto à parte, **ou** (preferido) conferir só o `href`: o F26 aborta a origem externa, que é o que se quer provar ao abrir a página. (5) O app não pede nada ao GitHub ao carregar (`ORIGEM EXTERNA` vazio). (6) O rodapé da Apresentação ("Como esse projeto foi feito") leva à Sobre na **mesma** aba.
**Esperado:** links certos, acessíveis e sem requisição externa ao carregar. **Se falhar:** link quebrado ou para o repositório errado (Alta); dois links com o mesmo nome acessível (Média, WCAG 2.4.4); requisição externa ao carregar (Alta, D-10).

#### QA-W5-R51. Layout e acessibilidade da Sobre (35 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** Regras de tela (Sobre: estrutura, rótulo em maiúsculas por CSS, bordas), RNF-03, RNF-04, DESIGN §5, §11 e §12
**Passos:** (1) 320 a 1440, fonte 200% e zoom 200% e 400%: F1; os quatro cartões; a **arquitetura em cartões com setas** (setas decorativas `aria-hidden`; ordem de leitura; no celular os cartões empilham sem sobrepor); "Decisões que valem contar", "Como cada fase é feita", "Entrega". (2) O rótulo "Sobre o projeto" **escrito assim** no DOM e mostrado em maiúsculas por `text-transform` (a árvore e a cópia do texto: o leitor não soletra). (3) `<h1>` "Como o Rende foi feito" e o foco nele na chegada (R2). (4) `forced-colors`: bordas e setas visíveis. (5) Esquema claro e
`prefers-contrast: more`. (6) A Sobre **não** tem animação por rolagem: `getAnimations()`. (7) `axe` (F10) e Lighthouse; contraste do rótulo e do texto muted. (8) O único foco são os links.
**Esperado:** como a spec. **Se falhar:** rolagem horizontal (Alta); rótulo em maiúsculas no DOM (Baixa); setas lidas pelo leitor (Média).

### Área H — Componente

#### QA-W5-R52. `rf-choice` de escolha única e regressão do filtro (35 min)
**Amb.:** C e E | **Grava na API:** sim (só a semeadura da E, para a regressão do filtro de `/investimentos`; o Storybook não grava) | **Modo:** REAL | **Fonte:** P3, D-10, CA-24, T-267, DESIGN §10.2
**Passos:** (1) no Storybook (`Componentes/Escolha`), as histórias de escolha única; com F9 trocar os argumentos: valor fora das opções (nenhum ligado), valor vazio, 1 opção, 2 opções, 8 opções com rótulos longos, legenda longa, com erro; **dois grupos na mesma página** (ids e `name` repetidos? F4). (2) Teclado: `Tab` entra no ligado (ou no primeiro, se nenhum); setas, `Home`, `End`; `Espaço`; foco visível (`:has(:focus-visible)`
no Firefox). (3) Clicar na ligada não desliga. (4) Hover só com `hover: hover`: emular toque. (5) `forced-colors`, fonte 200%, 390 e 360. (6) O leitor: grupo nomeado e "1 de 2". (7) **Regressão do modo de filtros** da W4: em `/investimentos` (E com dados), as pílulas "Sem Imposto de Renda" e "Protege da inflação" seguem com `aria-pressed`, liguem e desliguem em conjunto, e os cartões de `rf-choice` do cadastro (setas movem e selecionam) não mudaram.
**Esperado:** escolha única nova, filtros iguais. **Se falhar:** filtros quebrados (Alta, regressão); dois grupos que se afetam (Alta); foco invisível (Média).

### Área I — Transversais

#### QA-W5-R53. Rotas, títulos, foco, aba ativa e página não encontrada (30 min) ★
**Amb.:** L | **Grava na API:** não | **Modo:** REAL | **Fonte:** D-09, R2, UI-08, T-20, T-21, W3 S31, S40, S51
**Passos:** (1) `/`, `/cdi-e-inflacao`, `/sobre-o-projeto` por recarga fria e por clique: `<h1>` certo, `title`, **foco no `<h1>`** na troca de rota (F12), inclusive de `/` (cabeçalho público) para `/cdi-e-inflacao`. (2) `aria-current` da aba **CDI e inflação** em `/cdi-e-inflacao` (com e sem query); nenhuma aba em `/` e em `/sobre-o-projeto`. (3) Página não encontrada **mantendo a URL**: `/cdi-e-inflacao/x`, `/cdi-e-inflacao/`, `/CDI-E-INFLACAO`, `/cdi`, `/sobre-o-projeto/x`, `/sobre`, `/apresentacao`, `/index.html`, `//`, `/#/cdi-e-inflacao`: cabeçalho certo, link de saída.
(4) `?data=` **não** vai para `/cdi-e-inflacao` e `?periodo`, `?de` e `?ate` não vazam para as outras abas. (5) View Transitions entre o layout público e o do app: sem flash; Firefox sem transição e sem erro. (6) Um só `<h1>` por tela e a ordem dos títulos. (7) `meta viewport` e `lang`.
**Esperado:** como a W3 e a W4. **Se falhar:** `<h1>` ausente ou foco no `<body>` (Alta, R2); `aria-current` errado (Média).

#### QA-W5-R54. O chunk de uma rota que não carrega (25 min)
**Amb.:** L e I | **Grava na API:** não | **Modo:** FORÇADO | **Fonte:** bom senso e UI-04 ("toda leitura tem estado de erro"); a spec **cala**: o resultado é `RISCO` com recomendação
**Passos:** descobrir pelo `dist` e pela rede os arquivos `cdi-e-inflacao-routes-*.js`, `apresentacao-routes-*.js`, `sobre-routes-*.js` e `investimentos-routes-*.js`; `route.abort()` em cada um: (a) navegação interna (clique) para a rota com o chunk cortado: o que a pessoa vê (a tela anterior? branco? erro?) e **como sai**; (b) recarga fria na rota; (c) chunk lento (10 s); (d) `unroute` e tentar de novo (clicar outra vez, F5); (e) o console (`Failed to fetch dynamically imported module`).
**Esperado:** uma saída (F5 ou um aviso). **Se falhar:** tela em branco **sem** saída (Média, Risco se a spec decidir não tratar); erro que trava a navegação seguinte (Média).

#### QA-W5-R55. Fuso do aparelho, idioma do navegador e formatação pt-BR (25 min)
**Amb.:** L | **Grava na API:** não | **Modo:** REAL, relógio falso | **Fonte:** D-07, CA-25, UI-02
**Passos:** contextos novos (F16, F32) com `timezoneId` `Asia/Tokyo`, `Pacific/Kiritimati`, `Pacific/Pago_Pago` e `America/Sao_Paulo`, e `locale` `en-US`, `de-DE`, `ar-EG` e `pt-PT`: na CDI e inflação, os percentuais ("14,03%": vírgula decimal, sem mudar com o locale), as datas `dd/mm/aaaa`, os meses em pt-BR ("dez/2025", "dezembro de 2025"); o `max` dos campos e o "12 meses" usando **a data de São Paulo** (Kiritimati já está no dia seguinte;
Pago_Pago, no anterior); o `<html lang="pt-BR">`; o `<input type="date">` no formato do navegador (**não é do app**, só anotar); a data da Sobre; o `Intl.ListFormat` do aviso de estimativa (R29).
**Esperado:** nada depende do aparelho. **Se falhar:** data deslocada em um dia (Alta, D-07); formato do locale do aparelho (Média, CA-25).

#### QA-W5-R56. Firefox e os outros navegadores (45 min)
**Amb.:** L e E (Detalhe) | **Grava na API:** sim, só a semeadura para o Detalhe | **Modo:** REAL | **Fonte:** RNF-02, CA-24, T-304
**Passos:** Firefox do Playwright (F16, janela visível): (1) J-03 **à mão**, com mouse e com teclado: 12 meses, "Este ano", "Escolher datas" (o `<input type="date">` do Firefox: segmentos, calendário, botão de limpar, evento de mudança), URL, F5; barras e tabela; o leiaute do gráfico mensal em 360 e 1280 (ResizeObserver e texto SVG). (2) O Detalhe com o gráfico (SVG,
`stroke-dasharray`, `reveal-x`). (3) A Apresentação **sem `animation-timeline`** (R44), âncoras, `/#como`, `<details>`. (4) `rf-choice`: o foco do rádio sem `:has`? (5) View Transitions ausentes: troca de tela sem erro e com o foco no `<h1>`. (6) `Intl` pt-BR. (7) Console. (8) Fonte 200% (F16), `forced-colors`. (9) A Sobre. **Edge e Chrome estável:** se existirem na máquina, uma passada rápida de R02, R10 e R41; senão `NÃO EXECUTADO: Edge não instalado` (Risco, RNF-02 cita Edge).
**Esperado:** o mesmo comportamento. **Se falhar:** função quebrada ou dado errado só no Firefox (Alta, RNF-02); só visual com contorno (Média).

#### QA-W5-R57. Preferências do sistema nas quatro telas (30 min)
**Amb.:** L e E (Detalhe) | **Grava na API:** não (usa o que a semeadura deixou) | **Modo:** REAL | **Fonte:** D-10 (só escuro), CA-26, DESIGN §4, §9 e §12, WCAG 1.4.1, 1.4.11
**Passos:** matriz telas {CDI e inflação (dados, vazio, 400), Detalhe com gráfico, `/`, `/sobre-o-projeto`} × {`colorScheme: 'light'`, `forced-colors: active`, `prefers-contrast: more`, `prefers-reduced-transparency`, `print`}. **Claro:** o app continua escuro e legível, sem branco sobre branco, `color-scheme` dos campos de data. **`forced-colors`:** foco, o `rf-choice` selecionado visível sem cor, ícones, setas da Sobre, bordas, marcador do `<details>`, o ícone do vazio, os avisos (diferença de forma, não só de cor), o campo `aria-invalid`.
**Impressão:** a página sai legível, sem a barra de abas fixa cobrindo (a spec cala: `OBSERVADO`). (Movimento tem casos próprios: R25, R37, R44.)
**Esperado:** legível em todas. **Se falhar:** elemento invisível em `forced-colors` (Média; Alta se o estado selecionado ficar ilegível); erro só pela cor (Média).

#### QA-W5-R58. Privacidade, armazenamento, rede e peso (20 min)
**Amb.:** L e E | **Grava na API:** não | **Modo:** REAL | **Fonte:** D-10, D-14, RNF-01, `check:no-external`
**Passos:** em toda a sessão: (1) nenhuma requisição fora da origem do app e nenhuma à 8080 direta (`__bloqueios` e `__escritas` vazios de proibidos); só `GET` à API em L. (2) `localStorage`, `sessionStorage`, cookies, IndexedDB, Cache Storage e `history.state`: **sem** dado de período nem financeiro (o período vive na URL). (3) **Chunks sob demanda** (rede): abrir `/` carrega só o da Apresentação; `/cdi-e-inflacao`
baixa `cdi-e-inflacao-routes` só ali; `sobre-routes` (com o JSON dos números) só ao abrir a Sobre; comparar o tamanho comprimido com a VALIDAÇÃO (11,57, 4,53, 3,93 e 32,23 kB) e o bundle inicial (89,93 kB). (4) As fontes `.woff2` são locais. (5) Nenhum Service Worker. (6) Lighthouse de desempenho de `/cdi-e-inflacao` e do Detalhe, só registro.
**Esperado:** nada digitado ou financeiro fora da URL. **Se falhar:** dado em armazenamento (Alta); requisição externa (Alta); chunk de uma rota carregado antes da hora (Baixa).

#### QA-W5-R59. `axe` e Lighthouse depois da interação (40 min) ★
**Amb.:** L e E (Detalhe) | **Grava na API:** não | **Modo:** REAL e FORÇADO | **Fonte:** CA-24, RNF-04, D-11, T-307
**Passos:** F10 (WCAG 2.2 A e AA e `best-practice`) em **cada estado**, em 1280 e 390: **CDI e inflação:** dados; "Escolher datas" aberto; com os dois erros e o foco no primeiro; as duas tabelas abertas; `<details>` abertos; vazio dos dois; 400 dos dois; 400 de um só; sem resposta de um e dos dois; 84 meses; **durante** o esqueleto. **Detalhe (E):** com gráfico; tabela aberta; erro do gráfico; vencido; Tesouro. **Apresentação:** carga, **no meio da animação**, fim, dúvidas
abertas. **Sobre.** (1) Contraste dos textos muted, da legenda, do corte, do tracejado, do rótulo de maiúsculas. (2) Lighthouse de acessibilidade (desktop e mobile) nas quatro páginas = 100, ou justificativa; console de cada uma (o 400 aceito). (3) Nenhum `NG0…`.
**Esperado:** nenhuma violação. **Se falhar:** `serious` ou `critical` (Alta); `moderate` (Média); contraste abaixo do mínimo (Média; Alta no texto principal).

#### QA-W5-R60. Fechamento (20 min) ★
**Amb.:** L e E | **Grava na API:** não | **Modo:** REAL | **Fonte:** regras da seção 2.1, CLAUDE.md
**Passos:** (1) console e rede finais de cada aba. `__bloqueios` e `__escritas`: **nenhum** `PORTA 8080 DIRETA`, `ESCRITA TENTADA` ou `ORIGEM EXTERNA`. (2) **A contagem de `Assets` e `Positions` do Compose é a mesma do R01** (só os números no relatório). `git -C ../renda-fixa-api status --short` vazio. (3) Encerrar só os servidores que o QA iniciou (4340, 4350, 6120), por PID. (4) Apagar `.playwright-mcp/` se existir (registrar). (5) **Derrubar a stack E**, só com
`-f` e `-p`: `docker compose ls`, `docker compose -f e2e/compose.yml -p rende-e2e down -v --remove-orphans`; `docker ps`: nenhum contêiner `rende-e2e`; e **`fixedincome-api`, `fixedincome-db` e o volume `fixedincome-db-data` como estavam** (`docker ps`, `docker volume ls`). (6) `git status --short` **igual** ao do início, com a diferença de `docs/QA-W5.md` (e `docs/QA-W5-ROTEIRO.md`, se ainda não estiver na árvore); nenhum arquivo de `src/`, `e2e/`, `scripts/`, `.storybook/` alterado. (7) Escrever `docs/QA-W5.md`.

---

## 7. Quadro dos casos, ambientes e estimativa

| Id | Caso | Ambiente | Grava na API | Enxuta | Min |
|---|---|---|---|---|---|
| | **Área A — Linha de base** | | | | |
| QA-W5-R01 | Linha de base e proteções | L e E | Não | ★ | 15 |
| | **Área B — CDI e inflação: período e URL** | | | | |
| QA-W5-R02 | "12 meses" contra a API, campo a campo | L | Não | ★ | 25 |
| QA-W5-R03 | "Este ano" e período escolhido contra a API; URL e F5 | L | Não |  | 25 |
| QA-W5-R04 | URL editada à mão: matriz | L | Não | ★ | 35 |
| QA-W5-R05 | Limites do calendário e das cotações | L | Não | ★ | 30 |
| QA-W5-R06 | Dez anos e 120 meses: o front concorda com a API? | L | Não |  | 25 |
| QA-W5-R07 | Relógio: 29/02, 1º de janeiro, virada de mês e de ano, F5 em outro dia | L | Não |  | 25 |
| QA-W5-R08 | "Escolher datas": regras, mensagens, foco e `aria-expanded` | L | Não | ★ | 35 |
| QA-W5-R09 | Campos de data hostis | L | Não |  | 25 |
| QA-W5-R10 | Atalhos (`rf-choice` de escolha única) e a linha "Você escolheu" | L | Não |  | 30 |
| QA-W5-R11 | Voltar, Avançar, F5 e nova aba | L | Não |  | 30 |
| QA-W5-R12 | Troca rápida e corrida entre respostas | L | Não | ★ | 30 |
| | **Área C — CDI e inflação: estados e conteúdo** | | | | |
| QA-W5-R13 | O corte (CA-22) | L | Não | ★ | 30 |
| QA-W5-R14 | Período do cartão, "o que o número quer dizer" e o sinal negativo | L | Não |  | 30 |
| QA-W5-R15 | Vazio (CA-23): um e dois indicadores | L e I | Não | ★ | 30 |
| QA-W5-R16 | 400 da API e as saídas | L e I | Não | ★ | 30 |
| QA-W5-R17 | Sem resposta: um indicador, o outro, os dois | L e I | Não | ★ | 30 |
| QA-W5-R18 | 500, 502 e corpos estranhos | L e I | Não |  | 30 |
| QA-W5-R19 | A API cai e volta no meio da troca; prazo de 15 s | L e I; E opcional | Não |  | 30 |
| QA-W5-R20 | Carregando, rede lenta e CPU lenta | L e I | Não |  | 25 |
| | **Área D — Gráfico mensal e tabela** | | | | |
| QA-W5-R21 | Barras e legenda contra a API | L | Não |  | 30 |
| QA-W5-R22 | O leiaute pela largura | L e I | Não | ★ | 45 |
| QA-W5-R23 | "Ver em tabela" | L | Não | ★ | 30 |
| QA-W5-R24 | Valores de borda das barras | L e I | Não |  | 30 |
| QA-W5-R25 | Movimento e cores forçadas do gráfico mensal | L | Não |  | 25 |
| QA-W5-R26 | Acessibilidade e teclado da tela de CDI e inflação | L | Não | ★ | 35 |
| QA-W5-R27 | Zoom e fonte em 200% na tela de CDI e inflação | L | Não | ★ | 40 |
| | **Área E — Detalhe: gráfico de projeção** | | | | |
| QA-W5-R28 | CDB com vários depósitos: cada ponto contra a API | E | Sim | ★ | 40 |
| QA-W5-R29 | Prefixado, IPCA+ e Tesouro: o que a API marca | E | Sim | ★ | 30 |
| QA-W5-R30 | Vencido, vencendo hoje ou amanhã, eixo de 0 dias, depósito único | E | Sim | ★ | 35 |
| QA-W5-R31 | Muitos depósitos e datas difíceis | E | Sim | ★ | 40 |
| QA-W5-R32 | Data escolhida no Detalhe e vagas que não refazem pedido | E | Sim |  | 30 |
| QA-W5-R33 | Falha de pontos e "Tentar de novo" | E e I | Sim | ★ | 35 |
| QA-W5-R34 | Corrida e troca de investimento no Detalhe | E e I | Sim | ★ | 35 |
| QA-W5-R35 | Valores extremos e colisão de rótulos | E | Sim |  | 35 |
| QA-W5-R36 | Larguras, fonte 200% e zoom no Detalhe | E | Sim |  | 40 |
| QA-W5-R37 | Acessibilidade, cores forçadas e movimento do gráfico de projeção | E | Sim |  | 35 |
| QA-W5-R38 | Regressões do Detalhe | E | Sim |  | 25 |
| | **Área F — Apresentação (`/`)** | | | | |
| QA-W5-R39 | Textos e exemplo da Apresentação | L | Não |  | 30 |
| QA-W5-R40 | Cabeçalho e rodapé públicos | L | Não |  | 30 |
| QA-W5-R41 | Âncoras por teclado e mouse, foco, rolagem e cabeçalho fixo | L | Não | ★ | 35 |
| QA-W5-R42 | Âncora direta e nova aba | L | Não | ★ | 30 |
| QA-W5-R43 | Animação por rolagem e o texto translúcido | L | Não | ★ | 40 |
| QA-W5-R44 | Movimento reduzido, sem suporte, impressão e JS desligado | L | Não |  | 30 |
| QA-W5-R45 | Larguras, fonte 200% e o cabeçalho em linhas | L | Não |  | 40 |
| QA-W5-R46 | Teclado e leitor de tela na Apresentação | L | Não |  | 30 |
| QA-W5-R47 | Sem API e sem rede: `/` e `/sobre-o-projeto` | L e I | Não |  | 25 |
| | **Área G — Sobre o projeto (`/sobre-o-projeto`)** | | | | |
| QA-W5-R48 | Os números e a data | L | Não | ★ | 30 |
| QA-W5-R49 | Auditoria das afirmações: toda frase com fonte | L | Não | ★ | 40 |
| QA-W5-R50 | Links do GitHub | L | Não |  | 20 |
| QA-W5-R51 | Layout e acessibilidade da Sobre | L | Não |  | 35 |
| | **Área H — Componente** | | | | |
| QA-W5-R52 | `rf-choice` de escolha única e regressão do filtro | C e E | Sim |  | 35 |
| | **Área I — Transversais** | | | | |
| QA-W5-R53 | Rotas, títulos, foco, aba ativa e página não encontrada | L | Não | ★ | 30 |
| QA-W5-R54 | O chunk de uma rota que não carrega | L e I | Não |  | 25 |
| QA-W5-R55 | Fuso do aparelho, idioma do navegador e formatação pt-BR | L | Não |  | 25 |
| QA-W5-R56 | Firefox e os outros navegadores | L e E | Sim |  | 45 |
| QA-W5-R57 | Preferências do sistema nas quatro telas | L e E | Não |  | 30 |
| QA-W5-R58 | Privacidade, armazenamento, rede e peso | L e E | Não |  | 20 |
| QA-W5-R59 | `axe` e Lighthouse depois da interação | L e E | Não | ★ | 40 |
| QA-W5-R60 | Fechamento | L e E | Não | ★ | 20 |

**Totais:** 60 casos, 1865 min (31 h 05 min) na versão completa; 28 casos ★, 920 min (15 h 20 min) na versão enxuta. Escrever o `QA-W5.md` com as capturas leva cerca de 90 min a mais.

| Área | Casos | Min |
|---|---|---|
| A — Linha de base | 1 (R01 a R01) | 15 |
| B — CDI e inflação: período e URL | 11 (R02 a R12) | 315 |
| C — CDI e inflação: estados e conteúdo | 8 (R13 a R20) | 235 |
| D — Gráfico mensal e tabela | 7 (R21 a R27) | 235 |
| E — Detalhe: gráfico de projeção | 11 (R28 a R38) | 380 |
| F — Apresentação (`/`) | 9 (R39 a R47) | 290 |
| G — Sobre o projeto (`/sobre-o-projeto`) | 4 (R48 a R51) | 125 |
| H — Componente | 1 (R52 a R52) | 35 |
| I — Transversais | 8 (R53 a R60) | 235 |

**Casos que exigem escrita na API** (todos só na **stack E**, por semeadura dos `QA-W5 …`; nenhum escreve pela interface e nenhum toca o Compose): R28, R29, R30, R31, R32, R33, R34, R35, R36, R37, R38, R52, R56. Dependem da stack semeada, mas só leem: R57, R58, R59 e a parte do Detalhe de R53. **R19** (opcional) para e religa a API da stack E, sem gravar dado. **Todos os outros** são só leitura: L (Compose, só `GET`), Apresentação e Sobre (sem API) ou interceptação (I).

**Por ambiente:** L (Compose, só leitura) em 49 casos; E (stack e2e) em 18; I (interceptação) em 14; C (Storybook) em 1.

**Versão enxuta (★, 28 casos, 15 h 20 min):** onde a spec apostou e onde há mais chance de achado: R01, R02, R04, R05, R08, R12, R13, R15, R16, R17, R22, R23, R26, R27, R28, R29, R30, R31, R33, R34, R41, R42, R43, R48, R49, R53, R59, R60. Os demais ficam `NÃO EXECUTADO: fora da versão enxuta`. **Em duas sessões:** a **sessão 1** (sem a stack E, só leitura: R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R39, R40, R41, R42, R43, R44, R45, R46, R47, R48, R49, R50, R51, R53, R54, R55 e R60) e a **sessão 2** (a stack E semeada: R28, R29, R30, R31, R32, R33, R34, R35, R36, R37, R38, R52, R56, R57, R58, R59, abrindo com R01 e fechando com R60). A stack recomeça do zero a cada sessão.

## 8. Pontos para o Matheus aprovar antes da execução

1. **`node_modules` e build:** o orquestrador refaz o `npm ci` (a `VALIDACAO-W5.md` registrou a árvore incompleta por causa de um `ng serve` na 4321) e autoriza `npm run build` (escreve em `dist/`, regrava `project-numbers.json`) e, para o R52, `npm run build-storybook` (`storybook-static/`)? Alternativa: usar o `dist/` mais recente, **se** for do commit atual, com a data registrada.
2. **O Compose (L) só para leitura:** concorda com ler nele as telas que só precisam de cotações públicas (R02 a R27, R39 a R51, R53 a R59), com o F26 em todo contexto, a contagem de `Assets` e `Positions` antes e depois e o app na 4340 com `--proxy http://localhost:8080`? Nada de `docker compose` nele, de nenhuma forma. O R38 (opcional) abre **um** Detalhe real em leitura, sem copiar nome, valor nem id.
3. **A stack E para o Detalhe:** concorda com semear os `QA-W5 …` por `POST` na stack `rende-e2e` (porta 18080), sem rodar `npm run e2e:api` nem `npm run test:e2e` ao mesmo tempo, com `down -v` só nela no fim? A importação do Banco Central exige internet (sem ela, os casos de Detalhe que precisam de cotação ficam `NÃO EXECUTADO`).
4. **Capturas:** ficam no `scratchpad`. As que sustentam um bug entram em `docs/capturas/qa-w5-*.png`? (A regra do QA é só `docs/QA-W5.md`; a W3 e a W4 guardaram capturas lá. Sem o seu aval, só o relatório.)
5. **Parar e subir a API da stack E** (`stop api`/`start api`, só `rende-e2e`) no R19, para o 502 real. Concorda? (Sem isso, só a queda interceptada.)
6. **Firefox** (script Node no `scratchpad`, janela visível) e **perfil temporário de fonte 200%** (F16): concorda como na W3 e na W4? Há **Edge** ou Chrome estável na máquina?
7. **Relógio e fuso falsos** (F32, `timezoneId`): não tocam na API. Concorda?
8. **Leitor de tela:** há NVDA ou outro? Sem ele, R26 e R46 usam a árvore do Chrome e o espião F12, e a **leitura dupla** do alerta com foco fica como Risco com a medida.
9. **Versão completa ou enxuta** (seção 7)? Os casos marcados com ★ são a versão enxuta. Quer dividir em duas sessões (sessão 1 = L e Apresentação/Sobre; sessão 2 = a stack E, o Detalhe e o Firefox)?
10. **O que fazer com os comportamentos que a spec deixa em aberto** e que o roteiro registra como `OBSERVADO` ou `RISCO` (quer tratar algum como Média?): (a) o formulário de datas que **continua aberto** depois de "Ver o período" (R08); (b) as setas dos rádios do período que trocam e releem a cada seta (R10); (c) a âncora que muda ou não a URL e o que **Voltar** faz (R41); (d) o `ate` digitado depois de hoje, e `?periodo` com `?de` ao mesmo tempo (R04, R09); (e) o botão "Ver como funciona" que pode não ser um link (R42); (f) o chunk de rota que falha sem aviso (R54); (g) impressão e JS desligado (R44); (h) a leitura dupla do alerta com foco (R26).
11. **Onde guardar os scripts auxiliares** (`seed-qa-w5.mjs`, scripts do Firefox, F26 a F32): só no `scratchpad`, fora do repositório. Concorda?
