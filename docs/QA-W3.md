# QA exploratório — W3 Carteira e projeção (sessões 1 e 2)

Roteiro: `docs/QA-W3-ROTEIRO.md` (versão enxuta, 22 cenários da seção 7, em duas sessões). A **sessão 1** cobriu 11
cenários (S1, S3, S6, S8, S11, S15, S16, S21, S26, S28, S29); a **sessão 2** cobriu os outros 11 (S33, S34, S36, S39, S40,
S41, S43, S45, S47, S49, S53). O **veredito final** está na seção 10.

## 1. Cabeçalho

**Aprovação do Matheus (03/12/2026)**: versão **enxuta** (22 cenários), em **duas sessões**. Respostas aos pontos da seção 8
do roteiro:

| # | Ponto | Resposta |
|---|---|---|
| 1 | Rebuild | Sim: `npm run build` (e `build-storybook` se usar o ambiente C) |
| 2 | Stack de teste | Sim: `docker compose -f e2e/compose.yml -p rende-qa`; `down -v` só nela, sempre com `-f` e `-p` |
| 3 | Banco Central real | Sim; sem internet, cenários com cotação ficam NÃO EXECUTADO |
| 4 | Ambiente B (API do Matheus) | Sim, só `GET`, guarda F17 ativa **antes** de abrir a página, nenhum comando Docker na API do Matheus; `localhost:8080`, não `127.0.0.1`; se o proxy cair no Apache, B fica NÃO EXECUTADO; capturas com dados reais só no scratchpad |
| 5 | Parar e subir o contêiner `api` da stack de teste (502) | Sim |
| 6 | Firefox por script Node, janela visível | Sim |
| 7 | Perfil temporário do Chromium e `firefoxUserPrefs` para fonte 200% | Sim; Ctrl e + manual fica NÃO EXECUTADO |
| 8 | Relógio e fuso falsos no navegador | Sim |
| 9 | Leitor de tela | Não há; usar a árvore de acessibilidade do Chrome |
| 10 | Enxuta, duas sessões | Sim |
| 11 | Esqueleto 15 s sem mensagem (S34) | Risco, não bug |
| 12 | Conjunto grande do S12 e critério do RNF-05 | Ok |
| 13 | Scripts auxiliares | Só no scratchpad, fora do repositório |

### 1.1 Ambiente da sessão 1

| Item | Valor |
|---|---|
| Data e hora | 03/12/2026, das 19h10 às 19h50 (America/Sao_Paulo, UTC-3) |
| Commit | `4ff1fc1` (branch `w3-carteira-e-projecao`), com **107 linhas** em `git status --short` no começo (trabalho da W3 sem commit); no fim, 108 (a única diferença é este `docs/QA-W3.md`) |
| Build testado | `npm run build` feito no início da sessão (concluído 2026-12-03T22:12:46Z, 19h12 em São Paulo): `main-CTR2GSHD.js`, `styles-YING2VYP.css`, sem warning |
| Servidores do app | `node scripts/serve-static.mjs dist/renda-fixa-web/browser 4310 --spa --proxy http://127.0.0.1:18080` (ambiente A) e `... 4311 ... --proxy http://localhost:8080` (ambiente B, **só** `GET /health` foi enviado; nenhuma tela aberta) |
| Stack de teste (A) | `docker compose -f e2e/compose.yml -p rende-qa up -d`; imagem da API `ghcr.io/matheuscardosolazzarini/renda-fixa-api:4dcd63ac67b29168bacff30cd7080a2252e8af36` (migrator com sufixo `-migrator`), `postgres:16-alpine`; API em `127.0.0.1:18080`. Importação do Banco Central **funcionou** (CDI de 2024-01-02 a 2026-12-02, IPCA até 2026-10-01) |
| Navegadores | Chromium 159.0.8154.6 (Playwright 1.65.1, build `chromium-1255`, modo headless, script Node) e Firefox 159.0 (Playwright `firefox-1572`, **janela visível**, script Node). O MCP `playwright` **não** foi usado: tudo foi por scripts Node em `C:\Users\matheuss\AppData\Local\Temp\claude\55e80b08ad8be6d5\5094ed84-3130-4f03-b75b-7d850c4b15a3\scratchpad` (`lib.mjs`, `s1.mjs`, `s3.mjs`, `s6.mjs`, `s8.mjs`, `s11.mjs`, `s15b.mjs`, `s16.mjs`, `s21.mjs`, `s26.mjs`, `s28.mjs`, `s29.mjs`, `seed-qa.mjs` etc.) |
| Node | v26.13.1 |
| Perfil padrão | 1280x720, esquema escuro, `reducedMotion: 'no-preference'`, locale `pt-BR`, fuso `America/Sao_Paulo`, fonte padrão, contexto novo (armazenamento vazio) |
| API do Matheus (B) | no ar durante toda a sessão (`GET http://localhost:8080/health` = `Healthy` no começo e no fim); contêineres `fixedincome-api` e `fixedincome-db` (Up 20 horas) e volume `renda-fixa-api_fixedincome-db-data` intactos. O Apache de `127.0.0.1:8080` confirmado (`Server: Apache`, 200) |
| Portas | 4310 (A), 4311 (B), 18080 (stack). 6107 (Storybook) **não** foi usada |
| Data padrão da API | `2026-12-03` no começo e no fim (igual a "hoje" em São Paulo; `isProjected: true` por causa do Tesouro IPCA+, cuja inflação está estimada) |
| Observações do ambiente | (a) o `<input type="date">` do Chromium headless mostra `mm/dd/aaaa` mesmo com locale `pt-BR`: é o idioma da interface do navegador, não do app; (b) o `serve-static` devolve 404 sozinho para caminhos com percent-encoding inválido (antes do app); (c) a stack foi **recriada uma vez** (`down -v` + `up`) no começo, porque o `seed` do conjunto base rodou duas vezes sem querer e duplicou os dados; a primeira visita (S8) tinha sido feita **antes** de qualquer escrita, na primeira instância |

### 1.2 Ambiente da sessão 2

| Item | Valor |
|---|---|
| Data | 03/12/2026, à noite (America/Sao_Paulo, UTC-3), logo depois da sessão 1 |
| Commit e build | o mesmo da sessão 1: `4ff1fc1`, `dist` com `main-CTR2GSHD.js` e `styles-YING2VYP.css` (nenhum rebuild do app); `npm run build-storybook` rodado uma vez (Storybook estático na 6107, só para o S45) |
| Servidores | 4310 (A, proxy `http://127.0.0.1:18080`), 4311 (B, proxy `http://localhost:8080`, subida só para o S39, depois da prova de que o proxy cai no Kestrel e não no Apache: `Server: Kestrel`), 6107 (Storybook) |
| Stack de teste (A) | recriada do zero (`down -v` + `up -d`, mesma imagem `4dcd63a...`); conjunto base semeado **uma vez só**; recriada de novo, vazia, no fim, para a primeira visita (S47/S49) |
| Navegadores | Chromium 159.0.8154.6 (headless por script e, para fonte 200%, janela visível com perfil temporário `default_font_size` 32), Firefox 159.0 (janela visível, `firefoxUserPrefs` `font.size.variable.x-western` 32 para o método B), Chromium do MCP `chrome-devtools` (só o Lighthouse) |
| Ambiente B | só `GET`; a guarda F17 (`context.route` que aborta o que não é `GET`, mais o ouvinte `ESCRITA TENTADA`) foi instalada **antes** de abrir a página, em todo contexto; nenhum comando Docker na API do Matheus; a conferência direta contra a API foi só `GET` por `fetch` em `http://localhost:8080` |
| API do Matheus | `GET /health` = `Healthy` no começo e no fim; `fixedincome-api` e `fixedincome-db` sem interrupção (Up 20 horas) |
| Data padrão da API | A: a de "hoje" em SP; B: `2026-12-02` (um dia antes de "hoje"; por isso as telas de B dizem "teria recebido", sem "hoje") |

## 2. Resumo da sessão 1

| Cenário | Status | Achados |
|---|---|---|
| S1 Linha de base e proteções | EXECUTADO, ok (ambiente C e ambiente B abertos: NÃO EXECUTADO, ver abaixo) | |
| S3 Rótulos pela data usada e o relógio | EXECUTADO, ok; RISCO R-01 | R-01 |
| S6 Avisos de estimado e projetado | EXECUTADO, ok (com 1 e 4 nomes; 2 e 3 nomes NÃO EXECUTADO) | |
| S8 Primeira visita: stack vazia | EXECUTADO, ok (comparação com o canvas NÃO EXECUTADO) | |
| S11 Erro da Início | EXECUTADO, ok; OBSERVADO; RISCO R-02, R-03 | R-02, R-03 |
| S15 Hoje contra o vencimento | EXECUTADO, ok; OBSERVADO (L-07) | |
| S16 Seus depósitos: a tabela | EXECUTADO, ok; BUG QA-W3-03 (Baixa, valores extremos) | QA-W3-03 |
| S21 404, id inexistente e id malformado | EXECUTADO, **BUG QA-W3-01** (Média) | QA-W3-01 |
| S26 Datas inválidas e impossíveis na URL | EXECUTADO, **BUG QA-W3-02** (Baixa) | QA-W3-02 |
| S28 Voltar, Avançar e recarregar | EXECUTADO, ok em Chromium e Firefox | |
| S29 Troca rápida e resposta fora de ordem | EXECUTADO, ok | |

Veredito parcial da sessão 1: sem bugs bloqueantes (3 bugs: 1 Média, 2 Baixa). Superado pelo veredito final (seção 10).

## 2.1 Resumo da sessão 2

| Cenário | Status | Achados |
|---|---|---|
| S33 Retentativas e prazo da rede | EXECUTADO, ok | |
| S34 Prazo de 15 s da API lenta | EXECUTADO, ok; RISCO R-06 (esqueleto por 15 s sem mensagem, aprovado como Risco) | R-06 |
| S36 API parada, rede cortada e recuperação | EXECUTADO, ok; RISCO R-07 | R-07 |
| S39 A carteira real do Matheus, só leitura (B) | EXECUTADO, ok; OBSERVADO (taxa de 6 casas aparece com 2) | R-08 |
| S40 Foco no `<h1>` em toda troca de rota (R2) | EXECUTADO, ok em Chromium e Firefox | |
| S41 Teclado sem mouse (J-02) | EXECUTADO, ok (Alt+Seta esquerda real: NÃO EXECUTADO) | |
| S43 Fonte em 200%, zoom 200% e 400%, espaçamento | EXECUTADO, **BUG QA-W3-04 (Alta)**; amplia QA-W3-03 | QA-W3-04, QA-W3-03 |
| S45 Número que sobe e movimento reduzido (CA-26) | EXECUTADO, ok em Chromium e Firefox | |
| S47 Acessibilidade: axe, contraste, Lighthouse | EXECUTADO, ok (axe 0 violações em 52 estados; Lighthouse 100 nas quatro auditorias) | R-09 |
| S49 Firefox: a jornada, as telas e as diferenças | EXECUTADO, ok; **BUG QA-W3-05** (Baixa, forced-colors) | QA-W3-05 |
| S53 Encerramento e estado final | EXECUTADO (seção 9) | |

**Bugs no total: 5.** Alta: 1 (QA-W3-04). Média: 1 (QA-W3-01). Baixa: 3 (QA-W3-02, QA-W3-03, QA-W3-05). Riscos: R-01 a R-09.
**Veredito final: COM BUGS BLOQUEANTES** (QA-W3-04). Ver a seção 10.

## 3. Cenários

### S1. Linha de base e proteções — EXECUTADO, ok

- (1) Ambiente registrado (seção 1.1).
- (2) `curl /health` em 4310 e 4311: `Healthy` nos dois. O proxy da 4311 **não** caiu no Apache (a resposta foi
  `Healthy`, não HTML).
- (3) `curl -sI http://127.0.0.1:8080/`: `HTTP/1.1 200 OK`, `Server: Apache`, `Last-Modified: 26 Abr 2024`. É o Apache
  esperado, que não é a API.
- (4) `/inicio` em 4310 com a stack vazia: console sem erro nem aviso; requisições só à origem `127.0.0.1:4310`
  (HTML, 5 fontes `woff2`, `GET /api/Portfolio/summary`); nenhuma outra origem (D-10).
- (5) `localStorage` = `{}`, `sessionStorage` = `{}`, `document.cookie` = ``; `<html lang="pt-BR">`; viewport
  `width=device-width, initial-scale=1, viewport-fit=cover` (sem `user-scalable=no`). Fontes: na primeira visita (sem
  números) carregam **duas** famílias (Space Grotesk 500/600, Inter 400/500/600); a **JetBrains Mono** (400/500) só
  carrega quando há valores na tela (conferido na Início com dados). OBSERVADO: o roteiro esperava 3 famílias já na
  primeira visita; não é defeito, o navegador só baixa o que usa.
- (6) Guarda F17 instalada num contexto: `fetch('/api/Assets', {method:'POST'})` de dentro da página foi **abortado**
  (`Failed to fetch`) e o `GET /api/Portfolio/summary` passou (200). O listener registrou `ESCRITA TENTADA POST` só
  por causa desse teste deliberado. Nenhuma outra escrita em toda a sessão: todas as requisições do app foram `GET`.
- Ambiente C (Storybook, 6107): **NÃO EXECUTADO**. Nenhum cenário da sessão 1 usa o Storybook; o
  `build-storybook` não foi rodado.
- Ambiente B: só o `GET /health` pela 4311 e `HEAD`/`GET` direto em 8080 (leitura). Nenhuma tela aberta nem F17 usada
  em B nesta sessão (S39 fica para a sessão 2).

### S3. Rótulos pela data usada: hoje, passada, futura, e o relógio — EXECUTADO, ok; RISCO R-01

Início e Detalhe (QA-CDB 100% CDI), 1280, Chromium. Cada texto foi conferido por inteiro:

| Caso | Início | Detalhe |
|---|---|---|
| sem `?data=` (API devolveu `2026-12-03` = hoje em SP) | "Se você resgatar tudo hoje, recebe"; "valores de hoje, 03/12/2026"; barra "Composição do valor de hoje" | "Se você resgatar hoje, recebe"; coluna "Recebe hoje" |
| `?data=2026-12-02` (ontem) | "Se você tivesse resgatado tudo em 02/12/2026, teria recebido"; "valores de 02/12/2026"; barra "Composição do valor em 02/12/2026" | "Se você tivesse resgatado em 02/12/2026, teria recebido"; coluna "Recebia em 02/12/2026" |
| `?data=2026-12-03` (hoje explícito) | igual ao "sem data": "hoje" | igual |
| `?data=2026-12-04` (amanhã) | "Em 04/12/2026, se resgatar tudo, você recebe"; barra "em 04/12/2026" | "Em 04/12/2026, se resgatar, você recebe"; coluna "Recebe em 04/12/2026" |

- Relógio (F15) `2026-12-04T01:30:00Z` (22h30 de 03/12 em SP, já dia 04 em UTC): `?data=2026-12-03` = "hoje" e
  `?data=2026-12-04` = "Em 04/12/2026 ... você recebe" (depois de hoje), na Início e no Detalhe. Repetido com
  `timezoneId: 'Asia/Tokyo'` e `locale: 'en-US'`: mesmo resultado (o "hoje" é o de São Paulo, D-07 cumprido).
- Virada: com o relógio em `2026-12-03T02:59:59Z` (23h59 de 02/12 em SP), `?data=2026-12-02` é "hoje" e
  `?data=2026-12-03` é "Em 03/12/2026 ...". Em `03:00:00Z`, `?data=2026-12-02` vira "teria recebido" e
  `?data=2026-12-03` vira "hoje". A virada é exata.
- Extra: relógio em 02/12 e sem `?data=` (a API devolve 03/12, que é amanhã para o navegador): a tela mostra
  "Em 03/12/2026, se resgatar tudo, você recebe", **não** "hoje". Correto (o princípio de não afirmar o que não é).
- Página aberta na virada: **RISCO R-01** (ver seção 5).
- Console e rede limpos.

### S6. Avisos de estimado e projetado — EXECUTADO, ok

Verificação cruzada com a API (`/api/Portfolio/summary`, por posição) em `?data=2027-03-03`, sem `?data=` (hoje),
`?data=2026-09-01` e `?data=2026-12-04`:

- Projetado (`2027-03-03`): "cerca de" no número dominante e no "ficou para você" (linha de apoio), **nunca** em "Você
  colocou" (linha de apoio e legenda); aviso "Para 03/03/2027, supomos que o CDI e a inflação mais recentes se mantêm
  até lá. É uma estimativa, não uma garantia."; rótulo "Em 03/03/2027, se resgatar tudo, você recebe".
- Estimado (sem data): "A inflação mais recente ainda não saiu. Usamos a última publicada para estimar QA-Tesouro
  IPCA+ 6%."; "cerca de" **só** no cartão do investimento com `isEstimated`/`isProjected` na API: **zero divergência**
  entre os 15+ cartões e os indicadores da API (script `s6lib.mjs`).
- Os dois avisos juntos: os dois, na ordem estável estimado depois projetado, depois da nota do Tesouro e da lista.
- `?data=2026-09-01`: nenhum aviso e nenhum "cerca de".
- `rf-notice` de informação, **sem** `role="alert"` (nenhum `role` no elemento nem nos filhos).
- Nomes: com 1 nome, o nome; com **4** nomes (cadastrados `QA-IPCA segundo`, `QA-IPCA terceiro` e um com HTML), a
  lista "A, B, C e D" (vírgulas e "e").
- Nome com HTML (`QA-<b>IPCA html</b> <img src=x onerror=alert(1)>`): aparece como texto no aviso; 0 `<img>` e 0 `<b>`
  injetados em `<main>`; nenhum `dialog`; `{{1+1}}` aparece literal.
- **NÃO EXECUTADO** (parte): listas de **2** e de **3** nomes. Os investimentos IPCA+ da stack ficam todos estimados ao
  mesmo tempo (os depósitos são de 2025), então não há data que dê só 2 ou 3. Cobertura: T-132 (Vitest).
- Captura: `docs/capturas/qa-w3-s6-projetado-1280.png`, `docs/capturas/qa-w3-s6-projetado-390.png`.

### S8. Primeira visita: stack vazia — EXECUTADO, ok

Feito **antes** de qualquer cadastro (banco novo). `/inicio` sem `?data=`:

- `<h1>` "Comece pelo seu primeiro investimento"; símbolo da marca (o "+"); botão "Cadastrar investimento"; **nenhum**
  "R$", **nenhum** seletor de data, nenhuma barra. Título da aba "Início — Rende".
- A árvore de acessibilidade: `link "Pular para o conteúdo"`, `banner` (marca, `navigation "Principal"` com 4 links),
  `main` (`heading level=1`, `link "Cadastrar investimento"` com `href=/investimentos/novo`), `contentinfo`. Tab 1 =
  "Pular para o conteúdo", Tab 2 = "Rende", Tab 3 = "Início" (o foco inicial é no documento, como esperado).
- O botão leva a `/investimentos/novo` (rota da W2, só `<h1>`); o foco vai para o `<h1>` "Cadastrar investimento" (R2).
- `?data=2026-09-01` com a carteira vazia: **não** é primeira visita: seletor, "Ver os valores mais recentes",
  "Nenhum investimento seu tinha depósito até 01/09/2026."; `<h1>` "Início".
- `?data=abc`: o parâmetro é retirado (`/inicio`) e a tela vira primeira visita; a API foi chamada **sem** `referenceDate`.
- 390 px e 1280 px sem rolagem horizontal. Console limpo.
- M2 ("Início" antes do convite) OBSERVADO, não reaberto.
- **NÃO EXECUTADO:** comparação visual com o artboard `Vazio` do canvas (o canvas é um artefato do claude.ai e não
  está acessível a esta sessão; foi comparado com o texto da spec). Pede olhar humano.
- Capturas: `docs/capturas/qa-w3-s8-primeira-visita-1280.png`, `...-390.png`, `docs/capturas/qa-w3-s8-vazio-com-data-1280.png`.

### S11. Erro da Início: conexão e 400 da API — EXECUTADO, ok; OBSERVADO; RISCO R-02, R-03

- (1) Conexão (`route.abort`): durante a carga, `<h1>` "Início" presente, `aria-busy="true"`, seletor visível. Três
  tentativas (instantes 154 ms, 669 ms e 2.172 ms: 1 + 2 repetições com recuo). Depois: aviso `role="alert"` "Não
  conseguimos carregar seus investimentos. Seus dados continuam salvos." e "Tentar de novo"; seletor visível; nenhum
  valor na tela.
- (2) "Tentar de novo" com `abort` ainda ligado: passa por `aria-busy` e **recria** o alerta (anúncio `alert:` visto no
  espião F12 aos 2.099 ms), 3 novas tentativas; o foco vai para o `<h1>` (também quando a nova tentativa falha).
  Com `unroute`: os valores aparecem e o foco fica no `<h1>` (T-137).
- (3) 400 real: `?data=2099-12-31`: a mensagem da API como está (L-07 OBSERVADO, ver R-03) e "Escolher outra data", que
  leva o foco ao campo de data. Nenhum JSON cru, "Bad Request", stack ou "undefined".
- (4) `?data=2026-02-30` (formato ok, data impossível): a API respondeu no envelope (400 "O valor do campo
  'referenceDate' é inválido."); a tela mostra essa mensagem, com o campo de data **vazio**, "Tentar de novo", "Escolher
  outra data" e "Ver os valores mais recentes". Nunca tela em branco.
- (5) Duplo clique em "Tentar de novo": 4 requisições (a 1ª cancelada pelo `switchMap` 1 ms depois, e a nova cadeia de 3
  tentativas). Uma requisição a mais que o ideal, sem efeito visível: **RISCO R-02**.
- (6) Erro depois de dados na tela (troca de data com `abort`): o aviso **substitui** os valores (nada de valores
  antigos sob o aviso); o foco continua no campo de data. Bom.
- (7) `axe` no estado de erro: fica para o S47 (sessão 2).
- Console: só os `Failed to load resource` das próprias requisições abortadas. Capturas:
  `docs/capturas/qa-w3-s11-erro-conexao-1280.png`, `...-erro-apos-dados-1280.png`, `...-400-1280.png`.

### S15. Hoje contra o vencimento — EXECUTADO, ok; OBSERVADO (L-07)

`QA-CDB curto` (vence 2026-08-20), `QA-CDB vencido` (2026-06-01), `QA-Tesouro IPCA+ 6%`, com F14 (valores da tela
contra `/projection` de hoje e do vencimento):

- `2026-08-10` (antes): cartão "No vencimento" (`<h2>`), "Se você esperar até o vencimento, recebe", R$ 802,08, "em
  20/08/2026", **sem** "cerca de" (nada projetado). Valor de hoje e do vencimento batem com a API.
- `2026-08-19` (um dia antes): o cartão aparece.
- `2026-08-20` (igual) e `2026-09-01` (depois): **sem** cartão; "Venceu em 20/08/2026. Os valores acima são os do
  vencimento."; linha "venceu em 20/08/2026".
- `QA-CDB vencido` (data padrão): "venceu em 01/06/2026", "Venceu em 01/06/2026. Os valores acima são os do vencimento.",
  valores = os do vencimento (R$ 6.387,67 na tela e na API; a `referenceDate` da resposta é a pedida, RN-02).
- `QA-Tesouro IPCA+ 6%` (data padrão): "cerca de" no valor de hoje e no do vencimento (ambos `isProjected`/`isEstimated`
  na API) e o aviso "Supomos que o CDI e a inflação mais recentes se mantêm até o vencimento. É uma estimativa, não uma
  garantia."; asterisco só no valor de hoje (não no do vencimento).
- Erro **só** do vencimento (`abort` apenas em `referenceDate=2035-01-02`): o cartão mostra "Não conseguimos carregar
  seus investimentos. Seus dados continuam salvos." com `role="alert"` e "Tentar de novo" **próprio**; número `hero`,
  barra, tabela e régua continuam. Cada clique faz 3 tentativas **só** da chamada do vencimento; com `unroute`, o cartão
  recupera (valor "cerca de R$ 4.497,60" + aviso) e o foco vai ao `<h2>` "No vencimento". Nunca as duas mensagens
  juntas.
- 400 **só** no vencimento (`QA-CDB 2051`, vence em 2051-06-01): a mensagem da API no cartão ("Data 2051-06-01 fora do
  período coberto pelo calendário (2020-01-01 a 2050-12-31)."), com "Tentar de novo"; resto de pé. L-07 OBSERVADO.
- Observação (Baixa, não reaberta): a mensagem de erro do cartão do vencimento diz "seus investimentos" (texto da lista
  na Início) numa tela de um investimento só; ver R-04.
- Capturas: `docs/capturas/qa-w3-s15-erro-do-vencimento-1280.png`, `docs/capturas/qa-w3-s15-400-so-no-vencimento-1280.png`.

### S16. Seus depósitos: a tabela — EXECUTADO, ok; BUG QA-W3-03 (Baixa)

Cada linha da tabela foi conferida contra a API (`s16.mjs`): valor depositado, data, alíquota (`compact`), dica de IOF só
com `iofFreeDate`, "o imposto cai para X% em ..." só com `nextTaxRate`/`nextTaxRateDate`, valor final, "cerca de" só
com indicador. **Zero divergência** em todos os casos:

- `QA-CDB 100% CDI` `?data=2026-09-01`: 2 depósitos, **do mais antigo para o mais recente** (R$ 1.000,00 em 03/02/2025,
  depois R$ 500,00 em 03/08/2026); "17,5%" e "22,5%" (nunca "17,50%"); "+ R$ 237,30", "− R$ 41,53 de Imposto de Renda";
  no 2º depósito "− R$ 0,16 de IOF (3% do rendimento)" **e** "o IOF deixa de ser cobrado em 02/09/2026"; coluna
  "Recebia em 01/09/2026"; `<caption>` "Seus depósitos"; cabeçalhos `Depósito`, `Imposto de Renda`, `Rendeu`.
- `QA-CDB curto` (`2026-08-10`): IOF cobrado e **sem** a dica (`iofFreeDate` nulo). Sem dica de próxima faixa.
- Depósito com mais de 30 dias: nenhuma linha nem dica de IOF.
- `QA-LCI 90% CDI`: "sem Imposto de Renda", sem linha de IR, sem IOF nem dica.
- `QA-Tesouro IPCA+ 6%`: "cerca de" em Rendeu, Imposto de Renda e valor final, **não** no valor depositado; asterisco e
  "(veja a nota)" no valor final.
- **Empate** de data (`QA-Empate`: 3 depósitos em 2025-02-03: R$ 700,00, R$ 300,00 e R$ 123,45): ordem igual à da API
  (por `positionId`) em 4 cargas seguidas, sem mudar.
- Descrição: "1 depósito" (singular) em `QA-CDB curto`; em `QA-Sem depósito` a parte "· N depósitos" some e a tela
  mostra "Nenhum depósito ainda." e "Registrar depósito".
- `QA-Sete dígitos` e `QA-Dez dígitos` (R$ 9.999.999.999,99): tabela e página sem rolagem horizontal em 1280, 390 e 360.
  Ver **QA-W3-03** (quebra feia do número dominante em 390 px).
- Capturas: `docs/capturas/qa-w3-s16-detalhe-1280.png`, `...-detalhe-390.png`, `...-sem-deposito-1280.png`,
  `...-dez-digitos-390.png`, `...-dez-digitos-hero-390.png`.

### S21. 404, id inexistente e id malformado — EXECUTADO, **BUG QA-W3-01** (Média)

Chromium e Firefox (comportamento igual nos dois). Cada URL por recarga fria, espera de 10 s:

| URL | Resultado |
|---|---|
| GUID válido inexistente (com e sem `?data=`) | OK. `<h1>` "Investimento não encontrado", "Não encontramos este investimento.", link "Ir para o início" (leva `/inicio?data=2026-09-01` quando havia data), `title` "Investimento não encontrado — Rende", **sem** seletor, **sem** "Tentar de novo". A API respondeu 404 duas vezes (uma por chamada) e o retry **não** repetiu (T-94) |
| `/investimentos/abc`, `/0`, `/-1`, `/%20`, e id de 500 caracteres | **BUG QA-W3-01**: a API devolve 400 e a tela mostra o erro de carga (não o "não encontrado") |
| `/investimentos/%00` | idem, com "Ocorreu um erro inesperado. Tente de novo." |
| `/investimentos/%E0%A4%A`, `/investimentos/..%2F..%2Fetc` | O `serve-static` devolve 404 **antes do app** (sem título, sem `<h1>`). Não é do app: **RISCO R-05** |
| `<GUID real>/` (barra final), `<GUID real>?data=2026-09-01&x=1`, `<GUID em MAIÚSCULAS>` | Abrem normalmente (a API aceitou as maiúsculas) |
| `<GUID real>/editar` | Rota da W2 (só `<h1>` "Editar investimento"), **sem** chamada à API |

Também: o 404 não mostra seletor; título da aba correto; nenhum erro de console além dos `404` de rede esperados;
nenhum `dialog`; nenhuma origem externa. `axe` e foco no `<h1>` ficam para o S40/S47.
Capturas: `docs/capturas/qa-w3-s21-404-1280.png`, `docs/capturas/qa-w3-s21-id-malformado-1280.png`.

### S26. Datas inválidas e impossíveis na URL — EXECUTADO, **BUG QA-W3-02** (Baixa)

As 41 variantes da tabela do roteiro (itens 1 a 25, com as sub-variantes), por recarga fria, na **Início** e no
**Detalhe**, em **Chromium e Firefox**: no Firefox o resultado foi idêntico ao do Chromium em todas as 82 execuções
(só mudou a ordem de chegada de respostas). Resumo:

- Formato inválido (1 a 7, 16, 18 a 20, 22): o `?data=` é **retirado** da URL (`replaceUrl`; `history.length` não
  cresce), a API é chamada **sem** `referenceDate`, a tela é a "sem data". Duas datas (16) e `data[]`/`data[x]` (17):
  tratados como ausentes, sem exceção (17 mantém o parâmetro estranho na URL, o que é inofensivo).
- Formato ok e data impossível (8, 9, 11, 12a): vai à API (`referenceDate` na requisição), que responde 400 (envelope);
  a tela mostra a mensagem, o campo de data **vazio**, "Ver os valores mais recentes", "Tentar de novo" e "Escolher
  outra data"; nenhuma linha "valores de 30/02/2026". Detalhe: `<h1>` "Investimento", como a spec manda.
- Válidas: `2028-02-29` (10), `2026-12-04`, `2027-03-03` (15: aviso e "cerca de"), `2026-12-25` e `2026-09-06` (25: a
  API aceita fim de semana e Natal; a tela mostra a data pedida, que é a que a API devolveu).
- Antigas (12b, 13): `0001-01-01` e `1900-01-01` = vazio com data ("Nenhum investimento seu tinha depósito até
  01/01/1900.", e no Detalhe "Nenhum depósito deste investimento até ..."), com seletor e "Ver os valores mais recentes".
- Futuro distante (14): na Início, `2099-12-31` e `9999-12-31` dão 400 com a mensagem da API (ver R-03: ela cita a data
  de vencimento de um investimento da stack, 2051-06-01, não a data pedida); `2051-01-01` a API **aceitou** (200).
  No Detalhe, a API aceita todas. Telas decentes nos dois casos.
- Scripts e HTML (20): nada executado nem refletido (0 `dialog`); `<script>` na URL é retirado.
- Maiúsculas (23): `?DATA=` e `?Data=` ignorados; a API pedida sem data. Âncoras (24): não quebram nada.
- Duas ocorrências **não** previstas no roteiro: ver **QA-W3-02** (`%` solto em qualquer parte da query).
- Arquivos de saída: `scratchpad/s26-inicio-chromium.txt`, `s26-detalhe-chromium.txt`, `s26-*-firefox.txt`.

### S28. Voltar, Avançar e recarregar com a data na URL — EXECUTADO, ok (Chromium e Firefox)

- Início: `/inicio` → aplicar `2026-09-01` → `2026-03-02` → data vazia → "Ver os valores mais recentes"; Voltar 4 vezes e
  Avançar 4 vezes: em **cada passo** a URL, o campo de data, a linha "valores de ...", o valor e o `title` batem com a
  URL. A "data vazia" foi `2023-01-15` (ver nota abaixo). Mesma sequência no Detalhe (com `2025-01-15`, que no
  Detalhe de `QA-CDB 100% CDI` é "Nenhum depósito deste investimento até 15/01/2025.").
- Recarregar em cada ponto: a mesma visão; `history.length` não cresce com o recarregar nem com os Voltar/Avançar;
  "Ver valores" com a data atual 5 vezes: **nenhuma** entrada nova (13 antes e 13 depois).
- Entre Início e Detalhe (Início `?data=2026-09-01` → cartão → Detalhe → troca de data → Voltar → Voltar): o `?data=`
  acompanha; Voltar 2 chega à Início com `?data=2026-09-01`; Avançar 2 vezes volta.
- Foco: Voltar/Avançar que só muda a query **não** mexe no foco (T-84); o que muda de rota leva o foco ao `<h1>`.
- Voltar **durante a carga** (atraso de 3 s na 2ª data; Voltar antes de chegar): a resposta tardia **não** sobrescreve a
  tela (continua `01/09/2026`, T-100). Voltar a uma data que agora daria erro de rede: aviso "Não conseguimos carregar
  ..." e "Tentar de novo".
- Valor digitado e **não aplicado** (`2024-05-05`) e depois Voltar: o campo mostra o **da URL** (`2026-09-01`), o digitado
  é descartado. OBSERVADO: comportamento consistente; fica para o Matheus aprovar como decisão.
- Nota sobre o roteiro: a data `2025-01-15` do roteiro (S9, S28) **não** é "vazio com data" na Início com o conjunto
  base, porque `QA-CDB régua`, `QA-CDB vencido` e `QA-Tesouro vencido` têm depósitos de 2024. Usei `2023-01-15`.
- Firefox: linha a linha igual ao Chromium (só o `history.length` inicial muda: 1 em vez de 2).

### S29. Troca rápida de data e resposta fora de ordem — EXECUTADO, ok

- 10 trocas em sequência rápida (digitar, `Enter`): ao final URL, campo, linha da data e valor são os da **última**
  (05/10/2026), e o valor "R$ 12.080.167.967,84*" = a API formatada. Foram enviadas 9 requisições para 10 trocas (as
  anteriores foram canceladas).
- Resposta fora de ordem com atraso real (`route.continue()` atrasado): A (4 s) depois B (200 ms): a tela vai de
  "05/10" (com `aria-busy`) direto para B ("02/03/2026") e **nunca** volta a A, mesmo depois dos 4 s; invertendo (A 200 ms,
  B 4 s): fica no valor anterior com `aria-busy="true"` até B chegar. Em nenhum momento o esqueleto volta; o campo de
  data é o **mesmo elemento** (F18) e o foco **não sai** dele.
- Trocar de data enquanto o número sobe: ele recomeça de R$ 0,00 e termina em "R$ 11.291.454.551,51", igual à API (84
  quadros em 1,4 s; uma queda na sequência, que é o reinício).
- Trocar a data e navegar ("Meus investimentos") antes da resposta: nenhuma atualização depois de sair, nenhum erro
  de console; a URL carrega o `?data=` (`/investimentos?data=2026-05-06`, UI-08).
- Anúncio: o texto único "Valores de 02/03/2026" (`polite`); o espião F12 desta sessão registrou várias linhas porque
  conta toda mutação do DOM (o número sobe em paralelo), não anúncios: **conferir no S32/S47 com leitura real**.

## 3.1 Cenários da sessão 2

### S33. Retentativas e prazo da rede — EXECUTADO, ok

Ambiente A, Chromium; só `route.continue()` e `route.abort()` (nunca `fulfill`). Scripts `s33.mjs`.

- Corte da rede com `route.abort('connectionrefused')`: 1 chamada original e **2 retentativas**, nos instantes **0, 517 e 2025
  ms** (espera de cerca de 0,5 s e 1,5 s). Depois disso, o estado de erro com "Tentar de novo". Nunca mais de 3 chamadas
  por tentativa.
- Resposta 400 e 404 da API (data impossível, id inexistente): **nenhuma** retentativa (1 chamada).
- 502 em texto puro do `serve-static` (API parada): a tela mostra a mensagem em português; o texto do servidor
  ("Bad Gateway" e afins) **não aparece** na tela.
- Detalhe: cada uma das 3 chamadas (`/Assets/:id`, `/projection`, `/projection?referenceDate=vencimento`) faz as suas
  retentativas; o cartão "No vencimento" falha sozinho sem derrubar a tela (conferido também no S15).

### S34. Prazo de 15 s da API lenta — EXECUTADO, ok; RISCO R-06

- Resposta atrasada além do prazo: aos **15 s** o prazo geral estoura e a tela vira o estado de erro com "Tentar de novo".
  O prazo é de **toda** a chamada (já com as retentativas dentro dele) e **recomeça** quando se troca a data.
- Aba escondida (6): **NÃO EXECUTADO**, o Playwright deste ambiente não emula aba em segundo plano.
- **RISCO R-06** (aprovado como Risco, não bug): o esqueleto fica 15 s sem nenhuma mensagem de "estamos carregando
  devagar". Ver a seção 5.

### S36. API parada, rede cortada e recuperação — EXECUTADO, ok; RISCO R-07

- `docker compose -f e2e/compose.yml -p rende-qa stop api` (a API da stack de teste; a do Matheus não foi tocada): a Início
  e o Detalhe mostram o estado de erro em português ("Não conseguimos carregar..."), com "Tentar de novo"; **sem** texto
  técnico, sem "erro:" e sem "Bad Gateway". Captura
  `docs/capturas/qa-w3-s36-api-parada-1280.png`.
- `context.setOffline(true)` com a página já aberta e depois ao navegar: o mesmo estado de erro; ao voltar a rede e
  apertar "Tentar de novo", os valores voltam, sem recarregar a página.
- API religada (`start api`) e "Tentar de novo": recupera. Sem erro de console do app.
- **RISCO R-07:** a janela de retentativas (cerca de 2 s) é **menor** que o tempo de reinício de um contêiner da API; quem
  abre a tela no meio de um reinício vê o erro e precisa tocar em "Tentar de novo". Aceitável; ver a seção 5.

### S39. A carteira real do Matheus, só leitura (ambiente B) — EXECUTADO, ok; OBSERVADO

Guarda F17 instalada antes de abrir a página, em todo contexto. A carteira dele é grande (centenas de posições, dezenas de
investimentos; os nomes têm o prefixo `QA-`, resíduo de testes antigos). **Nenhum valor, nome ou id foi copiado para este
relatório; as capturas de B ficam no scratchpad.**

- (1) `/inicio` sem data: a data usada é a que a API devolve (um dia antes de "hoje", por isso "teria recebido" e
  "valores de dd/mm"), `cerca de` no número dominante porque há Tesouro IPCA+ estimado (`isProjected: true` na API).
  Total investido, total líquido e imposto da tela **idênticos** à API (`GET /api/Portfolio/summary`), formatados em
  pt-BR. Cartões na tela = investimentos do `byAsset` da API + o botão "Cadastrar investimento".
- (2) Datas: passado (`2026-06-01`), hoje, amanhã e um ano depois: o total líquido, o investido e o imposto de cada uma
  batem com a API (`?referenceDate=`); "cerca de" aparece **só** onde a API diz `isProjected` (passado: nenhum; as outras:
  presente). `1900-01-01` e `2018-01-01`: vazio com data ("Nenhum investimento seu tinha depósito até ..."), igual à
  API (`positionCount` 0).
- (3) Detalhe de 8 investimentos escolhidos por formato: nome de 119 caracteres sem espaço, nome com símbolos, vencido,
  vence em até 30 dias, taxa com 6 casas, Tesouro IPCA, LCA, e um com 17 depósitos. O "hoje" (ou "teria recebido") e o
  "no vencimento" de cada um **batem** com `/projection` e `/projection?referenceDate=vencimento` (GET direto). O `<h1>` é
  o nome inteiro (o de 119 caracteres quebra em linhas sem estourar a tela, 390 e 1280 sem rolagem horizontal).
  Investimentos sem depósito mostram "Nenhum depósito ainda." com o botão.
- (4) O que o conjunto sintético não prevê: nomes de 119 caracteres e com símbolos (ok); 12 investimentos vencidos ("venceu
  em dd/mm/aaaa", ok); Tesouro IPCA com "cerca de" e nota (ok); depósitos no mesmo dia (ok); valores de 9 dígitos no total
  da Início (ok, ver QA-W3-03 para a quebra de linha em larguras pequenas). **OBSERVADO (R-08):** uma taxa pré-fixada
  com **6 casas decimais** na API aparece como "12,12% ao ano" (o `rf-percent` mostra no máximo 2 casas). Dado irreal
  (resíduo de teste da API), sem efeito financeiro (o front não calcula); registrado só como formato.
- (5) L-07 observada, não reaberta (nenhum 400 apareceu nas datas usadas).
- (6) RNF-05: tempo da navegação até o número em tela, com a carteira real: Início de **232 a 429 ms**, Detalhe de **202 a
  260 ms** (Chromium local, API local). Bem dentro do critério aprovado.
- (7) Nenhum `ESCRITA TENTADA`; todas as requisições do app em B foram `GET` (7 `GET` na rodada de datas, nenhum outro
  método). Console limpo. Em 390 px: Início (muito longa) e Detalhe sem rolagem horizontal.

### S40. Foco no `<h1>` em toda troca de rota (R2) — EXECUTADO, ok (Chromium e Firefox)

Com movimento permitido e com movimento reduzido; Chromium e Firefox. Scripts `s40.mjs`.

- Início → Detalhe com `Enter` no cartão (resposta atrasada 3 s): o foco vai para o `<h1>` (`tabindex=-1`) **logo**, ainda
  com o texto "Investimento"; quando o nome chega, é o **mesmo** `<h1>` (o foco não se perde nem recomeça). Tab seguinte:
  "Editar".
- Voltar e Avançar: o foco vai para o `<h1>` da tela de destino. Clique do mouse no cartão: o foco também vai para o
  `<h1>`, **sem** anel (foco por mouse). Por teclado o `<h1>` mostra o anel de `:focus-visible` (2 px).
- Troca de `?data=` dentro da mesma tela e mudança de `#fragmento`: o foco **não** é tirado do campo de data.
- Rotas da W2 pelo menu (Meus investimentos, Depósitos, CDI e inflação, Início), "Como esse projeto foi feito", marca
  "Rende" e "Cadastrar investimento": `<h1>` focado em todas. `/xyz` por recarga fria: documento (foco no início) e `<h1>`
  "Página não encontrada"; o link volta para a Início com foco no `<h1>`.
- "Pular para o conteúdo": `Enter` leva o foco para `<main id="conteudo">`; o Tab seguinte é o campo de data.
- 3 trocas rápidas de rota: o foco termina no `<h1>` da última. Estados do `<h1>`: dados, carregando, erro, vazio com data
  e 404 têm todos um `<h1>`.
- Linha do tempo (spec P2): o foco chega **durante** a View Transition (foco aos 69 ms, transição termina aos 359 ms), como a
  spec manda (espera o `updateCallbackDone`, não o `finished`).
- Firefox 159 tem `document.startViewTransition` e se comporta igual. Console limpo nos dois.
- **OBSERVADO:** com o foco no `<h1>`, o Tab seguinte pula o link "← Início" (ele vem **antes** do `<h1>` no documento);
  quem quer voltar usa Shift+Tab. Comportamento esperado do foco programático.

### S41. Teclado sem mouse (J-02) — EXECUTADO, ok; NÃO EXECUTADO (parte)

- Ordem de Tab da Início (30 paradas: 6 do cabeçalho, o campo de data com 4 segmentos, "Ver valores", "Ver os valores mais
  recentes", os dois botões, 15 cartões, o rodapé) e do Detalhe: lógica, sem saltos e **sem armadilha** (Tab sai do
  documento no fim; Shift+Tab volta na ordem inversa).
- Anéis de foco visíveis em campo (anel no contêiner do campo), botões e cartões (anel no cartão). Capturas
  `docs/capturas/qa-w3-s41-foco-campo-1280.png`, `...-foco-botao-1280.png`, `...-foco-cartao-1280.png`. (As marcas
  `[SEM ANEL]` do roteiro eram falso positivo do meu medidor: o anel está no invólucro ou no `::after`.)
- J-02 por teclado do começo ao fim: Início → `Enter` no cartão → Detalhe → `Tab` (Editar) → voltar. Também a 390 px,
  640 px com 2x e 320 px com 4x (zoom): a ordem não muda e nada fica escondido atrás da barra de baixo.
- **NÃO EXECUTADO:** Alt+Seta esquerda (o gesto real do navegador não é emulado); coberto por `goBack` no S28 e S40.

### S43. Fonte em 200%, zoom 200% e 400%, espaçamento de texto — EXECUTADO, **BUG QA-W3-04 (Alta)**; amplia QA-W3-03

Fonte pelo **método B**: a preferência real do navegador, em Chromium (perfil temporário, `default_font_size` 32) e em Firefox
(`font.size.variable.x-western` 32). Conferido: `html` = 32 px, `h1` 40 px (R1 cumprido: os tamanhos acompanham a fonte).
Scripts `s43.mjs`, `s43b..f.mjs`, `s43z.mjs`, `s43t.mjs`. Estados: Início com dados, vazia e com erro; Detalhe com dados,
sem depósito, 404; "Não encontrada"; `QA-Sete dígitos`; larguras 1280, 640, 390, 360 e 320.

- **BUG QA-W3-04 (Alta):** com fonte em 200%, a tabela "Seus depósitos" **corta a última coluna** entre 641 e cerca de 1000 px
  de largura, e em 1280 px com um depósito de sete dígitos. Não há rolagem nem outro jeito de ler a coluna.
- Início em 390, 360 e 320 px com `QA-Dez dígitos`: rolagem horizontal da página (`scrollWidth` 419). **Amplia o QA-W3-03**
  (valor de 10 a 11 dígitos); com valores até sete dígitos, não há rolagem em nenhuma largura.
- 1280 e 640 px com dados normais, 390/360/320 sem os valores extremos: sem rolagem horizontal, sem corte, rodapé não fica
  sob a barra de baixo, último link alcançável.
- **Zoom 200% e 400%** (equivalente: viewport 640 e 320 px com `deviceScaleFactor`): layout em cartões, sem rolagem horizontal,
  nada cortado. **Espaçamento de texto** (WCAG 1.4.12: altura da linha 1,5, parágrafo 2x, letras 0,12 e palavras 0,16 da
  fonte): sem corte nem sobreposição.
- Firefox: mesmos números do Chromium no método B (inclusive o corte de 1280 com sete dígitos e a rolagem a 390 com
  dez dígitos).
- **NÃO EXECUTADO:** Ctrl e + manual (aprovado como NÃO EXECUTADO; o método B e o zoom por `deviceScaleFactor` cobrem).
- Capturas: `docs/capturas/qa-w3-s43-chromium-B-tabela-cortada-900.png`, `...-tabela-sete-1280.png`, `...-tabela-dez-1280.png`,
  `...-tabela-cdb-1280.png`, `...-inicio-cartao-dez-390.png`, e as de `A`, `B` e Firefox em 640, 390 e 320, `zoom-2x`,
  `zoom-4x` e `espacamento-1x`.

### S45. Número que sobe e movimento reduzido (CA-26) — EXECUTADO, ok (Chromium e Firefox)

- `no-preference`: só o número **dominante** sobe, de R$ 0,00 ao valor da API em cerca de 900 ms; o valor final é
  **idêntico** ao da API (Início, Detalhe e troca de data); sem "piscada" do valor final antes da contagem; a barra de
  composição, as legendas e as demais colunas não animam.
- Leitor de tela: o texto lido pelo leitor de tela é **constante** (o valor final) durante toda a contagem:
  nada muda a cada quadro.
- `prefers-reduced-motion: reduce`: **um único quadro** com o valor final, sem contagem. Mudança da preferência com a página
  aberta é respeitada na próxima troca de data.
- CPU limitada (CDP `setCPUThrottlingRate`) 6x e 20x: a contagem termina no valor exato da API, sem queda de valor.
- Storybook (6107): as histórias de `rf-amount` ("Movimento reduzido" depende da preferência do sistema, por desenho)
  reproduzem o comportamento.
- **NÃO EXECUTADO:** aba realmente escondida durante a contagem (o ambiente não emula).

### S47. Acessibilidade: axe, contraste e Lighthouse — EXECUTADO, ok; RISCO R-09

- **axe-core** (`@axe-core/playwright`, tags WCAG 2.0/2.1/2.2 A e AA e `best-practice`), Chromium, movimento reduzido: **50
  estados** (25 em 1280 e 25 em 390: Início com dados, projetada, estimada, vazia com data, com erro, carregando, erro de
  conexão, depois de trocar a data e de "Tentar de novo", com foco no seletor e no botão; Detalhe com dados, Tesouro, vencido,
  sem depósito, 404, id malformado, valores extremos, as quatro faixas da régua, erro só do vencimento; "Não encontrada" e
  uma rota da W2) mais a **primeira visita** (1280 e 390), numa stack vazia: **zero violações** nos 52. Só `color-contrast` ficou como
  "incompleto" (1 a 3 nós por estado, texto sobre fundo composto), tratado na conferência manual abaixo.
- **Contraste, medido à mão** (cor calculada sobre o fundo efetivo, 1280): texto de apoio ("recebe", "ficou para você",
  descrição do cartão, rótulos de coluna, dica do IOF, subtítulo da régua, nota do Tesouro, "cerca de") **5,36 a 5,56:1**;
  rótulo do campo de data **16,37:1**; avisos do `rf-notice` **15,77:1**; mensagem de erro **15,27:1** e link do erro
  **13,14:1**; valores negativos ("− R$ ... de Imposto de Renda"/IOF) **7,39:1**; "você está aqui" **12,66:1**; tamanho 22,5% e
  similares **16,37:1**. Todos acima de 4,5:1. O valor **positivo** ("+ R$") não foi achado pelo medidor (o axe não
  acusou): **não medido à mão**.
- **Lighthouse** (MCP `chrome-devtools`, modo navegação, A): Início e Detalhe, desktop e mobile: **Acessibilidade 100**, Boas
  práticas 100, "Agentic browsing" 100, **SEO 90** (única falha: `meta-description` ausente). Relatórios no scratchpad
  (`lh-inicio-*`, `lh-det-*`). Ver R-09.

### S49. Firefox: a jornada, as telas e as diferenças — EXECUTADO, ok; **BUG QA-W3-05 (Baixa)**

Firefox 159.0, janela visível, A (e B só leitura no S39 em Chromium). `s49.mjs`, `s49f.mjs`, `s8v.mjs`.

- (1) Console e rede: nenhum erro nem aviso; nenhuma requisição que não seja `GET`.
- (2) J-02 **por mouse** (Início → cartão → Detalhe → Voltar) e **por teclado** (`Enter` no cartão; Tab seguinte "Editar"; foco no
  `<h1>`): igual ao Chromium. `/` vai para a Apresentação.
- (3) De relance: Início com dados e sem `?data=`; Detalhe de CDB e de Tesouro ("cerca de", nota, "No vencimento"); 404 com
  `<h1>` "Página não encontrada"; datas inválidas (`2026-02-30`: erro com "Ver os valores mais recentes"; `abc` e `2026-9-1`:
  parâmetro retirado; `2099-01-01`: projetado). **Primeira visita** numa stack vazia: `<h1>` "Comece pelo seu primeiro
  investimento", sem "R$" e sem seletor, botão leva a `/investimentos/novo` com `<h1>`. Sem rolagem horizontal em 1280
  nem em 390 px.
- (4) `<input type="date">` do Firefox: segmentos funcionam (digitar `0` `3` no mês muda o valor), **não** aplica a cada
  tecla (0 chamadas à API até o `Enter`), `Enter` aplica e a URL ganha `?data=`; Voltar devolve a URL e o campo. O campo
  mostra `mm/dd/aaaa` (idioma da interface do navegador, não do app: R-05b).
- (5) **View Transitions:** o Firefox 159 tem `document.startViewTransition`; navegação sem erro e foco no `<h1>` (S40).
- (6) `color-scheme: dark` no campo e no `html` (conferido); `animation-timeline` e `:has()` suportados.
- (7) Número que sobe, com `no-preference` e `reduce`: igual ao Chromium (S45).
- (8) Tabela em cartão em 390 px: sem corte; sem rolagem horizontal.
- (9) Fonte em 200% pelo método B: ver S43 (mesmos achados).
- (10) **`forced-colors: active`** (Firefox, real): **BUG QA-W3-05 (Baixa)**, as faixas da régua de imposto somem. No Chromium
  o `forcedColors: 'active'` do Playwright só liga a media query e não troca as cores: não vale como prova.
- (11) `Intl` pt-BR: "R$<NBSP>1.234,50" (U+00A0), "01/09/2026", `Intl.ListFormat` "A, B e C", `<html lang="pt-BR">`. As três
  famílias de fonte locais (Space Grotesk, Inter, JetBrains Mono) em `loaded`.
- Captura: `docs/capturas/qa-w3-s49-firefox-forced-colors-detalhe-1280.png`.

## 4. Bugs

### QA-W3-01  Id de investimento malformado mostra erro de carga ("Tentar de novo") em vez de "não encontrado"
- **Severidade:** Média     **Cenário:** S21     **Navegador:** ambos     **Frequência:** sempre
- **Ambiente:** A; Chromium 159 e Firefox 159; 1280x720; padrão; `http://127.0.0.1:4310/investimentos/abc`
- **Passos:** 1. Subir o app contra a stack de teste. 2. Abrir, por recarga fria, `/investimentos/abc` (também
  `/investimentos/0`, `/investimentos/-1`, `/investimentos/%20`, um id de 500 caracteres e `/investimentos/%00`).
  3. Esperar 3 s. Script: `scratchpad/s21.mjs` (argumento `chromium` ou `firefox`).
- **Esperado:** a pessoa vê "Investimento não encontrado" (`<h1>`, mensagem "Não encontramos este investimento." e
  link para a Início), como no GUID válido inexistente. Fonte: roteiro S21 ("a pessoa deve ver 'não encontrado', não
  'Não conseguimos carregar' com 'Tentar de novo'"), P9, T-156, D-06, UI-04.
- **Obtido:** a API responde 400 (`GET /api/Assets/abc` e `/projection`, 1 chamada cada, sem retry) e a tela é o estado de
  **erro**: `<h1>` "Investimento", seletor de data, alerta "O valor do campo 'id' é inválido." (em `%00`: "Ocorreu um
  erro inesperado. Tente de novo."), botões "Tentar de novo" (não adianta: o id continua errado; refaz 2 chamadas) e
  "Escolher outra data" (sem sentido para um id errado). `title` "Investimento — Rende". O texto cru do id (500
  caracteres) vai na URL da API. Mensagem técnica ("campo 'id'") para uma pessoa leiga.
- **Captura:** `C:\Users\matheuss\Desktop\renda-fixa\renda-fixa-web\docs\capturas\qa-w3-s21-id-malformado-1280.png`
- **Teste que provaria a correção:** Vitest `investment-detail-page.spec.ts` (ou `investment-detail.store.spec.ts`):
  "mostra Investimento não encontrado quando a API responde 400 de id inválido"; Playwright `e2e/detalhe.spec.ts`:
  "um id que não é GUID mostra a página de investimento não encontrado, sem Tentar de novo".

### QA-W3-02  `%` solto ou percent-encoding inválido na query leva silenciosamente a "Apresentação" (`/`), com aviso NG04018 no console
- **Severidade:** Baixa     **Cenário:** S26 (item 21)     **Navegador:** ambos     **Frequência:** sempre
- **Ambiente:** A; Chromium 159 e Firefox 159; 1280x720; `http://127.0.0.1:4310/inicio?data=2026-10-30&outro=1&x=%`
- **Passos:** 1. Abrir, por recarga fria, `/inicio?x=%` (também `/inicio?data=2026-09-01&x=%E0%A4%A` e `/zzz?x=%`).
  2. Ver a tela e o console. Script: `scratchpad/s26b.mjs`.
- **Esperado:** nenhuma exceção e nenhum desvio: ou a Início com a query ignorada, ou a "página não encontrada" (`**`).
  Fonte: roteiro S26 item 21 ("`%` solto sem exceção"), bom senso (um link truncado não deveria jogar a pessoa em
  outra tela).
- **Obtido:** a URL vira `/`, a tela é a "Apresentação" (`<h1>` "Apresentação", título "Rende") e o console traz
  `warning: NG04018`. A pessoa que colou um link cortado em `%` perde a tela e a data sem aviso. `/inicio?x=%25` (válido)
  funciona. Rede: nenhuma chamada à API. A tela não fica em branco.
- **Captura:** saída de `s26b.mjs` (texto): `/inicio?x=%` => `/` | h1=Apresentação | console `NG04018`.
- **Teste que provaria a correção:** Playwright `e2e/rotas.spec.ts`: "uma URL com percent-encoding inválido na query não
  muda de tela" (ou, no mínimo, mostra a página não encontrada) e Vitest `app.config.spec.ts` para o
  `UrlSerializer` tolerante, se for esse o caminho.

### QA-W3-03  Valores de 10 a 11 dígitos quebram em três linhas o número dominante (390 px) e a legenda da barra (1280 px)
- **Severidade:** Baixa (valor irreal para a carteira de uma pessoa)     **Cenário:** S16 (item 10)     **Navegador:** Chromium     **Frequência:** sempre
- **Ambiente:** A; Chromium 159; 390x844 e 1280x720; padrão; `/investimentos/<QA-Dez dígitos>?data=2026-09-01` e
  `/inicio?data=2027-03-03` (carteira com R$ 9.999.999.999,99 depositados)
- **Passos:** 1. Cadastrar `QA-Dez dígitos` (CDB 100% CDI, depósito de 9999999999,99 em 2025-02-03). 2. Abrir o
  Detalhe com `?data=2026-09-01` em 390 px. 3. Abrir a Início com `?data=2027-03-03` em 1280 px e olhar "Você colocou".
- **Esperado:** número sem quebra no meio dos milhares (`rf-amount` com `white-space`/escala), ou ao menos o "R$" na
  mesma linha do número. Fonte: roteiro S13/S16 ("valor de 12 dígitos que quebra feio" é Baixa), DESIGN §5 e §10.1.
- **Obtido:** em 390 px o número dominante "R$ 11.957.735.229,99" ocupa 3 linhas ("R$" / "11.957.735" / ".229,99") com um
  ponto de milhar no início da linha; em 1280 px, na Início, a legenda "Você colocou" mostra "R$" numa linha e
  "10.001.270.291,33" na seguinte. Sem rolagem horizontal; nada cortado. M1 (sete dígitos) continua OBSERVADO e **não**
  é este caso.
- **Ampliado na sessão 2 (S43):** com a **fonte do navegador em 200%** (método B), a Início com `QA-Dez dígitos` tem
  **rolagem horizontal da página** em 390, 360 e 320 px (`scrollWidth` 419; excedem `rf-investment-card__values`,
  `rf-amount` e `rf-amount__label`). Chromium e Firefox. Com valores de até sete dígitos não há rolagem em nenhuma largura.
  Fica em Baixa porque exige as duas condições irreais juntas (valor de 10 a 11 dígitos e fonte em 200%); se o Matheus
  quiser tratar "rolagem horizontal entre 360 e 1440 px" como Alta (roteiro 4.1), este vira Alta.
- **Captura:** `C:\Users\matheuss\Desktop\renda-fixa\renda-fixa-web\docs\capturas\qa-w3-s16-dez-digitos-hero-390.png`,
  `...\qa-w3-s6-projetado-1280.png` (legenda), `...\qa-w3-s43-chromium-B-inicio-cartao-dez-390.png` (200%)
- **Teste que provaria a correção:** Playwright `e2e/layout-valores-extremos.spec.ts`: "o número dominante de 11 dígitos
  não quebra dentro do valor em 390 px" e "a Início com valor de 11 dígitos não rola na horizontal com a fonte em 200%"
  (Storybook: história `rf-amount` "Onze dígitos").

### QA-W3-04  Com fonte em 200%, a tabela "Seus depósitos" corta a última coluna ("Recebe hoje"), sem rolagem
- **Severidade:** Alta (perda de conteúdo: o valor que a pessoa resgata deixa de ser legível)     **Cenário:** S43     **Navegador:** Chromium e Firefox     **Frequência:** sempre
- **Ambiente:** A; Chromium 159 com perfil temporário (`Default/Preferences`, `webkit.webprefs.default_font_size` = 32, ou
  seja, 200%) e Firefox 159 com `font.size.variable.x-western` = 32; stack com o conjunto base (`QA-CDB 100% CDI`: 2
  depósitos; `QA-Sete dígitos`)
- **Passos:** 1. Abrir o navegador com a fonte padrão em 200% (a configuração do navegador, não o zoom). 2. Largura de
  janela de **900 px**: abrir `/investimentos/<QA-CDB 100% CDI>?data=2026-09-01` e rolar até "Seus depósitos". 3. Repetir
  com **1280 px** no Detalhe de `QA-Sete dígitos` (depósito de sete dígitos). Scripts: `scratchpad/s43d.mjs` (900 px),
  `s43b.mjs` (1280 px), `s43.mjs` (varredura).
- **Esperado:** toda a tabela legível ou alcançável (rolagem interna, ou o layout em cartões também nessas larguras). Fonte:
  R1 (tamanhos em `rem` para a fonte do navegador valer), roteiro S43 e 4.1 ("perda de conteúdo" é Alta; "texto cortado com
  200%" é Média), WCAG 1.4.4 e 1.4.10.
- **Obtido:** entre 641 e cerca de 1000 px de largura, a última coluna é cortada na borda direita ("Recebia em 01/09/2026"
  vira "Recebia" e "R$ 1.195,77" vira "R$ 1.195"). Em 1280 px com sete dígitos, `rf-table` tem `scrollWidth` 1110 contra
  `clientWidth` 1054. O host `rf-table` tem `overflow: hidden` (`rf-table.scss`), então não há barra de rolagem nem foco
  que alcance o resto; a página também não rola na horizontal. Não reproduz com zoom do navegador em 200% e 400% (o
  viewport encolhe e entra o layout em cartões, até 640 px) nem em 640 px ou menos.
- **Captura:** `C:\Users\matheuss\Desktop\renda-fixa\renda-fixa-web\docs\capturas\qa-w3-s43-chromium-B-tabela-cortada-900.png`,
  `...\qa-w3-s43-chromium-B-tabela-sete-1280.png`
- **Teste que provaria a correção:** Playwright `e2e/fonte-grande.spec.ts` (Chromium com perfil de fonte 32 px): "a tabela de
  depósitos mostra a última coluna inteira em 900 px e em 1280 px com depósito de sete dígitos"; Storybook: história de
  `rf-table` "Fonte em 200%".

### QA-W3-05  Em modo de cores forçadas, as faixas da régua de imposto somem
- **Severidade:** Baixa (a informação segue no texto: "17,5% você está aqui", as faixas e os prazos)     **Cenário:** S49 (10)     **Navegador:** Firefox (real; o Chromium só emula a media query)     **Frequência:** sempre
- **Ambiente:** A; Firefox 159, 1280x800, `forcedColors: 'active'` (cores do sistema), `/investimentos/<QA-CDB 100% CDI>?data=2026-09-01`
- **Passos:** 1. Abrir o Firefox com `forcedColors: 'active'`. 2. Abrir o Detalhe de um CDB com depósitos. 3. Olhar o cartão
  "Em dd/mm/aaaa o imposto do seu primeiro depósito cai para ...". Script: `scratchpad/s49f.mjs`.
- **Esperado:** as faixas da régua (e a faixa atual, destacada) continuam visíveis em contraste de sistema, como a barra de
  composição (que usa `forced-color-adjust: none`) e o foco (2 px visível). Fonte: bom senso de interface, WCAG 1.4.11
  (não texto) e 1.4.1 (o destaque não pode depender só de cor).
- **Obtido:** as barras da régua usam só `background-color` (`rf-tax-ruler.scss`) e o modo de cores forçadas as apaga: só a
  faixa tracejada (a última, que tem borda) aparece; o destaque da faixa atual desaparece. O resto da tela (texto, botões,
  campo, barra de composição, foco) fica legível.
- **Captura:** `C:\Users\matheuss\Desktop\renda-fixa\renda-fixa-web\docs\capturas\qa-w3-s49-firefox-forced-colors-detalhe-1280.png`
- **Teste que provaria a correção:** Playwright (projeto Firefox) `e2e/cores-forcadas.spec.ts`: "a régua de imposto mostra
  todas as faixas e a faixa atual com forced-colors: active" (verificar `border` ou `forced-color-adjust: none` nas faixas).

## 5. Riscos e observações

- **R-01 (Risco): rótulo "hoje" envelhece com a página aberta na virada do dia.** Com a página em `?data=2026-12-03` às
  23h59 de SP, depois da meia-noite o texto continua "Se você resgatar tudo hoje" e "valores de hoje, 03/12/2026" até
  trocar a data; nem reaplicar a mesma data atualiza. Ao trocar para outra data o rótulo é calculado com o novo "hoje".
  Recomendação: aceitar (raro) ou recalcular o "hoje" ao voltar o foco para a aba.
- **R-02 (Risco, Baixa): duplo clique em "Tentar de novo"** dispara uma requisição a mais (a primeira, cancelada pelo
  `switchMap`); a cadeia de retry fica uma só. Sem efeito na tela.
- **R-03 (Risco): mensagens do 400 da API com identificadores em inglês e datas ISO** além do texto aceito na L-07:
  "O valor do campo 'referenceDate' é inválido.", "O valor do campo 'id' é inválido." e "Data 2051-06-01 fora do período
  coberto pelo calendário (2020-01-01 a 2050-12-31)." (esta cita a data de vencimento de **outro** investimento, não a
  data pedida: no `?data=2099-12-31` da stack, 2051-06-01 é o vencimento de `QA-CDB 2051`, dado do QA). O front as mostra
  como está (D-06). Recomendação: tratar com o Matheus na API (D-01), como a L-07, ou o front trocar a mensagem de 400 de
  data/id por um texto próprio. Não reaberto como bug (mesma família da L-07).
- **R-04 (Risco, Baixa): texto do erro do cartão "No vencimento"** diz "Não conseguimos carregar seus investimentos",
  texto de lista, numa tela de um investimento só. Sugestão: "Não conseguimos calcular o valor no vencimento."
- **R-05 (Risco): ambiente.** (a) caminhos com percent-encoding inválido (`/investimentos/%E0%A4%A`) nunca chegam ao app
  no `serve-static`; em produção depende da hospedagem (fallback para o `index.html` ou 400/404 do servidor);
  (b) o seletor `<input type="date">` mostra `mm/dd/aaaa` conforme o idioma do navegador, não do app.
- **OBSERVADO (conhecidos e aceitos, só anotados):** L-07 (mensagens com data ISO no 400 do vencimento e da Início);
  M2 (convite da primeira visita); botões "Cadastrar investimento" e "Registrar depósito" abaixo do número. M1, M3, M4 e
  M5 dependem de largura ou de fonte em 200%: não exercitados na sessão 1.
- **OBSERVADO:** "Tentar de novo" com a rede ainda cortada move o foco para o `<h1>` e o alerta é recriado (anunciado).
  Comportamento de T-137, estendido ao caso de falha; sem problema.

- **R-06 (Risco, aprovado como Risco pelo Matheus): esqueleto por 15 s sem mensagem.** Com a API lenta, a pessoa vê o
  esqueleto até o prazo de 15 s estourar, sem nenhum texto tipo "está demorando mais que o normal". Recomendação: aceitar ou
  mostrar uma frase depois de cerca de 5 s.
- **R-07 (Risco, Baixa): janela de retentativa menor que um reinício da API.** As retentativas (0, cerca de 0,5 s e 1,5 s)
  duram cerca de 2 s; abrir a tela no meio de um reinício de contêiner mostra o erro e exige "Tentar de novo". Recomendação:
  aceitar (o botão resolve) ou alongar a espera da última retentativa.
- **R-08 (OBSERVADO): taxa com mais de 2 casas aparece arredondada.** Uma taxa pré-fixada de 6 casas na API aparece com 2
  ("12,12% ao ano"). Só existe em dado de teste da API do Matheus; o front não calcula com a taxa. Recomendação: aceitar.
- **R-09 (Risco, Baixa): SEO 90 no Lighthouse** por falta de `<meta name="description">` (acessibilidade, boas práticas e
  "agentic browsing" em 100). Sem impacto na W3; decidir quando houver publicação.
- **R-05 (sessão 2):** o `<input type="date">` do Firefox também mostra `mm/dd/aaaa` com a interface em inglês (S49); a tela
  e os rótulos do app seguem em `dd/mm/aaaa`. Quem usa o navegador em português vê `dd/mm/aaaa` no campo.

## 6. NÃO EXECUTADO

**Sessão 1:**

| Item | Motivo |
|---|---|
| Ambiente C (Storybook) na sessão 1 | nenhum cenário da sessão 1 o usava; foi usado na sessão 2 (S45) |
| S8: comparação com o artboard `Vazio` (e `Main`, `CelularInicio`, `Detalhe`) | o canvas é um artefato do claude.ai e não pode ser aberto por esta sessão; pede olhar humano |
| S6: listas de 2 e de 3 nomes | todos os IPCA+ da stack ficam estimados juntos; coberto por T-132 |
| S3 (7) com `fastForward` contínuo | usei `setFixedTime` entre as leituras, equivalente para o que se mede |
| Cenários fora da versão enxuta | S2, S4, S5, S7, S9, S10, S12, S13, S14, S17 a S20, S22 a S25, S27, S30 a S32, S35, S37, S38, S42, S44, S46, S48, S50 a S52: `NÃO EXECUTADO: fora da versão enxuta` |

**Sessão 2:**

| Item | Motivo |
|---|---|
| Ctrl e + manual (S43) | aprovado como NÃO EXECUTADO; o método B (preferência real) e o zoom por `deviceScaleFactor` cobrem |
| Alt+Seta esquerda real (S41, S40) | o gesto do navegador não é emulado; coberto por `goBack`/`goForward` |
| Aba escondida de verdade (S34 (6), S45) | o Playwright deste ambiente não emula aba em segundo plano |
| Leitor de tela real (S42, S47) | não há; foi usada a árvore de acessibilidade do Chrome (aprovado) |
| Contraste manual do valor positivo ("+ R$") (S47) | o medidor não o achou; o axe não acusou nada (só "incompleto" em `color-contrast`) |
| Comparação visual com os artboards do canvas (S43, S47, S49) | o canvas não pode ser aberto por esta sessão |
| Chrome com o idioma da interface em português, para ver `dd/mm/aaaa` no campo de data | ambiente com interface em inglês (R-05) |

## 7. Sessão 2: concluída

Os 11 cenários da sessão 2 foram executados (seção 3.1). Bugs novos: QA-W3-04 (Alta), QA-W3-05 (Baixa) e a ampliação do
QA-W3-03. Os três bugs da sessão 1 (QA-W3-01, 02, 03) seguem abertos, sem mudança de código (o build é o mesmo): o QA-W3-03 apareceu
de novo no S43 (fonte 200%); o QA-W3-01 e o QA-W3-02 não foram reexecutados.

## 8. Dados criados

**Sessão 1:** só na stack de teste (`rende-qa`, banco sem volume nomeado, destruída com `down -v`); **nenhum** dado no
ambiente B. Todos com prefixo `QA-`, cada um com os depósitos do roteiro (2.2): `QA-CDB 100% CDI` (2 depósitos), `QA-CDB régua`,
`QA-CDB prefixado`, `QA-LCI 90% CDI`, `QA-LCA 95% CDI`, `QA-Tesouro IPCA+ 6%`, `QA-Tesouro vencido`, `QA-CDB vencido`,
`QA-CDB curto`, `QA-Sem depósito` (sem depósito), `QA-Sete dígitos`, `QA-Dez dígitos`, o nome de 120 caracteres com
espaços, o nome de 120 caracteres sem espaço, o nome com HTML/interpolação/emoji/hebraico; mais, fora do roteiro: `QA-IPCA
segundo`, `QA-IPCA terceiro`, `QA-<b>IPCA html</b> <img src=x onerror=alert(1)>` (os três Tesouro IPCA+, depósito de
1000,00 em 2025-04-01), `QA-CDB 2051` (vence em 2051-06-01, depósito de 1000,00 em 2025-02-03) e `QA-Empate` (3 depósitos
em 2025-02-03: 700,00, 300,00 e 123,45). Total: 20 investimentos e 22 depósitos. A API aceitou todos os cadastros (nenhum 400).

**Sessão 2:** a stack foi recriada do zero e semeada **uma vez**, com o conjunto base do roteiro
(`QA-CDB 100% CDI` com 2 depósitos, régua, prefixado, LCI, LCA, Tesouro IPCA+, Tesouro vencido, CDB vencido, curto, sem
depósito, sete dígitos, dez dígitos, os dois nomes de 120 caracteres e o nome com HTML) mais `QA-Empate` e `QA-Zero`.
Depois a stack foi recriada **vazia** (primeira visita) e destruída ao final. **Nada** foi criado ou alterado na API do
Matheus (só `GET`).

## 9. Estado final do que foi iniciado (S53)

**Sessão 1:**

- Servidores `node` das portas 4310 e 4311: encerrados (processos 8712 e 20632).
- Navegadores (Chromium headless e Firefox visível): fechados pelos próprios scripts.
- Stack `rende-qa`: `down -v --remove-orphans`.
- `git status --short`: 108 linhas; a única diferença para o começo (107) foi `?? docs/QA-W3.md`.

**Sessão 2 (S53), conferido ao final:**

- Servidores `node` das portas **4310, 4311 e 6107**: encerrados (as três portas sem `LISTENING`).
- Navegadores (Chromium headless e visível, Firefox visível): fechados pelos próprios scripts; nenhum `firefox.exe` ficou. O
  Chromium do MCP `chrome-devtools` (usado só no Lighthouse) é do MCP e segue aberto, fora do que esta sessão iniciou.
- Stack `rende-qa`: `docker compose -f e2e/compose.yml -p rende-qa down -v --remove-orphans`; `docker compose ls` mostra só
  `renda-fixa-api`; `127.0.0.1:18080` sem resposta.
- **API do Matheus intacta:** `fixedincome-api` e `fixedincome-db` Up (20 horas, sem reinício); `GET http://localhost:8080/health` =
  `Healthy`; volume `renda-fixa-api_fixedincome-db-data` presente. Nenhum comando Docker foi dado na API dele; só `GET`.
- `git status --short`: **108 linhas, idêntico** ao do fim da sessão 1 (o `docs/QA-W3.md` e a pasta `docs/capturas/` já
  constavam como não rastreados; as capturas novas `qa-w3-*` ficaram dentro dela, 53 arquivos no total). Nenhum arquivo de
  `src/`, `e2e/`, `scripts/`, `.storybook/` nem outro documento foi alterado. `npm run build-storybook` só escreveu em
  `storybook-static/` (ignorado).
- `.playwright-mcp/`: sem resíduo novo (só o `console-2026-12-01T06-18-01-365Z.log` que já existia; o MCP `playwright` não
  foi usado).
- Scripts, relatórios do Lighthouse e capturas do ambiente B: só no scratchpad.

## 10. Veredito final

**COM BUGS BLOQUEANTES.**

- **Bloqueante (Alta): QA-W3-04.** Com a fonte do navegador em 200%, a tabela "Seus depósitos" corta a coluna "Recebe hoje"
  (de 641 a cerca de 1000 px de largura e, com valor de sete dígitos, também em 1280 px), sem rolagem. É perda de conteúdo
  para quem usa fonte grande, justamente o público do R1.
- Média: QA-W3-01 (id malformado vira erro de carga em vez de "não encontrado").
- Baixa: QA-W3-02 (`%` solto na URL leva à Apresentação), QA-W3-03 (valores de 10 a 11 dígitos quebram linha; com fonte 200%
  rolam na horizontal; sobe para Alta se o Matheus contar a rolagem horizontal como bloqueante) e QA-W3-05 (faixas da régua somem
  em cores forçadas).
- Riscos e observações para o Matheus decidir: R-01 a R-09.
- O que está bem: o contrato com a API (valores iguais em A e, só leitura, em B), os rótulos pela data usada, os avisos, o
  foco no `<h1>` (R2), o teclado, o número que sobe, o Firefox, o axe (0 violações em 52 estados) e o Lighthouse (100 em
  acessibilidade nas quatro auditorias). O front **nunca escreveu** na API (todas as requisições foram `GET`).
