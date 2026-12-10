# Roteiro de QA exploratório — W4 Títulos e aportes

Status: **aprovado pelo Matheus em 10/12/2026, versão enxuta (os 20 cenários da seção 7), numa sessão.** Decisões da
seção 8: 1 sim; 2 sim (sem tocar na API principal, sem rodar e2e ao mesmo tempo); 3 sim (stack D só para o S29); 4, 5, 6
sim; 7 Firefox fora, fonte 200% no S34 como na W3; 8 sim; 9 sem NVDA, leitura dupla como Risco com a medida; 10 enxuta;
11 o (b) (recarregar a falha parcial e ver o formulário vazio) é Média, os outros são Risco; 12 scripts só no
`scratchpad`. O relatório da execução vai
para `docs/QA-W4.md` (formato na seção 4).

Fontes: `SPEC-W4-EXECUCAO.md` (Regras de tela, P1 a P12, "Revisão e QA nesta fase"), `VALIDACAO-W4.md` (o que já está
provado; aprovada, ressalvas resolvidas), `ESPECIFICACAO.md` (Meus investimentos, Cadastrar investimento, Depósitos,
CA-06 a CA-13, CA-18 a CA-20, CA-24 a CA-26, UI-01 a UI-11, RNF-02, RNF-03, L-02, L-07 ampliada, F14), `DESIGN.md` (§7.2,
§8 com os estados de escrita, §10.2 com `rf-checkbox` e `rf-confirm-dialog`, §11 com as diferenças da W4, §12), `ROADMAP.md`
(W4 e as pendências herdadas), os artboards `Investimentos`, `CelularInvestimentos`, `Depositos`, `NovoInvestimento` e
`RegistrarDeposito` do canvas, e `CLAUDE.md`. O modelo de formato é o `QA-W3-ROTEIRO.md`; os fragmentos F1 a F10 do
`QA-W2-ROTEIRO.md` e F11, F12, F16 e F19 do `QA-W3-ROTEIRO.md` valem sem mudança e são citados por número. Os fragmentos
novos desta fase (F20 a F25) estão na seção 2.6.

## 1. Objetivo e limites

A W4 é a fase em que o app **grava**. O que existe para usar:

- **Meus investimentos** (`/investimentos`): tabela (cartões no celular), contagem, filtros em pílula, seletor de data,
  investimento sem depósito, estados vazio, erro de `/api/assets` e erro só do consolidado;
- **Cadastrar investimento** (`/investimentos/novo`): formulário (Signal Forms), taxa que muda com o indexador,
  `rf-checkbox` do primeiro depósito, validação no front, envio único, falha parcial (dois casos) e confirmação;
- **Editar e excluir** (`/investimentos/:id/editar`): campos preenchidos, tipo e indexador só como texto, `rf-confirm-dialog`;
- **Depósitos** (`/depositos`) e **Registrar depósito** (`/depositos/novo`, com `?investimento=`, `?valor=`,
  `?dataDoDeposito=`): `<select>` nativo, painel do investimento, RN-05 no front e vinda da API;
- as respostas da API às escritas: 400 (RN-05, RN-06, RN-19, calendário, model binding), 404, 409, 429 e falta de resposta.

O objetivo é achar o que a spec, os 690 testes Vitest e os testes de Playwright (270 sem stack e 86 com ela) não previram:
bordas de dado, de data, de rede, de concorrência, de teclado, de leitor de tela, de zoom e de navegador, com atenção a
**três famílias de dano que só existem quando o app escreve**: escrita duplicada, dado digitado que some e texto que
afirma "salvo" ou "não salvo" quando a pessoa não tem como saber. O roteiro é **caixa-preta**: quem executa não lê `src/`
antes de reproduzir o comportamento (só abre o código para entender um bug já reproduzido). Quem executa **não corrige
nada** e só cria `docs/QA-W4.md`.

**Já decididos e aceitos (não reabrir como bug; pode-se anotar como `OBSERVADO`):**

- **L-07 ampliada (decisão 8 da spec, 08/12/2026):** o 400 das escritas aparece como a API manda, com o campo em inglês
  ("Rate deve ser no máximo 500 para títulos indexados a Cdi.", "MaturityDate deve ser posterior a IssueDate.",
  "ApplicationDate deve estar entre a emissão e o vencimento do título.", "Não é possível alterar IssueDate ou MaturityDate
  de um título com aportes.", "Título possui aportes e não pode ser removido."). **Ponto já conhecido, a cobrir (S16):** na
  falha parcial por 400, o texto da causa vem pronto da API e cita "ApplicationDate" em inglês. Só é achado novo se o texto
  for **pior** que esses (GUID, chave de configuração, JSON cru, "Bad Request", stack, 404 com "Título com id <GUID>"),
  se aparecer **sem** a frase que o front acrescenta, ou se o campo errado for apontado.
- `<select>` nativo em vez de combobox (decisão 1), Depósitos sem filtro, sem coluna de IR e sem total (decisão 5), exclusão
  só na edição (decisão 4), primeiro depósito opcional e marcado (decisão 3), 429 sem contagem de segundos e `Retry-After`
  não lido (decisão do Matheus), J-01 só no Chromium (decisão 6).
- L-06 (Banco Central real na stack), L-07 das leituras da W3 (400 de cotação com GUID, chave e data ISO) e os aceitos da
  W3 que aparecem nas telas reaproveitadas (M1 a M5, "cerca de" separado do sinal em 390 px).
- Diferenças do canvas registradas em `DESIGN.md` §11 (tabela "W4"). Observação do ambiente: o `<input type="date">` do
  Chromium mostra `mm/dd/aaaa` conforme o idioma do navegador, não do app.

**Fora do alcance (não é bug se faltar):** CDI e inflação, Apresentação e Sobre o projeto (W5); resgate, edição e exclusão
de **depósito** (a API não tem); liquidez e "quando posso sacar"; filtro por investimento, coluna de IR e total em R$ em
Depósitos; mensagens de 400 em português (pendência da API no `ROADMAP.md`); Safari/WebKit; teclado virtual e seletor de
data nativo de um celular de verdade (`NÃO EXECUTADO`, vai como Risco).

## 2. Preparação

### 2.1 Ambientes (regra absoluta: **nenhuma escrita na API principal**)

| Id | O quê | Onde | Pode escrever? |
|---|---|---|---|
| **A** | Stack do ponta a ponta (`e2e/compose.yml`, projeto `rende-e2e`): PostgreSQL 16 sem volume nomeado + API da F14 (SHA `f79aaa58…`), limite de escritas em 1000 por minuto, importação de CDI e IPCA do Banco Central ligada | API em `http://127.0.0.1:18080`; app em `http://127.0.0.1:4208` | **Sim**, e pode receber `down -v` (só ela, com `-f e2e/compose.yml -p rende-e2e`) |
| **D** (opcional, só o S29) | Cópia da stack A **com o limite padrão** de 30 escritas por minuto, para provocar o 429 **de verdade** | API em `http://127.0.0.1:18081`; app em `http://127.0.0.1:4209` | **Sim**, e pode receber `down -v` (só ela, com `-p rende-qa429`) |
| **C** (opcional) | Storybook estático, só para `rf-confirm-dialog`, `rf-checkbox` e `rf-choice` com erro, quando um comportamento precisar ser separado do app | `http://127.0.0.1:6107` | Não grava nada |
| **API principal do Matheus** | Compose em `../renda-fixa-api`, volume `fixedincome-db-data` | `localhost:8080` | **Não. Nem leitura.** Nunca `docker compose` nela, de nenhuma forma. Nenhum servidor do app aponta para ela |

**Por que a API principal fica de fora inteira.** Na máquina de execução a porta 8080 está ocupada por outro serviço do
Windows (PEMHTTPD: `GET /health` devolve 404) e a API do Matheus, que está no Docker, não responde ali enquanto o serviço não
for parado como administrador. Isso é do Matheus resolver, e a W4 grava, então o roteiro nem tenta: **o ambiente B
(somente leitura na carteira real) da W3 é abandonado nesta fase**. O que o ambiente B dava (dados reais, valores grandes) é
coberto aqui por dados `QA-` extremos na stack A (S2, S7, S12).

**Como a regra é garantida (não depende de cuidado):**

- Todo servidor do app usa `--proxy http://127.0.0.1:18080` (A) ou `:18081` (D). **Nunca** `--proxy` com a porta 8080.
- Todo contexto de navegador instala o **F20** (aborta qualquer requisição a `:8080` e a qualquer origem que não seja a do
  app, e registra toda escrita). Sem F20 instalado, não abrir página.
- O script de cadastro (`seed-qa.mjs`) **recusa** qualquer endereço que não seja `127.0.0.1:18080`.
- Nenhum comando Docker usa `-p renda-fixa-api`, o diretório `../renda-fixa-api` ou o volume `fixedincome-db-data`. Todo
  `docker compose` do roteiro tem `-f <arquivo> -p <projeto>` explícitos e o projeto é `rende-e2e` ou `rende-qa429`.

**Build e servidores** (na raiz do `renda-fixa-web`; o app é o artefato de produção, não o `ng serve`):

```bash
npm run build              # app -> dist/renda-fixa-web/browser   (escreve em dist/, ignorado pelo Git; precisa de aprovação)
npm run build-storybook    # só se for usar o ambiente C          (escreve em storybook-static/)

# app contra a stack A (porta 4208 é a do Playwright do projeto: nada de `npm run test:e2e` nem `e2e:api` ao mesmo tempo):
node scripts/serve-static.mjs dist/renda-fixa-web/browser 4208 --spa --proxy http://127.0.0.1:18080
# app contra a stack D (S29):
node scripts/serve-static.mjs dist/renda-fixa-web/browser 4209 --spa --proxy http://127.0.0.1:18081
# Storybook (C):
node scripts/serve-static.mjs storybook-static 6107
```

- Cada servidor em segundo plano. Antes: `netstat -ano | findstr :4208`, `:18080`, `:18081` e `:4209` vazios (um servidor
  esquecido serve build velho). A 6107 e a 4208 são do Playwright do projeto: se ocupadas, conferir de quem são.
- O `serve-static` repassa qualquer método à API. Quem protege a 8080 é o F20 e a escolha do `--proxy`, não o servidor.

**Subir a stack A.** O nome do projeto é `rende-e2e` (o mesmo de `npm run e2e:api`, que usa a mesma porta 18080: **os dois
não rodam ao mesmo tempo**; conferir `docker ps` e `docker compose ls` antes).

```bash
docker compose -f e2e/compose.yml -p rende-e2e up -d      # puxa a imagem da API do GHCR (rede); banco começa vazio
curl -s http://127.0.0.1:18080/health                      # esperado: Healthy (a migração roda antes; pode levar segundos)
curl -s http://127.0.0.1:4208/health                       # esperado: Healthy, vindo do proxy
```

Esperar a importação do Banco Central (L-06, até 3 minutos; **internet necessária**): repetir até as duas séries virem com
dados.

```bash
curl -s "http://127.0.0.1:18080/api/Indexes/Cdi?from=2026-11-01&to=2026-12-10"     # data.length > 0
curl -s "http://127.0.0.1:18080/api/Indexes/Ipca?from=2026-01-01&to=2026-12-10"    # data.length > 0
```

Sem importação em 5 minutos, os cenários que precisam de cotação (todo o que lê o consolidado com depósito) ficam `NÃO
EXECUTADO: Banco Central fora do ar (L-06)`; os que não precisam (formulários, validações, vazios, 404, teclado, fontes)
continuam, porque criar investimento e depósito não calcula nada.

**Stack D (S29)**: copiar `e2e/compose.yml` para o `scratchpad` como `compose-429.yml`, mudando **só** `name: rende-qa429`,
removendo a linha `RateLimiting__WritesPerMinute: '1000'` (volta ao padrão de 30) e a porta para
`'127.0.0.1:18081:8080'`. Subir com `docker compose -f <scratchpad>/compose-429.yml -p rende-qa429 up -d`. A cópia fica fora
do repositório (a regra do QA é criar só `docs/QA-W4.md`).

**Parar e subir a API da stack (S27, S31)**, só na stack A: `docker compose -f e2e/compose.yml -p rende-e2e stop api` e
`... start api`. O servidor do app devolve então um **502 de verdade** em texto puro (`Não foi possível falar com a API em
...`), que a spec trata como "sem resposta" (`connection`). Isso é real, não resposta fabricada.

**Derrubar** (só ao final, e só assim; **nunca** em `../renda-fixa-api`, **nunca** sem `-f` e `-p`):

```bash
docker compose ls                                                                   # conferir os nomes
docker compose -f e2e/compose.yml -p rende-e2e down -v --remove-orphans
docker compose -f <scratchpad>/compose-429.yml -p rende-qa429 down -v --remove-orphans    # se a D foi usada
```

### 2.2 Dados (stack A), todos com prefixo `QA-`

A stack começa **vazia de propósito**: os cenários de vazio (S5, a parte vazia do S21, a primeira visita da Início e o J-01 à mão) rodam
**antes** de qualquer escrita. Depois entra o conjunto **base**. O conjunto **grande** (S7) entra por último. Datas no
passado com cotação publicada (CDI importado do Banco Central), para as comparações não dependerem do dia da execução; hoje
é 10/12/2026. `FIXA` = `2026-11-03` (terça útil com cotação, a mesma do J-01 e da jornada do Firefox). Se a API recusar um
cadastro (400), anotar a mensagem e seguir: a recusa é `OBSERVADO`, não do front.

| Nome | Tipo / indexador / taxa | Emissão → vencimento | Depósitos (data: valor) | Para quê |
|---|---|---|---|---|
| `QA-CDB 100% CDI` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 1000,00; 2026-08-03: 500,00 | caminho feliz; 2 depósitos; edição de nome e taxa; recusa de exclusão (tem depósito) |
| `QA-Álcool LCI` | Lci / Cdi / 90 | 2025-06-02 → 2033-06-02 | 2025-07-01: 2000,00 | filtro "Sem Imposto de Renda"; ordem alfabética com acento |
| `QA-banco LCA` | Lca / Cdi / 95 | 2025-06-02 → 2033-06-02 | 2025-07-01: 1500,00 | LCA; minúscula na ordem |
| `QA-Prefixado` | Cdb / PreFixed / 12.5 | 2025-03-03 → 2030-03-03 | 2025-04-01: 2500,00 | "12,5% ao ano"; teto 100 |
| `QA-Tesouro IPCA+ 6` | TreasuryBond / Ipca / 6 | 2025-03-03 → 2040-05-15 | 2025-04-01: 3000,00 | filtro "Protege da inflação"; asterisco e nota; "cerca de" |
| `QA-CDB vencido` | Cdb / Cdi / 100 | 2024-01-02 → 2026-06-01 | 2024-02-01: 5000,00 | "Venceu em"; depósito em investimento vencido (RN-05) |
| `QA-Sem depósito` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | nenhum | "Nenhum depósito ainda"; atalho "Registrar depósito"; excluir com sucesso |
| `QA-Sete dígitos` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 1234567,89 | valor de 7 dígitos na lista, em Depósitos e no select |
| `QA-Taxa seis casas` | Cdb / PreFixed / 6.123456 | 2025-01-02 → 2035-01-02 | nenhum | taxa **sem arredondar** na edição (T-258) |
| `QA-Taxa mínima` | Cdb / PreFixed / 0.000001 | 2025-01-02 → 2035-01-02 | nenhum | menor taxa válida; `formatDecimalInput` sem notação exponencial |
| `QA-Vigência` | Cdb / Cdi / 100 | 2025-01-02 → 2030-01-02 | nenhum | limites da vigência (S12, S23) |
| `QA-Calendário` | Cdb / Cdi / 100 | 2025-01-02 → 2052-01-02 | nenhum | depósito em 2051 (fora do calendário da API, 400 real, S16) |
| `QA-Excluir 1` a `QA-Excluir 4` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | nenhum | exclusões (confirmada, cancelada, 404 real, duplo clique) |
| `QA-Concorrência` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | nenhum | 409 real (S26) e abas (S26) |
| `QA-Aba A` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | nenhum | duas abas editando ou excluindo (S26) |

Nomes especiais (cadastrar **pela tela**, que é o caminho que se quer testar, e conferir depois por `GET /api/Assets`):

| Nome | Para quê |
|---|---|
| `QA-` + 117 caracteres de frase com espaços (120 no total) | quebra de linha na lista, no `<h1>`, no diálogo, na confirmação, no select |
| `QA-` + 117 letras `x` sem espaço | `overflow-wrap` em todo lugar |
| `QA-<img src=x onerror=alert(1)> & "aspas" ' {{1+1}} 😀 עברית` | HTML, interpolação, emoji, texto da direita para a esquerda, no diálogo "Excluir <nome>?" e em "O investimento <nome> foi excluído." |
| `QA-` + 58 emojis (60 emojis no total: 120 unidades UTF-16) e `QA-` + 59 emojis (61: 122 unidades) | contagem de "até 120 caracteres": o front e a API contam igual? (S9) |
| `  QA-espaços nas pontas  ` (com dois espaços de cada lado) e `QA-A  B` (dois espaços no meio) | o que é enviado e o que volta |

**Conjunto grande (S7), por último:** 40 investimentos `QA-Grande 01` a `QA-Grande 40` (CDB 100% CDI, 1 depósito de 100,00
em 2025-02-03 cada) e `QA-50 depósitos` com 50 depósitos (um por semana útil, 100,00). Mais de 90 depósitos e 60
investimentos.

**Script de cadastro** (quem executa grava em arquivo no `scratchpad`, **não** no repositório):

```js
// scratchpad/seed-qa.mjs   —   node seed-qa.mjs base | grande
const API = 'http://127.0.0.1:18080';
if (new URL(API).port !== '18080') throw new Error('Só a stack de teste (18080).');
const post = async (path, body) => {
  const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) console.error('RECUSADO', path, JSON.stringify(body).slice(0, 120), j.message); return j.data;
};
const asset = (name, assetType, indexType, rate, issueDate, maturityDate, issuer = 'Banco QA') =>
  post('/api/Assets', { name, issuer, assetType, indexType, rate, issueDate, maturityDate });
const deposit = (a, investedAmount, applicationDate) => a && post('/api/Positions', { assetId: a.id, investedAmount, applicationDate });
// ... uma chamada por linha da tabela (base) ou o laço de 40 + 50 (grande)
```

### 2.3 Ferramentas

| Ferramenta | Para quê |
|---|---|
| MCP `playwright` (Chromium): `browser_navigate`, `browser_resize`, `browser_press_key`, `browser_snapshot`, `browser_take_screenshot`, `browser_evaluate`, `browser_run_code_unsafe` | Teclado, viewport, rede (F11, F20 a F22), capturas |
| MCP `chrome-devtools`: `emulate`, `take_snapshot` (árvore de acessibilidade), `list_console_messages`, `list_network_requests`, `get_css_styles`, `lighthouse_audit` | Acessibilidade, console, rede, CPU e banda, Lighthouse |
| **Firefox do Playwright** (já em `%LOCALAPPDATA%\ms-playwright`; **não instalar nada**), por script Node no `scratchpad` (F16) | S38 e as conferências de RNF-02 |
| `@axe-core/playwright` e `axe-core` (já em `node_modules`) | S36 |
| Leitor de tela (NVDA, Narrador), se existir | S32. Sem ele: árvore do Chrome DevTools, espião F12 e `NÃO EXECUTADO: sem leitor de tela` para o que só ele mostra |
| `curl` e `fetch` direto em `127.0.0.1:18080` | Conferir a tela contra a API (F14 da W3) e popular a stack. **Nunca** em `localhost:8080` |

Capturas e scripts temporários vão para o `scratchpad` da sessão. O MCP `playwright` recria `.playwright-mcp/` na pasta do
projeto: usar caminhos do `scratchpad` nos nomes de arquivo e, no fim, apagar só essa pasta e registrar.

### 2.4 Registro do ambiente (primeira seção do `QA-W4.md`)

Data e hora (e fuso da máquina), `git rev-parse --short HEAD` e `git status --short | wc -l` (o trabalho da W4 está sem
commit; a `VALIDACAO-W4.md` contou 111 entradas antes dela), nome do `main-*.js` e do `styles-*.css` do `dist` testado e
data do build, versões do Chromium e do Firefox, versão do Node, tag da imagem da API da stack (`docker compose ... images`),
**o que responde na 8080** (`curl -s -o NUL -w "%{http_code}" http://127.0.0.1:8080/health`, só para registrar que é o
PEMHTTPD; é a única requisição do roteiro a essa porta e é anterior a qualquer página aberta), portas usadas e a data
padrão que a API devolveu **no começo** e **no fim** da sessão (a importação a cada 6 horas pode mudá-la).

### 2.5 Como provocar cada estado difícil (e o que fica `REAL` ou `FORÇADO`)

Cada caso do relatório diz a coluna **Modo**. `REAL` = a resposta vem da API da stack. `REAL, corpo alterado` = a requisição
é alterada em trânsito (F22) e a resposta é da API. `FORÇADO` = `page.route` responde sem a API (F21).

| Estado | Como | Modo |
|---|---|---|
| 400 RN-19 (teto da taxa) | taxa 600 em "Uma porcentagem do CDI"; 100,000001 em "Taxa fixa ao ano" ou em "Inflação mais uma taxa"; 500,01 em CDI | REAL |
| 400 RN-06 (datas de título com depósito) | editar a emissão ou o vencimento de `QA-CDB 100% CDI` | REAL (o front não valida: S19) |
| 400 recusa de exclusão | excluir `QA-CDB 100% CDI` (tem depósito) | REAL |
| 400 calendário da API | depósito em 2051-06-01 em `QA-Calendário` (a API recusa data fora de 2020-01-01 a 2050-12-31) | REAL, se a API aceitar o cadastro com vencimento em 2052 |
| 400 RN-05 no registro | o front valida antes. Vindo da API: **(a)** duas abas: a aba 1 abre o registro com a vigência lida; a aba 2 edita o investimento (sem depósito) para um vencimento anterior; a aba 1 envia | REAL |
| 400 RN-05 na falha parcial | F22 trocando `applicationDate` no `POST /api/Positions` (a mesma técnica do T-240) | REAL, corpo alterado |
| 400 model binding ("O valor do campo 'rate' é inválido.") | F22 trocando `rate` por `"abc"` | REAL, corpo alterado |
| 404 | excluir o investimento por `curl -X DELETE` ou em outra aba, **depois** de abrir a tela em que se vai escrever | REAL |
| 409 | script de concorrência (F25) em paralelo ao envio; se em 20 tentativas nenhuma sair, repetir com F21 | tentativa REAL; FORÇADO se não sair |
| 429 | **ambiente D**: 30 escritas por `curl` em menos de um minuto e depois um envio pela tela (o `Retry-After` real é lido no cabeçalho) | REAL (D). Na stack A, que limita em 1000, FORÇADO (F21 com `Retry-After`) |
| Sem resposta | `docker compose ... stop api` com a tela aberta e o envio feito depois | REAL (502 do servidor do app) |
| Sem resposta (cortada) | `route.abort('connectionreset')` ou `'connectionrefused'` | FORÇADO |
| Prazo de 15 s estourado | F11 com atraso de 20 s na escrita, resposta real depois | FORÇADO (atraso), resposta REAL |
| 500 (com e sem envelope) | F21: 500 com o envelope da API; 500 com corpo HTML | FORÇADO |
| 502/503/504 sem envelope | stack parada (502 REAL); 503 e 504 com F21 | REAL / FORÇADO |

### 2.6 Fragmentos novos (F1 a F10 da W2 e F11, F12, F16, F19 da W3 valem como estão)

**F20. Guarda da API principal, guarda de origem e registro de escritas** (obrigatório em **todo** contexto; instalar
**antes** de `goto`; `browser_run_code_unsafe`, função `async (page) => { ... }`)

```js
const ORIGEM = 'http://127.0.0.1:4208';                       // 4209 na stack D
globalThis.__escritas = [];
await page.context().route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.port === '8080') { console.error('API PRINCIPAL TENTADA', route.request().method(), u.href); return route.abort(); }
  if (u.origin !== new URL(ORIGEM).origin && u.protocol.startsWith('http')) { console.error('ORIGEM EXTERNA', u.href); return route.abort(); }
  return route.fallback();
});
page.on('request', (r) => { if (r.url().includes('/api/') && r.method() !== 'GET')
  __escritas.push({ t: Date.now(), m: r.method(), url: r.url().replace(/^.*\/api/, '/api'), corpo: r.postData() }); });
```

Qualquer `API PRINCIPAL TENTADA` é achado **Alta** e a sessão para até entender. Qualquer `ORIGEM EXTERNA` é **Alta**
(D-10). `__escritas` é a prova de "uma única escrita" (S14) e do que foi **de fato enviado** (S10, S11): o corpo é comparado
**com o que foi digitado**, e `rate` e `investedAmount` têm de ser **strings** JSON com ponto decimal.

**F21. Resposta forçada no formato do envelope da API** (`FORÇADO`)

```js
const env = (status, message, data = null, headers = {}) => ({ status, contentType: 'application/json', headers,
  body: JSON.stringify({ statusCode: status, success: status < 400, message, data }) });
// 409:  env(409, 'O título foi alterado por outra requisição. Consulte-o de novo e repita a operação.')
// 429:  env(429, 'Limite de 30 escritas por minuto atingido. Tente novamente em instantes.', null, { 'Retry-After': '30' })
// 404:  env(404, 'Título com id 00000000-0000-0000-0000-000000000000 não encontrado.')
// 500:  env(500, 'Erro interno.')          500 sem envelope: { status: 500, contentType: 'text/html', body: '<h1>Internal Server Error</h1>' }
// 503 sem envelope: { status: 503, contentType: 'text/plain', body: 'Service Unavailable' }
const so = (metodo, regex, resposta) => page.route(regex, (r) => (r.request().method() === metodo ? r.fulfill(resposta) : r.fallback()));
await so('POST', /\/api\/positions$/i, env(409, '...'));        // desfazer: await page.unroute(/\/api\/positions$/i)
```

**F22. Alterar o corpo e continuar, com a resposta real da API** (`REAL, corpo alterado`)

```js
await page.route(/\/api\/positions$/i, async (r) => { if (r.request().method() !== 'POST') return r.fallback();
  const b = r.request().postDataJSON(); b.applicationDate = '2020-01-01';           // ou rate: 'abc', investedAmount: '-1'
  await r.continue({ postData: JSON.stringify(b) }); });
```

**F23. Atraso ou corte só na escrita** (as leituras seguem normais; `page.route`)

```js
await page.route(/\/api\/assets$/i, async (r) => { if (r.request().method() !== 'POST') return r.fallback();
  await new Promise((ok) => setTimeout(ok, 3000)); await r.continue(); });            // resposta REAL depois de 3 s
await page.route(/\/api\/positions$/i, (r) => (r.request().method() === 'POST' ? r.abort('connectionreset') : r.fallback()));
```

**F24. Contar o que a tela fez depois de uma ação** (zerar antes, ler depois)

```js
() => { const e = [...__escritas]; __escritas.length = 0; return e.map((x) => `${x.m} ${x.url} ${x.corpo ?? ''}`); }
```

**F25. Concorrência real contra a stack A** (script `.mjs` no `scratchpad`; recusa qualquer porta que não seja 18080; vale só
para um `QA-Concorrência`)

```js
// node concorrencia.mjs <assetId> : dispara PUT (mesmo corpo, nome alternando) e POST /positions em paralelo, 20 rodadas,
// e conta quantos 200/201, 409 e outros vieram. Usar com a tela de edição ou de registro do mesmo investimento aberta.
const API = 'http://127.0.0.1:18080'; const id = process.argv[2];
const conta = {}; const marca = (r) => { conta[r.status] = (conta[r.status] ?? 0) + 1; };
for (let i = 0; i < 20; i++) {
  const a = await (await fetch(`${API}/api/Assets/${id}`)).json(); const d = a.data;
  await Promise.all([
    fetch(`${API}/api/Assets/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: `${d.name.replace(/ \d+$/, '')} ${i}`, issuer: d.issuer, rate: d.rate, issueDate: d.issueDate, maturityDate: d.maturityDate }) }).then(marca),
    fetch(`${API}/api/Positions`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ assetId: id, investedAmount: '10.00', applicationDate: '2026-11-03' }) }).then(marca) ]);
}
console.log(conta);   // se sair 409 aqui, a disputa existe na API; para a TELA, repetir o envio durante o laço
```

Cuidado: o laço **cria 20 depósitos** em `QA-Concorrência` (e depois ele não pode mais mudar de datas, RN-06). Registrar
em "Dados criados".

## 3. O que fica de fora por já estar coberto

Não se repete aqui (Vitest, Playwright e `VALIDACAO-W4.md`). O roteiro só **estende** nas bordas da coluna da direita.

| Já provado | O roteiro faz diferente |
|---|---|
| CA-06 a CA-13, CA-18 a CA-20 (T-191 a T-235), em componente e na API | Entradas hostis, ordens de ação, estados combinados e outros dados (S2 a S25) |
| J-01 pelo teclado, do vazio à Início, com `axe` (T-236) | Voltar, recarregar, erro e variações **dentro** da jornada; formulário com o primeiro depósito desmarcado e remarcado (S13, S14, S30, S31) |
| Duplo clique com a resposta atrasada: um `POST /api/assets` (T-246); envio único no componente (T-211) | Enter em campos diferentes, clique + Enter, envio durante o carregamento da lista de investimentos, duplo clique no **depósito** e na **exclusão** (S14, S20, S24) |
| 409, 429 e sem resposta **forçados** (T-241 a T-243), 409 e 429 em componente | 409 e 429 **reais** (S26, S29), prazo de 15 s, API parada, três escritas diferentes (S24, S27, S29) |
| Taxa 600 em CDI no campo da taxa, com a resposta real (T-239); RN-06 no vencimento (T-216) | Todas as bordas do teto (100, 100,000001, 500, 500,01), 6 casas, formatos colados (S10) |
| Exclusão real e recusa real (T-238) | Nome hostil no diálogo e na confirmação, 404 real, duplo clique, API parada, Voltar (S20) |
| Falha parcial com 400 real e sem resposta (T-240, T-260) | 404, 409, 429 e 500 no segundo POST, recarregar e Voltar na tela da falha, o link "Registrar o depósito" pré-preenchido seguido até o fim (S16) |
| `axe` em todas as telas da W4, 1280 e 390 px, no estado inicial (T-244, T-261) | `axe` **depois de interação** (diálogo aberto, erro focado, falha parcial, zoom) (S36) |
| `rf-confirm-dialog` e `rf-checkbox` por teclado no Storybook (T-183, T-251, T-252) | O diálogo **dentro do app**, em 390 px e 200%, com nome longo, Voltar com o diálogo aberto (S20, S33, S34) |
| Sem rolagem horizontal nas telas da W4 (`rolagem-horizontal-w4`) e tabela em fonte grande | Zoom e fonte reais, campo da taxa com prefixo e sufixo juntos em 360 px a 200% (S34) |

## 4. Severidade, status e formato do relatório

### 4.1 Severidade

| Severidade | Definição | Exemplos específicos da W4 |
|---|---|---|
| **Alta (bloqueante)** | Uma pessoa não consegue usar, ou o app mostra ou grava algo **errado sem avisar**. Perda de conteúdo digitado. Falha de WCAG 2.2 A ou AA em fluxo principal. Toda requisição à API principal | Dois `POST` ou dois `DELETE` de um envio; valor enviado diferente do digitado ou `number` no corpo (UI-10); texto que diz "salvo" ou "continuam salvos" quando a escrita pode não ter acontecido, ou que diz "não foi salvo" quando foi; formulário de investimento que pode ser reenviado depois da falha parcial (duplicaria o investimento); exclusão sem o diálogo; investimento excluído que continua na lista, ou "excluído" que não foi; campo digitado que some num erro; foco preso no diálogo ou perdido ao fechar; `<h1>` ausente; resposta de 409 ou 429 tratada como sucesso; rolagem horizontal entre 360 e 1440 px; a RN-05 validada com a data errada |
| **Média** | Falha de WCAG AA com contorno, desvio claro da spec, do `DESIGN.md` ou do canvas sem perder a função, quebra de layout em borda realista, mensagem técnica **além** do aceito na L-07 ampliada, erro de console recorrente | Erro no campo errado; GUID na tela; "Bad Request" ou JSON cru; mensagem de erro que não é anunciada; foco que não vai ao primeiro campo com erro; aviso que some sem a pessoa ver; texto cortado com 200%; confirmação que reaparece ao recarregar ou ao voltar |
| **Baixa** | Cosmético, borda extrema irreal, inconsistência de texto, melhoria | 1 px; valor de 16 dígitos que quebra feio; acento diferente do glossário |
| **Risco** | Não é defeito comprovado: limitação de ferramenta, decisão de projeto com custo ou comportamento que a spec deixa em aberto. Vai com a recomendação de quem decide | Leitor de tela real não usado; teclado virtual do celular; a mesma causa com dois textos diferentes (API na falha parcial, frase do front no registro); duas pessoas cadastrando o mesmo nome |

Qualquer achado **Alta** dá `COM BUGS BLOQUEANTES`. Só Média, Baixa e Risco dá `SEM BUGS BLOQUEANTES`, com a lista do que o
Matheus deve decidir. Diferença Chromium e Firefox: se o Firefox quebra função ou perde dado, é Alta (RNF-02); se só difere
no visual com contorno, Média.

### 4.2 Status de cada cenário

`OK`, `BUG` (números dos bugs), `RISCO`, `OBSERVADO` (comportamento aceito e já conhecido, só anotado) ou `NÃO EXECUTADO`
(com o motivo). Em cada linha de resultado de cenário, a coluna **Modo** (`REAL`, `REAL, corpo alterado`, `FORÇADO`). Não
invente resultado.

### 4.3 Formato de cada bug no `docs/QA-W4.md`

```
### QA-W4-NN  <título curto, no sintoma>
- **Severidade:** Alta | Média | Baixa | Risco     **Cenário:** Sx     **Navegador:** Chromium | Firefox | ambos     **Frequência:** sempre | às vezes (n de m)     **Modo:** REAL | REAL, corpo alterado | FORÇADO
- **Ambiente:** A ou D; navegador e versão; viewport (largura x altura x escala); preferências (movimento, cores, fonte); URL exata
- **Passos:** 1. ... 2. ... (executáveis por outra pessoa; teclas como `Tab`, `Shift+Tab`, `Enter`; fragmentos F1 a F25 usados)
- **Esperado:** o que deveria acontecer, com a fonte (CA-xx, UI-xx, RNF-xx, D-xx, Regras de tela, DESIGN §x, WCAG x.x.x ou bom senso)
- **Obtido:** o que aconteceu, com o valor medido (px, texto lido na árvore, corpo enviado, instantes das requisições)
- **Captura:** caminho absoluto (e a saída do fragmento)
- **Teste que provaria a correção:** nome em português e onde viveria (Vitest `...spec.ts` ou Playwright `e2e/...spec.ts`)
```

O relatório tem: ambiente; uma seção por cenário com status, modo e o que foi visto (inclusive o que passou, em uma
linha); bugs por severidade; **dados criados** (nomes `QA-` na stack A, e "nenhum" na API principal); riscos e `NÃO
EXECUTADO`; estado final do que foi derrubado; veredito `SEM BUGS BLOQUEANTES` ou `COM BUGS BLOQUEANTES`.

## 5. Convenções de execução

- **Ordem recomendada:** S1 → vazios (S5, a parte vazia do S21 e a Início vazia) → cadastrar o conjunto base →
  Áreas 1 a 4 (S2 a S25) → Área 5 (S26 a S30, mexendo na API: **por último** dentro do que muda estado, porque `stop api`,
  concorrência e a rajada de 30 escritas sujam o ambiente) → Área 6 (S31 a S36) → Área 7 (S37 a S41) → S7 (carteira grande,
  quase no fim) → S42.
- Console e rede abertos o tempo todo: ao fim de cada cenário, `list_console_messages` e `list_network_requests`. Qualquer
  erro, aviso, requisição fora da origem do app ou escrita **que o cenário não pediu** é achado. Contar escritas com o F24.
- **Padrão** = Chromium, 1280x720, escuro, movimento permitido (`no-preference`), sem `forced-colors`, fonte padrão,
  `localStorage` vazio, aba única, F20 instalado. Voltar ao padrão antes de cada cenário. **Atenção:** o Playwright do projeto
  roda com movimento **reduzido**; o MCP, não. Cenários de movimento dizem qual usar.
- **Teclado e mouse** nos cenários de interação. Rótulos e textos esperados vêm da spec: conferir a **frase inteira**, o
  U+00A0 depois de "R$", o sinal de menos U+2212.
- **Cada escrita é conferida na API** (`GET http://127.0.0.1:18080/api/Assets/<id>` e `/api/Positions`) e **cada tela de
  leitura é conferida contra a API** (F14 da W3): nenhum valor esperado escrito à mão, só formatação.
- **O que foi digitado e o que foi enviado:** em todo envio, comparar o campo na tela, o corpo em `__escritas` e o que a API
  devolve no `GET`. As três coisas têm de contar a mesma história.
- Toda captura do cenário que sustenta um bug.

---

## 6. Cenários

Cada cenário traz: **Nav.**, **Amb.**, **Modo**, objetivo com a fonte da expectativa, pré-condição, passos, o que observar e
a severidade se falhar. Larguras do RNF-03: **320** (extra), **360**, **390**, **640**, **641**, **1280**, **1440**.

### Área 0 — Linha de base

### S1. Linha de base e proteções (15 min)

**Nav.:** Chromium. **Amb.:** A, C. **Modo:** REAL.
**Objetivo:** provar o que está sendo testado e que as proteções funcionam **antes** de abrir qualquer tela.
**Pré-condição:** build feito, 4208 de pé, stack A saudável e vazia.
**Passos:** (1) registrar o ambiente (2.4), inclusive o que responde na 8080. (2) `curl -s http://127.0.0.1:4208/health` =
`Healthy`; `curl -s http://127.0.0.1:4208/api/Assets` devolve o envelope com a lista **vazia**, o que prova que o proxy
fala com a stack A (e não com o PEMHTTPD). (3) `netstat -ano | findstr :8080` e `:4208`: conferir de quem são e que o
servidor do app foi iniciado com `--proxy http://127.0.0.1:18080`. (4) Instalar F20 num contexto; de dentro da página,
`fetch('http://127.0.0.1:8080/health')` e `fetch('https://example.com/')` têm de ser **abortados** (prova a guarda
antes de abrir tela de escrita). (5) Abrir `/investimentos` e `/depositos`; `list_network_requests` e
`list_console_messages` na primeira carga; `localStorage`, `sessionStorage`, `document.cookie`. (6) `lang` do `<html>` e
`<meta name="viewport">`. (7) Com um formulário preenchido pela metade, `localStorage` e `sessionStorage` de novo: **não**
pode haver rascunho de dado financeiro.
**Observar:** nenhuma requisição a outra origem; só `GET` à API ao abrir; console limpo; `lang="pt-BR"`; sem
`user-scalable=no`; armazenamento vazio.
**Se falhar:** requisição externa ou à 8080 (Alta); armazenamento com dado digitado (Alta); `viewport` bloqueando zoom (Alta,
WCAG 1.4.4); erro de console (Média).

---

### Área 1 — Meus investimentos (`/investimentos`)

### S2. A lista com dados, campo a campo (25 min)

**Nav.:** Chromium. **Amb.:** A (conjunto base). **Modo:** REAL. **Fonte:** CA-13, CA-25, UI-01, UI-02, UI-03, P6, artboards
`Investimentos` e `CelularInvestimentos`.
**Pré-condição:** conjunto base. URL `http://127.0.0.1:4208/investimentos?data=2026-11-03`.
**Passos:** (1) conferir `<h1>` "Meus investimentos"; "N investimentos" contra `GET /api/Assets` (e "1 investimento" no
singular, se um filtro permitir; ver S3); botão primário "Cadastrar investimento" levando a `/investimentos/novo`; seletor
de data e a linha "valores de 03/11/2026". (2) Colunas: "Investimento" (nome como link, descrição da W3 abaixo:
"CDB · 100% do CDI", "LCI · 90% do CDI · sem Imposto de Renda", "Tesouro · inflação + 6% ao ano"), "Vence em"
(`dd/mm/aaaa`; "Venceu em" em `QA-CDB vencido`), "Você colocou" e a coluna do valor com o rótulo do dia (com
`?data=2026-11-03`, anterior a hoje, "Recebia em 03/11/2026"; sem `?data=`, "Recebe hoje" ou o rótulo da data, conforme o que a
API devolver: conferir pela regra da W3 contra a data de hoje, 10/12/2026), com "ficou para você" abaixo, "+" e verde no ganho positivo. (3) F14: **todo** valor da tela (você colocou, recebe, ficou para você)
bate com `byAsset` da API em texto formatado; nenhum `null`, `undefined`, `NaN` (UI-09). (4) Ordem das linhas = ordem de
`GET /api/Assets` (alfabética por nome, `localeCompare` pt-BR). Anotar a ordem real de `QA-Álcool LCI`, `QA-banco LCA` e
dos demais, e dizer se uma pessoa a acharia certa (acento, minúscula e números). (5) `QA-Sem depósito`: "Nenhum depósito ainda" **só** na coluna
"Você colocou"; na coluna do valor, o link "Registrar depósito" cujo nome acessível termina com o nome do investimento, que
leva a `/depositos/novo?investimento=<id>`. Repetir com `?data=2025-01-15` (antes de qualquer depósito): "Nenhum depósito até
15/01/2025." em **todos**. (6) Tesouro antes do vencimento: asterisco, "cerca de" (se houver `isEstimated`) e a nota **uma
vez**, depois da tabela; `QA-CDB vencido` sem asterisco. (7) Nota de rodapé: com a data de hoje e com outra, a frase muda
como na spec, seguida de "LCI e LCA não pagam Imposto de Renda.". (8) O link do nome leva `?data=2026-11-03` ao Detalhe;
Ctrl+clique e botão do meio abrem em nova aba com `?data=`. (9) Comparar com `Investimentos` (1280) e
`CelularInvestimentos` (390), aceitando as diferenças da tabela W4 do `DESIGN.md` §11. (10) Recarregar: mesma visão (UI-08).
**Observar:** R$ com U+00A0; centavos; percentuais pt-BR; sem texto de liquidez ("saca quando quiser"); sem "faltam N meses".
**Se falhar:** valor diferente da API (Alta); "Nenhum depósito" na coluna errada ou com data errada (Média); asterisco no CDB
(Alta, informa errado); link sem o nome do investimento (Média, WCAG 2.4.4).

### S3. Filtros em pílula (25 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-13, T-195, T-196, UX I8 e I9.
**Passos:** (1) sem filtro: todos. "Sem Imposto de Renda" ligado: só `QA-Álcool LCI`, `QA-banco LCA` (e as LCI e LCA que
existirem); `list_network_requests` **não** ganha chamada (F24 e a lista de rede). (2) "Protege da inflação" ligado sozinho:
só os IPCA+. (3) Os dois ligados: **união**. (4) Desligar um por um: volta. (5) Filtro que dá **zero** (apagar todos os
IPCA+ por `curl` antes e atualizar a tela; ou usar a carteira com só CDB e ligar um dos dois): a frase "Nenhum investimento
com esse filtro." e "Limpar filtros", que desliga tudo, **leva o foco à primeira pílula** e anuncia a contagem. (6) Anúncios
(F12): "Mostrando 2 de 5 investimentos", "Mostrando todos os 5 investimentos" (sem filtro), "Nenhum investimento com esse
filtro." Cada troca anuncia **uma vez**, em `polite`; alternar três vezes rápido não empilha nem repete. (7) Teclado: Tab
até as pílulas, Espaço **e** Enter ligam (o `rf-choice` pills usa `aria-pressed`); o estado ligado é visível sem cor (forma,
texto ou ícone). (8) Mouse: clique duplo rápido numa pílula liga e desliga (sem ficar no meio). (9) Filtro e data: ligar um
filtro e **trocar a data** pelo seletor: o filtro continua ligado e a contagem acompanha? Anotar. (10) Filtro e navegação:
ligar um filtro, abrir um investimento, voltar (Voltar do navegador): o filtro **volta** ou **zera**? A spec não diz:
registrar como `OBSERVADO` com a recomendação. (11) Recarregar com filtro ligado: o filtro zera (não está na URL)? Anotar.
(12) Com 1 investimento no resultado: "1 investimento" no singular (T-255). (13) 390 px: as pílulas quebram de linha sem
rolagem e com alvo de 44 px (F3).
**Se falhar:** requisição nova ao filtrar (Média, CA-13); lista errada (Alta); sem anúncio ou anúncio repetido (Média); foco
perdido no "Limpar filtros" (Média); estado só pela cor (Média, WCAG 1.4.1).

### S4. Data de referência na lista, rótulos e erros de data (25 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** UI-05, UI-08, Regras de tela da W3, T-199.
**Passos:** (1) `?data=` de ontem, de hoje, de amanhã e de `2027-03-03` (depois da última cotação, projetado): o rótulo da
coluna ("Recebia em", "Recebe hoje", "Recebe em"), o "cerca de" e a linha da data. (2) `?data=abc`, `?data=2026-02-30`,
`?data=2026-13-01`, `?data=20261103`, `?data=2026-11-3`, `?data=`, `?data=2026-11-03&data=2026-11-04`: a data inválida é
retirada da URL como na Início; a lista carrega com a data padrão; nenhuma tela em branco. (3) `?data=2099-12-31` e
`?data=1900-01-01`: o 400 do consolidado (REAL): aviso com a mensagem da API, "Tentar de novo" e **"Escolher outra data"**
(leva o foco ao campo), **acima** de uma tabela só com "Investimento" e "Vence em", com **todos os links** ao Detalhe
funcionando (e daí à edição). (4) Mesmo 400 com 500 FORÇADO (F21 em `/api/Portfolio/summary`): o aviso é o genérico "Ocorreu
um erro inesperado. Tente de novo.", sem "Escolher outra data" (só no 400). (5) "Tentar de novo" duas vezes rápido: **uma**
chamada a mais, não duas. (6) Trocar a data pelo seletor para uma boa: sai do erro sem recarregar, o campo continua o mesmo
elemento (F18 da W3) e o foco não se perde. (7) Aba do shell: as abas Início e Meus investimentos levam a data de referência (D-09); a aba
"Depósitos" **não** leva `?data=` (nem `?dataDoDeposito=`). Conferir o `href` de cada uma com e sem `?data=`.
**Se falhar:** tela em branco (Alta); links sumidos no erro do consolidado (Alta, a pessoa não alcança a edição); botão
"Escolher outra data" no 500 ou ausente no 400 (Média); L-07 com texto técnico **pior** que GUID, chave e data ISO (Média).

### S5. Estados: vazio, carregando, erro de `/api/assets` (30 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL (vazio), FORÇADO (erro). **Fonte:** UI-04, DESIGN §8, T-197, T-198.
**Passos:** (1) **Vazio, antes de seedar:** `/investimentos`: ícone da marca, a frase "Comece pelo seu primeiro
investimento", **um** botão "Cadastrar investimento" (sem contagem, sem filtros, **sem** o botão do cabeçalho). Depósitos
vazio sem investimentos: "Cadastre um investimento antes de registrar um depósito." com "Cadastrar investimento". O botão
leva a `/investimentos/novo`. Comparar com `Vazio` do canvas (1280 e 390). `axe`. (2) **Carregando:** F11 com atraso de 3 s
na leitura; durante a espera o `<h1>` "Meus investimentos" já está presente, esqueleto no formato da tabela, `aria-busy`;
nada pula quando os dados chegam (F19: CLS; registrar o número). Repetir com 1 s e com CPU 6x e 3G. (3) **Erro de
`/api/assets`** (F21: 500 só em `/api/assets` GET, e depois `abort`): aviso no lugar da tabela, `role="alert"`, "Tentar de
novo" que **repete as duas leituras** (conferir 2 `GET` novos: assets e summary). (4) Erro **só do consolidado** (F21 500 em
`/api/Portfolio/summary`): ver S4(3) e S4(4). (5) Erro nas duas ao mesmo tempo. (6) "Tentar de novo" com o erro ainda
ligado: novo aviso, **anunciado de novo** (F12); com `unroute`: os dados aparecem, o foco vai ao `<h1>`? (T-137 da W3 para a
Início; aqui a spec não diz: anotar). (7) Voltar do navegador em meio ao carregamento (S30).
**Se falhar:** `<h1>` ausente no carregamento (Alta, R2); CLS visível (Média); "Tentar de novo" sem efeito (Alta); erro sem
`role="alert"` (Média).

### S6. Nomes longos e hostis na lista, no select e nos textos (25 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** UI-01, D-06, D-10, RNF-03.
**Passos:** cadastrar **pelo formulário** (S13) os nomes especiais da 2.2, com um depósito de 100,00 em 2025-02-03 cada (para
entrarem no consolidado). Em cada um: (1) `/investimentos` (1280, 390, 360, 320): quebra de linha no nome, sem rolagem
horizontal (F1), sem cortar a descrição, sem sobrepor "Vence em" nem o valor. O de 117 `x` sem espaço quebra (`overflow-wrap`).
(2) `<img ...>`: aparece **como texto**, nenhum alerta, nenhuma imagem; `{{1+1}}` literal; emoji e `עברית` renderizam sem
embaralhar a ordem dos números ao redor. (3) O mesmo nome em: `<h1>` do Detalhe, `<title>` da aba, `<h1>` da edição, "←
<nome>", diálogo "Excluir <nome>?", a confirmação "O investimento <nome> foi excluído." (S20), as opções do `<select>` do
registro, o painel "Investimento escolhido", a linha de Depósitos. (4) Árvore de acessibilidade: nome do link = só o nome;
nome longo não vira nome acessível duplicado. (5) Nome com espaços nas pontas: o que a API guardou e o que a tela mostra (o
front corta as pontas? o corpo enviado, em `__escritas`, tem espaços?).
**Se falhar:** HTML interpretado (Alta, XSS); rolagem horizontal ou texto cortado (Alta em 360 a 1440 px); ordem dos números
embaralhada por RTL (Média).

### S7. Carteira grande: mais de 50 investimentos (por último; 30 min)

**Nav.:** Chromium. **Amb.:** A com o conjunto grande. **Modo:** REAL. **Fonte:** RNF-05, RNF-01, UI-01.
**Passos:** (1) cadastrar o conjunto grande (2.2). (2) `/investimentos`, `/depositos` e `/depositos/novo`: tempo da navegação
até o conteúdo, cinco vezes, mediana (RNF-05: menos de 2 s com a API local). (3) Lista com 60 linhas: rolagem, `Tab` por
todos os links (uma parada por linha, mais os de "Registrar depósito"), `Home` e `End`; 390 px com 60 cartões. (4) Filtros com
a lista grande: a troca é instantânea? (5) Depósitos com mais de 90 linhas: ordem do mais recente para o mais antigo, empate pelo
`id`; "N depósitos". (6) O `<select>` do registro com 60 opções: abrir, digitar "QA-Grande 2" e ver para onde vai, setas,
`Home`, `End`; no 390 px o seletor nativo. (7) Abrir e fechar `/investimentos` e o Detalhe 20 vezes: sem requisições
acumuladas, sem erro de console. (8) 360 e 1440: sem rolagem horizontal (F1).
**Se falhar:** mediana acima de 2 s (Média; Alta só acima de 5 s); rolagem horizontal (Alta); ordem trocada (Alta, CA-18);
requisições acumuladas (Média).

---

### Área 2 — Cadastrar investimento (`/investimentos/novo`)

### S8. O formulário limpo e a taxa que muda com o indexador (30 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-12, P7, artboard `NovoInvestimento`, T-202, T-203.
**Passos:** (1) abrir; `<h1>` "Cadastrar investimento", link "← Meus investimentos", a frase "Copie os dados do extrato do seu
banco ou corretora."; campos **na ordem**: "Como você quer chamar este investimento" (dica "Um apelido que faça sentido para
você, como Reserva ou Viagem."), "Tipo" (4 cartões: CDB, LCI, LCA, Tesouro), "Banco ou emissor", "Como ele rende" (3
cartões: "Uma porcentagem do CDI", "Inflação mais uma taxa", "Taxa fixa ao ano"), a taxa, "Data da emissão" e "Data do
vencimento" (lado a lado acima de 640 px), a caixa "Registrar também o primeiro depósito" **marcada**, "Valor" e "Data do
depósito", e os botões "Cadastrar investimento" e "Cancelar". O painel "Onde achar cada dado" ao lado (1280) e **depois** do
formulário (390), com a última frase "O tipo e como ele rende não mudam depois do cadastro. As datas também não, depois do
primeiro depósito." (2) `<form>` com `novalidate`: nenhum balão do navegador, nunca. (3) Taxa por indexador (CA-12), conferir
rótulo, prefixo, sufixo, dica e **nome acessível** (árvore, com o `unitLabel`):

| Indexador | Rótulo | Prefixo | Sufixo | Nome acessível termina com | Dica |
|---|---|---|---|---|---|
| nenhum escolhido | "Taxa" | — | "%" | ", em %" | — |
| Uma porcentagem do CDI | "Quanto do CDI" | — | "% do CDI" | ", em % do CDI" | "No extrato aparece como \"110% do CDI\"." |
| Taxa fixa ao ano | "Taxa ao ano" | — | "% ao ano" | ", em % ao ano" | "No extrato aparece como \"12% a.a.\"." |
| Inflação mais uma taxa | "Taxa acima da inflação" | "inflação +" | "% ao ano" | ", em % ao ano acima da inflação" | "No extrato aparece como \"IPCA + 6%\"." |

Trocar de um indexador para outro com a taxa **já digitada**: o valor digitado fica; o erro da taxa some (S9). (4) Comparar
com `NovoInvestimento` e a captura `docs/capturas/w4/cadastrar-1280.png` **só depois** de olhar a tela; diferenças só as do
`DESIGN.md` §11. (5) `inputmode="decimal"` na taxa e no valor (DOM). (6) `autocomplete` dos campos de texto: o navegador
oferece preenchimento de endereço ou senha em "Banco ou emissor"? (bom senso: não deveria). Anotar o que o Chromium oferece.
(7) Colar texto com quebra de linha em nome e emissor. (8) Corretor ortográfico no nome (apelido em português): anotar.
**Se falhar:** ordem ou texto diferente da spec (Média); balão nativo do navegador (Média, "novalidate"); rótulo da taxa
fixo (Média, CA-12); prefixo sem nome acessível (Média, WCAG 1.3.1).

### S9. Validações do front: nenhuma chamada à API (35 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-08, UI-10, D-08, tabela "Validação no front", T-204, T-205.
**Passos:** com F20 e F24. Para **cada** linha, enviar e conferir: a mensagem **exata**, o campo, `aria-invalid`, que o foco
foi ao **primeiro campo com erro na ordem da tela**, e que `__escritas` ficou **vazio**.

| Entrada | Esperado |
|---|---|
| tudo vazio, caixa marcada | "Preencha este campo." em nome e emissor; "Escolha uma opção." em tipo e em "como ele rende" (o `rf-choice` com `error`); taxa e datas; valor e data do depósito; foco no nome |
| nome só com espaços; nome com 120 caracteres; 121 caracteres | "Preencha este campo."; aceita; "Use até 120 caracteres." |
| 60 emojis (120 unidades UTF-16) e 61 emojis (122) | decidir pelo que a API faz (a contagem é "do texto enviado, o mesmo da API"): se o front aceitar 61 emojis e a API recusar, o 400 `Name ...` tem de cair **no campo do nome**; anotar |
| taxa "0", "0,0", "0,000000", vazia | "Digite a taxa, como 110 ou 6,5." ou "A taxa precisa ser maior que zero." (a frase certa para cada) |
| taxa "abc", "1.5" (ponto), "1,5,5", ",5", "5,", "1e2", "-3", "+3", "110%", "110 %" | só os formatos válidos passam (`parseDecimal`: pt-BR, sem milhar, até 6 casas, "%" no fim aceito e descartado); conferir cada um e o que foi enviado |
| taxa "6,1234567" (7 casas) | recusa; "6,123456" aceita |
| emissão ou vencimento vazios | "Preencha a data." |
| vencimento igual à emissão; anterior | "O vencimento precisa ser depois da emissão (dd/mm/aaaa)." com a data da emissão digitada |
| caixa do depósito marcada com valor "0,00", "0", vazio, "10,555", "1.23,00" | as mensagens do valor (T-176, T-177) |
| data do depósito antes da emissão; depois do vencimento | a frase da RN-05 com **as datas e o nome digitados** ("... à emissão do <nome> (dd/mm/aaaa)...") e, sem nome, "do investimento" |

Depois: (1) **quando um erro some:** alterar o campo certo limpa **só** aquele erro; trocar o indexador limpa o da taxa; mudar a
emissão ou o vencimento limpa os das datas **e revalida a data do depósito** já tocada; **os outros erros ficam**. (2) Validação
no `blur` dos campos tocados: sair de um campo vazio mostra o erro **sem** enviar; voltar a ele e digitar tira. (3) Enviar
de novo com o mesmo erro: o aviso do topo (se houver) é **limpo e mostrado outra vez**, e anunciado (F12). (4) Marcar e
desmarcar a caixa: os erros do depósito **somem do foco e da árvore** com a caixa desmarcada e o envio **ignora** o depósito;
remarcar traz valor e data como estavam (T-212). (5) Os erros ficam em português, sem "ApplicationDate" nem outro
identificador.
**Se falhar:** requisição à API com entrada inválida (Alta); foco fora do primeiro erro (Média); erro que não some ou some
demais (Média); mensagem em inglês (Média); valor digitado perdido (Alta).

### S10. A taxa nas bordas, e o teto da RN-19 (30 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** UI-10, RN-19, decisão do Matheus (400 no campo da taxa), T-206, T-239.
**Passos:** para cada linha, preencher o resto válido, **enviar sem depósito** e conferir a tela, o corpo (`rate`) e o `GET`:

| Indexador | Taxa digitada | Esperado |
|---|---|---|
| CDI | 100, 110,5, 500 | cria; `rate` enviado como string ("110.5"); o `GET` devolve o mesmo número |
| CDI | 500,01; 501; 600; 99999999 | **400 REAL no campo da taxa** com a mensagem da API ("Rate deve ser no máximo 500 para títulos indexados a Cdi."), `aria-invalid`, foco na taxa; **nome, emissor, datas e depósito continuam digitados**; trocar o indexador limpa o erro |
| Taxa fixa ao ano | 100; 100,000001; 101 | cria; recusa; recusa (teto 100) |
| Inflação mais uma taxa | 100; 100,000001 | cria; recusa |
| qualquer | 0,000001; 6,123456 | cria; **na edição, a mesma taxa volta digitada igual** (S18) |
| qualquer | 1000000000000 (1 trilhão), 99999999999999999999 (20 dígitos) | recusa **no campo da taxa** (front ou API) sem tela quebrada; anotar a mensagem |

Depois: (1) a mensagem do 400 aparece **uma vez** (no campo), não também no topo; ou nos dois? Anotar. (2) Com o 400 da taxa e
o **depósito marcado**: o `POST /api/assets` falhou, então **nenhum** `POST /api/positions` foi feito (`__escritas`).
(3) Corrigir a taxa e reenviar: cria **um** investimento; conferir que o primeiro envio **não deixou** investimento na
lista. (4) Mensagem da API para a taxa **do front** em inglês aceita (L-07 ampliada); o texto "Cdi" no meio é conhecido.
**Se falhar:** taxa enviada como `number` ou arredondada (Alta, UI-10); 400 no topo em vez do campo (Média, decisão do
Matheus); dado digitado perdido (Alta); investimento criado quando a API recusou (Alta).

### S11. O campo de dinheiro: o que se digita, cola e envia (35 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** UI-10, T-176 a T-178, D-07.
**Passos:** no "Valor" do primeiro depósito **e** no "Valor" do registro (`/depositos/novo`), enviar cada entrada, e anotar o que
a tela disse, o que foi no corpo (`investedAmount`, string) e o que a API devolveu:

| Digitado ou colado | Esperado |
|---|---|
| `1.234,56` | "1234.56" |
| `1234,56` | "1234.56" |
| `1234` | "1234" |
| `1.234` | "1234" (milhar) |
| `0,5` | "0.5" |
| `0,01` | "0.01" |
| ` 10,00 ` (espaços nas pontas), `R$ 8.000,00` (colado do extrato) | "10.00" e "8000.00" |
| `R$8.000,00` (sem espaço), `r$ 8.000,00`, `8.000,00 R$` | anotar (a spec só garante "R$" no começo) |
| `1234.56` (ponto decimal), `1,234`, `1,234.56`, `10,555`, `1.23,00`, `1.234.56` | recusa, "Digite o valor, como 1.234,56." |
| `0`, `0,00`, `0,001` | "O valor precisa ser maior que zero." ou o do formato (anotar qual) |
| `-5`, `+5`, `1e3`, `abc`, `5 5`, `1 000,00` (espaço no meio), `1 000,00` (NBSP), `１２３` (largura total), `١٢٣` (árabes), `0x10`, vazio | recusa; nenhum vira número |
| `1234567,89` (7 dígitos), `9999999999,99` (10) | aceita e o Detalhe/Depósitos/lista mostram igual (S2, S21) |
| `9999999999999999,99` (16 dígitos) e `10000000000000000` (1e16, o limite da API) | o front aceita (formato) e a **API recusa** com 400 (`InvestedAmount deve ser menor que ...`) **no campo do valor**; ou o cálculo do consolidado dá 400/500: anotar, sem tela quebrada |
| 200 dígitos colados | recusa sem travar o navegador |

Depois: (1) **nada passa por `number`**: o corpo de `9999999999999999,99` tem de ser exatamente `"9999999999999999.99"` (um `number`
perderia o último dígito). (2) Conferir cada valor aceito no `GET /api/Positions` **e na tela** de Depósitos (centavos
iguais). (3) Colar com Ctrl+V de um texto com quebra de linha e tabulação. (4) Mudar de aba do navegador e voltar com o
campo preenchido: o valor fica.
**Se falhar:** valor enviado ≠ digitado (Alta, UI-10); `number` no corpo (Alta); formato "americano" aceito e lido errado
(`1.234` → 1,234 em vez de 1234) (Alta, informa errado); entrada recusada que a spec manda aceitar (Média); travamento
(Alta).

### S12. Datas e vigência: os limites (35 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-20, RN-05, RN-06, UI-02, D-07, T-229, T-230, T-253.
**Passos:** (1) **Cadastro com depósito, datas no limite** (emissão `2025-01-02`, vencimento `2030-01-02`): depósito em
`2025-01-02` (a emissão: aceita), em `2030-01-02` (o vencimento: aceita), em `2025-01-01` (recusa com a frase **anterior**
à emissão) e em `2030-01-03` (recusa com a frase **posterior** ao vencimento). Conferir os dois lados de cada limite no
`GET`. (2) **Registro** (`/depositos/novo`) em `QA-Vigência` com as mesmas quatro datas; a dica do campo "Entre 02/01/2025 e
02/01/2030."; o painel com emissão e vencimento. (3) Depósito em **investimento vencido** (`QA-CDB vencido`, depois do
vencimento): recusado pela RN-05. (4) **Depósito no futuro** (hoje é 10/12/2026): `2026-12-11` e `2027-06-01` em
`QA-Vigência`: a API aceita? Se aceitar, o Detalhe, a Início e Depósitos mostram o quê (RN-14: depósito posterior à data de
referência fica de fora)? Anotar sem julgar a regra. (5) **Calendário da API**: emissão `2019-01-01` (antes de 2020); depósito
em `2020-01-01` e `2019-12-31`; vencimento `2050-12-31`, `2051-01-01` e `2052-01-02` (`QA-Calendário`); depósito em
`2050-12-31` e `2051-06-01` (o front aceita; a API responde com "Data de aporte ... fora do período coberto pelo
calendário"): a mensagem cai **no campo da data do depósito** (tabela "Data de aporte "). Esta é a forma **REAL** de provocar
o 400 da falha parcial (S16). (6) **Bissexto:** emissão `2028-02-29`, vencimento `2029-02-28`; digitar `2027-02-29` no
campo de data (impossível: o campo não aceita ou "Preencha a data."). (7) **Datas extremas no campo**: ano de 6 dígitos
(`275760-09-13`) e `0001-01-01`, que o `<input type="date">` do Chromium permite digitar: nenhum `Invalid Date`, nenhum
"NaN", nenhuma exceção no console; "Preencha a data." ou recusa da API em português. (8) **Fuso**: o que a tela mostra
(`dd/mm/aaaa`) e o que vai no corpo (`aaaa-mm-dd`) coincide com o digitado em contextos `Asia/Tokyo`, `Pacific/Kiritimati`
(+14) e `Pacific/Pago_Pago` (-11), às 23:30 locais (D-07; nenhum dia deslocado). (9) **Trocar a emissão com o depósito já
digitado**: a data do depósito é revalidada contra a **nova** vigência (e a frase muda). Trocar o investimento no registro
revalida a data (T-230). (10) Teclado no campo de data: setas mudam o segmento, `Backspace` limpa, `Delete`, digitar
`31/02/2026` (o Chromium bloqueia ou ajusta: anotar).
**Se falhar:** limite aceito ou recusado ao contrário (Alta, RN-05); data deslocada em um dia (Alta, D-07); exceção
ou "Invalid Date" (Alta); mensagem da API na tela sem campo (Média, tabela "400 no campo").

### S13. Cadastrar com sucesso: com e sem o primeiro depósito (30 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-06, UI-07, D-04, T-207, T-212, J-01.
**Passos:** (1) **Com o depósito:** `QA-CDB 100% CDI` do 2.2 com o depósito de 1000,00 em 2025-02-03. Conferir a sequência em
`__escritas`: **um** `POST /api/Assets` e **depois um** `POST /api/Positions` com o `assetId` devolvido; corpo com `rate`
e `investedAmount` string. A tela vai ao Detalhe com o aviso de informação "Investimento cadastrado com o primeiro
depósito.", **anunciado** (F12), acima do conteúdo; o foco está no `<h1>` do Detalhe (R2) ou no aviso (anotar). (2) **Recarregar o
Detalhe:** o aviso **some** e não volta; **Voltar** e **Avançar** do navegador: o aviso **não reaparece** (T-200). (3)
**Sem o depósito** (caixa desmarcada): **um** `POST /api/Assets` e **nenhum** `POST /api/Positions`; "Investimento
cadastrado."; o Detalhe diz "Nenhum depósito ainda". (4) **Voltar à Início e a Meus investimentos**: o investimento novo
aparece **sem recarregar a página** (o `reload()` do `PortfolioStore`, D-04), com os totais certos; o contador "N
investimentos" subiu 1. (5) Conferir contra a API (F14) os valores do Detalhe e da Início. (6) **Dois cadastros com o mesmo
nome:** a API permite? A tela mostra os dois? Anotar (Risco: homônimos no select e na lista). (7) **Cancelar** com o formulário
preenchido: volta a Meus investimentos **sem** pedir confirmação e **sem** gravar nada; a spec não pede confirmação de
descarte: registrar como `RISCO` (dado digitado perdido por um clique sem aviso) com a recomendação. (8) **Voltar do
navegador** com o formulário preenchido: o mesmo.
**Se falhar:** dois `POST /api/Assets` (Alta); investimento criado sem o depósito pedido sem aviso (Alta); aviso que
reaparece ao recarregar ou voltar (Média, UI-07); lista sem o novo investimento até recarregar (Alta, UI-07).

### S14. Envio único: duplo clique, Enter e a resposta que demora (30 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL com atraso (F23). **Fonte:** UI-11, T-211, T-246.
**Passos:** com F20 e F23 (atraso de 3 s no `POST /api/Assets` e, depois, no `POST /api/Positions`), formulário válido: (1) duplo
clique rápido em "Cadastrar investimento" (e triplo clique): **um** `POST`. (2) Enter no campo do nome; Enter no campo da
taxa; Enter no valor do depósito; Enter na data; Enter **mantido pressionado** (repetição do teclado); Enter + clique
quase juntos: **um** `POST` em cada caso. (3) Enter com o foco no **botão** "Cancelar" e com o foco na caixa de marcar:
o que acontece? (Cancelar navega; Enter na caixa não envia). (4) Durante a espera: o botão em `loading`, com `aria-disabled`,
**rótulo mantido** e "Carregando" na árvore; o foco **não** sai do botão e o leitor de tela (F12) anuncia o estado uma vez;
os campos **continuam editáveis**; editar o nome durante a espera e **depois** da resposta: o que foi enviado é o texto
digitado **antes** do envio (a edição durante o envio não altera o corpo nem some). (5) Apertar Esc, Tab, trocar de aba do
navegador durante a espera. (6) Atraso no **segundo** POST (o depósito): o botão continua em `loading` durante os **dois**
POSTs, sem soltar entre eles (um clique na brecha seria o segundo investimento): clicar a cada 100 ms durante os 6 s. (7)
Com a resposta atrasada, **navegar para outro lugar** (clicar numa aba do shell) e voltar: o `POST` já saiu; a tela de
destino mostra o investimento criado? Anotar o que a pessoa vê e se pode criar de novo sem saber (Risco). (8) Mesmo
conjunto no **registro de depósito** (`F23` em `/api/Positions`), na **edição** (`PUT`) e na **exclusão** (`DELETE`, no
diálogo): um único envio de cada.
**Se falhar:** dois envios (Alta); botão que solta entre os dois POSTs (Alta); valor editado durante o envio chega
trocado ou campo apagado (Alta); "Carregando" ausente (Média, WCAG 4.1.3).

### S15. Erros do primeiro `POST /api/assets`: 400, 404, 409, 429, 500 e sem resposta (35 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL e FORÇADO (coluna). **Fonte:** UI-11, tabela "Mensagens de erro de escrita",
CA-09, T-206, T-208, T-241 a T-243.
**Passos:** formulário válido preenchido (com depósito marcado). Para cada linha: o aviso (texto **exato** da spec), o
`role="alert"`, o **foco** (no aviso, ou no campo se a API apontou um), **todos os campos mantidos**, nenhuma navegação, **nenhum
`POST /api/Positions`**, e um segundo envio depois de **corrigir** o problema funcionando:

| Caso | Modo | Esperado |
|---|---|---|
| 400 com campo ("Rate deve ser no máximo 500...") | REAL | no campo da taxa (S10) |
| 400 sem campo reconhecido (F22 com `name` repetido? ou F21: `env(400, 'Qualquer mensagem')`) | FORÇADO | aviso no topo com a mensagem da API como está, foco no aviso; enviar de novo com o **mesmo** erro limpa e mostra o aviso de **novo** (anunciado de novo) (T-208) |
| 400 model binding ("O valor do campo 'rate' é inválido.") | REAL, corpo alterado | no campo da taxa (tabela) |
| 400 "MaturityDate deve ser posterior a IssueDate." | FORÇADO | no campo do vencimento |
| 404 | FORÇADO | "Este investimento não existe mais. Ele pode ter sido excluído em outra aba." (sem GUID) |
| 409 | FORÇADO | "Outra alteração neste investimento chegou ao mesmo tempo. O que você digitou continua aqui: tente de novo." |
| 429 | FORÇADO | "Muitas alterações em pouco tempo. Aguarde alguns instantes e tente de novo. O que você digitou continua aqui." (sem contagem) |
| 500 com envelope; 500 HTML sem envelope | FORÇADO | "Ocorreu um erro inesperado. Tente de novo." |
| sem resposta (abort) | FORÇADO | "Não tivemos resposta ao salvar o investimento. Confira em Meus investimentos se ele já aparece antes de tentar de novo." (sem "salvo") |
| 502 de verdade (`stop api`) | REAL | o mesmo texto de sem resposta |

Depois: (1) **o texto de "sem resposta" nunca diz que está salvo nem que não está** (Regra de tela); conferir **cada** texto contra o
`DESIGN.md` §8; nenhuma tela de escrita mostra "Seus dados continuam salvos" (essa frase é só das leituras). (2) No caso sem
resposta, **conferir se o investimento foi ou não criado** (`GET /api/Assets`): com `abort` no meio (antes da API), **não**;
com a API parada, **não**; com resposta cortada **depois** da API gravar (F23 com `continue` e depois `abort` da resposta
não existe no Playwright: usar o atraso de 20 s do S29), **sim**. A tela não pode afirmar nenhuma das duas. (3) Enviar de novo
**depois** de um sem resposta que gravou: o investimento fica duplicado (a API aceita homônimos?) e a tela não avisou:
registrar como `RISCO`. (4) O aviso do topo e o do campo **não** aparecem juntos para o mesmo erro. (5) Fechar o aviso? (não
tem botão: anotar). (6) Foco: Shift+Tab a partir do aviso volta ao campo anterior; `Tab` segue para a tela.
**Se falhar:** campo digitado perdido (Alta); mensagem de sucesso num erro (Alta); texto que afirma estado da gravação
(Alta); texto fora da tabela (Média); GUID ou "Bad Request" na tela (Média); foco não vai ao erro (Média).

### S16. Falha parcial: o investimento salvo e o depósito que não (45 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL com corpo alterado e FORÇADO (coluna). **Fonte:** CA-07, DESIGN §8, T-209,
T-210, T-240, T-257, T-260, **ponto já conhecido: o 400 cita "ApplicationDate" em inglês**.
**Passos:** formulário válido com a caixa marcada, depósito `QA-Falha N` (um nome por caso). Para cada linha:

| Caso | Como | Modo | Esperado |
|---|---|---|---|
| depósito recusado, 400 RN-05 | F22 trocando `applicationDate` para antes da emissão no `POST /api/Positions` | REAL, corpo alterado | "O investimento foi salvo, mas o depósito não. ApplicationDate deve estar entre a emissão e o vencimento do título. Registre o depósito de novo." |
| depósito recusado, 400 calendário | depósito em 2051-06-01 em investimento com vencimento 2052-01-02 (S12) | REAL (se a API aceitar) | "...Data de aporte 2051-06-01 fora do período coberto pelo calendário (2020-01-01 a 2050-12-31). ..." |
| 409 | F21 | FORÇADO | "O investimento foi salvo, mas o depósito não. Outra alteração neste investimento chegou ao mesmo tempo. Registre o depósito de novo." (sem "O que você digitou continua aqui") |
| 429 | F21 | FORÇADO | "... Muitas alterações em pouco tempo. Aguarde alguns instantes. ..." |
| 500 | F21 | FORÇADO | "... Ocorreu um erro inesperado. Tente de novo. ..." |
| 404 | F21 (`env(404, ...)`) | FORÇADO | "O investimento foi salvo, mas foi excluído antes do registro do depósito." e **só** o link "Meus investimentos" (sem "Registrar o depósito" nem "Ver o investimento") |
| sem resposta | F23 abort só no `POST /api/Positions` | FORÇADO | "O investimento foi salvo. Não tivemos resposta sobre o depósito: confira no investimento se ele já aparece antes de registrar de novo." A ação **primária** é "Ver o investimento"; "Registrar o depósito" é link **secundário** |
| sem resposta de verdade | `stop api` **entre** os dois POSTs (atraso F23 de 6 s no segundo e `stop api` durante) | REAL | o mesmo |

Para **cada** linha: (1) o formulário **sai da tela** e **não pode** ser reenviado (reenviaria o investimento); o `<h1>` vira
"Investimento salvo" **e recebe o foco**; o aviso é de erro, com `role="alert"`, e é anunciado **uma vez** (leitura dupla do
foco no `<h1>` mais o `role="alert"`: conferir com F12 e a árvore; registrar o que um leitor de tela diria, S32). (2) O
investimento **existe** em `GET /api/Assets` e o depósito, **não**, exceto no caso sem resposta real (conferir `GET
/api/Positions`). (3) Ir a **Meus investimentos** pelo shell: o investimento aparece (o `reload()`) com "Nenhum depósito
ainda". (4) O botão primário "Registrar o depósito" leva a
`/depositos/novo?investimento=<id>&valor=<texto digitado>&dataDoDeposito=<aaaa-mm-dd>` (a vírgula **não** vira `%2C`): o
registro chega com investimento, valor e data **preenchidos**; a data inválida (a do 400) **provoca a frase da RN-05 do front**
no campo da data (Portuguese), porque o formulário revalida: **a mesma causa tem dois textos** (o da API na falha parcial,
em inglês, e o do front, em português). Registrar como `RISCO` (recomendação: quando o 400 da RN-05 ou do calendário chegar à
falha parcial, usar a frase do front, que já sabe a causa) e como `OBSERVADO` a parte da L-07 ampliada. (5) Corrigir a data
e registrar: o Detalhe com "Depósito registrado."; nenhum segundo investimento. (6) **Recarregar a tela da falha parcial**
(F5 em `/investimentos/novo` depois da falha): a URL continua `/investimentos/novo` e o que aparece? Esperado pela spec: nada
diz que o investimento foi salvo; a pessoa pode ver o formulário **vazio** e cadastrar **de novo**, duplicando. Registrar o
que aparece; se for o formulário vazio, é `RISCO`. (7) **Voltar** do
navegador a partir de "Registrar o depósito" e a partir do Detalhe: o que mostra? Voltar à tela de falha parcial? Ao
formulário **vazio**? Anotar. (8) "Ver o investimento" leva ao Detalhe **sem** o aviso de confirmação (não houve sucesso).
(9) O texto da causa da API no 400 **não** traz GUID, chave de configuração nem JSON: o que vier além do campo em inglês é
achado Média. (10) Largura 390 e 200%: os dois botões e o aviso cabem, sem rolagem horizontal; o botão primário aparece
**antes** do link na ordem de Tab.
**Se falhar:** formulário reenviável (Alta); diz "salvo" ou "não salvo" errado em qualquer caso (Alta); link "Registrar o
depósito" no 404 (Alta, leva a investimento que não existe); foco não vai ao `<h1>` (Média, R2/§8); `%2C` na URL (Média);
valor ou data perdidos no link (Média).

---

### Área 3 — Editar e excluir (`/investimentos/:id/editar`)

### S17. Abrir a edição: carga, 404 e id malformado (20 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL e FORÇADO. **Fonte:** P8, CA-10, T-213, T-215.
**Passos:** (1) pela lista, Detalhe, "Editar": `<h1>` "Editar investimento" (o nome fica **no campo**, não no título); "←
<nome do investimento>" volta ao Detalhe. (2) `/investimentos/<GUID inexistente>/editar` (REAL): `<h1>` "Investimento não
encontrado" e o link para Meus investimentos; **sem** GUID na tela. (3) `/investimentos/abc/editar`, `/investimentos/123/
editar`, `/investimentos/<GUID em maiúsculas>/editar`, `/investimentos/<GUID>/editar/` (barra final), `/investimentos/
<GUID>/editar/extra`: o id malformado é "não encontrado" **sem chamar a API** (conferir a rede); o GUID em maiúsculas
funciona ou não? Anotar. (4) Investimento **excluído por `curl`** com a edição já aberta, depois **recarregar**: 404 REAL.
(5) Erro de leitura (F21 500 em `GET /api/Assets/<id>`): aviso com "Tentar de novo", que funciona. (6) Esqueleto do
formulário durante a carga (F11 3 s): `<h1>` presente, sem pulo (F19).
**Se falhar:** GUID na tela (Média, decisão 2); tela em branco (Alta); chamada à API com id inválido (Média).

### S18. A edição mostra o que a API tem, sem arredondar (30 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-10, T-213, T-258, UI-10.
**Passos:** (1) `QA-CDB 100% CDI`: campos preenchidos, **"Tipo: CDB"** e **"Como ele rende: uma porcentagem do CDI"** como
**texto** (não há controle para eles: Tab não para neles), com a dica "Não mudam depois do cadastro."; rótulo, prefixo,
sufixo e `unitLabel` da taxa seguem o **indexador gravado** (S8). (2) **Taxa sem arredondar:** `QA-Taxa seis casas`
(6.123456) vem "6,123456"; `QA-Taxa mínima` (0.000001) vem "0,000001" (sem notação exponencial "1e-6"); `QA-Prefixado`
(12.5) vem "12,5"; uma taxa 100 vem "100" (não "100,00"). Salvar **sem tocar** na taxa: o corpo do `PUT` leva
`"6.123456"` (string) e a API devolve **o mesmo** número. (3) Datas: `<input type="date">` com a emissão e o vencimento;
a dica "Com depósitos registrados, as datas não podem mudar." (4) **Não existe** a caixa do primeiro depósito. (5) **Painel
"Onde achar cada dado"**: a frase final bate com a spec. (6) Investimento com nome de 120 caracteres: o campo mostra tudo;
Tab no campo e `End`.
**Se falhar:** taxa arredondada ou com expoente (Alta, UI-10); tipo ou indexador editáveis (Alta, CA-10); caixa do
depósito na edição (Média).

### S19. Salvar a edição: sucesso, RN-06, RN-19, 404, 409, 429 e sem resposta (40 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL e FORÇADO (coluna). **Fonte:** CA-09, UI-11, UX I7, T-214, T-216, T-219.
**Passos:**

| Caso | Modo | Esperado |
|---|---|---|
| mudar só o nome de `QA-CDB 100% CDI` e salvar | REAL | `PUT` com nome, emissor, taxa (string), datas; vai ao Detalhe com "Alterações salvas." (anunciado; some ao recarregar e ao voltar); Início e Meus investimentos já refletem |
| salvar sem mudar nada | REAL | o `PUT` sai (ou não)? anotar; "Alterações salvas." |
| mudar a emissão ou o vencimento de um investimento **com** depósito | REAL | 400 da RN-06 ("Não é possível alterar IssueDate ou MaturityDate de um título com aportes.") **no campo do vencimento**, foco nele, o resto mantido |
| mudar o vencimento para antes da emissão | front | "O vencimento precisa ser depois da emissão (dd/mm/aaaa)." sem chamar a API |
| mudar a taxa para 600 (CDI) | REAL | 400 RN-19 no campo da taxa |
| mudar o nome para 121 caracteres, vazio, só espaços | front | "Use até 120 caracteres.", "Preencha este campo." |
| investimento excluído em outra aba (`curl -X DELETE`) e salvar | REAL | "Este investimento não existe mais. Ele pode ter sido excluído em outra aba." e o link **"Ver Meus investimentos"** no aviso |
| 409 | tentativa real com F25 (S26); senão FORÇADO | "Outra alteração neste investimento chegou ao mesmo tempo. O que você digitou continua aqui: tente de novo." e os campos mantidos |
| 429 | FORÇADO (e REAL no S29) | "Muitas alterações em pouco tempo. Aguarde alguns instantes e tente de novo. O que você digitou continua aqui." |
| sem resposta (abort e `stop api`) | FORÇADO e REAL | "Não tivemos resposta ao salvar as alterações. Confira o investimento antes de tentar de novo." |
| 500 | FORÇADO | "Ocorreu um erro inesperado. Tente de novo." |

(1) Em **todo** erro: os campos ficam como estavam, o foco vai ao campo apontado ou ao aviso, nenhuma navegação. (2) Depois de
um erro, **corrigir e salvar** funciona. (3) Salvar duas vezes seguidas por duplo clique (S14). (4) Salvar e **voltar** ao
formulário pelo Voltar do navegador: os campos mostram o valor **salvo** ou o **antigo**? (o formulário não pode mostrar o
antigo como se fosse o atual: anotar). (5) Mudar o nome, **sem salvar**, e clicar em "← <nome>" ou numa aba: o texto digitado
se perde **sem aviso**: `RISCO` (mesma recomendação do S13).
**Se falhar:** 400 da RN-06 fora do campo do vencimento (Média, CA-09); texto de 404 com GUID (Média); campo perdido (Alta);
"Alterações salvas." num erro (Alta).

### S20. Excluir: o diálogo, a recusa e o que sobra (45 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL e FORÇADO (coluna). **Fonte:** CA-11, UI-06, DESIGN §10.2, T-180 a
T-183, T-217 a T-220, T-238.
**Passos:** (1) Na tela de edição o botão secundário **"Excluir investimento"** está **depois** do formulário (não na lista, não
no Detalhe: conferir que **nenhum** dos dois tem botão de excluir). (2) Abrir o diálogo: título **"Excluir <nome>?"**, mensagem
"O investimento sai da sua lista. Não dá para desfazer. Só é possível excluir um investimento sem depósitos.", botões
"Excluir investimento" e "Cancelar". `role="alertdialog"`, `aria-modal`, `aria-labelledby` e `aria-describedby` (árvore).
O foco inicial está em **"Cancelar"**. O fundo (`--color-backdrop`) separa o diálogo da página, **em 390 px também**. (3)
**Teclado:** `Tab` e `Shift+Tab` **circulam dentro** do diálogo (nunca saem para a página); `Esc` cancela; `Enter` e
Espaço em "Cancelar" cancelam; `Enter` no foco inicial **não** exclui; clique no fundo cancela; ao fechar (de qualquer
modo) o foco **volta ao botão "Excluir investimento"**. (4) **"Cancelar" não faz nenhuma requisição** (`__escritas` vazio) e o
investimento continua. (5) **Excluir `QA-Excluir 1` (sem depósito)** (REAL): `DELETE` único; o botão "Excluir investimento"
fica em `loading` durante a chamada; **204** leva a Meus investimentos com o aviso **"O investimento <nome> foi excluído."**
anunciado; o investimento **some** da lista e a contagem cai 1; o aviso **some** ao recarregar e ao voltar; Início também. (6)
**Excluir `QA-CDB 100% CDI` (tem depósito)** (REAL): o 400 da API ("Título possui aportes e não pode ser removido.", L-07
ampliada: **OBSERVADO**) aparece **logo abaixo do botão** "Excluir investimento", `role="alert"`, **foco no botão**, sem
navegar, e o investimento **continua** na lista e no `GET`. (7) **Duplo clique** em "Excluir investimento" **dentro do
diálogo** (`QA-Excluir 4`, com F23 de 3 s no `DELETE`): **um** `DELETE`; depois o segundo envio (de uma tela já excluída)
não acontece. (8) **404 REAL**: abrir o diálogo, excluir o mesmo investimento por `curl` (ou em outra aba) e **confirmar**:
"Este investimento não existe mais. Ele pode ter sido excluído em outra aba." (sem GUID) e **o que acontece com a tela?** (o
investimento já não existe; a spec só diz a mensagem): anotar. (9) **409** (tentativa REAL com F25 ou FORÇADO): "Outra
alteração neste investimento chegou ao mesmo tempo. Ele não foi excluído: tente de novo."; **429** (FORÇADO): "Muitas
alterações em pouco tempo. Aguarde alguns instantes e tente excluir de novo."; **sem resposta** (`abort` e `stop api`):
"Não tivemos resposta ao excluir. Confira em Meus investimentos se ele ainda aparece."; **500**: o genérico. Nesses casos o
investimento **continua** e, no sem resposta REAL, **conferir** (`GET`) se foi ou não excluído (a tela não pode dizer). (10)
**Nome hostil** (`QA-<img ...>`, 120 caracteres, 117 `x`, RTL): o título do diálogo e o aviso da exclusão **escapam** e
**quebram** sem rolagem horizontal; o diálogo cabe em 360 px e **em 200%** (os botões alcançáveis por rolagem do diálogo; o
corpo da página **não rola** por baixo). (11) **Recarregar** com o diálogo aberto: volta à edição **sem** diálogo (e o
investimento está lá). (12) **Voltar do navegador** com o diálogo aberto: o diálogo fecha **e** a página volta, ou só o
diálogo? Se a página volta com o overlay preso, é `BUG`. (13) **Trocar de aba do navegador** e voltar com o diálogo aberto: o
foco continua dentro. (14) **Dois diálogos**: clicar duas vezes em "Excluir investimento" **antes** de o primeiro abrir:
**um** diálogo. (15) Movimento reduzido e permitido (S35).
**Se falhar:** exclusão sem diálogo (Alta, UI-06); foco inicial fora de "Cancelar" ou foco que escapa (Alta, WCAG 2.4.3);
foco que não volta (Média); dois `DELETE` (Alta); investimento excluído que fica na lista ou sobrevive sem aviso (Alta);
aviso fora do lugar (Média); overlay preso depois do Voltar (Alta).

---

### Área 4 — Depósitos (`/depositos` e `/depositos/novo`)

### S21. A lista de depósitos (25 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-18, CA-25, L-02, P9, T-221 a T-225, artboard `Depositos`.
**Passos:** (1) **Vazio** (antes de seedar): "Nenhum depósito registrado ainda." com "Registrar depósito" (com
investimentos cadastrados, mas sem depósito) e, sem nenhum investimento, "Cadastre um investimento antes de registrar um
depósito." com "Cadastrar investimento"; sem contagem. (2) Com dados: `<h1>` "Depósitos", "N depósitos" ("1 depósito" no
singular), botão primário "Registrar depósito"; colunas "Data" (`dd/mm/aaaa`, mono), "Investimento" (nome como link ao
Detalhe, tipo abaixo) e "Valor" (à direita). (3) **Ordem:** do mais recente ao mais antigo pela data; empate pelo `id`
(registrar três depósitos na **mesma data**: a ordem é estável entre recarregamentos). (4) **Valores:** 0,01; 1.234,56;
1.234.567,89; centavos que terminam em zero ("10,50"); todos batem com `GET /api/Positions` (F14). (5) `QA-Sete dígitos` e
os nomes hostis: sem rolagem horizontal (F1) em 1280, 390, 360, 320. (6) O rodapé: "Depois de registrado, um depósito não pode
ser apagado: confira o valor e a data antes de salvar." (7) Depósito de **investimento excluído**? Não existe (a API
recusa); mas se o `assetId` estiver fora da lista (excluir por `curl` **depois** de carregar a lista e recarregar só uma das
leituras): estado de erro, sem linha incompleta (T-223). (8) Estados: esqueleto (F11 3 s, CLS F19), erro de uma das
leituras (F21 500 em `/api/Positions` GET, depois em `/api/Assets`): "Tentar de novo" **repete as duas**. (9) A aba
"Depósitos" fica marcada (`aria-current`) em `/depositos` **e em `/depositos/novo`**.
**Se falhar:** ordem errada (Alta, CA-18); valor diferente da API (Alta); linha com nome vazio ou "undefined" (Alta); singular
errado (Baixa); rolagem horizontal (Alta).

### S22. Registrar depósito: o formulário e o `<select>` (35 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-19, CA-20, decisão 1, P10, T-226 a T-235, artboard
`RegistrarDeposito`.
**Passos:** (1) **Aberto pela lista** (`/depositos/novo`): `<h1>` "Registrar depósito", "Use o valor e a data que aparecem no
extrato.", "← Depósitos"; o `<select>` com a opção vazia **"Escolha um investimento"** e as opções "<nome> · <tipo>" **em
ordem alfabética pt-BR** (anotar a ordem real com `QA-Álcool`, `QA-banco`, números e maiúsculas); "Valor" (R$) e "Data do
depósito"; painel só com "Depois de registrado, o depósito não pode ser apagado." (2) Escolher um investimento: o painel
"Investimento escolhido" com nome, descrição, "Emissão" e "Vencimento" em `dd/mm/aaaa`, e a **dica da data**: "Entre
dd/mm/aaaa e dd/mm/aaaa." (3) **RN-05 no front** (S12): a frase com as datas e o nome, no campo da data, sem chamar a API;
trocar o investimento revalida a data. (4) **Envio válido:** **um** `POST /api/Positions` com `investedAmount` string e
`applicationDate`; o Detalhe do investimento escolhido com **"Depósito registrado."** (anunciado, some ao recarregar e ao
voltar); o depósito aparece em `/depositos` e a Início e Meus investimentos refletem sem recarregar. (5) **Validações**
(sem API): investimento sem escolha "Escolha um investimento."; valor e data como no S9 e no S11; foco no primeiro erro
(o `<select>` é o primeiro). (6) **400 da RN-05 vindo da API** (REAL, duas abas, seção 2.5): a mensagem da API **no campo da
data**, sem apagar valor nem investimento. (7) **Select pelo teclado:** foco, `Alt+Seta` abre; seta muda o valor; digitar a
primeira letra pula; `Esc` fecha; leitor de tela (S32): "Investimento, caixa de combinação". (8) **Nomes longos** no
`<select>` e no painel em 390 e 360. (9) **Aba velha:** abrir o formulário; em outra aba cadastrar um investimento novo;
voltar: o `<select>` **não** tem o novo (a lista foi lida ao abrir): anotar como `OBSERVADO`; recarregar resolve. (10)
Investimento **excluído em outra aba** depois de aberto o formulário: ver S24.
**Se falhar:** `<select>` fora de ordem (Média); RN-05 com a data errada (Alta); "Depósito registrado." num erro (Alta);
foco fora do primeiro erro (Média); painel com nome ou datas do investimento errado (Alta).

### S23. A URL do registro: `?investimento=`, `?valor=` e `?dataDoDeposito=` (35 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-19, P10, T-226 a T-228, T-234, T-259, achado de
arquitetura 3 (`?data=` é sempre a data de referência).
**Passos:** a cada URL, conferir os campos, o painel, a ausência de erro na tela e o console. **Nenhuma** URL pode quebrar a
tela, mostrar texto técnico ou preencher campo com lixo.

| URL (`/depositos/novo` + ...) | Esperado |
|---|---|
| `?investimento=<id de QA-CDB 100% CDI>` | investimento escolhido, painel e dica da data; "← QA-CDB 100% CDI" no voltar |
| `?investimento=abc`, `?investimento=`, `?investimento=<GUID inexistente>`, `?investimento=<GUID excluído>` | **ignorado**: sem escolha; "← Depósitos" |
| `?investimento=<ID EM MAIÚSCULAS>` | anotar (escolhe ou ignora) |
| `?investimento=<id>&investimento=<outro id>` | o primeiro? o último? anotar; sem erro |
| `?valor=8.000%2C00`, `?valor=8000,00`, `?valor=1.234,56` | campo "8.000,00" ou como `parseMoney` aceita |
| `?valor=abc`, `?valor=1234.56`, `?valor=-5`, `?valor=1e3`, `?valor=`, `?valor=%20`, `?valor=` + 5000 dígitos | **ignorado**, campo vazio |
| `?valor=<script>alert(1)</script>`, `?valor=%3Cimg%20src%3Dx%3E` | ignorado; **nenhum HTML interpretado** (Alta se interpretado) |
| `?dataDoDeposito=2026-11-03` | data preenchida |
| `?dataDoDeposito=2026-02-30`, `=2026-13-01`, `=20261103`, `=2026-11-3`, `=abc`, `=0000-00-00`, `=99999-01-01`, `=2026-11-03T10:00:00` | **ignorado** (campo vazio), sem `Invalid Date` |
| `?dataDoDeposito=2019-01-01` (antes da emissão do investimento escolhido) | **preenchida** e a frase da RN-05 só no **envio** ou no `blur` (anotar) |
| os três juntos válidos, os três com um inválido | só o inválido é ignorado |
| `?data=2026-11-03` em `/depositos/novo` | `?data=` é a data de referência: o registro **não** a usa como data do depósito; as abas Início e Meus investimentos a repassam, **Depósitos não** |
| `?investimento=<id>&valor=...&dataDoDeposito=...` e **recarregar** | a mesma visão |

Depois: (1) **O "Cancelar" e o link de voltar levam ao mesmo lugar**, com e sem `?investimento=` (T-259). (2) As abas do shell
(Início, Meus investimentos) **não** levam `?dataDoDeposito=` nem `?valor=` (`aria-current` e `href` de cada aba). (3) **Do
Detalhe**: "Registrar depósito" leva `?investimento=<id>` (pendência da W3, CA-19); **da Início**: sem. (4) **Da falha
parcial** (S16): URL montada pelo front, com vírgula e **sem** `%2C`. (5) **Colar um link** com a query hostil em outra aba
e recarregar a frio (`--spa`). (6) A query **muda** quando se escolhe outro investimento ou se digita? (a spec não pede:
anotar). (7) `/depositos/novo?` com 2 000 caracteres de query: sem travar.
**Se falhar:** HTML interpretado (Alta); `Invalid Date` ou `NaN` (Alta); valor ou data inválidos preenchendo campo (Média);
exceção no console (Média); aba levando `dataDoDeposito` (Média, achado de arquitetura 3).

### S24. Erros do registro de depósito: 400, 404, 409, 429, 500 e sem resposta (35 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL e FORÇADO (coluna). **Fonte:** UI-11, CA-20, P10, T-230, T-233, T-243.
**Passos:** formulário válido (investimento, valor, data). Para cada linha: o texto **exato**, a posição (campo ou topo), o foco,
**todos os campos mantidos** (inclusive o `<select>` e o painel), nenhum "Depósito registrado.", e **um** `POST`:

| Caso | Modo | Esperado |
|---|---|---|
| 400 RN-05 (duas abas, seção 2.5) | REAL | mensagem da API no campo da data |
| 400 calendário (data 2051 em `QA-Calendário`) | REAL | no campo da data ("Data de aporte...") |
| 400 `InvestedAmount` (valor 10000000000000000) | REAL | no campo do valor |
| 400 sem campo | FORÇADO | aviso no topo, foco nele |
| 404 (o investimento foi excluído em outra aba **depois** de aberto o formulário) | REAL | "Este investimento não existe mais. Ele pode ter sido excluído em outra aba." no topo; o `<select>` ainda mostra o investimento (anotar) |
| 409 | tentativa REAL (F25) ou FORÇADO | "Outra alteração neste investimento chegou ao mesmo tempo. O que você digitou continua aqui: tente de novo." |
| 429 | FORÇADO (REAL no S29) | "Muitas alterações em pouco tempo. Aguarde alguns instantes e tente de novo. O que você digitou continua aqui." |
| 500 (envelope e HTML) | FORÇADO | "Ocorreu um erro inesperado. Tente de novo." |
| sem resposta (abort e `stop api`) | FORÇADO e REAL | "Não tivemos resposta ao registrar o depósito. Confira em Depósitos se ele já aparece antes de tentar de novo." (nunca "salvo") |

Depois: (1) **Sem resposta e duplicação:** com atraso de 20 s e resposta real (S29), o depósito **grava**; a tela diz que não
teve resposta; reenviar **cria o segundo depósito** (a API não tem idempotência): anotar `RISCO` (recomendação: o front não
tem como saber; o texto "Confira em Depósitos..." é o que existe). (2) **Duplo clique e Enter repetido** (S14). (3) Corrigir e
reenviar depois de cada erro funciona. (4) Dois depósitos **idênticos** em seguida (mesmo investimento, valor e data): a API
aceita? A tela avisa? Anotar (Risco: não há prevenção de duplicata). (5) Registrar com a **janela de outra aba aberta na
lista**: a aba da lista fica desatualizada até recarregar (`OBSERVADO`).
**Se falhar:** campo perdido (Alta); mensagem de sucesso num erro (Alta); texto que afirma o estado da gravação (Alta);
dois `POST` (Alta); mensagem no campo errado (Média).

### S25. Os atalhos de depósito: do Detalhe, de Meus investimentos e da Início (15 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-19, T-192, T-234.
**Passos:** (1) Detalhe de um investimento → "Registrar depósito": `?investimento=<id>`, investimento já escolhido. (2)
Meus investimentos → "Registrar depósito" na linha de `QA-Sem depósito`: o mesmo. (3) Início → "Registrar depósito": sem
investimento escolhido. (4) Depois de registrar a partir de cada um, o destino é o **Detalhe do investimento escolhido** (não
volta à origem): conferir. (5) Voltar do navegador a partir do Detalhe depois do registro: leva ao **formulário
preenchido ou vazio**? Se leva ao formulário **com** os dados, um Enter ali **duplica** o depósito: anotar.
**Se falhar:** investimento não escolhido vindo do Detalhe (Alta, pendência da W3); destino errado (Média).

---

### Área 5 — Rede, concorrência, abas e recarregar

### S26. Duas abas: editar, excluir e depositar no mesmo investimento (35 min)

**Nav.:** Chromium (duas páginas no mesmo contexto) e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** F14 da API (409), UI-11,
decisão 2, T-219, T-241.
**Passos:** com `QA-Aba A` e `QA-Concorrência`: (1) **editar + editar:** aba 1 e aba 2 abrem a edição; a aba 1 muda o nome e
salva; a aba 2, com o nome **antigo** na tela, muda o emissor e salva: o que acontece? (a API aceita: o nome da aba 2 volta ao
antigo? O front não avisa que os dados mudaram: anotar `RISCO` com o valor final no `GET`). (2) **editar + excluir:** aba 1
exclui; aba 2 salva: o 404 REAL com o link "Ver Meus investimentos". (3) **excluir + depositar:** aba 1 exclui; aba 2
(registro aberto antes) envia: 404 REAL no topo (S24). (4) **depositar + editar datas:** aba 1 abre a edição, aba 2 registra
um depósito, aba 1 muda a emissão e salva: 400 REAL da RN-06 no vencimento (ou na emissão: anotar o campo). (5) **editar
datas + depositar** (a RN-05 sob concorrência): ver seção 2.5; a aba que perde recebe o 400 no campo da data. (6) **409 REAL:**
`concorrencia.mjs` (F25) em **paralelo** com um envio pela tela em `QA-Concorrência` (edição e registro): repetir até 10
vezes. Se **sair** 409 na tela, conferir o texto, o foco e os campos mantidos, e que repetir resolve; se não sair em 20
tentativas no total, **registrar "409 não reproduzido, só FORÇADO"** e fechar (a API não garante a disputa). (7) **Aba velha
de Meus investimentos/Depósitos:** depois de excluir ou cadastrar em outra aba, a lista da aba velha **não muda sozinha**:
`OBSERVADO`; clicar no link de um investimento excluído: o Detalhe dá o 404 da W3. (8) **Mesmo nome em duas abas:** cadastrar
`QA-Gêmeo` nas duas ao mesmo tempo: a API permite dois; a lista mostra os dois com o mesmo nome (e o `<select>`): `RISCO`.
**Se falhar:** erro de 404 ou 409 tratado como sucesso (Alta); dado de uma aba pisado sem sinal algum além do que a API faz
(`RISCO`, não bug); campo errado no 400 (Média).

### S27. A API cai e volta no meio do uso (30 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL (`stop api` / `start api`). **Fonte:** D-06, UI-04, UI-11, T-175, T-243.
**Passos:** (1) **Leitura sem API:** com `stop api`, abrir `/investimentos` e `/depositos`: o 502 REAL é repetido pelo
interceptor de leitura (2 vezes; conferir os instantes na rede) e termina no aviso "Não conseguimos carregar seus
investimentos. Seus dados continuam salvos." com "Tentar de novo". **Aqui** a frase "continuam salvos" é certa: é leitura.
(2) **Escrita sem API** em cada tela (cadastrar, editar, excluir, registrar): o texto **da operação** (S15, S19, S20, S24) e
**nenhuma repetição** da escrita pelo interceptor (`__escritas`: **um** `POST` por envio, nunca dois ou três). (3) `start api`
com o aviso na tela: "Tentar de novo" volta ao normal; **reenviar** uma escrita que tinha dado sem resposta **grava uma vez**.
(4) **API parada no meio do cadastro de dois passos:** F23 com atraso de 6 s no segundo POST e `stop api` durante: S16 (sem
resposta). (5) **API parada com o diálogo aberto:** confirmar a exclusão: S20. (6) Rede cortada no **navegador**
(`context.setOffline(true)`): leitura e escrita se comportam como no `abort` (`connection`). (7) **API volta e a tela
antiga:** formulário aberto antes de cair, enviado depois de voltar: funciona. (8) **Estados mistos:** lista de investimentos
carregada, API cai, abrir o Detalhe e clicar "Editar": o erro de leitura da edição com "Tentar de novo".
**Se falhar:** escrita repetida pelo interceptor (Alta); "continuam salvos" numa tela de escrita (Alta); tela em branco (Alta);
"Tentar de novo" sem efeito (Alta).

### S28. Recarregar e Voltar no meio de tudo (35 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** UI-07, UI-08, R2, T-200.
**Passos:** (1) **F5 no meio do preenchimento** de cada formulário: os campos **voltam vazios** (não há rascunho) e nada foi enviado;
a tela não quebra. (2) **F5 durante o envio** (F23 com 3 s no POST): a requisição **já saiu**; depois do F5 o formulário
está vazio e o investimento **existe**: anotar o que a pessoa vê (Risco de duplicar ao refazer). (3) **F5 durante o
carregamento** da lista e da edição. (4) **F5 na tela da falha parcial** (S16) e **no Detalhe depois do sucesso** (o aviso
não volta; T-200). (5) **Voltar e Avançar encadeados** na jornada completa: Início → Meus investimentos → Cadastrar →
Detalhe (com aviso) → Editar → Detalhe → Registrar depósito → Detalhe → Depósitos: com Voltar uma vez por etapa, cada tela
tem o `<h1>` certo, o foco no `<h1>` (R2), o `aria-current` da aba certa, **nenhum aviso de confirmação reaparecendo** e **nenhum
formulário preenchido com o que foi enviado** (se voltar a um formulário com os dados anteriores e dar Enter, duplicaria);
registrar o que o Voltar mostra depois de **cada** escrita. (6) **Voltar depois da exclusão** (da lista de investimentos de
volta à edição do investimento excluído): o 404 da edição, não um formulário preenchido. (7) **Voltar do diálogo** (S20).
(8) **Voltar com envio em andamento:** o `POST` sai e a tela anterior aparece; a confirmação **não** aparece na tela errada.
(9) `history.length` depois de uma sequência de cadastros: o `replaceState` do aviso não empilha entradas inúteis (cada
sucesso é uma entrada). (10) **Abrir link direto** de cada rota da W4 por recarga fria (`--spa`) e por clique: `<h1>`,
`title`, console, F1, **sem** aviso de confirmação.
**Se falhar:** aviso que reaparece (Média, UI-07); formulário reenviável pelo Voltar com os dados do envio (Alta, duplica);
foco perdido (Média, R2); tela quebrada depois do Voltar (Alta).

### S29. Limite de escritas (429 real) e o prazo de 15 s (30 min)

**Nav.:** Chromium. **Amb.:** D (429) e A (prazo). **Modo:** REAL (429 em D), atraso FORÇADO com resposta REAL (prazo em A).
**Fonte:** F14 da API, UI-11, D-06, decisão do Matheus (429 sem contagem), T-171, T-242.
**Passos:** (1) **429 REAL (ambiente D, limite padrão de 30 por minuto):** `curl` 31 `POST /api/Assets` válidos (ou 30
`DELETE` em ids que não existem) em menos de um minuto, de **qualquer origem do mesmo IP**; pela tela (porta 4209), tentar
cadastrar, editar, excluir e registrar: cada uma dá o **429 REAL**: o texto de "aguardar" **da operação**
(formulário: "...O que você digitou continua aqui."; excluir: "...tente excluir de novo."), **sem contagem de segundos**, campos
mantidos. Conferir na rede o cabeçalho **`Retry-After`** (registrar o valor real, mesmo que a tela não o leia). (2) A **leitura não
é limitada**: durante o 429, `/investimentos` e `/depositos` carregam normalmente. (3) **Esperar a janela** (até 60 s) e
reenviar o **mesmo** formulário (nada se perdeu): grava **uma vez**. (4) **429 na falha parcial**: o primeiro POST passa e o
segundo é recusado (a 30ª e a 31ª escritas): S16 com 429 REAL. (5) **429 no `DELETE`** com o diálogo: fecha o diálogo e mostra o
aviso, ou deixa o diálogo aberto? Anotar. (6) **Prazo de 15 s:** na stack A, F23 com atraso de 20 s no `POST /api/Assets`
(resposta real depois): aos 15 s a tela mostra o texto de sem resposta ("Não tivemos resposta ao salvar o investimento...");
**aos 20 s a API gravou** (conferir o `GET`); a tela **não** muda de ideia sozinha; o botão sai do `loading` aos 15 s. Reenviar
duplica. Anotar o que a pessoa vê e o que o relatório recomenda. (7) Atraso de 14 s: ainda é sucesso. (8) 429 depois de um
**409** (sequência de erros): o aviso mais novo substitui o anterior e é anunciado.
**Se falhar:** 429 tratado como sucesso ou como erro genérico (Alta/Média); contagem de segundos na tela (Média, decisão do
Matheus); tela que trava depois do 429 (Alta); escrita repetida pelo interceptor (Alta).

### S30. A API devolve números e textos estranhos (20 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** FORÇADO. **Fonte:** D-06, UI-09, `require-fields`.
**Passos:** (1) `GET /api/Assets` forçado com item sem `id`, sem `name`, com `rate: null`, com `assetType` desconhecido ("Fii"),
com `maturityDate` inválida: a lista cai no erro genérico ou mostra a linha incompleta? (Não pode mostrar "undefined" nem
"NaN".) (2) `GET /api/Positions` com `investedAmount` negativo, `0`, `1e21`, `0.1`, `100.5`, `100.505`: o front **só formata**
(UI-01): o texto bate com o que o JSON diz e não quebra. (3) `POST` devolvendo 201 **sem** `data` e com `data.id` em
formato errado: a tela não navega para `/investimentos/undefined`. (4) 200 com `success: false`. (5) Resposta vazia no `DELETE` com
200 em vez de 204. (6) Envelope com `message` de 5000 caracteres e com HTML: escapado, sem estourar o layout.
**Se falhar:** navegação para `undefined` (Alta); HTML interpretado (Alta); "NaN" ou "undefined" na tela (Alta, UI-09).

---

### Área 6 — Acessibilidade, teclado, tamanhos e movimento

### S31. Teclado sem mouse, de ponta a ponta (45 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-24, D-11, WCAG 2.1.1, 2.4.3, 2.4.7, 2.4.11, T-236 (J-01).
**Passos:** **sem tocar no mouse** (e sem `click` do Playwright; só `press`/`type`), com `F2` a cada parada: (1) **cadastrar**
com o primeiro depósito (caixa marcada), depois **sem** o primeiro depósito (Espaço desmarca); (2) **editar**; (3) **excluir**
com o diálogo (Tab até "Excluir investimento", Enter, foco em "Cancelar", Shift+Tab, Esc, de novo, Tab até
"Excluir investimento" e Enter); (4) **registrar** depósito pelo `<select>`; (5) **filtros** com Espaço e Enter; (6) a lista de
depósitos e o link "Registrar depósito". Em todo o roteiro:

- **Ordem de Tab = ordem visual** em cada tela: a lista (pílulas, links, botão), o formulário (nome, tipo, emissor, indexador,
  taxa, emissão, vencimento, caixa, valor, data, "Cadastrar investimento", "Cancelar"), o painel lateral **depois** do
  formulário (390) ou depois dos botões (1280) sem trazer foco inútil.
- **`rf-choice` em cartões** (tipo e indexador): Tab entra **uma** vez no grupo; as **setas** mudam a escolha (rádio nativo); Espaço
  escolhe; sair do grupo e voltar leva ao **marcado**; sem escolha, ao primeiro; no erro, `focus()` leva ao rádio marcado ou ao
  primeiro.
- **`rf-checkbox`:** Espaço marca e desmarca; **Enter** não marca (e não envia);  o rótulo é clicável; foco visível.
- **`<select>` nativo:** seta, primeira letra, `Alt+Seta`, `Esc`; **Enter** no `<select>` fechado: envia o formulário? Anotar.
- **Foco depois de cada ação:** após erro de envio, no **primeiro campo com erro** (ou no aviso); após sucesso, no `<h1>` do destino
  (R2); após "Limpar filtros", na primeira pílula; após fechar o diálogo, no botão que abriu; depois de "Tentar de novo" bem
  sucedido, no `<h1>`.
- **Nenhuma armadilha de foco** fora do diálogo (que prende de propósito) e **nenhum foco perdido no `<body>`** ao trocar de
  estado (por exemplo: o botão "Cadastrar investimento" vira o `loading` e **mantém** o foco).
- Foco **nunca coberto** pelo menu fixo de baixo (390) nem pelo cabeçalho: ao tabular até o último botão numa tela longa,
  o elemento focado fica **visível** (WCAG 2.4.11); anotar o deslocamento com `F2` (`naTela`).
- O link "Pular para o conteúdo" funciona nas telas da W4.
- Foco visível com o anel do §12 em **cada** controle novo (cartão do `rf-choice`, caixa, `<select>`, `<input type="date">`, botões do diálogo, pílulas).

**Se falhar:** controle inalcançável ou inoperável pelo teclado (Alta); foco preso fora do diálogo ou sem anel (Alta, WCAG
2.4.7); foco perdido (Média); foco escondido pelo menu fixo (Média).

### S32. Leitor de tela e anúncios (45 min)

**Nav.:** Chromium (NVDA/Narrador se houver). **Amb.:** A. **Modo:** REAL. **Fonte:** UI-11, DESIGN §8 e §12, `LiveAnnouncer`, WCAG
4.1.3 e 1.3.1, "leitura dupla do aviso focado com `role=alert`" (pendência da spec para o QA).
**Passos:** com o espião **F12** instalado e a árvore (`take_snapshot`), para cada ação, registrar **o que seria dito** e **quantas
vezes**:

| Ação | Esperado |
|---|---|
| ligar/desligar filtro | "Mostrando 2 de 5 investimentos" / "Mostrando todos os 5 investimentos" / "Nenhum investimento com esse filtro.", `polite`, **uma vez** |
| "Limpar filtros" | foco na primeira pílula e a contagem anunciada |
| enviar formulário inválido | foco no primeiro erro; a mensagem do campo lida **uma vez** (por `aria-describedby`/`aria-invalid`), **sem** repetir no `role="alert"` de topo se o erro é de campo |
| erro de API no topo (400 sem campo, 409, 429, 500, sem resposta) | `role="alert"` **e** foco no aviso (`focusable`): **leitura dupla**? medir: quantas entradas no espião, e se um leitor leria o texto duas vezes (foco mais alerta). Registrar como `RISCO` com a medida (recomendação: um só dos dois) |
| mesmo erro repetido no segundo envio | o aviso é **limpo e mostrado de novo** e **anunciado de novo** |
| sucesso (confirmação) | `rf-notice` de informação com `announce` **uma vez** no destino; depois do foco no `<h1>`: o `<h1>` é lido e a confirmação também? Anotar a ordem |
| botão em `loading` | "Carregando" na árvore, `aria-disabled`, rótulo mantido; ao fim, sai |
| falha parcial | `<h1>` "Investimento salvo" focado; o aviso lido; os dois botões nomeados |
| diálogo abre | título e mensagem lidos (`aria-labelledby` e `aria-describedby`); foco em "Cancelar"; ao fechar, o foco volta e **o fundo não era lido** (`aria-modal`) |
| taxa | nome acessível com o `unitLabel` ("..., em % do CDI"), prefixo "inflação +" lido (ou não duplicado) |
| valor | "Valor, em reais" |
| `rf-choice` com erro | `aria-describedby` na `<fieldset>`, `aria-invalid` nos rádios, legenda lida antes |
| `rf-checkbox` | nome "Registrar também o primeiro depósito", estado marcado/não marcado |
| tabela de depósitos e lista | cabeçalhos associados às células; no celular, `role="table"` explícito dos cartões; nome do link só o nome; o botão "Registrar depósito" da linha sem depósito com o **nome do investimento** |
| `<select>` | "Investimento, ... Escolha um investimento"; a opção "nome · tipo" |
| asterisco do Tesouro | " (veja a nota)" |

(1) **Duas regiões vivas concorrendo:** o `LiveAnnouncer` (`polite`) e o `role="alert"` (`assertive`) no mesmo envio: o anúncio do
filtro **não** é cortado pelo alerta e vice-versa. (2) Nenhum **anúncio** diz "salvo" num caso de sem resposta. (3) Ao navegar
entre rotas, **nenhum** anúncio do filtro ou da confirmação antiga. (4) Sem leitor real: tudo acima pela árvore e pelo
espião; o que só o leitor mostra (ordem exata e duplicação audível) fica `NÃO EXECUTADO: sem leitor de tela` e vai como
Risco.
**Se falhar:** erro sem anúncio nenhum (Média, WCAG 4.1.3); anúncio duplicado audível (Média ou Risco, pela medida); nome acessível
ausente ou só "botão" (Média, WCAG 4.1.2); `aria-describedby` quebrado (Média).

### S33. 390, 360 e 320 px, e o celular (40 min)

**Nav.:** Chromium com `emulate` (390x844x3 com toque; 360x800; 320x640) e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** RNF-03, §12
(44 px), `CelularInvestimentos`.
**Passos:** em cada **tela e estado** das listas abaixo, **F1** (rolagem horizontal), **F3** (alvos), captura e leitura: (1) Meus
investimentos (cartões, pílulas, contagem, botão "Cadastrar investimento" com texto, não redondo só com "+"), vazia, filtrada vazia,
erro de `/api/assets` e erro só do consolidado. (2) Cadastrar (limpo; com erros em **todos** os campos; "Inflação mais uma
taxa" com prefixo "inflação +" e sufixo "% ao ano" **juntos**; caixa desmarcada e marcada; painel depois do formulário); falha parcial
nos dois casos. (3) Editar; o botão "Excluir investimento" e o diálogo aberto. (4) Depósitos (cartões) e Registrar (investimento
escolhido, com erro da RN-05). (5) A **barra inferior** (menu): **não cobre** o botão de envio, o aviso de erro, o botão "Excluir
investimento" nem os do diálogo (o diálogo fica **acima** da barra); rolar até o fim de cada tela longa e conferir que o último
elemento é alcançável. (6) **Alvos:** pílulas, cartões do `rf-choice`, caixa, botões, `<select>`, campos de data, links "Registrar
depósito": **44 px** (Média abaixo de 44, Alta abaixo de 24). (7) **Toque:** `tap` duplo no botão de envio = **um** envio;
`tap` num cartão de `rf-choice`; rolar com o dedo sobre a tabela em cartões não aciona o link. (8) O campo de data no celular:
a emulação **não** mostra o seletor nativo do sistema: `NÃO EXECUTADO` para o teclado e o seletor reais do aparelho (Risco);
`inputmode` e `type` só no DOM. (9) Teclado virtual e área segura (`env(safe-area-inset-bottom)`): só o CSS computado,
`RISCO` para o aparelho real. (10) **Retrato e paisagem** (844x390): o diálogo cabe e rola.
**Se falhar:** rolagem horizontal (Alta, RNF-03); texto cortado ou sobreposto (Média); botão coberto pelo menu fixo (Alta);
alvo abaixo de 24 px (Alta), de 44 px (Média).

### S34. Fonte em 200%, zoom 200% e 400%, espaçamento de texto (45 min)

**Nav.:** Chromium com perfil temporário (`default_font_size` 32), Firefox com `firefoxUserPrefs` (F16) e, para zoom, F7 da W2.
**Amb.:** A. **Modo:** REAL. **Fonte:** R1 (fontes em `rem`), WCAG 1.4.4, 1.4.10, 1.4.12, spec ("360 px com fonte em 200%, inclusive o campo
da taxa com prefixo e sufixo juntos").
**Passos:** conferir antes que `getComputedStyle(document.documentElement).fontSize` é `32px` (senão, **método B reduzido**: `html { font-size:
200% }`, registrando). Em **cada** tela e estado (a lista do S33) e larguras **360 e 1280**: (1) sem rolagem horizontal (F1) e sem texto
cortado; (2) o **campo da taxa** com o rótulo, o prefixo "inflação +", o campo e o sufixo "% ao ano" (e "% do CDI"): quebram
de linha sem sobrepor e o campo continua utilizável; (3) as **pílulas** e os cartões do `rf-choice` quebram e não saem da tela;
(4) a **tabela** de investimentos vira cartões (sempre, em 200%) sem cortar "Você colocou" e o valor; (5) o **diálogo** em 200% e
360 px: título e mensagem completos, os dois botões alcançáveis (o diálogo rola dentro dele, o corpo não), **foco preso**
continua certo; (6) o aviso da falha parcial e os dois botões; (7) o `<select>` com nome longo; (8) "Cadastrar investimento" no
botão: não corta ao quebrar. (9) **Zoom 400%** (F7: 320 px CSS): **reflow** sem rolagem em duas dimensões (WCAG 1.4.10)
nas telas com formulário e na lista. (10) **Espaçamento de texto (F8):** nenhuma sobreposição nem corte nos formulários, no
diálogo e nos avisos. (11) Com 200%: o **rf-checkbox** e a mensagem de erro: o ícone de erro e o texto não se separam. (12) Os
mesmos em Firefox (diferenças de `<input type="date">` e `<select>`).
**Se falhar:** texto cortado, sobreposto ou inalcançável (Média; Alta se um botão de envio ou de confirmar a exclusão ficar
inalcançável); rolagem horizontal (Alta, 1.4.10).

### S35. Movimento reduzido, cores forçadas e preferências trocadas com a página aberta (25 min)

**Nav.:** Chromium e Firefox. **Amb.:** A (e C para o diálogo). **Modo:** REAL. **Fonte:** CA-26, T-252, DESIGN §9.
**Passos:** (1) com `no-preference`: o diálogo aparece com a animação; a confirmação e os avisos entram; o botão de envio
"afunda" e solta o pulso; o esqueleto brilha. (2) Com `reduce`: **nenhuma** animação nesses (o diálogo sem animação de entrada),
o número que sobe (na Início/Detalhe de destino) já no valor final. (3) **Trocar a preferência com a página aberta** (F6 da W2) com
o diálogo **aberto** e com um formulário em `loading`: o que está em curso termina; o próximo respeita a nova preferência. (4)
`forced-colors: active`: o `rf-checkbox` marcado e desmarcado (o estado **visível**), o `rf-choice` com e sem erro (a borda coral
vira o que?), o foco, o diálogo e seu fundo, os avisos de erro e de informação (diferença de forma, não só cor), as pílulas
ligadas, o botão `loading`, o campo `aria-invalid` (WCAG 1.4.1: o erro **não** é só a cor coral: tem texto e `aria-invalid`).
(5) Esquema claro (`colorScheme: 'light'`): o app é só escuro (D-10): não pode ficar branco sobre branco. (6) `prefers-contrast: more` e
`prefers-reduced-transparency`: o fundo do diálogo (token com opacidade) ainda separa.
**Se falhar:** animação com `reduce` (Alta, CA-26); estado do checkbox invisível em `forced-colors` (Média, Alta se o estado
marcado for ilegível); erro só pela cor (Média).

### S36. `axe`, contraste e Lighthouse depois de interação (40 min)

**Nav.:** Chromium (`chrome-devtools` para o Lighthouse) e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** CA-24, RNF-04, T-244, T-261.
**Passos:** F10 (WCAG 2.2 A e AA, `best-practice`) em **cada** estado da tabela abaixo, em 1280 e 390 px, **depois** da interação indicada
(o `axe` dos testes roda no estado inicial):

| Estado | Depois de |
|---|---|
| Meus investimentos | com dados; filtrada com resultado; filtrada **vazia** (com "Limpar filtros"); erro só do consolidado; erro de `/api/assets`; **com a confirmação de exclusão visível**; vazia |
| Cadastrar | limpo; **com erros de campo em todos** (e o foco no primeiro); com o erro da API no campo da taxa; com o aviso de topo; com "Inflação mais uma taxa"; caixa desmarcada; **enquanto o botão está em `loading`**; **falha parcial** nos dois casos; nos 404, 409, 429 |
| Editar | carregada; com o 400 da RN-06 no vencimento; **diálogo aberto**; com o erro de exclusão abaixo do botão; 404 |
| Depósitos | com dados; vazia; com erro |
| Registrar | limpo; com investimento escolhido (painel); com a frase da RN-05; com erro de API no campo; no topo |

(1) Contraste dos textos de erro coral sobre o fundo, do prefixo e do sufixo da taxa, dos placeholders, da dica, do rodapé, do
texto desabilitado do botão `loading`, dos links "Registrar depósito" e da borda do campo `aria-invalid` (≥ 3:1 para o
componente). (2) **Lighthouse de acessibilidade** (`lighthouse_audit`, desktop e mobile) em Meus investimentos, Cadastrar, Editar,
Depósitos e Registrar: nota 100, ou justificativa; **conferir o console** de cada uma (CLAUDE.md). (3) Console limpo em tudo
(nenhum aviso do Angular, nenhum `NG0...`).
**Se falhar:** violação `serious`/`critical` (Alta); `moderate` (Média); contraste abaixo do mínimo (Média, Alta no texto principal); Lighthouse abaixo
de 100 sem causa clara (Média).

---

### Área 7 — Rotas, navegadores, fuso e fechamento

### S37. Rotas, título e a aba do shell (20 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Modo:** REAL. **Fonte:** D-09, R2, UX, regressão.
**Passos:** (1) cada rota da W4 por recarga fria e por clique: `/investimentos`, `/investimentos/novo`, `/investimentos/<id>/editar`,
`/depositos`, `/depositos/novo`: `<h1>` certo, `title` ("<tela> — Rende"; o da edição com o nome do investimento? anotar), foco no
`<h1>`, console, F1. (2) `aria-current` da aba: **Meus investimentos** em `/investimentos`, `/investimentos/novo`, `/investimentos/<id>`,
`/investimentos/<id>/editar`; **Depósitos** em `/depositos` e `/depositos/novo`; nenhuma aba em `404`. (3) Rotas inexistentes
da W4: `/investimentos/novo/x`, `/depositos/novo/x`, `/investimentos/<id>/editar/x`, `/deposito`, `/Depositos`, `/DEPOSITOS/NOVO`:
página não encontrada **mantendo a URL** (W3). (4) `/investimentos/novo?investimento=<id>` (parâmetro da rota errada): ignorado.
(5) `/investimentos?filtro=lci` (não existe): ignorado. (6) O link "← Meus investimentos" e "Cancelar" levam a `/investimentos`
**com ou sem** `?data=`? (a data de referência é UI-08: se a pessoa estava em `?data=...`, voltar perde a data?) Anotar a regra
real e se é coerente com as outras telas.
**Se falhar:** `aria-current` errado (Média); rota que não abre (Alta); `title` repetido em todas as telas (Média).

### S38. Firefox: a jornada e o que muda (45 min)

**Nav.:** Firefox (script Node, F16, janela visível). **Amb.:** A. **Modo:** REAL e FORÇADO. **Fonte:** RNF-02, CA-24, T-245.
**Passos:** (1) J-01 à mão (cadastrar com depósito, ver na Início) e a jornada "cadastrar sem depósito, registrar a partir do Detalhe, ver em
Depósitos", **pelo mouse e pelo teclado**. (2) S3 (filtros), S9 (validações), S11 (dinheiro, com **colar**), S12 (datas, o
`<input type="date">` do Firefox: o segmento, o calendário, o botão de limpar, o evento de mudança), S14 (envio único), S20 (o
diálogo do CDK: foco inicial, trap, Esc, fundo, retorno do foco), S22 (o `<select>` do Firefox), S23 (query). (3) 409, 429
e sem resposta forçados (F21): os textos. (4) `<input type="date">` com `color-scheme: dark`; `:has(:focus-visible)` no cartão do
`rf-choice`; `rf-checkbox`; `@supports`/`animation-timeline`. (5) `Intl` com `pt-BR` (R$ com U+00A0, datas, "Intl.ListFormat").
(6) Console, e a rede (**um** POST por envio). (7) Fonte 200% (método B) e `forced-colors`, de relance. (8) View
Transitions ausentes no Firefox: a navegação cai para a troca sem transição **sem erro** e com o foco no `<h1>`.
**Se falhar:** função quebrada ou dado errado só no Firefox (Alta, RNF-02); dois envios no Firefox (Alta); só visual com contorno
(Média).

### S39. Fuso do aparelho, idioma do navegador e o relógio (20 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** D-07, CA-25, UI-02, UI-10.
**Passos:** contextos novos (F15 da W3, F16): (1) `timezoneId` `Asia/Tokyo`, `Pacific/Kiritimati`, `Pacific/Pago_Pago`,
`America/Sao_Paulo`: cadastrar investimento e depósito com a data **de hoje** e de ontem **às 23:30 e 00:30 locais**: o `dd/mm/aaaa`
mostrado e o `aaaa-mm-dd` enviado são os **digitados** em todos; a Início, Depósitos e Detalhe mostram a mesma data. (2) `locale` `en-US`,
`pt-PT`, `es-ES`, `de-DE`, `ar-EG`: o **campo de dinheiro continua pt-BR** ("1.234,56" aceito; "1,234.56" recusado, mesmo com o
teclado `en-US`); R$ com vírgula decimal e ponto de milhar nas listas; `lang="pt-BR"` do `<html>`; `<input type="date">` com
o formato do idioma do navegador (anotar, não é do app). (3) Relógio errado (ano 2030, 1970): as telas não quebram; a
mensagem da RN-05 usa só as datas dos campos. (4) Teclado numérico com **vírgula decimal** (`numpad ,`) e **ponto** (`numpad .`) no campo
de valor: o ponto do numpad não vira decimal sem aviso (UI-10: ponto decimal é recusado).
**Se falhar:** data deslocada em um dia (Alta, D-07); formato do idioma do navegador no valor (Média, CA-25); exceção (Alta).

### S40. Consistência final: o que a tela mostra contra a API, depois das escritas (30 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** UI-01, UI-07, D-04.
**Passos:** com tudo o que foi escrito nos cenários anteriores: (1) para **cada** investimento e depósito `QA-` criado, comparar a **lista
de investimentos**, os **Depósitos**, o **Detalhe** e a **Início** contra `GET /api/Assets`, `GET /api/Positions`,
`GET /api/Portfolio/summary` e `GET /api/Assets/<id>/projection` (F14, texto formatado, nenhuma conta). (2) **Nenhum** investimento criado por
erro (um 400 não pode deixar investimento órfão) e nenhum depósito duplicado por interface: conferir `positionCount` e a
lista de `Positions` contra o que cada cenário disse ter feito (a contagem de `__escritas` acumulada vs. a API). (3) A
Início depois de excluir: o investimento sumiu dos totais. (4) O `PortfolioStore` **sem recarregar a página**: cadastrar, depositar,
editar e excluir em seguida; cada tela mostra o estado **novo**. (5) Os dados de homônimos e de nomes hostis aparecem
**iguais** na API e na tela (escapados, mas o texto é o mesmo). (6) O que o front **gravou com espaços nas pontas** (S6).
**Se falhar:** tela diferente da API (Alta); registro duplicado ou órfão sem erro correspondente (Alta); total que não muda depois de
escrever (Alta, UI-07).

### S41. Privacidade, rede e peso (15 min)

**Nav.:** Chromium. **Amb.:** A. **Modo:** REAL. **Fonte:** D-10, D-14, RNF-01, `check:no-external`.
**Passos:** (1) toda a sessão: nenhuma requisição a outra origem; **nenhuma** à 8080 (F20). (2) Depois das escritas, `localStorage`,
`sessionStorage`, cookies e `IndexedDB`: **nada** de dado financeiro ou de formulário. (3) `history.state` nas telas de destino:
só o `confirmation` (e retirado depois de lido). (4) Os chunks carregados ao abrir `/investimentos/novo` (rede): o chunk de investimentos (Signal
Forms, CDK) carrega **sob demanda**, não na Início. (5) O Lighthouse de desempenho de `/investimentos` e `/investimentos/novo`
(só registro, sem meta).
**Se falhar:** dado em armazenamento (Alta); requisição externa (Alta, D-10); chunk de escrita carregado na Início (Baixa).

### S42. Fechamento (20 min)

1. `list_console_messages` e `list_network_requests` finais, de cada aba usada. **Nenhum** `API PRINCIPAL TENTADA` e nenhum `ORIGEM
   EXTERNA`. Somar as escritas feitas: tudo na 18080 e na 18081.
2. Encerrar os servidores nas portas 4208, 4209 e 6107 (só os que o QA iniciou, por PID: `netstat -ano | findstr :4208`); apagar
   `.playwright-mcp/` se existir (e registrar).
3. **Derrubar as stacks de teste**, só com `-f` e `-p`: `docker compose ls` antes, depois
   `docker compose -f e2e/compose.yml -p rende-e2e down -v --remove-orphans` e, se a D foi usada,
   `docker compose -f <scratchpad>/compose-429.yml -p rende-qa429 down -v --remove-orphans`; `docker ps` (nenhum contêiner `rende-e2e` ou
   `rende-qa429`). **Conferir que o contêiner `renda-fixa-api` e o `fixedincome-db` do Matheus e o volume `fixedincome-db-data` continuam
   como estavam** (`docker ps`, `docker volume ls`), sem nenhum `docker compose` em `../renda-fixa-api`.
4. `git status --short` **igual** ao do início, com a única diferença sendo `docs/QA-W4.md` (e `docs/QA-W4-ROTEIRO.md`, se ainda não estiver
   na árvore). Nenhum arquivo de `src/`, `e2e/`, `scripts/`, `.storybook/` ou `docker/` alterado; `git -C ../renda-fixa-api status --short` vazio.
5. Escrever `docs/QA-W4.md`: ambiente; uma seção por cenário com status e modo; bugs por severidade; dados criados (nomes `QA-`, só na
   stack A e D, já destruídas; "nenhum" na API principal); `NÃO EXECUTADO` e riscos; estado final; veredito `SEM BUGS BLOQUEANTES` ou
   `COM BUGS BLOQUEANTES`.

## 7. Estimativa de tempo

| Área | Cenários | Min |
|---|---|---|
| 0 Linha de base | S1 | 15 |
| 1 Meus investimentos | S2 a S7 | 160 |
| 2 Cadastrar investimento | S8 a S16 | 305 |
| 3 Editar e excluir | S17 a S20 | 135 |
| 4 Depósitos | S21 a S25 | 145 |
| 5 Rede, concorrência, abas, recarregar | S26 a S30 | 150 |
| 6 Acessibilidade, teclado, tamanhos, movimento | S31 a S36 | 240 |
| 7 Rotas, Firefox, fuso, consistência, fechamento | S37 a S42 | 150 |
| **Execução** | **42 cenários** | **1.300 min (cerca de 21 h 40 min)** |
| Escrever o `QA-W4.md` com as capturas | | cerca de 90 min |

Isso é mais do que cabe numa sessão. **Versão enxuta** (20 cenários, cerca de 11 h 30 min), onde a spec apostou e onde há mais chance de
achado: **S1, S3, S9, S11, S12, S13, S14, S15, S16, S19, S20, S22, S23, S24, S27, S28, S31, S32, S34, S42**. Os demais ficam
`NÃO EXECUTADO: fora da versão enxuta`. Se for dividido em duas sessões: sessão 1 = Áreas 0 a 4 (dados e formulários) e S31; sessão 2 = Áreas
5 a 7 (rede, concorrência, tamanhos, Firefox). A stack **recomeça do zero** a cada sessão (`down -v`, `up`, esperar a importação,
cadastrar de novo), e os vazios (S5, S21) abrem cada uma.

## 8. Pontos para o Matheus aprovar antes da execução

1. **Rebuild:** autoriza `npm run build` (escreve em `dist/`) e, se for usar o ambiente C, `npm run build-storybook` (`storybook-static/`)?
   Ambos ignorados pelo Git. Alternativa: testar o `dist/` de hoje, registrando a data dele (pode estar atrás da árvore).
2. **Ambiente:** concorda em rodar tudo contra a **stack do ponta a ponta** (`e2e/compose.yml`, projeto `rende-e2e`, porta 18080, `down -v` só nela,
   sempre com `-f` e `-p`), servindo o build de produção em `node scripts/serve-static.mjs dist/renda-fixa-web/browser 4208 --spa --proxy
   http://127.0.0.1:18080`, **sem tocar na API principal**, nem para ler (porta 8080 ocupada pelo PEMHTTPD, que o Matheus resolve
   por fora)? Concorda em **não** rodar `npm run e2e:api` nem `npm run test:e2e` ao mesmo tempo (mesmas portas 18080 e 4208)?
3. **Stack D para o 429 real:** concorda com uma **segunda stack** (cópia do `e2e/compose.yml` no `scratchpad`, limite padrão de 30 escritas por
   minuto, porta 18081, projeto `rende-qa429`, app na 4209), só para o S29? Sem ela, o 429 só fica **FORÇADO** (a stack A limita em
   1000 por minuto) e o cabeçalho `Retry-After` real não é conferido.
4. **Banco Central real:** a stack importa CDI e IPCA da internet (L-06). Sem isso, os cenários com cotação ficam `NÃO EXECUTADO`. Concorda?
5. **Parar e subir a API da stack** (`stop api`/`start api`, só `rende-e2e`) para o 502 real (S15, S16, S20, S24, S27). Concorda?
6. **Concorrência real (F25):** um script que cria 20 depósitos e 20 `PUT` em `QA-Concorrência` na stack A, para tentar o 409 real. Se o
   409 não aparecer em 20 tentativas, o caso fica **FORÇADO**. Concorda com o script e com essa regra?
7. **Firefox** (script Node no `scratchpad`, janela visível) e **perfil temporário de fonte 200%**: concorda como no S43 da W3?
8. **Relógio e fuso falsos** (`timezoneId`, `page.clock`): não tocam na API. Concorda?
9. **Leitor de tela:** há NVDA ou outro na máquina? Sem ele, S32 usa a árvore do Chrome e o espião F12, e a **leitura dupla** do aviso focado
   com `role="alert"` fica como Risco com a medida.
10. **Versão completa (21 h 40 min) ou enxuta (11 h 30 min)?** Quer dividir em duas sessões?
11. **O que fazer com os riscos que o roteiro já espera achar** (a spec não decide): (a) cancelar, voltar ou sair de um formulário preenchido
    **sem aviso de descarte**; (b) recarregar a tela da falha parcial **mostra o formulário vazio**, abrindo caminho para duplicar o
    investimento; (c) sem resposta que **gravou** e reenvio, sem idempotência; (d) a mesma causa com **dois textos** (API em inglês na
    falha parcial, frase em português do front no registro); (e) a **leitura dupla** do aviso focado. O roteiro os registra como **Risco**;
    quer tratar algum como Média?
12. **Onde guardar os scripts auxiliares** (`seed-qa.mjs`, `concorrencia.mjs`, `compose-429.yml`, scripts do Firefox): só no `scratchpad`, fora do
    repositório (regra do QA: o único arquivo criado ou alterado é `docs/QA-W4.md`). Concorda?
