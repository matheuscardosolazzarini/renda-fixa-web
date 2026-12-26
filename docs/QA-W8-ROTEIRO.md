# Roteiro de QA exploratório — W8 Login

Status: **executado em 26/12/2026.** Resultado em `QA-W8.md`.

Fontes: `SPEC-W8-EXECUCAO.md` (decisões 1 a 13, tabelas de estados, "Fora de escopo", "Decisões tomadas sem o Matheus",
tabela de testes T-346 a T-432), `ESPECIFICACAO.md` (CA-27 a CA-41, UI-12 a UI-18, J-04, RNF-02 a RNF-07), `DESIGN.md`
(seções 7, 8, 11 e 12), `README.md`, `ROADMAP.md` (W8) e, só leitura, `API.md` e `ESPECIFICACAO.md` (RN-01 a RN-13) de
`../renda-fixa-auth/docs`. Formato do `QA-W7-ROTEIRO.md`.

## 1. Objetivo e limites

A W8 pôs conta, sessão e limpeza por conta num app que não tinha nada disso. O roteiro procura, nesta ordem: **dado de uma
conta visto por outra**, **gravação duplicada, perdida ou feita na conta errada**, **pessoa presa fora ou presa numa tela**,
**a tela afirmando o que não é verdade** (entrou, saiu, salvou, não salvou), **perda do digitado sem aviso** e, depois,
teclado, telas pequenas e textos.

O que já está provado por teste automatizado (T-346 a T-432) não é repetido por repetir. Onde um cenário encosta num teste,
ele muda o caminho: navegador de verdade no lugar de dublê, três abas no lugar de duas, relógio que pula, tempo real de
vencimento, serviço pendurado em vez de parado.

Caixa-preta: `src/` e os testes de `e2e/` só depois de um bug reproduzido. Quem executa não corrige.

**Aceito pela spec ou por fase anterior (anotar `OBSERVADO`, não é bug):**

- Nome do investimento no título da aba e no histórico do navegador depois de sair (decisão 11).
- Erro de campo só depois de tentar enviar (decisão 15).
- O aviso do formulário recuperado continua depois de um clique barrado por campo inválido (decisão 42).
- `localhost` em duas portas divide o cookie; quem usa a mesma máquina divide o limite por IP (riscos aceitos, README).
- O token de acesso vale na API até 15 minutos depois da saída (riscos aceitos).
- 401 de `/api/auth/refresh` no console ao abrir sem sessão ("Critérios" da spec). Linha de 4xx no console quando o cenário
  provoca a resposta. Qualquer outro erro ou aviso é achado, e qualquer violação de CSP também.
- Sem recuperação de senha (L-09); sem saber antes se o cadastro está aberto (L-10); 409 no cadastro diz que o e-mail existe.
- Sem aviso ao sair de um formulário preenchido por vontade própria (R-02 da W4), inclusive pelas abas do cabeçalho.
- Aba congelada pelo navegador pode mostrar conteúdo antigo até a primeira renovação (riscos aceitos).
- Resposta da renovação perdida de vez leva a entrar de novo (riscos aceitos).
- Safari recusa o cookie em `http://localhost` (fora do RNF-02).

**Fora do alcance:** tudo de "Fora de escopo" da spec; `X-Forwarded-For` forjado, checagem de outro site, `%2f`, JWKS e CSP
por cabeçalho (T-346 a T-348, T-421 a T-427, e quem olha é o `revisor-seguranca`); atualização a partir da versão sem login
(ensaiada no P10); `[::1]` (decisão 7, o Compose não publica).

## 2. Preparação

### 2.1 Ambientes

| Id | O quê | Endereço | Uso |
| --- | --- | --- | --- |
| **D** | `npm run dev:stack` (projeto `rende-dev`) | `http://127.0.0.1:18082` e `http://localhost:18082` | tudo, menos o que diz **L** |
| **L** | `docker-compose.yml` no projeto `rende-smoke`, com a imagem construída na máquina e o Banco Central real | `http://127.0.0.1:18090` | limites reais do login e primeira visita |

**Por que D e não o `npm run e2e:api` (porta 18080):** o `e2e:api` recomeça a stack, roda a suíte e faz `down -v` no fim,
então não dá para explorar nela. O `dev:stack` usa o mesmo `e2e/compose.yml` (mesmo Nginx, mesma CSP, mesmo proxy, mesmo
build de `dist/`), com o SGS falso, fica de pé entre as sessões e tem a porta própria. Não usar o `ng serve`: sem o Nginx não
há CSP nem proxy de verdade.

**Por que L:** em D os limites do login estão em 10000 por minuto. Em L valem os padrões (10 entradas, 5 cadastros, 120
pedidos ao login e 30 escritas na API), sem editar arquivo nenhum do repositório.

Antes de subir qualquer coisa, conferir que nenhum outro agente está usando Docker, `dist/` ou navegador (um `npm run build`
no meio troca os pedaços do app em D). `npm run smoke` e L usam o mesmo projeto e a mesma porta: nunca juntos.

**D sobe e desce só por `npm run build`, `npm run dev:stack` e `npm run dev:stack:down`.** Para o resto, dois scripts, criados
na execução em `C:/Users/matheuss/AppData/Local/Temp/claude/s/019942186838/scratchpad/w8-qa/`. Nenhum `docker compose` é
digitado à mão.

`qa.sh` (D):

```bash
#!/usr/bin/env bash
set -euo pipefail
ROOT='C:/Users/matheuss/Desktop/renda-fixa/renda-fixa-web'
case "${1:-}" in
  stop | start | restart | pause | unpause | ps | logs) ;;
  *) echo "qa.sh: subcomando recusado: ${1:-(vazio)}" >&2 && exit 2 ;;
esac
export RENDE_SUBNET=10.213.98.64/28 RENDE_IP_RANGE=10.213.98.64/29 RENDE_WEB_IP=10.213.98.74 RENDE_WEB_PORT=18082
exec docker compose --project-directory "$ROOT" -f "$ROOT/e2e/compose.yml" -f "$ROOT/e2e/compose.sgs.yml" -p rende-dev "$@"
```

`ql.sh` (L):

```bash
#!/usr/bin/env bash
set -euo pipefail
ROOT='C:/Users/matheuss/Desktop/renda-fixa/renda-fixa-web'
case "${1:-}" in
  up | down | stop | start | ps | logs) ;;
  *) echo "ql.sh: subcomando recusado: ${1:-(vazio)}" >&2 && exit 2 ;;
esac
# Limites e versões no padrão do docker-compose.yml, mesmo que a máquina tenha variáveis definidas.
unset RENDE_WRITES_PER_MINUTE RENDE_LOGINS_PER_MINUTE RENDE_REGISTRATIONS_PER_MINUTE RENDE_AUTH_REQUESTS_PER_MINUTE
unset RENDE_API_TAG RENDE_AUTH_TAG RENDE_API_MIGRATOR_TAG RENDE_AUTH_MIGRATOR_TAG RENDE_ALLOWED_HOSTS
export RENDE_SUBNET=10.213.98.16/28 RENDE_IP_RANGE=10.213.98.16/29 RENDE_WEB_IP=10.213.98.26 RENDE_WEB_PORT=18090
export RENDE_WEB_IMAGE=rende-web:qa-w8
exec docker compose --project-directory "$ROOT" -f "$ROOT/docker-compose.yml" -p rende-smoke "$@"
```

**Memória: D e L nunca ficam no ar juntas.** Antes de `docker build` e de `ql.sh up -d`, `qa.sh stop`. Depois de L,
`ql.sh down -v` e `qa.sh start`. Medir a memória livre antes de construir e de subir
(`(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory`, em KB); se faltar, esperar, ou parar e registrar. A imagem de L
é construída na máquina, com a tag própria (`npm run numbers` e `docker build -t rende-web:qa-w8 .`). Nunca `docker pull` da
`latest` (D10).

**Navegador e contexto:** Chromium; R01, R04, R13, R33 e R34 também no Firefox. Contextos com
`reducedMotion: 'no-preference'` (R35 repete com `reduce`).

**Limites que valem para o roteiro e para a execução:**

- Nunca `docker compose` na raiz sem `-p` de teste, nem dentro de `../renda-fixa-api` ou `../renda-fixa-auth`.
- Nenhuma escrita nas portas 8080, 8082 e 8090. Não tocar em `fixedincome-*`, `renda-fixa-api_*`, `rende_*` nem
  `rende-<serviço>-1` (o projeto `rende`). `rende-dev-*` e `rende-smoke-*` são de teste (D2). Nunca `docker stop`, `rm` ou
  `kill` por nome, nem `--filter name=rende`. Nenhum `prune`.
- `down -v` só em `rende-e2e*`, `rende-smoke` e `rende-dev`.
- Sem `git add`, `commit`, `push`, `stash` ou `checkout`. Só se cria ou altera `docs/QA-W8-ROTEIRO.md` e `docs/QA-W8.md`.
- **Nenhum valor de cookie, token ou `Authorization` em `QA-W8.md` nem em captura:** só nome e atributos.
- Em todo contexto do Playwright, uma guarda que aborta pedido fora da origem do ambiente em uso. Nos cenários de histórico,
  `bfcache` e cache do navegador (R05, R30, R39, R41), sem `route` nenhum: com `route` ligado, o Playwright desliga o cache
  HTTP.
- Scripts, capturas e traces no `scratchpad`. Os traces são apagados no fim.

### 2.2 Como derrubar as coisas sem tocar em nada do Matheus

| Sigla | Situação | Como |
| --- | --- | --- |
| **LP** | login parado | `qa.sh stop auth`; volta com `qa.sh start auth` |
| **LT** | login pendurado (não responde) | `qa.sh pause auth`; volta com `qa.sh unpause auth` |
| **BL** | banco do login fora (login responde 5xx) | `qa.sh stop auth-db`; volta com `qa.sh start auth-db` |
| **API** | API fora com o login no ar | `qa.sh stop api`; volta com `qa.sh start api` |
| **503** | 503 de verdade: a API sem as chaves | `qa.sh stop auth` e depois `qa.sh restart api`; volta com `qa.sh start auth` |
| **SR** | envio gravado e sem resposta | `page.route` com `await route.fetch()` e depois `route.abort()`: o servidor grava, a tela não recebe |
| **PEND-antes** | envio no ar, ainda não chegou ao servidor | `page.route` que guarda o `route` e só chama `continue()` quando o cenário mandar |
| **PEND-depois** | envio gravado, resposta segurada | `page.route` que faz `await route.fetch()` na hora (o servidor grava) e segura a resposta |
| **PERDA** | sessão perdida, na hora | `context.clearCookies()` e um único pedido da carteira com `Authorization` trocado por um inválido (`route.continue({ headers })`): os 401 são da API e do login de verdade (decisão 24) |
| **PERDA-REAL** | sessão perdida sem interceptar | no console da aba, `fetch('/api/auth/logout', { method: 'POST' })` (revoga e apaga o cookie, sem avisar o app) e esperar o token de acesso vencer (15 minutos) |
| **TROCA** | outra conta no mesmo navegador, avisando as abas | abrir `/entrar` na aba 2 **antes** de A entrar e digitar o e-mail de B; entrar com A na aba 1; enviar B na aba 2. Ou `clearCookies()` e entrar com B numa aba nova |
| **TROCA-MUDA** | outra conta sem avisar ninguém | no console da aba 2, `fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })` com B; a aba 1 só descobre na próxima renovação |
| **RELÓGIO** | 30 minutos | `page.clock.install()` antes do primeiro `goto`; `fastForward` dispara os temporizadores, `setSystemTime` só pula a hora (como um notebook que dormiu) |

No `auth`, só `stop`, `start`, `pause` e `unpause`: a chave de assinatura fica dentro do contêiner, e recriá-lo muda o
comportamento de todos os cenários seguintes. Os scripts não aceitam `up` em D.

### 2.3 Linha de base

Antes do R01: commit e `git status --short` (anotar), hora do `dist/` mais nova que a última mudança em `src/`,
`GET /health` 200, `POST /api/auth/logout` 204 e o **retrato dos recursos do Matheus**, só leitura: `docker ps -a` (id e
início), `docker volume ls` e `docker volume inspect` da data de criação de `renda-fixa-api_fixedincome-db-data` e
`rende_db-data`. Repetir no fim e comparar, também com o "Retrato" da spec.

### 2.4 Contas e dados

Senha de todas, salvo onde o cenário diz outra: `QA- senha de teste da fase 8`. São contas de stacks descartáveis; nunca
usar senha real.

| Id | Conta | Para |
| --- | --- | --- |
| A | `qa-w8-a@example.com` | dona dos dados |
| B | `qa-w8-b@example.com` | a outra pessoa |
| C | `qa-w8-c@example.com` | terceira aba, carteira vazia |
| longa | começa por `qa-w8-`, perto de 254 caracteres. Se o serviço recusar mais de 64 antes do `@`, pôr o comprimento no domínio | painel e avisos |
| avulsas | `qa-w8-<cenário>@example.com` | cadastro, caixa, acentos, emoji |

Na conta A, emissor "QA-W8 Banco": `QA-W8 Alfa` (CDB 100% do CDI, um depósito), `QA-W8 Beta` (sem depósito) e
`QA-W8 Sigilo ZZTOP` (nome e valor fáceis de procurar no DOM: depósito de 7.777,77). Na B: `QA-W8 Delta`.

## 3. Cenários

Em todo cenário, observar também: console, violação de CSP, foco (nunca no `<body>`), e conferir com `GET` quantos
investimentos e depósitos existem depois de uma escrita.

**Copiar cada aviso visto.** Sozinho, ele precisa dizer o que houve com o que a pessoa fez e o que fazer agora. Não podem
aparecer: token, cookie, renovação, login, usuário, autenticação, "sessão expirada" nem código HTTP (`DESIGN.md` 7.1). "Sua
sessão terminou" é aprovado.

Onde o esperado diz "sem regra", a spec não define: registrar o que acontece e marcar `BUG` só se a tela mentir, perder dado,
vazar dado ou prender a pessoa; senão `OBSERVADO`.

Os ids não foram renumerados depois das revisões: R25 a R27 entraram no R24, e R40 e R44 saíram.

### Prioridade 1 — sessão, outra conta e gravação

| Id | Passos | Esperado (origem) |
| --- | --- | --- |
| R01 | Aba 1 em `/entrar` com um e-mail digitado. Aba 2 entra com A: a aba 1 mostra "Você já entrou em outra aba.". Aba 2 sai. Na aba 1: ler a tela; clicar "Continuar"; repetir o ciclo e enviar o formulário. Repetir com PERDA na aba 2 | O aviso que ficou falso sai sem apagar o digitado; aviso falso é `BUG` médio, anotando a lacuna da tabela "Entre abas" (D3). "Continuar" sem sessão mostra o formulário com o digitado; prender a pessoa é alto. O aviso que aparece ou some não tira o foco nem o cursor do campo. Ao clicar "Continuar", o foco não cai no `<body>` (UI-13, UI-15) |
| R02 | Aba 1 em `/criar-conta` com e-mail e senha digitados. Aba 2 entra com A. Olhar a aba 1; depois enviar nela o cadastro de uma conta nova | A tabela "Entre abas" vale também para Criar conta: aparecem "Você já entrou em outra aba." e "Continuar", e o digitado fica. Enviar mesmo assim é escolha da pessoa: entra na conta nova, e a outra aba mostra na Início "Você entrou com outra conta em outra aba. Esta aba agora mostra a conta <e-mail>." (CA-39, UI-16) |
| R03 | A: cadastro emitido em 2018 com depósito em 2019 (recusado) e "Registrar o depósito", que vem preenchido. "Sair". Entrar de novo como A. Voltar e Avançar até `/depositos/novo`; F5 ali. Repetir com o aviso "O investimento <nome> foi excluído." | O que foi descartado na saída não reaparece, nem valor, nem data, nem confirmação velha. Rascunho ou confirmação de volta é `BUG` médio na mesma conta e alto em outra (decisão 3, UI-16, DESIGN §8 "Confirmação de escrita", D7) |
| R04 | Aba 1 (A) com o diálogo "Excluir <nome>?" aberto; aba 2 sai. Repetir com o painel "Conta" aberto, e nos dois casos trocando para B por TROCA | Diálogo e painel somem, o nome e o e-mail de A não ficam em lugar nenhum, a página volta a rolar e a receber clique e Tab, foco no `<h1>` (UI-16, CA-37, CA-39) |
| R05 | A abre Detalhe de Sigilo, edição, depósito e lista. Sair; entrar como B (e outra vez por TROCA, sem sair). Varrer `document.body.textContent` (com o escondido e as regiões `aria-live`), `document.title`, os valores dos campos, as opções do `<select>` de depósito, a URL e `history.state`, e Voltar e Avançar até o começo | Nenhum "ZZTOP", "7.777,77" nem e-mail de A na conta B, em nenhuma aba. Dado de A só no `history.state` cru, sem aparecer: `OBSERVADO`; na tela, no título ou num campo: `BUG` alto. O nome na lista de histórico do navegador é a decisão 11 (CA-39, UI-16, J-04). Depois de A sair, `/entrar` não vem com o e-mail de A preenchido (bom senso: computador dividido) |
| R06 | Matriz curta: cadastro, edição e depósito, cada um com envio **recusado** (PERDA no próprio envio) e **sem resposta** (PEND-depois na aba 1 e PERDA na aba 2); voltar como A num caso e como B no outro | Recusado: volta preenchido, sem pedir para conferir. Sem resposta: aviso de conferir, com o link; seguindo o aviso, um só registro. B: nada do formulário, nem aviso, e vai à Início (CA-40, DESIGN §8; T-397 e T-413 como referência) |
| R07 | PERDA no cadastro preenchido. Em `/entrar`, não voltar direto: clicar na marca, ir à Apresentação, "Abrir o Rende", entrar como A, e só então abrir "Cadastrar investimento". Repetir passando antes por "Criar conta" e voltando a "Entrar" | O formulário é encontrado como estava, ou a tela diz o que houve. Não some calado dentro dos 30 minutos, e o aviso de `/entrar` não promete o que não cumpre (CA-40, decisão 3) |
| R08 | PERDA na edição de Alfa. Em `/entrar`, clicar na marca e em "Abrir o Rende", entrar como A (cai na Início), abrir a edição de Beta e depois a de Alfa. O mesmo no depósito com Alfa escolhido, chegando a "Registrar depósito" pelo Detalhe de Beta | O digitado para Alfa nunca aparece nem é salvo em Beta, e o investimento escolhido na tela é o que a pessoa pediu; na tela de Alfa, volta o que foi digitado (CA-19, CA-40) |
| R09 | PERDA com formulário na aba 1. Sem mexer nela, entrar na aba 2: com A; repetir com B | A: a aba 1 entra sozinha e devolve o formulário na tela de origem. B: nada de A, nada do formulário (CA-40, "Entre abas") |
| R10 | RELÓGIO: PERDA com formulário; (a) `fastForward` 29 min e entrar; (b) com o cursor na senha da tela de entrada, `fastForward` 31 min; (c) `setSystemTime` mais 31 min, sem disparar temporizador, e entrar na hora | (a) recupera. (b) o aviso inteiro é substituído por "O que você tinha preenchido em <tela> foi descartado depois de 30 minutos.", anunciado (`polite`), sem mover o foco nem apagar o digitado. (c) o prazo é de relógio, conferido também ao devolver o formulário, e a tela diz que foi descartado (CA-40, D6). Não recuperar sem dizer é `BUG` médio; devolver depois do prazo é médio na mesma conta e alto em outra. Registrar que o `setSystemTime` é artificial |
| R11 | PERDA no cadastro com a caixa do depósito **desmarcada**, tipo e indexador trocados, valor "1.234,56" e um erro da API em um campo na tela. Voltar como A. PERDA de novo antes de salvar; voltar; salvar; abrir "Cadastrar investimento" outra vez | Os valores voltam como estavam, inclusive caixa e opções (a mensagem de erro da API pode não voltar); a segunda perda também devolve; depois de salvar, formulário em branco ("volta uma vez só") e um investimento só (CA-40, T-397) |
| R12 | Cadastro que parou no meio, na tela de verdade: investimento salvo e (a) depósito recusado com 401; (b) PEND-depois no depósito e PERDA na aba 2; (c) "Sair" clicado com o depósito em PEND-depois; (d) prazo vencido (RELÓGIO) em (a) e (b). Ler cada aviso e seguir o que ele manda | Os textos exatos da tabela de estados; em (c), "Você saiu da sua conta. O investimento foi salvo. Confira em Depósitos antes de registrar de novo.". Seguindo a instrução, há um investimento só e no máximo um depósito. Os textos valem só para o cadastro que parou no meio: quem veio pelo botão "Registrar o depósito" vê o texto comum (decisões 12 e 45, DESIGN §8, T-431) |
| R13 | Cadastro, edição e depósito recuperados com envio sem resposta (PEND-depois): abrir o link do aviso por Enter e por toque em 390 px; na aba nova, conferir; voltar à original e salvar só se o registro não existir. Repetir clicando "Sair" na aba nova antes de voltar | O link diz "Abrir Meus investimentos em outra aba", "Abrir Depósitos em outra aba" ou "Abrir o investimento em outra aba"; abre já dentro, sem `window.opener`, na tela certa; a original continua preenchida; seguindo o aviso, um só registro. Saindo na aba nova: "Você saiu da sua conta. Não sabemos se o que você enviou em <tela> foi salvo. Confira em Depósitos antes de registrar de novo."; na edição, "Confira o investimento antes de salvar de novo"; no cadastro, "em Meus investimentos antes de cadastrar de novo" (decisão 13, CA-40, DESIGN §8, T-432) |
| R14 | Exclusão com PEND-depois e, antes da resposta, PERDA pela aba 2. Voltar como A. Repetir com PEND-antes | "Sua sessão terminou. Entre de novo para continuar." basta. Não reabre o diálogo, não reenvia a exclusão, não confirma o que não sabe; a lista mostra a verdade (D4). Se cumprir, `OBSERVADO` |
| R15 | Rede lenta em `/entrar` e `/criar-conta`: clique duplo, Enter segurado, Enter e clique juntos. Com o envio no ar: clicar "Criar conta" (ou "Entrar"), a marca e Voltar do navegador, e deixar a resposta chegar | Um `POST` só. A resposta atrasada não arranca a pessoa da tela de um jeito incoerente, não dá erro no console e o cabeçalho diz a verdade sobre estar dentro (DESIGN §8 "Envio em andamento", bom senso) |
| R16 | "Sair" com clique duplo e Enter repetido. Com o logout em PEND-antes: Esc, clique fora, aba "Depósitos", marca, Voltar. Liberar com 204; repetir liberando com 500 e com 429 | Um `POST` só. Nunca parece fora estando dentro. Na falha, a pessoa fica sabendo, mesmo que tenha tentado mudar de tela (CA-37, CA-38, DESIGN §8 "Saída não confirmada"; a spec diz que o painel não fecha) |
| R17 | F5 no meio de Entrar, de Criar conta e de Sair (PEND-antes, F5, liberar; e F5 logo depois do clique sem interceptar, várias vezes). Depois, tentar criar de novo | A tela depois do F5 bate com o servidor; recriar a conta dá o 409 com "Entrar com este e-mail"; depois de Sair recarregado, ou está fora ou está dentro e dizendo isso (CA-30, CA-33, CA-38) |
| R18 | Três abas (Início, edição, Depósitos): forçar 401 nas três ao mesmo tempo (token inválido, com o cookie); recarregar as três juntas, três vezes; salvar na aba 2 enquanto as outras renovam | Todas continuam dentro, sem passar por `/entrar`, e a escrita sai uma vez (CA-33, CA-36, UI-15, T-409) |
| R45 | (a) Duas abas em `/entrar`, A numa e B na outra, enviadas ao mesmo tempo, 10 vezes, F5 nas duas. (b) Três abas em A: "Sair" na 1, 401 forçado na 2 e "Salvar" na 3, no mesmo instante, 10 vezes, F5 em todas. (c) TROCA-MUDA e, na aba 1, enviar um depósito de A com `Authorization` inválido | (a) As duas terminam na mesma conta, a que o F5 confirma, sem dado da outra. (b) Depois de "Você saiu", nenhuma volta a entrar; no máximo uma escrita, e em A. (c) Não é gravado em B nem repetido; a aba 1 vai à Início de B, com o aviso (CA-37, CA-39, UI-16, T-358) |
| R19 | **Começar cedo e voltar depois de 16 minutos**, sem interceptar nada. Contexto 1: sessão boa, edição e depósito preenchidos; salvar. Contexto 2: PERDA-REAL com formulário preenchido; enviar | 1: grava sem a pessoa perceber (CA-36, token vencido de verdade). 2: vai a `/entrar` com o aviso e o formulário volta (CA-40) |
| R20 | LP e LT, abrindo `/inicio?data=...`, `/entrar`, `/criar-conta` e `/cdi-e-inflacao`; "Tentar de novo" várias vezes, inclusive por Enter; no LT, esperar passar de 15 s e de 60 s antes do `unpause` | `/inicio`: "Não deu para abrir agora" sem mandar entrar, com endereço e consulta mantidos. `/cdi-e-inflacao` abre; `/entrar` e `/criar-conta` mostram "Não deu para abrir agora" no lugar do formulário. Um pedido por vez; ao voltar o login, abre a tela pedida sem F5; resposta tardia não troca a tela de forma estranha (CA-34, UI-13, UI-15) |
| R21 | Já dentro, ou já no formulário: (a) LP e (b) BL: "Sair", "Entrar", "Criar conta" e um pedido com token inválido (leitura, escrita e exclusão); (c) 503; (d) API parada com o login no ar: entrar, abrir as telas, salvar, "Conta" e "Sair". Religar e repetir sem F5 | Textos da tabela para cada caso; a pessoa continua dentro; a escrita diz "Nada foi salvo" e é verdade; na exclusão, "…O investimento não foi excluído: espere um pouco e tente de novo."; em (d), leituras com "Tentar de novo", escritas com o texto de sem resposta, e a conta funciona; recupera sem recarregar (CA-35, CA-38, UI-15, DESIGN §8) |
| R22 | **L.** Em blocos, esperando um minuto inteiro entre eles: 6 cadastros; 11 entradas; 5 senhas erradas e depois a certa; por fim, com A dentro na página, esgotar o limite **fora do navegador e sem cookie** (`for i in $(seq 130); do curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:18090/api/auth/logout; done`, até vir 429) e só então "Sair", F5 e "Tentar de novo", antes e depois do `Retry-After` | Textos do DESIGN §8 e a mensagem do serviço; as 5 senhas erradas recebem 401, e não 429; a certa durante o bloqueio recebe "E-mail ou senha incorretos. Depois de várias tentativas seguidas, a entrada fica bloqueada por alguns minutos." (`OBSERVADO`, é do serviço). "Sair" recusado diz que continua dentro (CA-38); recarregar sob 429 não manda entrar (UI-15). Não renovar antes do `Retry-After` é o correto: o botão responde (o aviso é reapresentado ou anunciado), não fica carregando, não manda entrar e funciona depois do prazo; mudo é `BUG` médio; não se exige contagem de segundos (D5) |

### Prioridade 2 — telas de conta, dados digitados, navegação e acesso

| Id | Passos | Esperado (origem) |
| --- | --- | --- |
| R23 | Criar `  QA-W8-Caixa@Example.COM  ` (colado com espaços, tabulação e quebra de linha). Entrar em minúsculas e em maiúsculas; tentar criar de novo em minúsculas; abrir "Conta" | Uma conta só, entra nas duas formas, 409 ao recriar; o painel mostra um e-mail sem espaços (RN-01 do auth, `API.md`, UI-17) |
| R24 | Entradas estranhas, em criar e entrar: e-mail com acento antes do `@`, domínio com acento, `<img src=x>`; senha com espaços nas pontas (entrar com e sem eles), 15 espaços, emoji de família, o mesmo acento composto e decomposto, 129 e 10 mil caracteres | Erro no campo ou no topo, em português; aparece o que a pessoa digitou (sem `xn--`); nada vira HTML; nada é cortado nem aparado; 15 espaços dá a mensagem do serviço ("Informe a senha.") no campo da senha; 129 ao criar diz "no máximo 128"; 10 mil não trava e não manda "esperar e tentar de novo" para algo que nunca vai passar. Front e serviço contam por ponto de código (RN-02 do auth): discordância é `BUG`. Acento composto e decomposto são senhas diferentes: `OBSERVADO` (CA-30, UI-17, UI-18, T-394) |
| R28 | Ir e voltar entre Entrar e Criar conta com e-mail, senha, "Mostrar" ligado e `?voltar=`. Errar a senha antes. Conferir a URL a cada passo | E-mail e endereço acompanham, senha não, "Mostrar" volta desligado, nada de e-mail ou senha na URL; depois de entrar vai ao `voltar`; depois de criar, à Início (desenho das telas, CA-27, CA-31) |
| R29 | Voltar, Avançar e F5 em: erro de campo, 401, "Você saiu", "Sua sessão terminou", envio no ar, "Não deu para abrir". Depois de "Você saiu", errar a senha | Sem aviso fantasma, sem reenvio, sem senha guardada depois do F5; "saiu" e o erro novo não se contradizem na mesma tela (DESIGN §8, T-402) |
| R30 | Apresentação, "Começar agora", criar, Voltar várias vezes. `/inicio` sem sessão, entrar, Voltar. Sair em `/inicio`, Voltar, Avançar | O Voltar chega à Apresentação sem pingue-pongue entre `/entrar` e a Início, e nunca mostra a carteira depois de sair (CA-37, T-416, T-382, bom senso) |
| R31 | No navegador, `voltar` com: dois parâmetros `voltar`, `#fragmento`, `/inicio/x` e o id de um investimento de A entrando como B. Mais `//evil.example`, `/\evil.example` e `javascript:alert(1)` nos três outros caminhos: já dentro ao abrir o link; retomada por entrada em outra aba; botão "Continuar" | Nunca sai da origem, nenhum pedido a outra origem e nenhum diálogo; rota que não existe mostra "Página não encontrada" com saída ou cai na Início; B vê o mesmo "não existe" de qualquer id (CA-32, UI-14; o que o T-374 não exercita no navegador) |
| R32 | Só teclado, do começo ao fim: Apresentação, criar, Início, "Conta", Sair, entrar errado, entrar certo, sessão perdida, voltar. Enter e Espaço em "Mostrar senha"; Shift+Tab saindo do painel | Tudo alcançável e na ordem, anel visível, "Mostrar senha" não envia o formulário, Esc devolve o foco ao botão, foco nunca no `<body>` (CA-24, UI-13, DESIGN §12) |
| R33 | 320×568, 320×256 (zoom de 400% em 1280×1024) e 640×360: os dois formulários com todos os erros, "Não deu para abrir", avisos longos, formulário recuperado com o link do aviso, cabeçalho e painel "Conta" com o e-mail longo | Sem rolagem horizontal nem corte; o campo com foco, o erro e "Sair" não ficam escondidos atrás da barra de baixo nem do cabeçalho; botão "Conta" inteiro na linha da marca; alvos de 44 px (RNF-03, RNF-04, WCAG 1.4.10 e 2.4.11, decisão 8; T-418 começa em 360) |
| R34 | As mesmas telas com: fonte em 200% pela preferência real do navegador (Chromium em perfil próprio, `webkit.webprefs.default_font_size = 32`; Firefox, `font.size.variable.x-western`); espaçamento de texto do WCAG 1.4.12 (`bypassCSP: true` só nesse contexto); cores forçadas no Firefox. A conta longa no aviso "Você entrou com outra conta" e no painel | Nada cortado nem sobreposto; e-mail quebra linha; foco, borda do painel e erro visíveis em alto contraste (WCAG 1.4.4, 1.4.12, DESIGN §10 e §12) |
| R35 | 2 a 5 s de atraso em tudo: F5 numa tela protegida com sessão; abrir sem sessão; digitar no formulário assim que aparece; clicar no cabeçalho antes de a sessão ser conferida; envio acima de 15 s. Gravar vídeo ou capturar quadros. Repetir uma vez com `reducedMotion: 'reduce'` | Com sessão, a tela de entrada não aparece em quadro nenhum; esqueleto só depois de 300 ms; nada digitado se apaga; o aviso de demora aparece; o cabeçalho não pula; com movimento reduzido, nada anima (CA-33, CA-26, UI-13, DESIGN §8 e §9) |
| R36 | `setOffline` só com o app já aberto: Entrar, Criar conta, "Sair", "Tentar de novo" e uma aba do menu já visitada; voltar a rede. Para F5 e abertura de tela, abortar só `/api/**` com `page.route`. À parte: sem rede, clicar numa tela ainda não visitada (o app recarrega uma vez) e registrar onde a pessoa para | Textos de "sem resposta" corretos; continua dentro quando o "Sair" falha; recupera sem F5. Ao criar conta sem rede, tanto "Não tivemos resposta. A conta pode ter sido criada…" quanto "Nada foi enviado" são `OBSERVADO` (CA-34, CA-35, CA-38, decisão 41) |
| R37 | Em cada estado das duas telas, do painel e dos avisos: `document.title`, `lang`, um `<h1>` só, marcos, nome e papel de "Conta", "Mostrar senha" e campos, `aria-expanded`, `aria-invalid`, `aria-describedby`, avisos e anúncios (árvore de acessibilidade), inclusive o de "Só um momento…", o do aviso dos 15 s e a troca Mostrar/Ocultar senha | Título diz a tela e não mente depois de sair ou trocar de conta; `pt-BR`; erro ligado ao campo; painel, avisos e mudanças de estado anunciados uma vez (CA-24, UI-04, WCAG 2.4.2, 4.1.3) |
| R38 | `/`, `/sobre-o-projeto`, `/cdi-e-inflacao`, endereço inexistente, `/entrar` e `/criar-conta`, com e sem sessão; "Começar agora", "Abrir o Rende", a marca, "Entrar" do cabeçalho vindo do CDI, "Sair" a partir de uma pública; PERDA na aba 2, com a aba 1 no CDI e um período escolhido | Cabeçalho certo em cada caso; pública não perde o período nem pede conta; dentro, `/entrar` e `/criar-conta` mandam ao app; sair leva a `/entrar` (decisões 1 e 9, ESPECIFICACAO "Quais telas pedem conta"). Para onde vai depois de "Entrar" do CDI: sem regra |
| R39 | Entrar, usar e sair: cookies (nome e atributos), Cache Storage, `fetch` com `mode: 'same-origin'` e `cache: 'only-if-cached'` das leituras da carteira e o console inteiro. Guardar o cookie numa variável do script, "Sair", devolvê-lo com `addCookies` e F5. Noutra rodada, com o cookie de A, entrar com B, comparar os valores sem imprimir, devolver o de A e F5 | Nenhum cookie depois de sair; resposta da carteira não sai do cache do navegador; nem token, senha ou e-mail em URL ou console. O cookie devolvido leva a `/entrar`. Entrar com B muda o valor, e o de A devolvido não entra (UI-12, UI-16, CA-37, RN-11 do auth). Os três armazenamentos já estão no T-419 |
| R41 | Chrome instalado (`channel: 'chrome'`), com janela e `ignoreDefaultArgs: ['--disable-back-forward-cache']`. Com sessão, ir a `/health` e Voltar: (a) sem mudar nada; (b) com a sessão encerrada em silêncio por `fetch('/api/auth/logout', { method: 'POST' })` no console de outra aba; (c) com saída pela tela em outra aba. Anotar `persisted` e `notRestoredReasons` | (a) o conteúdo reaparece como estava; (b) nada de A em quadro nenhum, vai à entrada e o formulário é descartado com aviso; (c) igual a (b), mesmo com `persisted` falso. Se (b) não rodar, vira item manual (UI-15, UI-16, T-380) |

### Prioridade 3 — primeira visita

| Id | Passos | Esperado (origem) |
| --- | --- | --- |
| R42 | **L** do zero (`ql.sh down -v` e `ql.sh up -d`), abrindo o app assim que responder. Ler no README só de "Como rodar" até "Endereço, porta e rede" e conferir se o que ele promete acontece: criar conta, entrar com a demonstração, cadastrar antes de o CDI e a inflação chegarem. **Nenhum comando do README é copiado: só `ql.sh`.** Não executar "Atualizar", "Tirar a conta de demonstração" nem "Atualizar de uma versão sem login", não criar `compose.override.yml`, não rodar `git checkout` | O prometido acontece: senha de 15 a 128, a demonstração entra, erro nos primeiros minutos tem "Tentar de novo" e nada se perde; nenhuma mensagem técnica (README "Como rodar", CA-05) |
| R43 | Demonstração em dois contextos: sair num; errar a senha dela 5 vezes num terceiro | O outro contexto continua dentro (`API.md`, "Saída"); o bloqueio não derruba sessão aberta, e a mensagem explica a espera (RN-05 do auth) |

**Ordem sugerida:** preparar os dados em D; armar o R19; R01 a R18; R45; R20 e R21; a prioridade 2; R43; fechar o R19 (com D
inteira no ar). Só então `qa.sh stop`, construir a imagem, subir L, R42 e, depois de um minuto, R22. No fim, `ql.sh down -v`
e `qa.sh start`.

## 4. Só uma pessoa faz (Matheus)

Uns 20 minutos no total. Se `http://127.0.0.1:18082` não abrir, rode `npm run build` e depois `npm run dev:stack`, um comando
por vez. Use só senhas de teste.

| Id | O que | Passos | Passa se |
| --- | --- | --- | --- |
| M1 | Edge e gerenciador de senhas (5 min) | Criar conta com a senha sugerida ou digitada; aceitar guardar; "Conta", "Sair"; entrar só com o preenchimento automático; apagar a senha guardada | Oferece guardar com o e-mail certo, preenche os dois campos, "Entrar" funciona sem digitar e há um só botão de mostrar a senha (CA-41) |
| M2 | Narrador, Ctrl+Win+Enter (5 min) | Enviar Entrar vazio; errar a senha; entrar; abrir "Conta" e sair; preencher um depósito, sair por outra aba, voltar à primeira e ler do título para baixo | Ouve cada erro, o e-mail no painel e "Você saiu da sua conta.", e encontra o aviso do descarte logo depois do título (CA-24, UI-13) |
| M3 | Android por cabo (10 min, opcional) | Depuração USB; em `chrome://inspect/#devices`, redirecionar `18082` para `localhost:18082`; no celular, abrir `http://localhost:18082`: criar, errar a senha, entrar, "Conta", "Sair". Repetir Entrar deitado e com a letra no máximo | Com o teclado aberto, dá para chegar ao botão e ler o erro (RNF-03, CA-41) |
| M4 | Os textos para quem não programa (3 min, opcional) | Mostrar o aviso da sessão terminada com formulário e o "O investimento foi salvo, mas o depósito não." (capturas do R06 e do R12 em `scratchpad/w8-qa/capturas/`) e perguntar o que aconteceu e o que a pessoa faria | Ela diz certo o que foi e o que não foi salvo, e o próximo passo |

## 5. Relatório

`docs/QA-W8.md`: ambiente (data, commit, como D e L rodaram, navegadores, memória livre), uma linha por cenário com `OK`,
`BUG`, `RISCO`, `OBSERVADO` ou `NÃO EXECUTADO` (com o motivo), bugs `QA-W8-01` em diante por severidade com passos, esperado
com a origem, obtido e o nome do teste que provaria a correção, contas e dados criados, a conferência dos recursos do Matheus
e o veredito `SEM BUGS BLOQUEANTES` ou `COM BUGS BLOQUEANTES`. Nenhum valor de cookie, token ou `Authorization`, nem no
texto nem em captura: só nome e atributos. Traces apagados no fim.

Registrar também: que o pull anônimo da `latest` com login não foi provado e que, no fechamento, o README só pode chegar à
`main` junto com a release (D10); e que o `setSystemTime` do R10 é artificial.

**Severidade.** **Alta:** dado de outra conta visível; gravação duplicada, na conta errada ou feita depois de sair; perda do
digitado sem aviso; pessoa presa fora; a tela dizendo que saiu e continuando dentro. **Média:** texto falso sobre o que foi
salvo ou sobre a sessão; aviso velho que fica; foco perdido; layout que esconde uma ação. **Baixa:** texto redundante,
alinhamento, anúncio repetido.

## 6. Dúvidas na documentação, com o que o roteiro adota

| Id | Dúvida | Adotado |
| --- | --- | --- |
| D1 | A instrução do agente de QA cita a porta 18080; este roteiro usa a 18082 (`rende-dev`) | É o mesmo `e2e/compose.yml`, sem o `down -v` automático. Segue na 18082 |
| D2 | "Não tocar em `rende-*-1`" também casaria com os contêineres de teste | Confirmado: `rende-<serviço>-1` protege o projeto `rende`; `rende-dev-*` e `rende-smoke-*` são de teste |
| D3 | "Entrou em outra aba" só cita Entrar no desenho, e a tabela "Entre abas" manda a aba fora ignorar `ended`, o que deixaria o aviso velho | A tabela vale também para Criar conta (R02); o aviso que ficou falso tem de sair sem apagar o digitado, e ficar é `BUG` médio (R01) |
| D4 | Não há texto próprio para sessão que acaba com uma exclusão sem resposta | O aviso comum de sessão terminada basta (R14) |
| D5 | A renovação não repete antes do `Retry-After`; não se diz o que "Tentar de novo" mostra nesse intervalo | Não renovar é o correto; o botão precisa responder (R22) |
| D6 | Os 30 minutos são de relógio ou de temporizador | De relógio (R10) |
| D7 | `history.state` ignora o de outra conta; nada se diz da mesma conta depois de "Sair" | Saída descarta: reaparecer é `BUG` (R03) |
| D8 | Unidade em que se conta a senha | Não é dúvida: a RN-02 da `ESPECIFICACAO.md` do auth conta por ponto de código Unicode; discordância é `BUG` (R24) |
| D9 | Derrubar as stacks no fim? O Matheus usa D nos itens da seção 4 | Derrubar L; deixar D até a reverificação das correções, e dizer isso no relatório |
| D10 | A imagem `latest` publicada só terá login depois da release; o README já o descreve | R42 usa a imagem construída na máquina; registrar no relatório (seção 5) |
| D11 | O critério do `ROADMAP.md` cita o cookie em `[::1]`; o Compose não publica `[::1]` (decisão 7) e o RNF-07 cita só `localhost` e `127.0.0.1` | Fora do roteiro; o critério se fecha com o registro do que não funciona |
