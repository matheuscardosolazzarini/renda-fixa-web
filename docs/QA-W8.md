# QA exploratório — W8 Login

Status: **executado em 26/12/2026.** Roteiro: `QA-W8-ROTEIRO.md`.

## Veredito

**SEM BUGS BLOQUEANTES.** Nenhum bug de severidade alta: não apareceu dado de outra conta na tela, gravação em dobro, na
conta errada ou depois de sair, pessoa presa fora, nem tela dizendo que saiu e continuando dentro. Há quatro bugs médios e um
baixo.

Vale corrigir os quatro médios antes de fechar a fase. O QA-W8-02 e o QA-W8-03 contrariam em parte o CA-40. Duas
classificações são julgamento meu e a decisão é do Matheus: o QA-W8-04 (poderia ser alto pela régua do roteiro) e o
QA-W8-03 (poderia ser alto se o nome da tela de A contar como dado de outra conta).

| Placar dos 40 cenários | Quantos | Quais |
| --- | --- | --- |
| OK | 34 | os demais |
| BUG | 4 | R01, R03, R10, R35 |
| RISCO | 0 | os riscos estão em "Observações e riscos" |
| OBSERVADO | 1 | R14 |
| NÃO EXECUTADO | 1 | R41, em parte |

## Ambiente

- Data: 26/12/2026, a partir das 06:08 (America/Sao_Paulo). Commit `fcb110d` (branch `w8-login`), com a W8 sem commit.
- D: `npm run build` e `npm run dev:stack` (`rende-dev`, `127.0.0.1:18082`), com o SGS falso.
- L (R22 e R42): `docker-compose.yml` no projeto `rende-smoke`, `127.0.0.1:18090`, imagem `rende-web:qa-w8` construída na
  máquina, Banco Central real e limites no padrão. D parada enquanto L esteve no ar.
- Navegadores: Chromium do Playwright, um por vez; Firefox em R01, R04, R13, R33 e R34; Chrome 159 instalado, com janela,
  no R41.
- Memória livre: entre 230 e 800 MB.
- Scripts e capturas: `C:\Users\matheuss\AppData\Local\Temp\claude\s\019942186838\scratchpad\w8-qa\`.
- Console: nenhuma violação de CSP. Os erros foram os esperados de HTTP (o 401 da renovação em toda visita de quem está
  fora, e os 4xx e 5xx provocados), a falha de pedaço sem rede (R36) e downloads de fonte abortados no Firefox.

## Execução por cenário

| Id | Resultado | Observação |
| --- | --- | --- |
| R01 | BUG | Aviso "Você já entrou em outra aba." continua depois de a outra aba sair ou perder a sessão (QA-W8-01), no Chromium e no Firefox. "Continuar" mostra o formulário com o digitado; o foco não vai ao `<body>` |
| R02 | OK | Criar conta mostra o aviso e mantém o digitado; enviar cria a conta e a outra aba avisa a troca. O aviso velho do R01 também acontece aqui |
| R03 | BUG | Rascunho do depósito volta depois de "Sair" na mesma conta (QA-W8-02). Outra conta não vê nada; a confirmação de exclusão não volta |
| R04 | OK | Diálogo e painel somem ao sair e ao trocar de conta; nenhum dado de A; foco no `<h1>`, clique e Tab funcionam (Chromium e Firefox) |
| R05 | OK | Nenhum dado de A na conta B: DOM, título, campos, opções, URL, `history.state`, Voltar e Avançar; `/entrar` sem o e-mail de A |
| R06 | OK | Nove casos: textos da tabela, link só no sem resposta, B sem nada do formulário, um registro por caso |
| R07 | OK | Recuperado pela Apresentação e passando por "Criar conta" |
| R08 | OK | O digitado para um investimento não aparece em outro |
| R09 | OK | A recupera sozinha; B vai à Início sem o formulário (ver QA-W8-03 para o texto escondido) |
| R10 | BUG | (a) e (b) certos; (c) com o relógio pulado, o formulário some sem a tela dizer (QA-W8-04). `setSystemTime` é artificial |
| R11 | OK | Caixa, opções e valores voltam nas duas perdas; depois de salvar, em branco; um investimento |
| R12 | OK | Textos da decisão 12 exatos em (a), (b), (c) e (d); um investimento e no máximo um depósito |
| R13 | OK | Os três textos de link, `noopener`, aba nova já dentro, original preenchida; textos de saída certos (Chromium e Firefox) |
| R14 | OBSERVADO | Só o aviso comum; nada reenviado; a lista mostra a verdade nos dois casos |
| R15 | OK | Clique duplo, Enter segurado e Enter com cliques: um `POST`. A resposta atrasada leva à Início (de `/entrar` e `/criar-conta`) ou deixa na Apresentação; Voltar do documento aborta o pedido |
| R16 | OK | Um `POST` de logout; o painel não fecha com o pedido no ar; 204 leva a `/entrar`; 500 e 429 dizem que continua na conta, com foco no aviso |
| R17 | OK | F5 em Entrar, Criar conta e Sair bate com o servidor. OBSERVADO: com o logout preso pelo teste e solto depois do F5, a página nova mostra a Início com a sessão já encerrada (ordem de rede forçada) |
| R18 | OK | Três abas renovam juntas e ficam dentro; recarga tripla três vezes; a escrita sai uma vez |
| R19 | OK | 16,5 min de espera real: depósito e edição gravam depois de renovar sozinhos; com PERDA-REAL o formulário volta com o aviso; nada em dobro |
| R45 | OK | (a) 10 de 10 nas duas abas na mesma conta, sem dado da outra. (b) 10 de 10: as três abas em `/entrar`, também depois do F5, sem cookie; a escrita saiu no máximo uma vez, e o aviso diz que não se sabe se foi salva. (c) 2 de 2: nada gravado em A nem em B, sem reenvio, Início de B com o aviso |
| R20 | OK | Login parado e pendurado: "Não deu para abrir agora" sem mandar entrar, endereço e consulta mantidos, CDI abre, um pedido por vez entre abas. "Tentar de novo" leva à tela pedida; no pendurado, a resposta tardia abre a tela certa sozinha |
| R21 | OK | LP, BL, 503 e API parada: textos previstos, pessoa continua dentro, nada gravado durante a queda, digitado mantido, recupera sem F5. No 503 da API, escrita e exclusão mostram a mensagem da API, sem "Nada foi salvo" (é o que o P3 da spec pede) |
| R22 | OK | Stack com os limites reais: o 6º cadastro e a 11ª entrada recebem 429 com texto próprio; "Sair" recusado diz que continua na conta; F5 sob 429 não manda entrar; antes do `Retry-After`, "Tentar de novo" responde sem pedir de novo, e depois funciona. OBSERVADO: 5 senhas erradas dão 401, e a certa durante o bloqueio recebe a mesma mensagem (é do serviço) |
| R23 | OK | Uma conta só; entra em minúsculas e maiúsculas; recriar dá 409; o painel mostra o e-mail sem espaços, com a caixa do cadastro |
| R24 | OK | Erros no campo ou no topo, nada vira HTML, nada cortado; front e serviço contam por ponto de código (14 recusa, 15 e 128 emojis entram). OBSERVADO: acento composto e decomposto são senhas diferentes; domínio com acento aparece certo no campo e como `xn--` no painel "Conta" (conversão do próprio navegador) |
| R28 | OK | E-mail e `voltar` acompanham, senha não, "Mostrar" volta desligado, nada na URL nem no `history.state` |
| R29 | OK | Sem aviso fantasma, reenvio ou senha guardada depois do F5; "Você saiu" e o erro novo convivem sem se contradizer |
| R30 | OK | A carteira nunca reaparece depois de sair. OBSERVADO: cada tela da conta visitada vira um "Entrar" no Voltar até chegar à Apresentação |
| R31 | OK | Nenhum pedido fora da origem nem diálogo; endereços estranhos caem na Início ou em "Página não encontrada"; B vê "Investimento não encontrado" no id de A |
| R32 | OK | Tudo alcançável no teclado, foco no `<h1>` ou no aviso, "Mostrar senha" não envia, Esc devolve o foco a "Conta"; Tab para fora fecha o painel |
| R33 | OK | 320×568, 320×256 e 640×360, Chromium e Firefox: sem rolagem horizontal, corte ou foco escondido; conta de 249 caracteres quebra linha; "Sair" alcançável rolando |
| R34 | OK | Fonte 200% (Chromium e Firefox), espaçamento do 1.4.12 e cores forçadas: nada cortado. OBSERVADO: em cores forçadas a dica e o erro da senha ficam iguais; a 200% os rótulos da barra de baixo quebram no meio da palavra (anterior à W8) |
| R35 | BUG | Sem a entrada piscar, digitado mantido, aviso dos 15 s, cabeçalho sem pulo, nada anima com movimento reduzido. Com 3 s por pedido, a área principal fica em branco por segundos, sem "Só um momento…" (QA-W8-05) |
| R36 | OK | Textos de sem resposta, continua dentro, recupera sem F5. Ao criar sem rede, aparece "Não tivemos resposta. A conta pode ter sido criada…" (OBSERVADO). Tocar numa tela ainda não visitada, sem rede, não faz nada nem avisa (só erro no console; anterior à W8) |
| R37 | OK | Títulos certos e neutros, `pt-BR`, um `<h1>`, erros ligados aos campos, `aria-expanded` e avisos anunciados. A região de anúncios guarda o último texto (QA-W8-03) |
| R38 | OK | Cabeçalho certo em cada caso, público mantém o período, dentro `/entrar` e `/criar-conta` mandam ao app. Sem regra: "Entrar" do CDI leva depois à Início |
| R39 | OK | Um cookie `__Secure-rende-refresh` (HttpOnly, Secure, SameSite=Strict, `/api/auth`, 7 dias), nenhum depois de sair; nada em armazenamento, cache, URL ou console; cookie devolvido ou antigo é recusado |
| R41 | NÃO EXECUTADO | Chrome 159 instalado. (a) passou com o cache de Voltar (conteúdo escondido, "Só um momento…", conteúdo de volta). (b) e (c) não usaram o cache: o Chrome descartou a página por falta de memória (`CacheLimitPrunedOnCriticalMemoryPressure`, várias tentativas); sem o cache, as duas vão à entrada sem dado de A. O caminho com cache vira item manual (M5) |
| R42 | OK | Stack do zero com o Banco Central real: criar conta, demonstração e cadastro funcionaram em menos de 20 s, sem erro nem texto técnico. OBSERVADO: a conta de demonstração abre vazia, apesar de o README dizer "Para olhar sem criar conta" |
| R43 | OK | Sair num contexto não derruba o outro; 5 senhas erradas bloqueiam, a certa recebe a mesma mensagem, e a sessão aberta segue |

## Bugs

Nenhum de severidade alta. Os cinco foram reproduzidos pelo menos duas vezes; a causa provável foi vista em
`src/` só depois. Roteiros em `scripts/` e capturas em `capturas/`, dentro da pasta `w8-qa\` citada em "Ambiente".

### QA-W8-01 (média): "Você já entrou em outra aba." continua depois de a outra aba sair ou perder a sessão

- **Passos:** abrir `/entrar` em duas abas; digitar um e-mail na aba 1; entrar na aba 2 (a aba 1 mostra o aviso com
  "Continuar"); na aba 2, "Conta" e "Sair" (ou perder a sessão). Olhar a aba 1.
- **Esperado:** o aviso sai e o digitado fica (roteiro D3; `DESIGN.md` §8, "Entrou em outra aba"; tabela "Entre abas" da
  spec, lida sem deixar aviso falso).
- **Obtido:** o aviso e o botão continuam, afirmando uma entrada que não existe mais. "Continuar" faz a renovação, recebe
  401 e só então o aviso some (o digitado fica e o envio funciona).
- **Causa provável:** `src/app/core/session/session.ts:336-343`. O `ended` recebido por uma aba sem conta não apaga
  `signedInElsewhereState`; o aviso é desenhado em `features/conta/components/account-form.html:5-12`.
- **Teste que provaria:** `session.spec.ts`, "o aviso de que outra aba entrou some quando ela sai ou perde a sessão".
- Roteiro e capturas: `r01.mjs`, `R01-*-aviso-chromium.png`.

### QA-W8-02 (média): o rascunho do depósito volta depois de "Sair", na mesma conta

- **Passos:** cadastrar um investimento com depósito de data 01/01/2019 (recusada: "Investimento salvo"); "Registrar o
  depósito" (a tela vem preenchida); tocar na aba "Início"; "Conta", "Sair"; entrar com a mesma conta; Voltar do navegador.
- **Esperado:** a saída descarta o que estava preenchido (CA-40; roteiro D7).
- **Obtido:** `/depositos/novo` volta com investimento, valor e data preenchidos, e continua assim com F5 e Avançar. Outra
  conta não vê nada. Sem sair da tela antes do "Sair" não acontece, porque `/entrar` toma o lugar da entrada.
- **Causa provável:** o rascunho fica no `history.state` da entrada
  (`features/investimentos/pages/investment-create-page.ts:217`, `core/deposits/deposit-draft.ts:21-44`) e
  `features/depositos/pages/deposit-create-page.ts:166-172` só descarta o de **outra** conta; a saída não o invalida.
- **Teste que provaria:** `deposit-create-page.spec.ts`, "depois de sair, Voltar na mesma conta não traz o rascunho do
  depósito".
- Roteiro e captura: `r03.mjs`, `bug-r03.mjs`, `BUG-rascunho-volta-mesma-conta.png`.

### QA-W8-03 (média): o anúncio do leitor de tela com o formulário de A continua na página depois de B entrar

- **Passos:** entrar como A; preencher o cadastro; perder a sessão; em `/entrar`, na mesma aba, entrar como B. Inspecionar
  o elemento `.cdk-live-announcer-element` (ou a árvore de acessibilidade) em qualquer tela de B.
- **Esperado:** "Quem entra com outra conta na mesma aba não fica sabendo do formulário" (CA-40); a região de anúncios não
  guarda texto de uma sessão que já passou (UI-16).
- **Obtido:** o texto "Sua sessão terminou. ... O que você preencheu em Cadastrar investimento ainda não foi salvo ..."
  segue na árvore de acessibilidade, escondido da vista, através das telas. O mesmo com "Você saiu da sua conta." já dentro
  de novo. Não há nome, valor nem e-mail: só o nome da tela. Não foi ouvido num leitor de tela real.
- **Causa provável:** `core/layout/session-door.ts:237` limpa a região só quando uma sessão **acaba**; o anúncio de
  `shared/ui/rf-notice/rf-notice.ts:46-47` é feito depois, em `/entrar`, e nada o apaga na entrada seguinte.
- **Teste que provaria:** `session-door.spec.ts`, "ao entrar, a região de anúncios não guarda o aviso da entrada".
- Roteiro e captura: `bug-anuncio.mjs`, `BUG-anuncio-formulario-de-A-para-B.png`.

### QA-W8-04 (média): formulário vencido com a aba parada some sem a tela dizer

- **Passos:** com o relógio controlado (`page.clock.install()`), preencher um depósito, perder a sessão (`/entrar` promete
  "até 30 minutos"), pular a hora em 31 minutos com `setSystemTime` (sem disparar temporizadores) e entrar.
- **Esperado:** "O que você tinha preenchido em Registrar depósito foi descartado depois de 30 minutos." (`DESIGN.md` §8;
  UI-16; roteiro D6).
- **Obtido:** o formulário abre em branco e nenhum aviso aparece, nem avançando os temporizadores depois. Com
  `fastForward` (temporizadores disparam) o aviso aparece certo, e com 29 minutos o formulário volta.
- **Causa provável:** `core/session/interrupted-form.ts:190-191`: o prazo só é conferido quando a tela do formulário chama
  `take`, já depois da entrada, e o resultado `expired` só é lido por `features/conta/pages/sign-in-page.ts:32-34`.
- **Teste que provaria:** `interrupted-form.spec.ts`, "prazo vencido sem o temporizador disparar é dito na tela em que a
  pessoa está".
- **Ressalvas:** o salto de relógio é artificial; num notebook que dorme, `visibilitychange` ou o temporizador podem
  chegar antes, e aí o aviso aparece em `/entrar`. A severidade é média porque o prazo foi avisado antes; pela régua do
  roteiro ("perda do digitado sem aviso") poderia ser alta, e a decisão é do Matheus.
- Roteiro e captura: `r10.mjs c`, `bug-r10.mjs`, `BUG-prazo-sem-aviso.png`.

### QA-W8-05 (baixa): com a rede lenta, a tela fica em branco enquanto se confere a entrada e até a tela de entrada chegar

- **Passos:** atrasar em 3 s todo pedido (`page.route`) e abrir `/inicio` sem sessão.
- **Esperado:** depois de 300 ms, esqueleto e "Só um momento…" (`DESIGN.md` §8, "Conferindo a sessão"; UI-13).
- **Obtido:** o cabeçalho aparece aos 6 s e a área principal fica vazia até os 21 s, passando a mostrar "Entrar" no
  cabeçalho no meio disso. Nada se perde e a entrada nunca aparece antes da hora. Com sessão, o vazio vai dos 6 aos 12 s.
  Numa rede normal a janela é curta.
- **Causa provável:** `core/layout/shell/shell.html` carrega `rf-session-gate` em `@defer (on immediate)`, então o
  "Só um momento…" depende de mais um pedaço; e `core/layout/session-door.ts` (`gate`) devolve `null` assim que a sessão é
  dada por encerrada numa rota da conta, antes de os pedaços de `/entrar` chegarem.
- **Teste que provaria:** ponta a ponta "com os pedaços atrasados, a área principal nunca fica vazia até a tela de entrada".
- Roteiro e captura: `r35.mjs`, `bug-r35.mjs`, `BUG-main-vazia.png`.

## Avisos vistos

Todos foram os do `DESIGN.md` §8 (ou a mensagem do serviço, onde ele manda), e nenhum traz termo proibido (7.1) nem código HTTP.

- "Você já entrou em outra aba." (R01)
- "Sua sessão terminou. Entre de novo para continuar.", sozinho e com "O que você preencheu em <tela> ainda não foi
  salvo…" ou "Não sabemos se o que você enviou em <tela> foi salvo…" (R06, R14, R32)
- "O que você tinha preenchido em Cadastrar investimento foi descartado depois de 30 minutos." (R10)
- "Você saiu da sua conta.", sozinho e com "Não sabemos se o que você enviou em <tela> foi salvo. Confira…" (R13, R45)
- "Recuperamos o que você tinha preenchido…", com os três links "Abrir … em outra aba" (R07, R13)
- "Você entrou com outra conta em outra aba. Esta aba agora mostra a conta <e-mail>.", com o descarte (R04, R45)
- "O investimento foi salvo, mas o depósito não…" e as variantes da decisão 12 (R12)
- "Não conseguimos conferir a sua entrada agora…", "…confirmar o seu acesso agora…", "…confirmar a saída…" (R20, R21)
- "Não conseguimos entrar agora…", "Não tivemos resposta. A conta pode ter sido criada…", "Não tivemos resposta ao
  registrar, salvar ou excluir…" (R21, R36)
- "Muitas tentativas em pouco tempo…" (cadastro e saída) e "Foram muitas tentativas de entrar em pouco tempo…" (R22)
- "Está demorando mais que o normal. Continue nesta tela." (R35)

## Observações e riscos

- **Leitor de tela de verdade não foi usado.** O QA-W8-03 foi visto na árvore de acessibilidade (M2 confirma).
- **Cache de Voltar (R41 b e c):** não rodou; é o único caminho de UI-15 e UI-16 sem prova aqui (M5).
- **Pedido de saída preso na rede e F5 (R17):** forçado pelo teste, a página nova mostra a Início com a sessão já encerrada
  no servidor, até a próxima renovação.
- **Conta de demonstração (R42, R43):** abre vazia, apesar de o README convidar a "olhar"; é pública, e 5 senhas erradas de
  qualquer pessoa a bloqueiam por alguns minutos.
- **503 da API numa escrita (R21):** a tela não diz "Nada foi salvo" nem "O investimento não foi excluído". Segue o P3 da
  spec; o `DESIGN.md` §8 pode ser lido dos dois jeitos.
- **Cores forçadas (R34):** a dica e o erro do campo de senha ficam iguais; a borda não marca o erro, o texto marca.
- **Anteriores à W8:** sem rede, tocar numa tela ainda não visitada não faz nada nem avisa (R36); com fonte a 200%, os
  rótulos da barra de baixo quebram no meio da palavra (R34).
- **R10 (c):** o `setSystemTime` é artificial.
- **D10:** o pull anônimo da `latest` com login não foi provado. No fechamento, o README só pode chegar à `main` junto com a
  release.

## Só uma pessoa faz

**M1, em parte (Matheus, 26/12/2026):** numa stack `rende-dev`, criou a conta, saiu e entrou digitando a senha, e funcionou. O
navegador não preencheu os campos depois de sair, e ele não verificou se a senha tinha sido salva. O gerenciador não está
provado; por decisão dele, isso ficou fora do critério da fase e virou pendência de baixa prioridade.

Os itens M2 a M4 da seção 4 do roteiro, e mais este, não seguram a fase. A stack D foi derrubada no fim:
antes, rode `npm run build` e depois `npm run dev:stack`.

- **M5, cache de Voltar (3 min, com a máquina folgada):** no Chrome, entrar; ir a `http://127.0.0.1:18082/health`; noutra
  aba, no console, `fetch('/api/auth/logout', { method: 'POST' })`; voltar à primeira e apertar Voltar. Passa se nenhum dado
  da carteira aparecer, nem por um instante, e a tela for a de entrada.

## Dados criados

Só nas stacks de teste, todos apagados com elas no fim: contas `qa-w8-…` (A, B, C, uma de 249 caracteres e várias avulsas,
por cenário), investimentos "QA-W8 …" e depósitos, e a conta de demonstração usada no R42 e no R43. Ficou na máquina a
imagem local `rende-web:qa-w8`. Nenhuma escrita nas portas 8080, 8082 e 8090.

## Recursos do Matheus

Conferidos antes e depois, iguais ao "Retrato" da spec: `rende-api-1` (`d63b8f62892a`), `rende-web-1` (`e37a26e4de42`),
`rende-migrator-1` (`4b0f96c9adbc`, Exited 0), `rende-db-1` (`e44ce739ca22`), `fixedincome-api` (`46646979e101`) e
`fixedincome-db` (`829f279ad523`), todos com início em 25/12 10:16Z; 10 volumes; `renda-fixa-api_fixedincome-db-data` de
19/08/2026 e `rende_db-data` de 22/12/2026. Não sobrou contêiner, rede ou volume `rende-dev` nem `rende-smoke`. Os traces
foram apagados (nenhum foi gravado).
