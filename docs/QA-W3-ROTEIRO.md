# Roteiro de QA exploratório — W3 Carteira e projeção

Status: **rascunho, aguardando aprovação do Matheus.** Nada deste roteiro foi executado. O relatório da execução vai
para `docs/QA-W3.md` (formato na seção 4).

Fontes: `SPEC-W3-EXECUCAO.md` (Regras de tela, P1 a P12, "Revisão da implementação" rodadas 1 e 3 e "Revisão e QA nesta
fase"), `VALIDACAO-W3.md` (o que já está provado), `ESPECIFICACAO.md` (Início, Detalhe, CA-01 a CA-05, CA-14 a CA-17,
CA-24 a CA-26, UI-01 a UI-09, RNF-02, RNF-03, RNF-05, L-06 e L-07), `DESIGN.md` (§5, §7, §8, §9, §10.2, §12), os artboards
`Main`, `CelularInicio`, `Detalhe`, `Estados` e `Vazio` do canvas, e `CLAUDE.md`. O modelo de formato é o
`QA-W2-ROTEIRO.md`; os fragmentos F1 a F10 dele (seção 2.4) valem sem mudança e são citados por número.

## 1. Objetivo e limites

A W3 põe dados na tela pela primeira vez. O que existe para usar:

- a **Início** (`/inicio`): número dominante, linha de apoio, barra de composição, lista de investimentos, avisos, seletor
  de data, e os estados carregando, erro, primeira visita, vazio com data;
- o **Detalhe** (`/investimentos/:id`): hoje, vencimento, depósitos (`rf-table`), régua de IR (`rf-tax-ruler`), IOF,
  Tesouro com nota, estimado e projetado, vencido, sem depósito e 404;
- a **página não encontrada** (`**`), a data de referência na URL (`?data=`) e o seletor (`rf-reference-date`);
- o `networkRetryInterceptor` (2 repetições, 15 s), o foco no `<h1>` na troca de rota (R2), as fontes em `rem` (R1) e o
  número que sobe (CA-26).

O objetivo é achar o que a spec, os 517 testes Vitest e os testes de Playwright (215 sem stack e 60 com ela) não
previram: bordas de data, de dado, de rede, de teclado, de leitor de tela, de zoom e de navegador. O roteiro é
**caixa-preta**: quem executa não lê `src/` antes de reproduzir o comportamento (só abre o código para entender um bug
já reproduzido). Quem executa **não corrige nada** e só cria `docs/QA-W3.md`.

**Já conhecidos e aceitos (não reabrir como bug; pode-se observar e anotar como "observado"):** L-06 (Banco Central real
no ponta a ponta), L-07 (400 de cotação com texto técnico da API na tela), M1 (salto de uma linha na Início em celular
com sete dígitos), M2 ("Início" antes do convite na primeira visita), M3 (alinhamento do cartão com fonte em 200%), M4
(data quebrando em 320 px com 200%), M5 ("cerca de" separado do sinal em 390 px), botões "Cadastrar investimento" e
"Registrar depósito" sempre abaixo do número (diferença do canvas registrada), QA-W2-05, 07, 09 e 10 e os riscos R3 a R5
da W2. Se o comportamento observado for **pior** que a descrição aceita (por exemplo, M4 que passa a cortar texto, ou L-07
com outro texto técnico além de GUID, chave e data ISO), é achado novo.

**Fora do alcance (não é bug se faltar):** `/investimentos` (lista e filtros), cadastro, edição, exclusão e depósitos
(W4: essas rotas só têm o `<h1>`); gráfico de projeção e "daqui a N dias" (fora); painel lateral do `Main` (fora);
`<details>` explicando IOF e Imposto de Renda (observação da spec: **observar e registrar como Risco** se uma pessoa leiga
ficar sem entender "IOF", não como bug); Edge (é Chromium); Safari/WebKit (fora do RNF-02); gráficos mensais (W5).

## 2. Preparação

### 2.1 Os três ambientes (regra de ouro: a API do Matheus só para leitura)

| Id | O quê | Onde | Pode escrever? |
|---|---|---|---|
| **A** | Stack própria de teste (`e2e/compose.yml`): PostgreSQL 16 sem volume nomeado + API da F13, com importação de CDI e IPCA do Banco Central ligada | API em `http://127.0.0.1:18080` | **Sim**, e pode receber `down -v` (só dela, com `-p rende-qa`) |
| **B** | API de uso diário do Matheus (Compose em `../renda-fixa-api`, volume `fixedincome-db-data`) | `http://localhost:8080` (usar `localhost`: há um Apache em 127.0.0.1:8080) | **Não. Só `GET`.** Nunca `docker compose down`, `down -v`, `stop`, `restart` nem `up` nela |
| **C** | Storybook estático, só para as histórias novas (`rf-amount` "Sobe até o valor", "Movimento reduzido", "Com nota", "Dentro de um cartão"; `rf-table`; `rf-tax-ruler`; `rf-reference-date`) | `http://127.0.0.1:6107` | Não grava nada |

**Build e servidores do app** (na raiz do `renda-fixa-web`; o app é o artefato de produção, não o `ng serve`):

```bash
npm run build              # app -> dist/renda-fixa-web/browser   (precisa de aprovação: escreve em dist/, ignorado pelo Git)
npm run build-storybook    # só se for usar o ambiente C          (escreve em storybook-static/)

# app contra a stack de teste (ambiente A):
node scripts/serve-static.mjs dist/renda-fixa-web/browser 4310 --spa --proxy http://127.0.0.1:18080
# app contra a API do Matheus (ambiente B, SÓ LEITURA):
node scripts/serve-static.mjs dist/renda-fixa-web/browser 4311 --spa --proxy http://localhost:8080
# Storybook (ambiente C):
node scripts/serve-static.mjs storybook-static 6107
```

- Cada servidor em segundo plano. As portas **4310 e 4311 não são as do Playwright do projeto** (4208 e 6107): assim o
  roteiro não colide com `npm run test:e2e` nem com `npm run e2e:api`. Confira que as portas estão livres
  (`netstat -ano | findstr :4310`) e que um servidor esquecido não está servindo build velho. A 6107 é a do Playwright:
  se estiver ocupada, confira de quem é antes de reutilizar.
- Como `serve-static` repassa **qualquer** método, o ambiente B **não** é protegido pelo servidor. A proteção é o
  fragmento **F17** (aborta qualquer requisição que não seja `GET` à API) instalado em todo contexto de navegador que abrir
  a 4311. Sem F17 instalado, não abrir a 4311.
- Em B, abrir **só** `/inicio` e `/investimentos/:id` (as únicas telas da W3 que falam com a API). As rotas da W4 não têm
  formulário, mas o princípio vale: nada que possa escrever.

**Subir a stack de teste (ambiente A).** O nome do projeto é `rende-qa` (diferente de `rende-e2e`, que é do
`npm run e2e:api`), mas a porta `18080` é a mesma: **os dois não rodam ao mesmo tempo**. Antes: `docker ps` e
`netstat -ano | findstr :18080` precisam estar vazios.

```bash
docker compose -f e2e/compose.yml -p rende-qa up -d        # puxa a imagem da API do GHCR (precisa de rede); banco começa vazio
curl -s http://127.0.0.1:18080/health                        # esperado: Healthy (pode levar alguns segundos: a migração roda antes)
```

Esperar a importação do Banco Central (L-06, até 3 minutos; **internet necessária**): repetir até as duas séries virem
com dados (a data de "até" é hoje; a de "desde", 20 dias antes):

```bash
curl -s "http://127.0.0.1:18080/api/Indexes/Cdi?from=2026-11-01&to=2026-12-03"    # data.length > 0
curl -s "http://127.0.0.1:18080/api/Indexes/Ipca?from=2026-01-01&to=2026-12-03"   # data.length > 0
```

Se o Banco Central não responder em 5 minutos, **todos os cenários que dependem de cotação** ficam `NÃO EXECUTADO: Banco
Central fora do ar (L-06)`; os que não dependem (primeira visita, 404, página não encontrada, rotas da W2, teclado,
fontes) continuam.

**Derrubar a stack de teste** (só ao final, e só assim; **nunca** em `../renda-fixa-api`, **nunca** sem `-f` e `-p`):

```bash
docker compose ls                                                              # conferir o nome: rende-qa
docker compose -f e2e/compose.yml -p rende-qa down -v --remove-orphans
```

**Simular API fora do ar e de volta (S36)**, só na stack de teste: `docker compose -f e2e/compose.yml -p rende-qa stop api`
e `... start api`. O servidor do app então devolve um **502 de verdade** (`Não foi possível falar com a API em ...`,
texto puro, não envelope), e o `networkRetryInterceptor` deve repeti-lo. Isso é real, não resposta fabricada.

### 2.2 Dados (ambiente A), todos com prefixo `QA-`

O ambiente começa **vazio de propósito**: os cenários de primeira visita (S8) rodam **antes** de qualquer escrita. Só
depois entra o conjunto **base** (12 investimentos). O conjunto **grande** (S12) entra por último. Datas fixas no passado,
com cotação conhecida, para as comparações não dependerem do dia da execução; a data padrão da API (dia útil seguinte à
última cotação de CDI) é testada à parte. `FIXA` = `2026-09-01` (terça útil, cotações publicadas). Se a API recusar algum
cadastro (400), anotar a mensagem e seguir: a recusa é achado de "observado", não do front.

| Nome | Tipo / indexador / taxa | Emissão → vencimento | Depósitos (data: valor) | Para quê |
|---|---|---|---|---|
| `QA-CDB 100% CDI` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 1000,00; 2026-08-03: 500,00 | caminho feliz; IOF na `FIXA` (29 dias); 2 depósitos |
| `QA-CDB régua` | Cdb / Cdi / 110 | 2024-01-02 → 2034-01-02 | 2024-06-03: 10000,00 | as quatro faixas da régua |
| `QA-CDB prefixado` | Cdb / PreFixed / 12.5 | 2025-03-03 → 2030-03-03 | 2025-04-01: 2500,00 | "12,5% ao ano", `compact` |
| `QA-LCI 90% CDI` | Lci / Cdi / 90 | 2025-06-02 → 2033-06-02 | 2025-07-01: 2000,00 | sem Imposto de Renda, sem IOF |
| `QA-LCA 95% CDI` | Lca / Cdi / 95 | 2025-06-02 → 2033-06-02 | 2025-07-01: 1500,00 | descrição da LCA |
| `QA-Tesouro IPCA+ 6%` | TreasuryBond / Ipca / 6 | 2025-03-03 → 2040-05-15 | 2025-04-01: 3000,00 | asterisco e nota; estimado na data padrão |
| `QA-Tesouro vencido` | TreasuryBond / Ipca / 6 | 2024-02-15 → 2026-08-15 | 2024-03-01: 4000,00 | Tesouro depois do vencimento: sem asterisco |
| `QA-CDB vencido` | Cdb / Cdi / 100 | 2024-01-02 → 2026-06-01 | 2024-02-01: 5000,00 | "venceu em", "Venceu em ... Os valores acima são os do vencimento" |
| `QA-CDB curto` | Cdb / Cdi / 100 | 2026-08-03 → 2026-08-20 | 2026-08-04: 800,00 | IOF cobrado e `iofFreeDate` nulo (fim cairia depois do vencimento) |
| `QA-Sem depósito` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | nenhum | "Nenhum depósito ainda"; some da lista da Início |
| `QA-Sete dígitos` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 1234567,89 | número de 7 dígitos (M1) |
| `QA-Dez dígitos` | Cdb / Cdi / 100 | 2025-01-02 → 2035-01-02 | 2025-02-03: 9999999999,99 | extremo (a API pode recusar ou estourar: anotar) |

Nomes especiais (cadastrar também, e só entram no Detalhe e na Início, sem depósito nos extremos):

| Nome | Para quê |
|---|---|
| `QA-` + 117 caracteres de frase com espaços (120 no total) | quebra de linha no cartão, no `<h1>`, no título da aba |
| `QA-` + 117 letras `x` sem espaço | `overflow-wrap` |
| `QA-<img src=x onerror=alert(1)> & "aspas" ' {{1+1}} 😀 עברית` | escapar HTML, interpolação, emoji, texto da direita para a esquerda (cada um com 1 depósito de 100,00 em 2025-02-03) |

**Conjunto grande (S12), por último:** 40 investimentos `QA-Grande 01` a `QA-Grande 40` (CDB 100% CDI, 1 depósito de
100,00 em 2025-02-03 cada) e um `QA-50 depósitos` com 50 depósitos (2025-02-03 em diante, um por semana útil, 100,00).
Total de posições acima de 50, para passar do RNF-05 (que fala em "até 50").

**Script de cadastro** (quem executa grava em arquivo no `scratchpad`, **não** no repositório; o script **recusa** qualquer
endereço que não seja `127.0.0.1:18080`):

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
// ... uma chamada por linha das tabelas acima (base) ou o laço de 40 + 50 (grande)
```

### 2.3 Ferramentas

| Ferramenta | Para quê |
|---|---|
| MCP `playwright` (Chromium 1255): `browser_navigate`, `browser_resize`, `browser_press_key`, `browser_snapshot`, `browser_take_screenshot`, `browser_evaluate`, `browser_emulate_media`, `browser_run_code_unsafe` | Teclado, viewport, preferências, rede (F11), relógio (F15), capturas |
| MCP `chrome-devtools`: `emulate` (viewport, toque, CPU, rede), `take_snapshot` (árvore de acessibilidade), `list_console_messages`, `list_network_requests`, `get_css_styles`, `lighthouse_audit` | Acessibilidade, console, rede, estrangulamento de CPU e de banda, Lighthouse |
| **Firefox 1572 do Playwright** (já está em `%LOCALAPPDATA%\ms-playwright\firefox-1572`; **não instalar nada**) | S49 e as conferências de RNF-02, por um script Node no `scratchpad` (F16). O MCP `playwright` só dirige o Chromium |
| `@axe-core/playwright` e `axe-core` (já em `node_modules`) | S47, com WCAG 2.2 A e AA e `best-practice` |
| Leitor de tela (NVDA, Narrador), se existir | S42. Sem ele, a árvore do Chrome DevTools e `NÃO EXECUTADO: sem leitor de tela` |
| `curl` (Git Bash) | Ler a API **diretamente** para conferir a tela (F14) e popular a stack de teste |

Capturas e scripts temporários vão para o `scratchpad` da sessão. O MCP `playwright` recria `.playwright-mcp/` na pasta
do projeto: use caminhos do `scratchpad` nos nomes de arquivo e, no fim, apague só essa pasta e registre.
**Privacidade:** capturas e respostas do ambiente B ficam só no `scratchpad`. O `QA-W3.md` **não copia valores, nomes ou
ids reais do Matheus**: descreve o formato ("um valor de 6 dígitos", "um investimento Tesouro").

### 2.4 Registro do ambiente (primeira seção do `QA-W3.md`)

Data e hora (e o fuso da máquina), `git rev-parse --short HEAD` e `git status --short | wc -l` (o trabalho da W3 está sem
commit), nome do `main-*.js` e do `styles-*.css` do `dist` testado e data do build, versões do Chromium de cada MCP e do
Firefox, versão do Node, tag da imagem da API da stack de teste (`docker compose ... images`), se a API do Matheus estava
no ar (`GET /health` em `localhost:8080`), portas usadas, e a data padrão que a API devolveu **no começo** e **no fim** da
sessão (a importação a cada 6 horas pode mudá-la no meio).

### 2.5 Fragmentos novos (os F1 a F10 do `QA-W2-ROTEIRO.md` valem como estão)

**F11. Atraso, corte e contagem de rede (só `route.continue()` e `route.abort()`; nunca `route.fulfill()`)**
(`browser_run_code_unsafe`, função `async (page) => { ... }`)

```js
globalThis.__req = [];                                            // registro de cada chamada: instante, método, url
page.on('request', (r) => { if (r.url().includes('/api/')) __req.push([Date.now(), r.method(), r.url().replace(/^.*\/api/, '/api')]); });
// atraso de 3 s e resposta REAL:
await page.route('**/api/**', async (route) => { await new Promise((ok) => setTimeout(ok, 3000)); await route.continue(); });
// corte de conexão:
await page.route('**/api/**', (route) => route.abort('connectionrefused'));
// atraso diferente por chamada (resposta antiga mais lenta que a nova; S29): numere as chamadas e use setTimeout(n === 1 ? 4000 : 200)
// desfazer: await page.unroute('**/api/**');   Fora do ar de verdade: await page.context().setOffline(true) (e false para voltar)
```

**F12. Espião do anúncio para leitor de tela e do foco** (instala sem recarregar)

```js
() => { window.__qa = { live: [], focus: [] };
  new MutationObserver(() => { const t = [...document.querySelectorAll('.cdk-live-announcer-element,[role="alert"]')]
      .map((e) => `${e.getAttribute('aria-live') || e.getAttribute('role')}:${e.textContent.trim()}`).filter((s) => !s.endsWith(':')).join(' | ');
    if (t) window.__qa.live.push([Math.round(performance.now()), t]); }).observe(document.body, { subtree: true, childList: true, characterData: true });
  document.addEventListener('focusin', (e) => window.__qa.focus.push([Math.round(performance.now()),
    `${e.target.tagName}#${e.target.id}: ${(e.target.getAttribute('aria-label') || e.target.textContent || e.target.value || '').trim().slice(0, 40)}`]), true);
  return 'ok'; }
```

**F13. Gravador do número que sobe** (instalar **antes** da navegação, para pegar o primeiro quadro; `browser_run_code_unsafe`)

```js
await page.addInitScript(() => { window.__frames = [];
  const t0 = performance.now();
  new MutationObserver(() => { document.querySelectorAll('rf-amount').forEach((el, i) => {
      const vis = el.querySelector('[aria-hidden="true"]'); const sr = [...el.childNodes].map((n) => n.textContent).join('|');
      if (vis) window.__frames.push([i, Math.round(performance.now() - t0), vis.textContent.trim(), sr.length]); }); })
    .observe(document, { subtree: true, childList: true, characterData: true }); });
```

Lido depois: a sequência de textos do bloco `aria-hidden` do primeiro `rf-amount` deve **começar em zero (ou no primeiro
quadro já subindo), ser não decrescente e terminar no valor da API, formatado**; o texto para leitor de tela (`sr`) não
muda de tamanho durante a subida.

**F14. Cruzar a tela com a API** (nenhum valor esperado escrito à mão; só formatação)

```js
async () => { const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const norm = (s) => s.replaceAll(' ', ' ');
  const q = new URLSearchParams(location.search).get('data');
  const api = (await (await fetch('/api/Portfolio/summary' + (q ? `?referenceDate=${q}` : ''))).json()).data;
  const texto = norm(document.body.innerText);
  const esperados = { liquido: api.totalNetAmount, colocou: api.totalInvestedAmount, rendeu: api.totalNetYield };
  return { dataDaApi: api.referenceDate, ausentes: Object.entries(esperados).filter(([, v]) => !texto.includes(norm(BRL.format(Math.abs(v))))).map(([k]) => k) }; }
```

No Detalhe, o mesmo com `/api/Assets/{id}/projection?referenceDate=` (hoje) e com `referenceDate` = `maturityDate`
(vencimento). A comparação é de **texto formatado**: nenhuma conta.

**F15. Relógio e fuso do navegador** (não toca na API; muda só o que o front acha que é "hoje")

```js
await page.clock.setFixedTime(new Date('2026-12-04T01:30:00Z'));   // 22:30 de 03/12 em São Paulo, 04/12 em UTC
// fuso do aparelho diferente: novo contexto com { timezoneId: 'Asia/Tokyo', locale: 'en-US' } (F16)
```

**F16. Firefox, perfis e preferências reais de fonte** (script `.mjs` no `scratchpad`; `<raiz>` é o caminho do projeto)

```js
import { createRequire } from 'node:module';
const { firefox, chromium } = createRequire('<raiz>/package.json')('@playwright/test');
// Firefox com fonte padrão do navegador em 200% (16 px -> 32 px: a mudança real que o rem deve seguir):
const ff = await firefox.launch({ headless: false, firefoxUserPrefs: { 'font.size.variable.x-western': 32, 'font.minimum-size.x-western': 0 } });
const ctx = await ff.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: 'dark' });
// Chromium com fonte padrão em 200%: perfil temporário com Default/Preferences = {"webkit":{"webprefs":{"default_font_size":32,"default_fixed_font_size":26}}}
// const c = await chromium.launchPersistentContext('<scratchpad>/perfil-fonte', { headless: false, args: [] });
```

Se a preferência de perfil do Chromium não pegar (conferir com `getComputedStyle(document.documentElement).fontSize`
igual a `32px`), usar `html { font-size: 200% }` injetado e registrar como **método B reduzido** (é o que o T-79 usa).

**F17. Guarda de somente leitura** (obrigatória em **todo** contexto que abrir a 4311, ambiente B)

```js
await page.context().route('**/api/**', (route) => (route.request().method() === 'GET' ? route.continue() : route.abort()));
page.on('request', (r) => { if (r.url().includes('/api/') && r.method() !== 'GET') console.error('ESCRITA TENTADA', r.method(), r.url()); });
```

Qualquer `ESCRITA TENTADA` é achado **Alta** (o front da W3 não escreve) e a sessão em B para até entender.

**F18. Identidade do elemento** (o campo de data não pode ser recriado na troca de estado)

```js
() => { window.__campo = document.querySelector('input[type="date"]'); return !!window.__campo; }   // marcar
() => window.__campo === document.querySelector('input[type="date"]') && document.body.contains(window.__campo)   // conferir
```

**F19. Deslocamento de layout (CLS)** (instalar antes da navegação, como o F13)

```js
await page.addInitScript(() => { window.__cls = 0; window.__shifts = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value;
    window.__shifts.push([Math.round(e.startTime), +e.value.toFixed(4), (e.sources || []).map((s) => s.node?.nodeName).join(',')]); } })
    .observe({ type: 'layout-shift', buffered: true }); });
```

## 3. O que fica de fora por já estar coberto

Não se repete aqui (Vitest, Playwright e `VALIDACAO-W3.md`). O roteiro só **estende** nas bordas da coluna da direita.

| Já provado | O roteiro faz diferente |
|---|---|
| Início e Detalhe batem com a API na data fixa (T-160, T-165), com a stack do CI | Outras datas, dados extremos, nomes hostis, a carteira real do Matheus (só leitura) (S2, S13, S23, S39) |
| `axe` sem violação nos 8 estados do P11 | `axe` em **todos** os estados e larguras, e depois de interações (S47) |
| Foco no `<h1>` (T-82 a T-88, T-164) | Voltar/Avançar encadeados, carga lenta, troca de data sem mover o foco, aba em segundo plano (S40) |
| `rf-amount` sobe e respeita movimento reduzido (T-108 a T-114, T-112) | Troca da preferência com a página aberta, aba escondida, CPU lenta, valor final contra a API (S45) |
| Retry e timeout (T-90 a T-97, T-166) | 502 de verdade (container parado), cortes alternados, atraso por chamada, 15 s da chamada inteira (S33 a S37) |
| `?data=` inválido retirado da URL (T-106, T-107) | Tabela de 25 formas de data (S26) e datas de limite do calendário (S27) |
| Fonte em 200% sem rolagem horizontal (T-79 a T-81) | Preferência **real** do navegador, em cinco larguras, em Início, Detalhe e 404 (S43) |
| `rf-table` em cartão no Chromium e Firefox (T-124, T-125) | Dados longos, cinco larguras, 200%, teclado (S24) |
| J-02 no Chromium e no Firefox | Variações fora do caminho: voltar no meio, recarregar, data inválida, abas (S28, S38, S49) |

## 4. Severidade, status e formato do relatório

### 4.1 Severidade

| Severidade | Definição | Exemplos |
|---|---|---|
| **Alta (bloqueante)** | Uma pessoa não consegue usar, ou o app mostra algo **errado sem avisar**. Perda de conteúdo ou de função. Falha de WCAG 2.2 A ou AA em fluxo principal. O front escreve na API. | Valor da tela diferente do da API; "hoje" no rótulo com outra data; "cerca de" ausente com `isProjected`/`isEstimated` (ou presente sem eles, UI-09); resposta antiga sobrescrevendo a nova; tela em branco ou exceção; foco perdido ou preso; rolagem horizontal entre 360 e 1440 px; número final diferente do valor da API depois da animação; `<h1>` ausente; requisição que não é `GET` |
| **Média** | Falha de WCAG AA com contorno, desvio claro da spec, do `DESIGN.md` ou do canvas sem perder a função, quebra de layout em borda realista, mensagem técnica **além** do aceito na L-07 (JSON do ASP.NET, "Bad Request", stack), erro de console recorrente. | Texto cortado ou sobreposto com 200%; mensagem de erro em inglês; nome acessível longo ou duplicado; "Voltar" que leva a um estado inválido; aviso que some sem anúncio |
| **Baixa** | Cosmético, borda extrema irreal, inconsistência de texto, melhoria. | 1 px; valor de 12 dígitos que quebra feio; texto com acento diferente do glossário |
| **Risco** | Não é defeito comprovado: limitação de ferramenta, decisão de projeto com custo ou comportamento que a spec deixa em aberto. Vai com a recomendação de quem decide. | Esqueleto por 15 s sem mensagem (timeout da spec); "IOF" sem explicação; leitor de tela real não usado; teclado virtual e área segura não emuláveis |

Qualquer achado **Alta** dá `COM BUGS BLOQUEANTES`. Só Média, Baixa e Risco dá `SEM BUGS BLOQUEANTES`, com a lista do que
o Matheus deve decidir. Diferença entre Chromium e Firefox: se o Firefox quebra função ou perde dado, é Alta (RNF-02); se
só difere no visual com contorno, Média.

### 4.2 Status de cada cenário

`OK`, `BUG` (números dos bugs), `RISCO`, `OBSERVADO` (comportamento aceito e já conhecido, só anotado) ou
`NÃO EXECUTADO` (com o motivo). Não invente resultado.

### 4.3 Formato de cada bug no `docs/QA-W3.md`

```
### QA-W3-NN  <título curto, no sintoma>
- **Severidade:** Alta | Média | Baixa | Risco     **Cenário:** Sx     **Navegador:** Chromium | Firefox | ambos     **Frequência:** sempre | às vezes (n de m)
- **Ambiente:** A ou B; navegador e versão; viewport (largura x altura x escala); preferências (movimento, cores, fonte); URL exata
- **Passos:** 1. ... 2. ... (executáveis por outra pessoa; teclas como `Tab`, `Shift+Tab`, `Enter`; fragmentos F1 a F19 usados)
- **Esperado:** o que deveria acontecer, com a fonte (CA-xx, UI-xx, RNF-xx, D-xx, Regras de tela, DESIGN §x.x, WCAG x.x.x ou bom senso)
- **Obtido:** o que aconteceu, com o valor medido (px, texto lido na árvore, instantes das requisições)
- **Captura:** caminho absoluto (e a saída do fragmento)
- **Teste que provaria a correção:** nome em português e onde viveria (Vitest `...spec.ts` ou Playwright `e2e/...spec.ts`)
```

O relatório tem: ambiente; uma seção por cenário com status e o que foi visto (inclusive o que passou, em uma linha);
bugs por severidade; **dados criados** (nomes `QA-` na stack de teste, e "nenhum" no ambiente B); riscos e
`NÃO EXECUTADO`; estado final do que foi derrubado; veredito.

## 5. Convenções de execução

- **Ordem recomendada:** S1 → S8 (stack vazia) → cadastrar o conjunto base → S2 a S7, S9 a S11, S13 a S32 → S33 a S38
  (rede, na stack de teste) → S40 a S52 → S39 (ambiente B) → S12 (carteira grande, por último) → S53.
- Console e rede abertos o tempo todo: ao fim de cada cenário, `list_console_messages` e `list_network_requests`. Qualquer
  erro, aviso, requisição fora da origem do app ou requisição que não seja `GET` é achado.
- "Padrão" = Chromium, 1280x720, escuro, movimento permitido (`no-preference`), sem `forced-colors`, fonte padrão,
  `localStorage` vazio, aba única. Voltar ao padrão antes de cada cenário novo. **Atenção:** o Playwright do projeto roda
  com movimento **reduzido** (`reducedMotion: 'reduce'`); o MCP, não. Cenários de movimento dizem qual usar.
- Toda captura do cenário que sustenta um bug. Teclado **e** mouse nos cenários de interação.
- Rótulos e textos esperados vêm das Regras de tela da spec; conferir **a frase inteira**, o U+00A0 depois de "R$" e do
  sinal, e o sinal de menos U+2212.
- Para cada tela com dados, anotar a **data usada** que a API devolveu (`referenceDate`) e comparar com a linha "valores
  de ..." da tela.

---

## 6. Cenários

Cada cenário traz: **Nav.** (navegador), **Amb.** (ambiente A, B ou C), objetivo com a fonte da expectativa,
pré-condição, passos, o que observar e a severidade se falhar. As larguras do roteiro são as do RNF-03: **320** (extra,
abaixo do RNF), **360**, **390**, **640**, **641**, **1280**, **1440**.

### Área 0 — Linha de base

### S1. Linha de base e proteções (10 min)

**Nav.:** Chromium. **Amb.:** A, B e C.
**Objetivo:** provar o que está sendo testado e que as proteções funcionam antes de abrir qualquer tela de dados.
**Pré-condição:** builds feitos, 4310 e 4311 de pé, stack de teste saudável, sem dado ainda.
**Passos:** (1) registrar o ambiente (2.4). (2) `curl -s http://127.0.0.1:4310/health` e `curl -s http://127.0.0.1:4311/health`
devem dar `Healthy`: se a 4311 devolver HTML (era o Apache de 127.0.0.1:8080), **parar** o ambiente B e registrar
`NÃO EXECUTADO: o proxy caiu no Apache` (não mudar nada na API do Matheus). (3) `curl -sI http://127.0.0.1:8080/` para
registrar o que é o Apache. (4) Abrir `http://127.0.0.1:4310/inicio` e `http://127.0.0.1:6107/`; `list_network_requests`
e `list_console_messages` na primeira carga. (5) `localStorage`, `sessionStorage`, `document.cookie`, `lang` do `<html>` e
`<meta name="viewport">`. (6) Instalar F17 num contexto e, de dentro da página, tentar um `fetch('/api/Assets', {method:'POST'})`:
tem de ser abortado (prova que a guarda funciona **antes** de abrir a 4311).
**Observar:** nenhuma requisição a outra origem; só `GET` à API; console limpo; `lang="pt-BR"`; sem `user-scalable=no`;
armazenamento vazio; 3 famílias de fonte carregadas (`document.fonts`).
**Se falhar:** erro de console (Média); requisição externa (Alta, D-10); armazenamento com dado financeiro (Alta);
`viewport` bloqueando zoom (Alta, WCAG 1.4.4).

---

### Área 1 — Início (`/inicio`)

### S2. Início com dados contra a API, campo a campo (25 min)

**Nav.:** Chromium. **Amb.:** A (conjunto base), data fixa. **Fonte:** CA-01, CA-25, UI-01, UI-02.
**Pré-condição:** conjunto base cadastrado. URL `http://127.0.0.1:4310/inicio?data=2026-09-01`.
**Passos:** (1) abrir; conferir `<h1>` "Início", número dominante, linha de apoio ("Você colocou R$ X e ficou para você R$
Y, já sem o imposto."), botões "Cadastrar investimento" e "Registrar depósito", "Para onde vai o seu dinheiro" com a barra,
a linha "valores de 01/09/2026", "Seus investimentos" com um cartão por investimento **com depósito**. (2) F14: tudo o que
a tela mostra bate com a API em texto formatado. (3) Contar os cartões contra `byAsset` (`curl` do consolidado): `QA-Sem
depósito` **não** aparece. (4) Conferir a ordem dos cartões contra a ordem de `byAsset`. (5) Comparar a olho com o artboard
`Main` (1280) e `CelularInicio` (390): hierarquia e espaçamento, aceitando as diferenças da tabela do fim da spec.
(6) Recarregar: mesma visão (UI-08).
**Observar:** R$ com U+00A0; centavos menores; datas `dd/mm/aaaa`; percentuais em pt-BR; nenhum campo `null`/`undefined`/
`NaN` como texto (UI-09); nenhuma conta visível no front (a soma de "Você colocou" + rendimento não precisa fechar na tela:
é dado da API).
**Se falhar:** valor diferente da API (Alta); formato fora do pt-BR (Média, CA-25); texto `null`/`NaN` (Alta, UI-09).

### S3. Rótulos pela data usada: hoje, passada, futura, e o relógio (25 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** Regras de tela (tabela "Data usada e rótulos"), D-07.
**Passos:** (1) sem `?data=`: ler a `referenceDate` da API; se for igual a "hoje em São Paulo", esperar "Se você resgatar
tudo hoje, recebe" e "valores de hoje, dd/mm/aaaa"; se a API devolver **outra** data (a data padrão pode ser o dia útil
seguinte), esperar o rótulo da data depois de hoje, **não** "hoje". Anotar qual caso apareceu. (2) `?data=` de **ontem** em
São Paulo: "Se você tivesse resgatado tudo em dd/mm/aaaa, teria recebido", e o `label` da barra "Composição do valor em
dd/mm/aaaa". (3) `?data=` de **hoje** explícito: "hoje". (4) `?data=` **amanhã**: "Em dd/mm/aaaa, se resgatar tudo, você
recebe". (5) **Relógio (F15):** com `setFixedTime` em `2026-12-04T01:30:00Z` (22:30 de 03/12 em São Paulo, já dia 04 em UTC),
abrir `?data=2026-12-03`: tem de ser "hoje"; `?data=2026-12-04` tem de ser "depois de hoje". Repetir em contexto com
`timezoneId: 'Asia/Tokyo'` e `locale: 'en-US'`: o "hoje" continua o de São Paulo. (6) Com o relógio em `2026-12-03T02:59:59Z`
e `03:00:00Z` (meia-noite de São Paulo no horário de Brasília, UTC-3) e `?data=2026-12-02`/`2026-12-03`: a virada.
(7) **Página aberta na virada:** com a página aberta em `?data=2026-12-03` às 23:59 de São Paulo, avançar o relógio
(`page.clock.fastForward`) para 00:01 do dia seguinte e disparar uma nova leitura (troca de data): os rótulos refletem o
novo "hoje"; sem recarregar, o rótulo antigo **pode** ficar velho até a próxima leitura: registrar como **Risco**.
**Observar:** o texto inteiro dos três casos na Início **e** no Detalhe (sem "tudo" no Detalhe); coluna "Recebe hoje" /
"Recebia em dd/mm/aaaa" / "Recebe em dd/mm/aaaa" na tabela; linha da data.
**Se falhar:** "hoje" com data que não é hoje (Alta, UI-09 e princípio de não afirmar o que não é); "hoje" calculado no fuso
do aparelho (Alta, D-07); rótulo sem a data (Média).

### S4. Cartões da lista de investimentos (20 min)

**Nav.:** Chromium. **Amb.:** A, `?data=2026-09-01`. **Fonte:** P8, UI-03, Regras de tela (vencido, formato de taxas).
**Passos:** (1) para cada tipo do conjunto base, a descrição: "CDB · 100% do CDI", "CDB · 12,5% ao ano", "Tesouro · inflação
+ 6% ao ano", "LCI · 90% do CDI · sem Imposto de Renda" e "LCA · 95% do CDI · sem Imposto de Renda". (2) "vence em
dd/mm/aaaa" nos ativos e "venceu em dd/mm/aaaa" em `QA-CDB vencido` e `QA-Tesouro vencido`; depois `?data=` igual ao
vencimento de `QA-CDB curto` (2026-08-20): "venceu" (anterior **ou igual**) e `?data=2026-08-19`: "vence". (3) À direita,
"recebe" e "ficou para você" visíveis; "+ R$ …" em verde (`--color-positive`); rendimento **zero** (data = data do depósito,
ex.: `?data=2025-02-03` com `QA-CDB 100% CDI`) mostra "+ R$ 0,00" ou o que a tela decidir, sem "NaN" nem "−". (4) Sinal de
menos U+2212 e espaço U+00A0 se algum rendimento for negativo (tentar uma data logo depois do depósito com IOF; se nenhum
dado produzir negativo, `NÃO EXECUTADO: não consegui produzir rendimento negativo na API` e a cobertura é do Vitest).
(5) **Área de clique:** clicar no cartão fora do nome (descrição, valor, margem) leva ao Detalhe; o único foco do cartão é o
nome (F3: 1 parada por cartão); `Enter` no nome leva a `/investimentos/:id?data=2026-09-01`. (6) Ctrl+clique e botão do meio
no cartão abrem em nova aba com o `?data=`. (7) Passar o mouse: cursor de link, nada pula.
**Observar:** nome acessível do link = só o nome (árvore); cada cartão tem um `<h3>` ou item de lista coerente; `<ul>` ou
lista de verdade.
**Se falhar:** descrição fora da UI-03 (Média); "vence" para título vencido (Alta, informa errado); duas paradas de Tab por
cartão (Média); nome acessível com a descrição inteira (Média, UX I3).

### S5. Barra de composição (20 min)

**Nav.:** Chromium. **Amb.:** A, `?data=2026-09-01` (carteira mista) e, para o caso "sem Imposto de Renda", o Detalhe de `QA-LCI 90% CDI`
(a Início só tem Imposto de Renda zero se a carteira da data tiver só LCI e LCA: usar um `?data=` em que só elas tenham depósito, se existir).
**Fonte:** P8, DESIGN §10.1, UI-01.
**Passos:** (1) segmentos "Você colocou", "Ficou para você", "Imposto de Renda", "IOF" na ordem da legenda; `total` =
`totalGrossAmount`. (2) Soma visual: a largura dos segmentos é **geometria** (D-07): não há como conferir a soma em texto;
conferir que a legenda traz o valor formatado da API em cada linha. (3) Segmento de valor zero (IOF zero, Imposto de Renda
zero na carteira só de LCI): a linha da legenda some ou aparece com "R$ 0,00"? Anotar. Segmento pequeníssimo (R$ 0,01 de IOF
contra R$ 1,2 milhão): visível como traço ou some? (4) `label` da barra "Composição do valor de hoje" ou "em dd/mm/aaaa".
(5) Animação de entrada: com movimento permitido, as barras crescem de zero; com reduzido, já no valor final (CA-26).
**Observar:** nome acessível curto e a lista de termos/definições com os valores; legenda com sinal "+" e "−" **e** rótulo
(a cor não é a única pista).
**Se falhar:** valor da legenda diferente da API (Alta); barra sem equivalente em texto (Alta, WCAG 1.1.1); segmento
negativo desenhado para trás ou fora da barra (Média).

### S6. Avisos de estimado e projetado (25 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** CA-03, UI-09, Regras de tela ("Estimado e projetado"), DESIGN §8.
**Passos:** (1) **projetado:** `?data=2027-03-03` (depois da última cotação). Esperado: "cerca de" no número dominante e no
"ficou para você" (**não** no "Você colocou"), aviso "Para 03/03/2027, supomos que o CDI e a inflação mais recentes se mantêm
até lá. É uma estimativa, não uma garantia.", rótulo "Em 03/03/2027, se resgatar tudo, você recebe". (2) **estimado:** sem
`?data=` (data padrão), com `QA-Tesouro IPCA+ 6%`: se algum item tem `isEstimated` na API (conferir em
`positions[].projection.isEstimated`), aviso "A inflação mais recente ainda não saiu. Usamos a última publicada para estimar
QA-Tesouro IPCA+ 6%." e "cerca de" **só** nos cartões desse investimento (`assetId`). (3) **dois estimados:** cadastrar um
segundo IPCA+ (`QA-IPCA segundo`) e ver os dois nomes ligados por "e"; **três**: "A, B e C" (vírgula e "e"). (4) Os dois
avisos juntos (data futura **e** IPCA estimado): os dois, em ordem estável. (5) Nenhum indicador verdadeiro: nenhum aviso e
nenhum "cerca de" em lugar nenhum (ex.: `?data=2026-09-01`). (6) Aviso é `rf-notice` de informação, **sem** `role="alert"`.
(7) Nome com HTML no aviso (investimento `QA-<img ...>` estimado): escapado.
**Observar:** `cerca de` nos três lugares certos e só neles; o texto do aviso exato; o anúncio (S32) ao trocar a data diz o
aviso depois de "Valores de dd/mm/aaaa".
**Se falhar:** "cerca de" ausente com indicador verdadeiro ou presente sem ele (Alta, UI-09); "cerca de" no "Você colocou"
(Média); aviso com o nome errado ou sem nome (Média); lista sem "e" (Baixa).

### S7. Tesouro antes e depois do vencimento na Início (15 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** CA-17, Regras de tela ("Tesouro antes do vencimento"), T-139.
**Passos:** (1) `?data=2026-09-01` com `QA-Tesouro IPCA+ 6%` (vence 2040): asterisco no cartão do Tesouro e **no número
dominante**, e a nota "* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor."
**uma única vez**, depois da lista. (2) Árvore de acessibilidade: o texto lido tem " (veja a nota)"; o "*" visual é
`aria-hidden`. (3) `?data=2040-05-15` ou depois (futuro distante: a API pode recusar; anotar): Tesouro **sem** asterisco.
(4) Carteira **só** com Tesouros vencidos (data depois dos vencimentos de todos os Tesouros, sem outro título: usar uma data
em que só ele exista): sem asterisco e sem nota. (5) Dois Tesouros antes do vencimento: nota **uma vez**, asterisco em cada
cartão. (6) CDB e LCI: nenhum asterisco.
**Se falhar:** nota repetida ou ausente (Média); asterisco no CDB ou no Tesouro vencido (Alta, informa errado); "(veja a
nota)" ausente (Média, WCAG 1.3.1).

### S8. Primeira visita: stack vazia (20 min)

**Nav.:** Chromium (e Firefox em S49). **Amb.:** A **vazia** (antes de qualquer cadastro). **Fonte:** CA-02, T-128, artboard `Vazio`.
**Passos:** (1) abrir `/inicio` sem `?data=`. Esperado: símbolo da marca, `<h1>` "Comece pelo seu primeiro investimento",
botão "Cadastrar investimento", **nenhum** valor em R$, nenhum total, nenhuma barra, **nenhum seletor de data**. (2) O botão leva
a `/investimentos/novo` (rota da W2, só `<h1>`). (3) Comparar com `Vazio` em 1280 e 390 (diferença registrada: uma frase e um
botão). (4) `?data=2026-09-01` com a carteira vazia: **não** é primeira visita: "Nenhum investimento seu tinha depósito até
01/09/2026." com o seletor e "Ver os valores mais recentes" (S9). (5) Estado da aba: `title` "Início — Rende". (6) Teclado: o
foco entra no convite; o `<h1>` recebe o foco ao chegar por navegação (S40). (7) Nome acessível do convite e landmarks (S42).
(8) Recarregar com `?data=` inválido (`?data=abc`): é retirado e vira primeira visita (sem data). (9) M2 ("Início" antes do
convite) **observado**, não reabrir.
**Se falhar:** convite com data escolhida (Alta, regra do CA-02); total ou seletor na primeira visita (Média); botão que não
leva à rota (Alta).

### S9. Vazio com data (15 min)

**Nav.:** Chromium. **Amb.:** A (com dados). **Fonte:** CA-02, T-129, decisão 9.
**Passos:** (1) `?data=2025-01-15` (antes de qualquer depósito do conjunto base): "Nenhum investimento seu tinha depósito até
15/01/2025.", com o seletor e "Ver os valores mais recentes". `h1` "Início". (2) `?data=1900-01-01`, `?data=0001-01-01`: o que a
API responde (400 ou vazio)? Cada um dos dois caminhos tem de ter tela decente. (3) "Ver os valores mais recentes": remove
`?data=`, o foco vai ao campo de data (o botão some). (4) Aplicar uma data com depósitos pelo seletor: sai do vazio sem recarregar
a página; o campo continua o **mesmo elemento** (F18). (5) Depois do vazio, Voltar/Avançar (S28).
**Se falhar:** convite de primeira visita aqui (Alta); seletor ausente (Alta, a pessoa fica sem saída); foco perdido no
"mais recentes" (Média, T-135).

### S10. Carregando, esqueleto e deslocamento de layout (20 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** UI-04, DESIGN §8 ("nada pula de lugar"), P8.
**Passos:** (1) F11 com atraso de 3 s; abrir `/inicio?data=2026-09-01`. Durante a espera: `<h1>` "Início" já presente, esqueleto
no formato da tela, `aria-busy="true"` na região dos valores, seletor já visível. (2) F19 (CLS) na carga de `/inicio` e de um
Detalhe, com e sem atraso; medir a soma. Meta: sem salto visível; registrar o número (a spec aceita um deslocamento abaixo de
0,1 só no caso de sete dígitos em até ~400 px, M1). (3) Atrasar só o **arquivo de fonte** da JetBrains Mono (`route` em
`**/*.woff2` com `continue()` atrasado): o número muda de largura quando a fonte chega e os botões, que estão abaixo, não
mudam de linha. (4) Estrangular com CPU 6x e 3G (F11 ou `emulate`): a tela fica usável, o esqueleto não pisca entre estados.
(5) Atraso de 1 s: o esqueleto aparece por 1 s e some sem "piscar" duas vezes (nada de esqueleto → conteúdo → esqueleto).
(6) Trocar a data com a tela já carregada (S29): **não** volta ao esqueleto, só `aria-busy` com os valores anteriores.
**Se falhar:** `<h1>` ausente durante o carregamento (Alta, R2); esqueleto de volta na troca de data (Média, Regras de
tela); CLS visível acima de 0,1 fora do caso aceito (Média).

### S11. Erro da Início: conexão e 400 da API (25 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** CA-05, UI-04, UI-05, D-06, DESIGN §7.2.
**Passos:** (1) **conexão:** F11 com `abort`; abrir `/inicio?data=2026-09-01`. Esperado depois das repetições (S33): aviso de erro
(`role="alert"`) "Não conseguimos carregar seus investimentos. Seus dados continuam salvos." e "Tentar de novo"; o seletor
**continua visível e o foco continua no campo** se estava nele. (2) "Tentar de novo" com o `abort` ainda ligado: novo aviso,
anunciado (F12); com `unroute`: os valores aparecem, o foco vai para o `<h1>` (T-137). (3) **400 real da API:** `?data=2099-12-31`
(fora do calendário) e `?data=2026-12-31` ou a primeira data sem cotação: a mensagem da API aparece como está (L-07
**OBSERVADO** se tiver GUID, chave e data ISO) e há **"Escolher outra data"** (UI-05), que leva o foco ao campo. Conferir que
**não** aparece JSON cru, "Bad Request", stack, "undefined" nem texto em inglês além do texto da própria API. (4) 400 com
**formato** que o ASP.NET trata antes do envelope (`?data=2026-02-30`): se a resposta não vier no envelope (ProblemDetails), o
que a tela mostra? Tem de ser a mensagem de conexão ou uma mensagem em português, **nunca** tela em branco. (5) Duplo clique
rápido em "Tentar de novo": uma única requisição a mais, não duas. (6) Erro depois de dados já na tela (troca de data com
`abort`): o aviso substitui os valores ou aparece junto? Anotar; os valores antigos **não** podem ficar sob um aviso que diz que
não carregou sem indicar isso. (7) `axe` no estado de erro (S47).
**Se falhar:** tela em branco ou `<h1>` ausente (Alta); mensagem técnica além da L-07 (Média); "Tentar de novo" sem efeito
(Alta); seletor sumindo no erro (Alta, a pessoa fica sem saída); foco perdido (Média).

### S12. Carteira grande: 40 investimentos e mais de 50 depósitos (25 min) — por último

**Nav.:** Chromium. **Amb.:** A com o conjunto grande. **Fonte:** RNF-05, RNF-01, UI-01.
**Passos:** (1) cadastrar o conjunto grande (2.2). (2) Início sem `?data=` e com `?data=2026-09-01`: medir da navegação até o
número dominante visível, cinco vezes, e a mediana (`performance.now()` no navegador, ou `list_network_requests` + captura):
RNF-05 pede menos de 2 s com a API local. (3) A lista com 41+ cartões: rolagem, nada cortado, `Tab` por todos os links (uma
parada por cartão), Fim/Home. (4) 360 e 1440 px: sem rolagem horizontal (F1). (5) Detalhe de `QA-50 depósitos`: a tabela com 50
linhas (e 50 cartões em 390 px): rolagem, ordem (mais antigo primeiro), `Tab`, tempo até o número. Sem quebra no cabeçalho da
tabela. (6) Memória: abrir e fechar o Detalhe 20 vezes (Início ↔ Detalhe): sem requisições duplicadas acumuladas, sem erro de
console. (7) `?data=` no meio dos depósitos (alguns depois da data): depósitos posteriores ficam fora (RN-14): a contagem "N
depósitos" e a tabela batem.
**Se falhar:** mediana acima de 2 s (Média; Alta só se acima de 5 s); rolagem horizontal (Alta); tabela com linhas fora de ordem
(Alta, CA-15); requisições acumuladas (Média).

### S13. Valores extremos e centavos (20 min)

**Nav.:** Chromium e Firefox. **Amb.:** A (`QA-Sete dígitos`, `QA-Dez dígitos`, e um depósito de R$ 0,01). **Fonte:** P1 (número
em `display`/`hero` sem rolagem), UI-01, CA-25.
**Passos:** (1) Início só com `QA-Sete dígitos` (usar `?data=` em que só ele e o depósito mínimo existam, ou ver na lista
completa): "R$ 1.234.567,89"; 1280, 390, 360 e 320; com fonte em 200% (S43): o número quebra **entre "R$" e o valor**, sem
rolagem horizontal. (2) `QA-Dez dígitos` (R$ 9.999.999.999,99 e acima do total): mesmos testes; se a API recusar o cadastro ou
o cálculo estourar (400/500), registrar como `OBSERVADO` e tentar 12 dígitos como borda **Baixa**. (3) Depósito de R$ 0,01:
"R$ 0,01", rendimento "+ R$ 0,00" (arredondamento), sem "NaN". (4) Valor zero sem investimento: não existe; carteira de total
zero (se a API permitir): "R$ 0,00" sem "cerca de". (5) Texto lido na árvore: o valor completo **uma vez** (não "R$" e
"1.234.567" soltos). (6) O número que sobe termina **exatamente** em "R$ 1.234.567,89" (F13), com 7 dígitos e com 10. (7) Taxa
com 6 casas (`rate: 12.345678`) e taxa alta (`250` do CDI): `compact` "até duas casas": "12,35% ao ano" e "250% do CDI". (8)
Detalhe com os mesmos extremos: `hero` e a tabela (a coluna "Rendeu" com valores enormes).
**Se falhar:** rolagem horizontal ou texto cortado (Alta em 360 a 1440); número final diferente da API (Alta); "NaN" ou "∞"
(Alta); taxa com mais de duas casas na tela (Baixa).

---

### Área 2 — Detalhe (`/investimentos/:id`)

### S14. Detalhe com dados, contra a API (25 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** CA-14 a CA-16, P9, artboard `Detalhe`, UI-01.
**Passos:** (1) pela Início, abrir `QA-CDB 100% CDI` com `?data=2026-09-01`. Esperado: "← Início" (leva o `?data=`); `<h1>` com o
nome; a linha "CDB · 100% do CDI · vence em 02/01/2035 · 2 depósitos"; botões "Editar" e "Registrar depósito"; seletor de data
e a linha "valores de 01/09/2026"; número `hero` "Se você resgatar hoje, recebe" (se a data for hoje) ou o rótulo da data;
barra de composição; cartão "No vencimento"; "Seus depósitos"; régua. (2) F14 com a projeção de hoje e a do vencimento
(`referenceDate = maturityDate`): tudo bate. (3) Comparar com o artboard `Detalhe` em 1280 e 390 (diferenças: ver tabela do fim
da spec). (4) Os botões "Editar" e "Registrar depósito" levam às rotas da W2 (só `<h1>`): o que aparece ali está ok. (5) "←
Início" volta à Início com o mesmo `?data=`. (6) Recarregar: a mesma visão.
**Se falhar:** valor diferente (Alta); "← Início" sem `?data=` (Média, UI-08); linha de descrição com dado ausente mostrado como
texto (Alta, UI-09).

### S15. Hoje contra o vencimento: antes, no dia, depois, vencido, erro só do vencimento (30 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** CA-14, RN-02, Regras de tela ("Vencido"), decisão 8, T-141 a T-145.
**Passos:** use `QA-CDB curto` (vence 2026-08-20) e `QA-CDB vencido` (vence 2026-06-01). (1) data **anterior** (`2026-08-10`): cartão
"No vencimento" com `<h2>`, rótulo "Se você esperar até o vencimento, recebe" **sem** "cerca de" no rótulo, valor e "em
20/08/2026"; **sem** "cerca de" no valor se nada é projetado/estimado (prefixado ou CDI com cotação). (2) data **um dia antes**
(`2026-08-19`): o cartão aparece. (3) data **igual** ao vencimento (`2026-08-20`): sem cartão; "Venceu em 20/08/2026. Os valores
acima são os do vencimento." (4) **depois** (`2026-09-01`): mesmo. (5) **Vencido** (`QA-CDB vencido`) com data padrão: "venceu em"
na linha, "Venceu em 01/06/2026. Os valores acima são os do vencimento."; os valores do número `hero` são os do vencimento
(comparar com a API: `referenceDate` da resposta é a **pedida**, os valores são os do vencimento, RN-02). (6) `QA-Tesouro IPCA+
6%` com data padrão: vencimento com `isEstimated`/`isProjected`? Se sim: "cerca de" e "Supomos que o CDI e a inflação mais
recentes se mantêm até o vencimento. É uma estimativa, não uma garantia." (7) **Erro só do vencimento:** F11 com `abort` apenas
na chamada cujo `referenceDate` é o `maturityDate` (`route` com teste da URL, só `abort`): o cartão mostra a mensagem e "Tentar
de novo" **próprio**; o resto (número `hero`, barra, tabela, régua) **continua**. "Tentar de novo" do cartão não recarrega a
tela inteira; com `unroute`, o cartão recupera. (8) 400 real **só** no vencimento: `QA-CDB` com vencimento além do calendário
(2035 está dentro; se cadastrar um com vencimento em 2051, a API recusa a projeção): mensagem da API no cartão (L-07
**OBSERVADO**) e o resto de pé.
**Se falhar:** cartão do vencimento com data igual ou posterior (Alta, informa errado); as duas mensagens juntas ou nenhuma
(Alta); erro do vencimento derrubando a tela (Alta, T-144); "cerca de" sem indicador (Alta, UI-09).

### S16. Seus depósitos: a tabela (30 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** CA-15, CA-16, RN-16, RN-17, P9, T-146 a T-150, T-157.
**Passos:** (1) `QA-CDB 100% CDI` `?data=2026-09-01`: dois depósitos, **do mais antigo para o mais recente**, com "Depósito: R$ 1.000,00
em 03/02/2025", Imposto de Renda `taxRate` em `compact` ("15%" ou "17,5%", nunca "17,50%"), "Rendeu" com "+ R$ ..." e "− R$ ... de
Imposto de Renda", e a coluna do valor final "Recebe hoje"/"Recebia em dd/mm/aaaa"/"Recebe em dd/mm/aaaa". (2) O depósito de
2026-08-03 a 29 dias da data: linha "− R$ ... de IOF (X% do rendimento)" **e** dica "o IOF deixa de ser cobrado em dd/mm/aaaa"
(só com `iofFreeDate`). (3) `QA-CDB curto` (data `2026-08-10`): IOF cobrado e **sem a dica** (`iofFreeDate` nulo). (4) `iofAmount`
zero (depósito com mais de 30 dias): nenhuma linha nem dica de IOF. (5) `QA-LCI 90% CDI`: "sem Imposto de Renda"; sem linha de IR
e **sem dica de IOF** ("Sem dica para LCI"). (6) "o imposto cai para 17,5% em dd/mm/aaaa" só quando `nextTaxRate` e
`nextTaxRateDate` vêm preenchidos; nulo, nenhum texto de próxima faixa. Conferir com a API (`curl` da projeção) **depósito por
depósito** qual é o caso. (7) **Empate** de `applicationDate`: dois depósitos na mesma data (cadastrar 2 em `2025-02-03`):
desempate estável pelo `positionId`; recarregar 3 vezes e a ordem **não muda**. (8) 1 depósito: "1 depósito" (singular);
nenhum: a parte "· N depósitos" some da linha de descrição. (9) "cerca de" nas linhas dos depósitos estimados ou projetados
(Rendeu, Imposto de Renda, IOF, valor final), nunca no valor depositado. (10) `QA-Sete dígitos`: a coluna "Depósito" e a "Rendeu"
com números grandes não quebram a tabela. (11) Cabeçalhos `columnheader`, `<caption>` "Seus depósitos" (visível ou só para
leitor), números alinhados à direita em 1280.
**Se falhar:** ordem errada (Alta, CA-15); dica de IOF sem `iofFreeDate` ou ausente com ele (Alta, UI-09); alíquota "17,50%"
(Baixa, T-121); "cerca de" no valor depositado (Média); empate instável (Média).

### S17. Régua de IR: as quatro faixas e a leitura (20 min)

**Nav.:** Chromium. **Amb.:** A (`QA-CDB régua`, depósito 2024-06-03). **Fonte:** RN-03, P7, T-115 a T-117, T-154.
**Passos:** (1) as datas, em dias corridos desde 2024-06-03: `2024-09-11` (100 dias, 22,5%), `2024-12-02` (182 dias, 20%),
`2025-05-30` (361 dias, 17,5%), `2026-05-26` (722 dias, 15%). Em cada uma, a faixa certa recebe o acento e "você está aqui", as
anteriores "já passou", as seguintes "ainda vai chegar" (**só para leitor**, ver S42); a cor não é a única pista. (2) Faixas
por escrito: "até 180 dias", "de 181 a 360 dias", "de 361 a 720 dias", "depois de 720 dias". Subtítulo "quanto mais tempo, menos
imposto". (3) Fins de semana e limites (a API pode aceitar ou não): `2024-11-30` (sábado, 180 dias: 22,5%) e `2024-12-01`
(domingo, 181 dias: 20%); `2026-05-24` (720) e `2026-05-25` (721). Se a API recusar sábado e domingo, anotar. (4) `<h2>` da
régua: "Em dd/mm/aaaa o imposto do seu primeiro depósito cai para X%" com `nextTaxRate`; "O imposto do seu primeiro depósito" sem.
(5) **Sem régua** com `taxRate` zero (LCI, LCA). (6) O depósito **mais antigo** manda (com 2 depósitos, régua do primeiro, empate
pelo `positionId`). (7) Depósito com alíquota **fora** da tabela (impossível pela API; só observar): nenhuma faixa marcada. (8)
`<ol>` com 4 itens (árvore); `forced-colors` (S46): sem cor, ainda dá para achar a faixa pelo texto.
**Se falhar:** faixa errada marcada (Alta, informa o imposto errado); "você está aqui" em duas faixas (Alta); régua com
`taxRate` zero (Média); faixa só pela cor (Média, 1.4.1).

### S18. Tesouro no Detalhe: asterisco, nota e "(veja a nota)" (15 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** CA-17, T-151, T-152.
**Passos:** (1) `QA-Tesouro IPCA+ 6%` `?data=2026-09-01`: asterisco no número `hero`, a nota logo depois (na ordem de leitura), " (veja
a nota)" na árvore; **no vencimento** (cartão) também tem asterisco? O que a spec pede é só "o valor de hoje": anotar o que há.
(2) `QA-Tesouro vencido`: sem asterisco e sem nota. (3) `QA-CDB`: nenhum. (4) Data igual ao vencimento do Tesouro: sem asterisco. (5)
Árvore: a nota tem papel de parágrafo, não é `alert`.
**Se falhar:** asterisco sem a nota ou nota sem asterisco (Média); asterisco em Tesouro vencido (Alta, informa errado).

### S19. Estimado e projetado no Detalhe (20 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** Regras de tela, UI-09, T-142, T-153.
**Passos:** (1) `QA-Tesouro IPCA+ 6%` com data padrão: se `isEstimated` na API, "cerca de" no `hero` e no "ficou para você" e aviso
"A inflação mais recente ainda não saiu. Usamos a última publicada para estimar QA-Tesouro IPCA+ 6%." (nome do **próprio**
investimento). (2) Data futura (`?data=2027-03-03`) em um CDI: "cerca de" no `hero`, aviso "Para 03/03/2027, supomos ..."; o cartão
do vencimento tem seu **próprio** aviso ("Supomos ... até o vencimento ..."), **sem a data**. Os dois avisos, quando os dois valem.
(3) CDB **prefixado** com data futura: valor prefixado **não** é projetado: sem "cerca de" no cartão do vencimento, com
"cerca de" no hero só se a API marcar. (4) Os dois indicadores falsos: nenhum aviso e nenhum "cerca de". (5) Anúncio (S32): o
aviso entra na fala depois de "Valores de dd/mm/aaaa".
**Se falhar:** "cerca de" ou aviso sem indicador (Alta, UI-09); aviso do vencimento com a data de hoje (Média); nome errado
(Média).

### S20. Sem depósito: na data e para sempre (15 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** P9, T-157, decisão 9.
**Passos:** (1) `QA-Sem depósito` sem `?data=`: "Nenhum depósito ainda" e o botão "Registrar depósito"; sem totais, barra, cartão
do vencimento nem régua; o `<h1>` é o nome; o seletor de data **aparece** (no Detalhe aparece sempre?): anotar. (2) `QA-CDB` com
`?data=2025-01-15` (antes do primeiro depósito): "Nenhum depósito deste investimento até 15/01/2025.", com o seletor, **sem**
totais. (3) A mesma tela com a data exata do primeiro depósito (`2025-02-03`): 1 depósito (singular), rendimento zero. (4) O botão
"Registrar depósito" leva à rota da W2. (5) Em 390: a tela não parece quebrada. (6) `axe` (S47).
**Se falhar:** totais zerados ou "R$ NaN" (Alta); "Nenhum depósito ainda" com `?data=` (Média, texto errado para o caso).

### S21. 404, id inexistente e id malformado (25 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** P9, T-156, D-06, UI-04.
**Passos:** abrir cada URL (recarga fria) e anotar `<h1>`, `title`, mensagem, console e rede.

| URL | Esperado |
|---|---|
| `/investimentos/00000000-0000-0000-0000-000000000000` (GUID válido que não existe) | `<h1>` "Investimento não encontrado", "Não encontramos este investimento.", link para a Início; `title` "Investimento não encontrado — Rende" |
| `/investimentos/abc`, `/investimentos/0`, `/investimentos/-1`, `/investimentos/%20` (não é GUID) | a API pode responder 400 ou 404: **a pessoa deve ver "não encontrado"**, não "Não conseguimos carregar" com "Tentar de novo" infinito (anotar qual) |
| `/investimentos/<500 caracteres>` | sem estourar a página nem a URL na tela |
| `/investimentos/%E0%A4%A` (percent-encoding inválido), `/investimentos/..%2F..%2Fetc`, `/investimentos/%00` | nenhuma exceção; shell de pé; sem rota fora da API chamada |
| `/investimentos/<GUID real>/` (barra final), `/investimentos/<GUID real>?data=2026-09-01&x=1` | abre normal |
| `/investimentos/<GUID real em maiúsculas>` | a API aceita ou não; tela decente nos dois |
| `/investimentos/<GUID do Detalhe>/editar` | rota da W2 (só `<h1>`), sem chamada à API |

Também: (a) o link "Ir para a Início" do 404 leva a `/inicio` (com `?data=` se havia). (b) 404 com `?data=2026-09-01`. (c) Em 404 o
seletor **não** aparece. (d) `axe` e foco no `<h1>` (S40). (e) Nenhum erro de console em 404 além do `404` de rede esperado da
chamada à API (anotar se vem **repetido** pelo retry: 404 **não** deve ser repetido, T-94).
**Se falhar:** 404 com "Tentar de novo" (Média, estado errado); exceção ou tela em branco (Alta); 404 repetido pelo retry (Média);
id malformado chamando a API com o texto cru **e** mostrando erro técnico (Média).

### S22. Título da aba (10 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** P9 ("Título da aba"), D-09.
**Passos:** (1) abrir o Detalhe por recarga fria com atraso de 3 s: o título passa por "Investimento — Rende" e vira
"QA-CDB 100% CDI — Rende" quando o nome chega; no 404, "Investimento não encontrado — Rende". (2) Trocar a data várias vezes: o
título **não** volta a "Investimento — Rende" (o `TitleStrategy` não repõe). (3) Voltar/Avançar entre Início e Detalhe: o
título acompanha. (4) Nome de 120 caracteres e nome com HTML no título: texto, não marcação. (5) Erro de leitura do Detalhe: o
título é "Investimento — Rende". (6) Início: "Início — Rende" fixo, inclusive na primeira visita.
**Se falhar:** título preso no da página anterior (Média); título com HTML interpretado (Alta, segurança).

### S23. Nomes longos e hostis (25 min)

**Nav.:** Chromium e Firefox. **Amb.:** A (nomes especiais da 2.2). **Fonte:** UI-09, bom senso, WCAG 1.4.10.
**Passos:** para cada nome (120 caracteres com espaços; 120 `x` sem espaço; o nome com HTML, `{{1+1}}`, emoji e hebraico):
(1) cartão da Início, em 1280, 390, 360, 320; (2) `<h1>` do Detalhe e a linha de descrição; (3) o aviso de estimado
(`rf-notice`) que cita o nome; (4) título da aba; (5) nome acessível do link (árvore). Observar: o nome **quebra dentro da caixa**,
sem rolagem horizontal (F1) e sem sair do cartão; o nome com HTML aparece **como texto** (nenhum `<img>` no DOM; nenhum
`alert`); `{{1+1}}` literal; o hebraico não embaralha a ordem dos valores vizinhos (direção do texto isolada); emoji sem
quebrar a linha de base. Em 200% (S43) o mesmo.
**Se falhar:** HTML interpretado ou script executado (Alta); rolagem horizontal (Alta, 360 a 1440); texto cortado sem
alternativa (Média); nome sem quebra que empurra o botão para fora (Média).

### S24. A tabela de depósitos como cartões no celular (20 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** P7, DESIGN §10.2, T-124, T-125.
**Passos:** (1) Detalhe de `QA-CDB 100% CDI` em 640, 641, 390, 360 e 320 (e 200%): em 640 e abaixo, cada linha é um **cartão**
com o rótulo visível de cada campo ("Depósito", "Imposto de Renda", "Rendeu", e a coluna do valor final); em 641 e acima, tabela.
(2) Árvore: `table`, `row`, `cell`, `columnheader` explícitos; o rótulo visual (CSS `content`) **não** é lido junto com o
cabeçalho (nome acessível da célula sem o rótulo repetido). (3) Com a fonte grande (menos de 17em de largura útil) o rótulo vai
para cima do valor. (4) Valor, data e asterisco não se partem no meio. (5) Tabela de 1280 com 6 colunas? (3 colunas hoje): sem
rolagem horizontal da página; a tabela é `<table>` nativa (selecionar, copiar). (6) `Tab`: o foco **não** passa por células sem
interação; nenhum `tabindex` perdido. (7) Cada depósito com IOF e dica: o cartão não corta o texto longo "o IOF deixa de ser
cobrado em ...".
**Se falhar:** rolagem horizontal (Alta); rótulo lido duas vezes (Média); papéis ausentes no cartão (Alta, WCAG 1.3.1); campo
sem rótulo no cartão (Média).

---

### Área 3 — A data de referência na URL e o seletor

### S25. O seletor de data só pelo teclado e nas bordas (30 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** Regras de tela ("Seletor de data"), CA-04, T-119, T-120, T-134, WCAG 2.1.1.
**Passos:** na Início e no Detalhe. (1) `Tab` até o campo "Ver os valores em outra data" e ao botão "Ver valores": ordem e anel
visíveis. (2) **Digitar** `03`, `09`, `2026` nos segmentos do `<input type="date">`: **nenhuma** navegação a cada segmento
(nada de `?data=` até o botão ou o `Enter`; o Chromium dispara `change` a cada ano parcial: observar a **barra de endereço**).
(3) `Enter` no campo aplica; `Enter` com o foco no botão aplica uma vez; `Espaço` no botão aplica. (4) **Mesma data** da atual:
não navega (sem entrada nova no histórico: contar com `history.length`). (5) **Campo vazio** + "Ver valores": o que acontece?
(nada, ou remove `?data=`?) Anotar; não pode dar erro nem navegação para `?data=`. (6) Data incompleta (só dia e mês) + Enter:
nada ou aviso do navegador; sem `?data=undefined` nem `?data=--`. (7) Ano com 6 dígitos (`275760`), `0001`, `9999`: não quebra
(S27). (8) Datas que o campo permite e a API não: a mensagem aparece (S11). (9) `Alt+Seta para baixo` abre o calendário; escolher
um dia **não** aplica sozinho (só o botão), ou aplica? Anotar o que ocorre no Chromium e no Firefox; a spec manda aplicar só
por botão ou Enter. (10) `Shift+Tab` e `Esc`: sem armadilha. (11) Digitar uma data, **não aplicar**, e navegar com o teclado para
outro lugar e voltar: o valor digitado fica ou volta ao da URL? (12) Em 390 e em 320: campo e botão cabem; o botão não quebra;
alvos de 44 px (F3). (13) Rótulo e nome acessível ("Ver os valores em outra data"); `required`/`min`/`max` do campo (o campo
tem limites? anotar).
**Se falhar:** navega a cada tecla (Alta, Regras de tela); duas navegações por um `Enter` (Média); `?data=` malformado gerado pelo
campo (Alta); sem anel (Alta, 2.4.7); campo cortado em 320 (Baixa).

### S26. Datas inválidas e impossíveis na URL (35 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** P5 (`parseReferenceDate`), T-106, T-107, D-07, UI-04.
**Passos:** abrir cada URL **por recarga fria** na Início **e** no Detalhe (um GUID real), e anotar: `?data=` que **sobra ou é
retirado** da URL (`replaceUrl`, sem entrada de histórico), a chamada feita à API (com ou sem `referenceDate`), o que a tela
mostra, o valor do campo de data, o `<h1>`, o console, e se **Voltar** leva a um estado inválido.

| # | `?data=` | Espera (regra) |
|---|---|---|
| 1 | `abc` | formato inválido: tratado como ausente, retirado da URL; tela como "sem data" |
| 2 | (vazio) `?data=` | ausente: retirado ou ignorado |
| 3 | `?data` (sem `=`) | ausente |
| 4 | `30-10-2026` | formato inválido: retirado |
| 5 | `2026-10-3` e `2026-1-30` | formato inválido: retirado |
| 6 | `20261030` | formato inválido: retirado |
| 7 | `2026-10-30T00:00:00` e `2026-10-30%20` e ` 2026-10-30` | formato inválido: retirado |
| 8 | `2026-02-30` | **formato ok, data impossível:** vai à API; esperado 400 com mensagem, **não** tela em branco |
| 9 | `2026-02-29` (2026 não é bissexto) e `2027-02-29` | idem |
| 10 | `2028-02-29` (bissexto) | válida |
| 11 | `2026-13-01`, `2026-00-10`, `2026-10-00`, `2026-10-32` | formato ok, data impossível: 400 |
| 12 | `0000-00-00`, `0001-01-01` | impossível ou antes de tudo: 400 ou "vazio com data" |
| 13 | `1900-01-01` | ano muito antigo: "vazio com data" (nenhum depósito até lá) ou 400 |
| 14 | `9999-12-31`, `2099-12-31`, `2051-01-01` | futuro distante: 400 (fora do calendário); tela decente, "Escolher outra data" |
| 15 | `2026-12-04` (amanhã) e `2027-03-03` (futuro próximo) | projetado: aviso e "cerca de" (S6) |
| 16 | `2026-10-30&data=2026-10-31` (duas vezes) | o Angular entrega **array**: não pode quebrar; tratar como inválido ou usar o primeiro; nunca exceção |
| 17 | `data[]=2026-10-30` e `data[x]=1` | idem |
| 18 | `٢٠٢٦-١٠-٣٠` (dígitos arábico-índicos) e `２０２６-１０-３０` (largura total) | formato inválido (`\d` só ASCII no JS): retirado |
| 19 | `2026-10-30%0A` (quebra de linha no fim) | formato inválido: retirado |
| 20 | `<script>alert(1)</script>` e `%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E` | formato inválido: retirado; **nenhum** HTML ou script executado; nada refletido na tela |
| 21 | `2026-10-30` mais `&outro=1&x=%` | o resto da query é preservado ou descartado de forma estável; `%` solto sem exceção |
| 22 | 300 caracteres | formato inválido: retirado; sem estourar |
| 23 | `?DATA=2026-09-01` e `?Data=...` | outro nome de parâmetro: ignorado (a API pedida **sem** data) |
| 24 | `?data=2026-09-01#conteudo` e `#abc` | a âncora não quebra nada |
| 25 | data **do passado** válida sem cotação (um fim de semana de Natal, `2026-12-25`; domingo `2026-09-06`) | a API responde (dia útil anterior?) ou 400: tela decente, com a data **que a API devolveu** na linha da data |

**Observar também:** o **valor do campo de data** quando a URL tem uma data impossível (`2026-02-30`): o `<input type="date">`
não aceita e fica **vazio**; a linha da data ("valores de ...") mostra a data pedida, a da API ou nada? Nenhuma delas pode
mostrar "30/02/2026" **como valores** se a API recusou. Depois de um 400, o botão "Ver os valores mais recentes" aparece (há
`?data=` na URL).
**Se falhar:** exceção ou tela em branco (Alta); script executado (Alta); data inválida de formato mantida na URL e enviada à API
(Média, T-106); entrada de histórico para o valor inválido (Baixa, `replaceUrl`); array quebrando a página (Alta).

### S27. Datas de limite do calendário e da carteira (25 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** RN-02, RN-08, RN-12, RN-14, Regras de tela.
**Passos:** na Início e no Detalhe de `QA-CDB 100% CDI` e `QA-CDB curto`, conferindo a **data devolvida pela API**, o rótulo, os
avisos, a presença do cartão do vencimento, e os depósitos listados: (1) data do depósito (`2025-02-03`) e **um dia antes**
(`2025-02-02`): entra ou sai o depósito. (2) data do vencimento e um dia antes/depois (S15). (3) data **da última cotação de CDI** e
um dia **depois** (a fronteira entre "dado" e "projetado"): o aviso de projetado aparece **exatamente** quando a API marca
`isProjected`. (4) Sábado, domingo e feriado nacional (`2026-11-15` domingo, `2026-11-20`, `2026-12-25`): o que a API devolve e
se a tela mostra a data que **ela** usou. (5) `2026-12-31`, `2027-01-01`, `2028-02-29`. (6) **Hoje** (SP) e **amanhã**. (7) `2050-12-31` e
`2051-01-01` (limite da cobertura do calendário até 2050: a API recusa depois). (8) Data **depois do vencimento** de **todos** os
investimentos da carteira: o que a Início mostra (valores no vencimento, "venceu em" em todos). (9) Data **anterior ao primeiro
depósito de toda a carteira**: "vazio com data" (S9). Em todas: console limpo e uma mensagem **em português**.
**Se falhar:** aviso de projetado numa data com cotação ou o contrário (Alta, UI-09); depósito posterior à data incluído (Alta,
RN-14); data mostrada diferente da que a API usou (Alta).

### S28. Voltar, Avançar e recarregar com a data na URL (30 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** Regras de tela (`replaceUrl: false`), UI-08, T-134, J-02.
**Passos:** (1) Início sem data → aplicar `2026-09-01` → `2026-03-02` → `2025-01-15` (vazio com data) → "Ver os valores mais
recentes". **Voltar** 4 vezes e **Avançar** 4 vezes: a cada passo, a URL, o **campo de data** (mostra a data da URL), a linha da
data, os valores e o `title` batem; o `<h1>` correto. (2) Mesma sequência no Detalhe, e **entre** Início e Detalhe (Início com
`?data=` → cartão → Detalhe → mudar a data → Voltar → Voltar). (3) **Recarregar** em cada ponto: mesma visão, sem entrada duplicada
no histórico. (4) **Voltar durante a carga** (atraso de 3 s na segunda data, Voltar antes de chegar): a resposta atrasada
**não** sobrescreve a tela (T-100). (5) Voltar a um `?data=` que hoje daria erro de rede: aviso e "Tentar de novo". (6) O foco
**não** se move em Voltar/Avançar que só muda a query (T-84); em Voltar que muda de rota, vai ao `<h1>` (S40). (7) Colar a URL com
`?data=` em **outra aba**: mesma visão. (8) Clicar "Ver valores" com a data atual cinco vezes: nenhuma entrada nova. (9) O campo de
data com um valor digitado e **não aplicado**, depois Voltar: o campo mostra o da URL (ou o digitado, mas isso tem de ser
decidido): anotar. (10) `history.length` e `history.state` não crescem sem motivo.
**Se falhar:** campo ou valores fora de sincronia com a URL (Alta); Voltar que repete o estado (Baixa); Voltar que perde a data
(Média, UI-08); resposta antiga na tela (Alta).

### S29. Troca rápida de data e resposta fora de ordem (25 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** P5 (`switchMap`), Regras de tela, T-100, T-134.
**Passos:** (1) trocar a data 10 vezes seguidas, o mais rápido possível, pelo teclado (digitar, `Enter`, repetir) e pelo mouse.
Ao final, os valores são os da **última** data, e a URL, o campo, a linha da data e os valores batem entre si. (2) **Resposta fora de
ordem com atraso real:** F11 atrasando a **primeira** chamada em 4 s e a segunda em 200 ms (só `continue()`): trocar de A para B
rápido; a tela termina em **B** e **nunca** mostra A depois. Repetir invertendo. (3) Durante a espera, os valores **anteriores
ficam**, com `aria-busy="true"` na região dos valores; **não** volta o esqueleto. (4) F18: o campo de data é o **mesmo elemento**
(identidade) depois das trocas e no erro; o foco **não sai** do campo. (5) Trocar de data enquanto o número ainda sobe: ele recomeça
do zero ou do valor atual e **termina no valor da API** da última data (S45). (6) Trocar de data e navegar para outra rota antes da
resposta: nenhuma atualização depois de sair, nenhum erro no console. (7) Trocar a data na Início, abrir o Detalhe com o `?data=`
e voltar: a Início pede de novo (ou usa o que tem) sem exibir a data errada. (8) Uma só mensagem de anúncio ao final (S32).
**Se falhar:** valor de data antiga na tela (Alta); campo recriado ou foco perdido (Média, T-134); esqueleto na troca (Média);
erro de console depois de sair da página (Média).

### S30. "Ver os valores mais recentes" (10 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** Regras de tela, T-135.
**Passos:** (1) só aparece com `?data=` na URL (não na primeira visita, não sem data). (2) Clique e `Enter`: remove `?data=`, o foco vai
ao campo de data (o botão some, o foco **não** vai ao `body`), e os valores voltam à data padrão. (3) Anúncio "Valores de
dd/mm/aaaa". (4) No Detalhe, o mesmo. (5) Com `?data=` inválido (retirado pela página), o botão **não** aparece. (6) Com `?data=`
em 400, o botão está lá (a pessoa tem saída).
**Se falhar:** botão visível sem `?data=` (Baixa); foco perdido (Média, WCAG 2.4.3); sem saída em 400 (Alta).

### S31. A data acompanha a navegação (UI-08) (15 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** UI-08, P8, T-138, T-155.
**Passos:** com `?data=2026-09-01`: (1) as abas Início e Meus investimentos e a **marca** levam o `?data=`; Depósitos e CDI e inflação
**não**. (2) Os cartões da Início e o "← Início" do Detalhe levam o `?data=`. (3) `/investimentos?data=2026-09-01` (rota da W2 sem
dados): nenhuma exceção. (4) Do Detalhe, "Registrar depósito" e "Editar" (rotas da W2): `?data=` aí? (a spec não pede; anotar).
(5) Em `/depositos` e `/cdi-e-inflacao` com `?data=` na URL: a barra não propaga para os outros itens ao voltar. (6) Hover/foco
nas abas mostram a URL com `?data=` (barra de status). (7) Em 390 (barra inferior): o mesmo.
**Se falhar:** data perdida em Início ou Investimentos (Média, UI-08); data propagada para Depósitos ou CDI (Baixa).

### S32. Anúncios para leitor de tela: troca de data e erro, e o silêncio na troca de rota (20 min)

**Nav.:** Chromium (e NVDA se houver). **Amb.:** A. **Fonte:** Regras de tela ("Troca de data em tela já carregada"), D-11, R2.
**Passos:** com o F12 instalado: (1) aplicar uma data: **uma** fala polite "Valores de dd/mm/aaaa", seguida do aviso de estimado ou
projetado, se houver. (2) "Tentar de novo" com sucesso: o mesmo; com erro: `role="alert"` do aviso novo. (3) Troca de rota
(Início → Detalhe): **nenhuma** fala do anúncio de página (a R2 só move o foco). (4) Carga inicial: nenhuma fala "Valores de ...".
(5) Troca de data **rápida** (S29): uma fala só ao final, não dez. (6) Voltar/Avançar com a data: sem fala extra ou a mesma
fala? Anotar. (7) O número que sobe: **nenhum** quadro intermediário é anunciado (o texto lido tem só o valor final, F13).
(8) Duas falas idênticas seguidas (mesma data aplicada duas vezes com `?data=` diferente e depois igual): a segunda **não** pode
ser engolida (o `LiveAnnouncer` ignora texto repetido?). Anotar.
**Se falhar:** troca de data sem retorno ao leitor de tela (Média, UX I7); contagem do número sendo lida (Alta, D-11); dez falas
(Média).

---

### Área 4 — Rede, retry, timeout, abas e a API do Matheus

### S33. Retry: quando repete e quando não (30 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** P4, T-92 a T-97.
**Passos:** F11 com registro de instantes. Abrir `/inicio?data=2026-09-01`. (1) `abort` **1 vez** e depois `continue`: 2 chamadas, a segunda
**≈ 500 ms** depois; os valores aparecem **sem** erro visível. (2) `abort` 2 vezes: 3 chamadas, intervalos ≈ 500 ms e ≈ 1,5 s; os
valores aparecem. (3) `abort` 3 vezes: **3** chamadas, erro final com a mensagem de conexão e "Tentar de novo"; tempo total ≈ 2 s.
(4) **502 de verdade:** `docker compose -f e2e/compose.yml -p rende-qa stop api`; recarregar a Início: o servidor do app devolve
502 (texto puro); 3 chamadas e a mensagem de conexão (o corpo "Não foi possível falar com a API em http://127.0.0.1:18080" **não**
pode aparecer na tela). `... start api`. (5) 400 (data `2099-12-31`) e **404** (GUID inexistente): **1** chamada, sem repetição.
(6) **Escrita:** não há tela de escrita na W3; `NÃO EXECUTADO` para POST (coberto por T-95). (7) O retry no **Detalhe**: as três chamadas
(`asset`, `today`, `maturity`) repetem **cada uma** e o erro do vencimento fica no cartão (S15). (8) Falha **no meio** de uma
repetição de outra chamada (a do `asset` ok e a da projeção abortando): o Detalhe mostra o erro com "Tentar de novo" que recarrega os
dois (T-145). (9) `abort` com outros tipos (`'timedout'`, `'connectionreset'`, `'internetdisconnected'`): o mesmo tratamento.
**Observar:** intervalos medidos (a tolerância é de ±150 ms); nenhuma chamada duplicada a mais; o esqueleto durante as repetições;
nenhum erro de console além do de rede esperado do navegador.
**Se falhar:** repete 4xx ou 500 (Média, T-94); não repete falha de rede (Média, T-92); mais de 3 chamadas (Média); corpo do 502 na
tela (Média, mensagem técnica).

### S34. Timeout de 15 s para a chamada inteira (25 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** P4 (decisão de 01/12/2026, rodada 3), T-96.
**Passos:** (1) atraso de **16 s** (`continue()` depois de 16 s): aos **15 s** aparece a mensagem de conexão e "Tentar de novo"; sem
repetição (1 chamada só). (2) atraso de **14 s**: os valores chegam e **nenhum** erro aparece. (3) **O prazo vale para a chamada
inteira, repetições incluídas:** `abort` depois de 8 s de espera, duas vezes (8 s + 500 ms + 8 s): ao completar 15 s, **timeout** e
**sem** terceira chamada (o total não soma 15 s a cada tentativa). (4) Durante os 15 s: o que a pessoa vê? **Esqueleto** sem
mensagem por 15 s: anotar como **Risco** (a spec aceita 15 s; recomendar um aviso de "está demorando" é decisão do Matheus).
(5) "Tentar de novo" depois do timeout com a rede boa: volta. (6) Aba **em segundo plano** durante os 15 s: o timeout ainda dispara
(os temporizadores de aba escondida são limitados a 1 Hz): a mensagem aparece quando voltar. (7) Trocar de data **durante** os 15 s:
a nova chamada cancela a antiga (`switchMap`) e o timeout **recomeça** para a nova; a antiga **não** produz erro depois (S29).
**Se falhar:** sem timeout (esqueleto infinito) (Alta); timeout que soma por tentativa (Média, contradiz a spec); erro tardio de
chamada cancelada (Média).

### S35. Rede lenta e CPU lenta (20 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** RNF-05, DESIGN §8.
**Passos:** (1) `emulate` com 3G lenta (`networkConditions`), CPU 6x e 4x: Início e Detalhe com dados e com a carteira grande se já
cadastrada (senão, depois do S12). (2) Esqueleto, `aria-busy`, nenhuma tela em branco; as fontes locais carregam; o bundle inicial
(RNF-01, 250 KB) em tempo razoável: medir o tempo até o `<h1>` e até o número. (3) Com CPU 6x, o número que sobe termina em **valor
exato** (F13) e não "gagueja" a ponto de mostrar valor errado ao final. (4) Lighthouse de desempenho e de acessibilidade na Início
(`lighthouse_audit`): registrar as notas; acessibilidade abaixo de 100 precisa de justificativa (`CLAUDE.md`).
**Se falhar:** tela branca (Alta); número final errado em CPU lenta (Alta); acessibilidade abaixo de 100 sem justificativa (Média).

### S36. A API cai e volta no meio do uso (25 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** CA-05, UI-04, D-06, "API desligada no meio do uso" da spec.
**Passos:** (1) Início carregada; `stop api`; trocar a data: após as repetições, aviso de conexão e "Tentar de novo"; **os dados
antigos** ficam sob o aviso ou saem? Anotar (S11.6). (2) "Tentar de novo" com a API ainda fora: novo aviso, **sem** perder o foco
nem a página. (3) `start api` (esperar `Healthy`); "Tentar de novo": os valores voltam. (4) **Detalhe** com a API caindo entre as
chamadas: o `asset` chegou e `today` falha: aviso com "Tentar de novo" que recarrega os dois. (5) `context.setOffline(true)` (status
0), voltar `false`, "Tentar de novo". (6) Voltar do navegador com a API fora: a página anterior tem o que? (7) A API volta **durante**
as repetições (começa `stop`, `start` em 1 s): a segunda ou terceira tentativa tem sucesso e **nenhum erro** aparece. (8) Mensagem de
erro em português, "sem código e sem 'erro:'" (DESIGN §7.2) em todos os casos. (9) `axe` no aviso.
**Se falhar:** tela em branco ou travada (Alta); "Tentar de novo" que não recarrega (Alta); mensagem técnica (Média).

### S37. Recarregar, Voltar e Avançar no meio de cargas (25 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** P5, P9 (`httpResource` no injetor da página), D-04.
**Passos:** com atraso de 3 s (F11): (1) **recarregar** (F5) durante o esqueleto, 5 vezes, na Início e no Detalhe; ao final a tela é
a certa. (2) Início carregando → clicar numa aba e **Voltar** antes da resposta: a resposta antiga **não** entra na tela seguinte. (3)
Início → Detalhe → Voltar → Avançar enquanto cada um carrega; sem erro de console ("não pode atualizar componente destruído"). (4)
Detalhe: sair **antes** de o `asset` chegar e antes de o vencimento chegar; voltar: as duas chamadas **recomeçam** (o serviço da
página não vazou). (5) Abrir o Detalhe de um investimento, **sair e abrir o de outro**: nenhum dado do primeiro aparece no segundo
(nome, depósitos, vencimento). (6) Início → Detalhe → "← Início": a Início não pisca dados de outra data. (7) Fechar a aba no meio
da carga e reabrir: sem estado preso. (8) Recarregar com o servidor do app parado e subir de novo; a página de erro do navegador
é do navegador, e a recarga com o servidor de volta funciona. (9) Voltar para a página **anterior ao app** (outra origem) e Avançar.
**Se falhar:** dado do investimento anterior no seguinte (Alta, informa errado); erro de console por atualização depois de sair
(Média); requisições que continuam depois de sair (Baixa).

### S38. Abas múltiplas (20 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** D-04 (estado só na memória), UI-08.
**Passos:** (1) duas abas com `?data=` diferentes na Início: cada uma mostra a sua, **sem** influência da outra (nada em
`localStorage`/`BroadcastChannel`). (2) Na aba 1, trocar a data; a aba 2 **não** muda. (3) **Escrita por fora:** na stack de teste, cadastrar
um depósito novo via `curl`; na aba 2, "Tentar de novo" (ou recarregar) mostra o novo total, e a aba 1 continua com o antigo até
recarregar: **não** há atualização mágica nem aviso (anotar como `OBSERVADO`). (4) Detalhe em nova aba pelo Ctrl+clique e pelo
botão do meio do cartão: carga fria funciona (o `--spa` devolve o `index.html`). (5) Aba em **segundo plano** durante uma carga (S45
para o número que sobe) e voltar a ela. (6) `localStorage`, `sessionStorage` e cookies continuam vazios (nada financeiro).
(7) Mesma URL em duas abas em **navegadores diferentes** (Chromium e Firefox): mesmos valores.
**Se falhar:** dado de uma aba vazando para a outra (Alta); dado financeiro em armazenamento (Alta); aba que nunca recupera
(Média).

### S39. A carteira real do Matheus, só leitura (30 min)

**Nav.:** Chromium. **Amb.:** B (`http://127.0.0.1:4311`, F17 instalado). **Fonte:** CA-01, CA-14, RNF-05, bom senso com dados reais.
**Pré-condição:** S1 conferiu o proxy; **nenhuma escrita**. O relatório **não** copia valores, nomes ou ids.
**Passos:** (1) `/inicio` sem data: a data usada, os avisos, a lista. Cruzar com `curl http://localhost:8080/api/Portfolio/summary` (**GET**) pelo
F14 (sem copiar valores). (2) `?data=` do passado (alguns meses atrás), de hoje, de amanhã e de um ano depois (projeção); `1900-01-01`
(vazio com data, se a carteira dele não tiver depósito tão antigo; senão outra data antes do primeiro depósito). (3) Abrir o Detalhe de
cada investimento dele (até 5): hoje e vencimento; compare com `curl .../api/Assets/{id}/projection` (GET). (4) Procurar o que o
conjunto sintético não prevê: nomes reais com acento e símbolos, tipos que ele realmente tem, taxas com 3 ou mais casas, vencimentos
muito próximos ou vencidos, depósitos no mesmo dia, valores grandes, "cerca de", Tesouro antes e depois do vencimento, `nextTaxRate`/`iofFreeDate`
nulos reais. (5) Observar a L-07 (400 com GUID e chave) **sem reabrir**. (6) Tempo até o número (RNF-05, com a carteira real). (7)
Confirmar que a guarda F17 **nunca** disparou "ESCRITA TENTADA" e que `list_network_requests` só tem `GET`.
**Se falhar:** qualquer escrita (Alta e **parar**); valor diferente da API (Alta); falha só com dado real (descrever o **formato**
do dado, não o valor).

---

### Área 5 — Acessibilidade, teclado, fonte, tamanhos e movimento

### S40. Foco no `<h1>` em toda troca de rota (R2) (30 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** P2, CA-24, WCAG 2.4.3, T-82 a T-88, T-164.
**Passos:** com F12; **movimento reduzido e permitido** (F6): (1) Início → Detalhe pelo **teclado** (`Enter` no nome do cartão): o foco
vai ao `<h1>` ("Investimento" no carregamento; o nome quando chega, **mesmo elemento**, o foco **não** sai quando o nome chega, T-88);
o `Tab` seguinte vai ao **primeiro focável do conteúdo** ("← Início"?). (2) **Voltar** do navegador: `<h1>` da página anterior;
**Avançar**: idem. (3) Pelo **mouse**: o foco também vai ao `<h1>` (a spec não restringe), sem anel visível (não é `:focus-visible`). (4)
Carga inicial (recarga fria): o foco **não** é movido (T-83). (5) Troca só de `?data=` ou de fragmento: **não** move (T-84). (6)
Início → qualquer rota da W2 (`/investimentos`, `/depositos`, `/cdi-e-inflacao`, `/sobre-o-projeto`, `/`, `/investimentos/novo`): `<h1>` de cada.
(7) Início → **404** (`/xyz`) e de volta: `<h1>` "Página não encontrada". (8) Com a resposta **atrasada em 3 s** (F11), Início → Detalhe: o
foco chega ao `<h1>` "Investimento" no primeiro render. (9) Com View Transition rodando (`no-preference`), o foco chega **depois** da
transição e no `<h1>` **novo** (não no da página que saiu). (10) "Pular para o conteúdo": `Enter` no link leva ao `<main>`; o `Tab`
seguinte; o `<h1>` focado por script **não** deixa de funcionar com o link. (11) Trocas **rápidas** (clicar em três abas em 300 ms):
o foco termina no `<h1>` da **última** rota, sem exceção. (12) Navegar por link do **rodapé** e pela **marca**. (13) Página **sem
`<h1>`** (só em desenvolvimento aparece aviso): não existe em produção; confirmar que **todas** as rotas têm `<h1>` em **todos** os
estados (carregando, erro, vazio, 404). (14) O `<h1>` tem `tabindex="-1"` e não vira uma parada de `Tab` normal. (15) Leitor de tela
(S42): o `<h1>` focado é lido ao trocar de rota.
**Se falhar:** foco no `body` ou em elemento que sumiu (Alta, 2.4.3); foco que sai do `<h1>` quando chega o nome (Média); foco
movido na troca de `?data=` (Média, tira a pessoa do campo); `<h1>` ausente em algum estado (Alta); anel desenhado no `<h1>` com
teclado (Baixa, decisão do DESIGN).

### S41. Jornada completa só pelo teclado e ordem de Tab (35 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** CA-24, J-02, WCAG 2.1.1, 2.4.3, 2.4.7, 2.4.11.
**Passos:** sem tocar no mouse depois de abrir a página. (1) **J-02:** `/inicio?data=2026-09-01` → `Tab` até o cartão do CDB → `Enter` → ver o valor
de hoje e do vencimento → ler os depósitos → `Tab` até o campo de data → digitar outra data → `Enter` → os valores mudam → recarregar
(`F5`) → mesma visão → Voltar (`Alt+Seta esquerda`). (2) Ordem de `Tab` da Início com dados: pular, marca, 4 abas, campo de data, "Ver
valores", ("Ver os valores mais recentes"), "Cadastrar investimento", "Registrar depósito", cartões (1 parada cada), rodapé: anotar a
ordem real e se casa com a leitura visual. Em 390, a barra inferior: onde cai no `Tab`? (3) Ordem de `Tab` do Detalhe: "← Início",
"Editar", "Registrar depósito", campo, botão, "Tentar de novo" (se houver), links dentro da tabela (nenhum), rodapé. (4) O anel de foco
em **cada** parada: visível, não cortado, não atrás da barra fixa nem do cabeçalho (F2, `naTela`), em 1280 e 390, com a página
**alta** (`main.style.minHeight='3000px'`). (5) `Shift+Tab` inverso. (6) Nenhuma armadilha: o seletor, o cartão, o aviso de erro,
a tabela. (7) `Enter` no nome do cartão; `Espaço` num link **não** ativa. (8) `Esc`, setas, `Home`, `End` sem efeito estranho. (9)
Segurar `Enter` e `Tab` por 3 s: nada duplicado. (10) Tamanho do conteúdo **depois** da troca de data: o foco continua no campo. (11) O
botão "Ver valores" em foco durante o `aria-busy`: continua focável. (12) Zoom 200% e 400% (F7): o foco continua visível acima da
barra, que cresce com o texto (S43).
**Se falhar:** parada sem anel (Alta, 2.4.7); controle inalcançável (Alta, 2.1.1); foco atrás da barra (Alta, 2.4.11); duas paradas
por cartão (Média); ordem diferente da visual sem motivo (Média, 2.4.3).

### S42. Leitor de tela e árvore de acessibilidade (35 min)

**Nav.:** Chromium (NVDA ou Narrador, se houver). **Amb.:** A. **Fonte:** CA-24, D-11, WCAG 1.3.1, 4.1.2.
**Se houver leitor de tela:** percorrer a Início, o Detalhe, o vazio, o erro, o 404, a troca de rota e a troca de data, anotando o
**texto lido**, não só "ok". **Se não houver:** `NÃO EXECUTADO: sem leitor de tela` (Risco) e a conferência pela árvore
(`take_snapshot` do `chrome-devtools` e `browser_snapshot`):

| Alvo | Esperado |
|---|---|
| Shell | `banner`, `navigation` "Principal" com 4 links e `aria-current="page"` só no atual, `main`, `contentinfo`, link de pular primeiro |
| Início | um `<h1>`; `<h2>` "Para onde vai o seu dinheiro" e "Seus investimentos"; os rótulos "Se você resgatar tudo hoje, recebe" ligados ao valor; o valor em texto **uma vez**, sem "R$" e dígitos soltos; o asterisco (`aria-hidden`) e " (veja a nota)" |
| Cartão | lista; link com nome **curto** (só o nome); "recebe" e "ficou para você" com seus valores; "vence em"/"venceu em" |
| Barra | `img` com nome curto ("Composição do valor de hoje") e a lista de termos e definições com os valores |
| Aviso | informação: sem `role`; erro: `role="alert"` com **a mensagem** apenas; "Tentar de novo" como botão |
| Carregando | `aria-busy="true"` na região; esqueleto **fora** da árvore; "Carregando" só para leitor, se existir |
| Detalhe | `<h1>` com o nome; cartão "No vencimento" com `<h2>`; `<h2>` "Seus depósitos"; tabela com `<caption>`, cabeçalhos; régua como `<ol>` com 4 itens e "você está aqui", "já passou", "ainda vai chegar"; a nota do Tesouro depois do valor |
| Tabela em 390 | `table`, `row`, `columnheader`, `cell` explícitos; rótulos não lidos em dobro |
| Seletor | campo com nome "Ver os valores em outra data", botão "Ver valores", "Ver os valores mais recentes" |
| 404 / não encontrada | `<h1>` único, link "Ir para o início" ou o da Início |
| Troca de rota | foco no `<h1>`, sem fala extra; troca de data: "Valores de dd/mm/aaaa" |

**Se falhar:** nome ausente ou diferente do texto visível (Média, 2.5.3 e 4.1.2); papel errado (Média); informação só visual sem
equivalente (Alta se for dado financeiro); contagem do número lida (Alta).

### S43. Fonte em 200%, zoom e reflow em cinco larguras (R1) (45 min)

**Nav.:** Chromium e Firefox. **Amb.:** A (e C). **Fonte:** P1, WCAG 1.4.4 e 1.4.10, T-79 a T-81.
**Método A (rápido):** `html { font-size: 200% }` injetado (é o que o T-79 usa). **Método B (o que a pessoa faz de verdade):** a
**preferência real** do navegador de fonte padrão (F16; Chromium com perfil temporário e Firefox com `font.size.variable.x-western`
em 32). **Zoom** (Ctrl e +): equivalente por F7 (200% = 640 de largura, 2x; 400% = 320, 4x); o Ctrl e + real fica `NÃO EXECUTADO`
(Risco) se ninguém o fizer à mão em janela visível.
**Passos:** (1) Medidas: `getComputedStyle` do `<html>`, do `<body>` (esperado 15 px → 30 px), do `<h1>` (34 → 68 px), do rótulo da
barra inferior (11 → 22 px) com o método B em Chromium **e** Firefox. Se o B **não** muda o tamanho do app (e o A muda), é achado
**Alta** (R1 só é cumprida com o A). (2) Início com dados, vazio, erro; Detalhe com dados, sem depósito, 404; não encontrada:
em **1280, 640, 390, 360, 320**, com método A e B: F1 (rolagem horizontal), texto cortado, texto sobreposto, rodapé **abaixo** do conteúdo
e **não sob a barra**, barra inferior com 3 linhas sem cortar ("Investimentos", "CDI e inflação"), reserva do rodapé. (3) O número
dominante (7 dígitos) em 360 e 320 com 200%: quebra entre "R$" e o valor, sem rolagem (T-81). (4) A tabela de depósitos em cartão
(S24). (5) O seletor: campo e botão cabem, botão não corta. (6) Aviso e erro com 200%. (7) Zoom 400% (320 de largura): rolagem em **uma**
direção só (WCAG 1.4.10), sem rolagem horizontal; o aviso, o seletor e a tabela legíveis. (8) Espaçamento de texto (F8 do W2)
na Início e no Detalhe: nada vaza nem se sobrepõe. (9) M3 e M4 (cartão alinhado, data quebrando em 320 com 200%) **OBSERVADO**; se
**cortarem** texto, é achado novo. (10) 100% (sem mudança): as capturas **iguais** às de referência da W2 e da W3.
**Se falhar:** texto cortado ou sobreposto em 200% (Alta, 1.4.4); rolagem horizontal em 360 a 1440 (Alta, RNF-03); em 320 (Média, 1.4.10);
rodapé sob a barra (Alta); método B sem efeito (Alta, R1); conteúdo perdido com o espaçamento de texto (Média, 1.4.12).

### S44. Larguras de 320 a 1440 e o canvas (40 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** RNF-03, `CLAUDE.md` (verificação visual), `DESIGN.md` §6 e §12.
**Matriz:** larguras 320, 360, 390, 640, 641, 1280, 1440; alturas 800 e (celular) 568 e 400; telas: Início com dados, Início com os dois
avisos, primeira visita, vazio com data, erro; Detalhe com dados (CDB), Tesouro com nota, vencido, sem depósito, 404; não encontrada.
**Passos:** (1) F1 em cada combinação. (2) 640 tem a barra embaixo e **641** tem as abas no topo; o Detalhe e a tabela mudam entre cartão
e tabela exatamente aí (`@media (max-width: 640px)`). (3) Capturas de 1280 e 390 contra os artboards `Main`, `CelularInicio`, `Detalhe`,
`Estados` e `Vazio`, aceitando só as diferenças da tabela do fim da spec. (4) Em 1440, o conteúdo centrado em 1120 px. (5) Altura baixa
(390x400): a barra fixa não cobre o conteúdo; `Tab` por tudo. (6) F3: alvos de toque de 44 px no celular em botões, seletor, cartões, "Tentar
de novo". (7) Rotação (390x844 ↔ 844x390). (8) O número com 7 dígitos em 360 (M1 **OBSERVADO**).
**Se falhar:** rolagem horizontal entre 360 e 1440 (Alta); barra em 641 ou abas em 640 (Alta); alvo abaixo de 44 px no celular (Média),
abaixo de 24 px (Alta, 2.5.8); conteúdo atrás da barra (Alta).

### S45. Número que sobe, movimento reduzido e a preferência trocada em uso (CA-26) (35 min)

**Nav.:** Chromium e Firefox. **Amb.:** A e C (histórias "Sobe até o valor" e "Movimento reduzido"). **Fonte:** CA-26, P6, D-11, DESIGN §9, T-108 a T-114.
**Passos:** (1) **`no-preference`**, F13 instalado antes: Início com dados. O bloco visual vai de zero ao valor em ≈ 900 ms (`--duration-data`)
com `--ease-out`; a sequência é **não decrescente** e termina em **exatamente** o valor da API, formatado (F14). O texto para leitor de
tela tem o valor final **no primeiro quadro** e não muda. (2) **`reduce`**: nenhum quadro intermediário; o valor final de imediato (F13
com uma só entrada). (3) **Trocar a preferência com a página aberta** (F6 `emulateMedia`): `reduce` → `no-preference` → `reduce`; a **próxima**
mudança de valor (troca de data) respeita a preferência **atual**, não a do primeiro render. (4) **Troca de data durante a subida**: reinicia
sem mostrar valor errado ao fim. (5) **Navegar para outra rota durante a subida**: sem erro de console e sem `rAF` vazando
(`performance` sem tarefa contínua). (6) **Aba em segundo plano**: abrir a Início, ir para outra aba antes da subida, esperar 5 s, voltar: o
número está **no valor final** (não congelado num intermediário) em menos de 1 s. (7) **CPU 6x**: termina no valor final. (8) **Zero**
(depósito de `R$ 0,00`, se existir) e **`null`**: não anima, não mostra "NaN". (9) **Valor muda** (`QA-Sete dígitos`, 7 e 10 dígitos): a
animação termina no valor exato com a quebra "R$"/valor. (10) A **primeira pintura**: o valor final **não** aparece por um quadro antes
de zerar (flash). (11) Barras e esqueleto com `reduce`: sem animação (F5 do W2 `getAnimations` vazio). (12) Cartões da lista **não**
sobem (só o dominante?): a spec manda `animate` no número dominante da Início e do Detalhe; observar e anotar. (13) Firefox: tudo isso.
(14) Histórias do Storybook "Sobe até o valor", "Movimento reduzido" e "Com nota": reproduzir 1 e 2.
**Se falhar:** animação com `reduce` ligado (Alta, CA-26); valor final diferente da API (Alta); texto lido muda durante a subida (Alta);
congelado em intermediário (Alta); flash do valor final antes do zero (Baixa); erro de console ao sair (Média).

### S46. `forced-colors`, esquema claro e preferências extras (25 min)

**Nav.:** Chromium; Firefox ("Cores personalizadas"). **Amb.:** A. **Fonte:** D-10 (só escuro), WCAG 1.4.1 e 1.4.11, `QA-W2-ROTEIRO` S6.
**Passos:** F6 `forcedColors: 'active'` e depois `colorScheme: 'light'`, e os dois juntos, na Início e no Detalhe: (1) a **régua**: sem cor, a
faixa atual continua achável pelo texto "você está aqui" (e a borda). (2) A **barra** de composição: segmentos iguais, mas a legenda traz o
valor, o rótulo e o sinal (Risco se só isso). (3) Os **avisos**: informação e erro distinguíveis pela forma do ícone e pelo texto. (4) O
**seletor**: moldura, anel de foco, botão. (5) O **cartão** da lista e a **tabela**: limites visíveis. (6) O sinal "+" e "−" e a cor
verde e coral: ainda legíveis. (7) O esqueleto desaparece (Risco, nada visível, só "Carregando"). (8) Esquema claro: a página **continua
escura**, controles nativos (data, barra de rolagem) escuros, nada branco no meio. (9) `prefers-contrast: more`: só observar.
**Se falhar:** foco invisível (Alta, 2.4.7); faixa atual só pela cor (Média, 1.4.1); estado que só existe por cor (Média); página
clara no esquema claro (Média, D-10). Regra do W2: se **toda** informação continua legível, é Risco.

### S47. `axe`, contraste e Lighthouse (30 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** CA-24, RNF-04, D-11, `CLAUDE.md`.
**Passos:** `axe` com WCAG 2.2 A e AA e `best-practice` (`@axe-core/playwright`, `browser_run_code_unsafe`) em **cada** estado, em 1280 e 390:
Início com dados, com projetado, com estimado, vazio com data, **primeira visita**, **erro**, **carregando**, com o foco no seletor e com o
foco no botão; Detalhe com dados, Tesouro, vencido, sem depósito, **404**, **erro do vencimento**, tabela em cartão, com a régua em cada faixa;
não encontrada. **Depois de interações** (troca de data, "Tentar de novo"): `axe` de novo. **Contraste** dos textos novos (rótulos
"recebe" e "ficou para você", verde `--color-positive` e coral `--color-negative` sobre a superfície, "você está aqui", a nota
do Tesouro, o texto do aviso, o rótulo do campo, o placeholder do seletor, a dica do IOF) com `get_css_styles` e a razão calculada
(4,5:1 para texto, 3:1 para limite de controle). Lighthouse de acessibilidade da Início e do Detalhe, desktop e celular: **100** ou
justificativa.
**Se falhar:** violação `critical` ou `serious` (Alta se bloqueia, Média se não); texto abaixo de 4,5:1 (Média, 1.4.3); limite
abaixo de 3:1 (Média, 1.4.11); nota abaixo de 100 sem justificativa (Média, `CLAUDE.md`).

### S48. Toque (15 min)

**Nav.:** Chromium com `emulate` de celular com toque (`390x844x3,mobile,touch`). **Amb.:** A. **Fonte:** DESIGN §12, WCAG 2.5.8.
**Passos:** (1) `tap` no cartão (qualquer ponto), no seletor, nos botões, em "Tentar de novo", nas abas. (2) Hover grudado depois do toque. (3)
`tap` duplo: uma navegação, não duas. (4) Rolagem vertical com o dedo sobre o cartão **não** aciona o link. (5) O campo de data no celular: a
emulação **não** mostra o seletor nativo do sistema: `NÃO EXECUTADO` para o teclado e o seletor reais do celular (Risco); `inputmode`
só no DOM. (6) Área segura do iPhone (`env(safe-area-inset-bottom)`): só o CSS computado, **Risco** para o aparelho real.
**Se falhar:** toque que não navega ou navega duas vezes (Alta); alvo abaixo de 24 px (Alta); abaixo de 44 px (Média).

---

### Área 6 — Firefox, fuso e idioma

### S49. Firefox: a jornada, as telas e as diferenças (45 min)

**Nav.:** Firefox 1572 (script Node, F16, janela visível). **Amb.:** A, e B só leitura com F17. **Fonte:** RNF-02, CA-24, CA-26, T-124, T-125.
**Passos:** (1) Console e rede em cada passo (o Firefox tem `console` do Playwright). (2) J-02 pelo **mouse** e pelo **teclado**. (3) S8 (primeira
visita), S2 (Início com dados), S14 (Detalhe), S21 (404) e S26 (datas inválidas) de relance. (4) O **`<input type="date">` do Firefox** é diferente
do Chromium: o segmento, o calendário, o botão de limpar, o evento de mudança; o campo **não** aplica a cada tecla (S25); o valor digitado
reflete a URL no Voltar. (5) **View Transitions:** o Firefox pode não ter `document.startViewTransition`: a navegação **tem** de cair para a troca
sem transição, **sem erro** e com o foco no `<h1>` (R2). (6) `:has(:focus-visible)` (cartão de `rf-choice` não está nas telas da W3; ver o que
depende de recurso novo: `@supports`, `animation-timeline`), `color-scheme: dark` no campo de data e na barra de rolagem. (7) O número que sobe
com `no-preference` e `reduce` (S45). (8) Tabela em cartão em 390 (T-124 e T-125 já cobrem; conferir também com dados longos, S23). (9) Fonte
em 200% pelo método B no Firefox (S43). (10) `forced-colors` ("Cores personalizadas" desligado por padrão; ligar se o script permitir) (S46). (11) Fontes
locais (3 famílias), `Intl` com `pt-BR` (R$ com U+00A0, datas), `Intl.ListFormat` "A, B e C". (12) Impressão e zoom do navegador ficam de fora.
**Se falhar:** função quebrada ou dado errado só no Firefox (Alta, RNF-02); `startViewTransition` ausente derrubando a navegação (Alta);
só visual com contorno (Média); número final errado (Alta).

### S50. Fuso do aparelho, idioma do navegador e o relógio (15 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** D-07, CA-25, UI-02.
**Passos:** contextos novos (F15/F16): (1) `timezoneId` `Asia/Tokyo` (UTC+9), `Pacific/Kiritimati` (UTC+14), `Pacific/Pago_Pago` (UTC-11) e
`America/Sao_Paulo`: as datas `dd/mm/aaaa` **não** mudam (nenhum `new Date(string)` na tela: uma data `2026-09-01` mostra "01/09/2026", e
não "31/08/2026" em fuso negativo) e o "hoje" é o de São Paulo (S3). (2) `locale` `en-US`, `pt-PT`, `es-ES`, `ar-EG`: números e datas
continuam **pt-BR** (CA-25: R$ com vírgula decimal, ponto de milhar); o `lang` do `<html>` é `pt-BR`. (3) `Intl.ListFormat` pt-BR com `locale`
diferente ("A, B e C", não "A, B, and C"). (4) Relógio da máquina **errado** (ano 2030, 1970): a tela não quebra (o "hoje" é só um rótulo).
(5) Tradução automática do navegador (Chrome "Traduzir esta página"): fora do alcance; só registrar se acontecer com `lang` errado.
**Se falhar:** data deslocada em um dia (Alta, D-07); formato do idioma do navegador em vez de pt-BR (Média, CA-25).

---

### Área 7 — Rotas

### S51. Página não encontrada (`**`) (20 min)

**Nav.:** Chromium e Firefox. **Amb.:** A. **Fonte:** P10, T-158, T-159, D-09.
**Passos:** (1) `/nao-existe`, `/carteira`, `/titulos`, `/investimentos/abc/editar/extra`, `/inicio/x`, `/depositos/novo/x`, `/Inicio`, `/INVESTIMENTOS`, `/inicio.html`, `/index.html`,
`//`, `/%`, `/a%20b`, `/a/b/c/d/e/f/g/h`, `/?x=1`, `/xyz?data=2026-09-01`, `/xyz#conteudo`: cada um mostra o shell completo, `<h1>` "Página
não encontrada", uma frase e o link "Ir para o início", `title` "Página não encontrada — Rende", e **mantém a URL** (sem redirecionar). (2) O
link "Ir para o início" leva a `/inicio`. (3) As abas **não** marcam nenhum item (`aria-current` ausente). (4) Foco no `<h1>` ao chegar por
navegação (S40). (5) `axe` (S47) e 390/320/200%. (6) Console limpo (sem `NG04002` solto). (7) Recarga fria em cada uma (o servidor
`--spa` devolve o `index.html`). (8) Arquivos estáticos que **não** existem: `/robots.txt`, `/main-inexistente.js`, `/favicon.ico` dão 404 do servidor
de teste (não do app): só anotar. (9) `Voltar` da página não encontrada.
**Se falhar:** tela em branco ou shell sumindo (Alta); redireciona (Média, spec); `aria-current` em algum item (Média); `title` errado (Média).

### S52. As rotas da W2 continuam de pé (15 min)

**Nav.:** Chromium. **Amb.:** A. **Fonte:** D-09, regressão.
**Passos:** abrir as 10 rotas da D-09 (`/`, `/inicio`, `/investimentos`, `/investimentos/novo`, `/investimentos/abc`, `/investimentos/abc/editar`, `/depositos`,
`/depositos/novo`, `/cdi-e-inflacao`, `/sobre-o-projeto`), cada uma por recarga fria e por clique: `<h1>`, `title`, console, F1. `/investimentos/abc` agora é o
**Detalhe** (404 ou erro, S21), **não** mais uma página só com o título. As telas da W4 e da W5 (`/investimentos`, `/depositos`, `/cdi-e-inflacao`)
têm só o `<h1>`: **sem** chamada à API. Rede: só a Início e o Detalhe falam com a API.
**Se falhar:** uma rota que falava e deixou de abrir (Alta); chamada à API fora da Início e do Detalhe (Média).

---

### S53. Fechamento (15 min)

1. `list_console_messages` e `list_network_requests` finais, de cada aba usada. Nenhum `ESCRITA TENTADA`.
2. Encerrar os servidores nas portas 4310, 4311 e 6107 (`netstat -ano | findstr :4310`); apagar `.playwright-mcp/` se existir (e registrar).
3. **Derrubar a stack de teste**, só com `-f e2e/compose.yml -p rende-qa`: `docker compose ls` antes (confirmar o nome), depois
   `down -v --remove-orphans`, e `docker ps` (nenhum contêiner `rende-qa`). Conferir que o contêiner `renda-fixa-api` do Matheus **continua de pé** e
   que `GET http://localhost:8080/health` responde `Healthy` e que o volume `fixedincome-db-data` existe (`docker volume ls`).
4. `git status --short` **igual** ao do início, com a única diferença sendo `docs/QA-W3.md` (e `docs/QA-W3-ROTEIRO.md`, se ainda não estiver na
   árvore). Nenhum arquivo de `src/`, `e2e/`, `scripts/` e `.storybook/` alterado.
5. Escrever o `docs/QA-W3.md`: ambiente; uma seção por cenário com o status; bugs por severidade; dados criados (nomes `QA-`, só na stack de
   teste, já destruída; "nenhum" no ambiente B); `NÃO EXECUTADO` e riscos; veredito `SEM BUGS BLOQUEANTES` ou `COM BUGS BLOQUEANTES`.

## 7. Estimativa de tempo

| Área | Cenários | Min |
|---|---|---|
| 0 Linha de base | S1 | 10 |
| 1 Início | S2 a S13 | 255 |
| 2 Detalhe | S14 a S24 | 235 |
| 3 Data e seletor | S25 a S32 | 190 |
| 4 Rede, abas e API do Matheus | S33 a S39 | 175 |
| 5 Acessibilidade, teclado, fonte, tamanhos, movimento | S40 a S48 | 290 |
| 6 Firefox, fuso e idioma | S49, S50 | 60 |
| 7 Rotas | S51, S52 | 35 |
| Fechamento | S53 | 15 |
| **Execução** | **53 cenários** | **1.265 min (cerca de 21 h)** |
| Escrever o `QA-W3.md` com as capturas | | cerca de 90 min |

Isso é mais do que cabe numa sessão. **Versão enxuta** (22 cenários, cerca de 10 h 30 min), onde a spec apostou e onde há mais chance de achado:
**S1, S3, S6, S8, S11, S15, S16, S21, S26, S28, S29, S33, S34, S36, S39, S40, S41, S43, S45, S47, S49, S53**. Os demais ficam `NÃO
EXECUTADO: fora da versão enxuta`. Se a execução for dividida em duas sessões: sessão 1 = Áreas 1 a 3 (stack, dados e teclado); sessão 2
= Áreas 4 a 7. A stack de teste **recomeça do zero** a cada sessão (`down -v`, `up`, esperar a importação, cadastrar de novo): por isso o
S8 (stack vazia) abre cada uma.

## 8. Pontos para o Matheus aprovar antes da execução

1. **Rebuild:** autoriza `npm run build` (escreve em `dist/`) e, se for usar o ambiente C, `npm run build-storybook` (escreve em
   `storybook-static/`)? Ambos ignorados pelo Git. Alternativa: testar o `dist/` de hoje, registrando a data dele (pode estar atrás da árvore).
2. **Stack de teste:** autoriza `docker compose -f e2e/compose.yml -p rende-qa up -d` (puxa a imagem da API do GHCR, precisa de rede, ocupa
   a porta `18080`) e o `down -v` **só** dela, com `-f` e `-p`? Concorda em **não** rodar `npm run e2e:api` ao mesmo tempo (mesma porta)?
3. **Banco Central real:** a stack de teste importa CDI e IPCA da internet (L-06). Sem isso, os cenários com cotação ficam `NÃO
   EXECUTADO`. Concorda?
4. **API de uso diário (ambiente B), só leitura:** concorda com o segundo servidor do app em `127.0.0.1:4311` repassando para
   `http://localhost:8080`, com a guarda F17 (aborta tudo que não é `GET`) e **sem nenhum comando Docker** nela? Se o proxy cair no
   Apache de `127.0.0.1:8080`, o ambiente B fica `NÃO EXECUTADO` e nada é alterado. As capturas com os dados reais ficam só no `scratchpad`,
   e o relatório **não** copia valores nem nomes reais. Concorda?
5. **Derrubar a API da stack de teste** (`stop api`/`start api`) para simular o 502 real, em vez de fingir a resposta. Concorda?
6. **Firefox:** o Firefox 1572 do Playwright **já está instalado** (não instalar nada). Concorda com dirigi-lo por um script Node no
   `scratchpad` (janela visível), já que o MCP `playwright` só dirige o Chromium?
7. **Preferência real de fonte:** concorda com um perfil temporário do Chromium (em `scratchpad`) e com `firefoxUserPrefs` para a fonte
   padrão em 200% (S43)? Alguém faz o Ctrl e + real à mão, ou fica `NÃO EXECUTADO`?
8. **Relógio e fuso falsos no navegador** (`page.clock`, `timezoneId`): não tocam na API e servem para S3 e S50. Concorda?
9. **Leitor de tela:** há NVDA ou outro na máquina? Sem ele, S42 usa a árvore do Chrome.
10. **Versão completa (21 h) ou enxuta (10 h 30 min)?** Quer dividir em duas sessões?
11. **O que fazer com "esqueleto por 15 s sem mensagem"** (S34): o roteiro registra como **Risco**; quer tratar como Média?
12. **Tamanho do conjunto grande** (S12: 40 + 1 investimentos, mais de 90 depósitos) e o critério do RNF-05 (mediana abaixo de 2 s com API local).
13. **Onde guardar os scripts auxiliares** (`seed-qa.mjs`, scripts de Firefox): só no `scratchpad`, fora do repositório (regra do QA: o único
    arquivo criado ou alterado é `docs/QA-W3.md`). Concorda?
