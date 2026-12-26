# Validação da W8 — Login

Verificação independente, feita pelo `verificador-de-fase` em 26/12/2026. A primeira rodada começou às 3h20 (relógio da
máquina); a segunda, às 5h40, está logo abaixo do veredito atual.

Commit base `fcb110d`, branch `w8-login`, árvore com alterações (todo o trabalho da W8 está sem commit). Windows 11,
Docker 29.10.1, Node 26.13.1, npm 11.20.0. API no SHA `6236c39b627e8d74e5c734925675c68429af0536` e auth no SHA
`3764ab4adb2431aeadfa6afaa70ede52a4a607da`.

Nenhum código, teste, outro documento ou critério do `ROADMAP.md` foi alterado. Os SHA-256 dos 240 arquivos modificados ou
novos do início conferem no fim; os únicos arquivos novos são este e as capturas em `docs/capturas/w8/`.

## Veredito atual: APROVADA (terceira verificação)

Os cinco bugs do QA não se reproduzem pelos passos do `QA-W8.md`, e todas as suítes passaram numa rodada só. A terceira
verificação aprovou com uma ressalva, **o gerenciador de senhas real**, resolvida depois por decisão do Matheus (seção
abaixo): o critério mudou, e o comportamento do gerenciador continua sem prova. O **CI remoto** segue fora do veredito. Há duas
observações novas, de gravidade baixa (O1 e O2), que não reprovam a fase; o Matheus aceitou o O1 como risco.

## Resolução da ressalva e do critério 8 (registrada pelo orquestrador, depois da verificação)

Decisões do Matheus de 26/12/2026 (14 e 15 da spec). Com elas, os 15 critérios do `ROADMAP.md` estão marcados. O que as três
verificações escreveram abaixo fica como registro do que valia na hora.

1. **Gerenciador de senhas (critério 9 e CA-41).** O critério cobre o que está no nosso controle: o formulário com os atributos
   padrão, colar permitido e "Mostrar senha", já provado pelo T-393. Oferecer guardar e preencher é do navegador e fica fora do
   critério.
   - **Teste manual do Matheus, como foi:** numa stack `rende-dev`, criou a conta, saiu e entrou digitando a senha, e funcionou.
     O navegador não preencheu os campos depois de sair. Ele não verificou se a senha tinha sido salva.
   - **O que isso não prova:** que um gerenciador guarda ou preenche a senha. O item M1 do roteiro do QA não passou nem falhou.
   - **Pendência de baixa prioridade:** conferir o preenchimento automático depois de sair, sem recarregar a página.
2. **Formulário interrompido (critério 8).** O Matheus aceitou como risco os casos raros do prazo vencido sem aviso, inclusive o
   primeiro clique perdido (O1). A lista está no `ROADMAP.md` e em "Riscos aceitos" da spec.

## Terceira verificação (26/12/2026, das 9h52 às 11h05)

Verificação independente, depois das correções dos bugs QA-W8-01 a 05. Commit base `fcb110d`, branch `w8-login`, árvore com
alterações (nada da W8 está em commit). API `6236c39b627e8d74e5c734925675c68429af0536` e auth
`3764ab4adb2431aeadfa6afaa70ede52a4a607da`. Nenhum código, teste ou outro documento foi alterado: os SHA-256 dos 297
arquivos modificados ou novos do início conferem antes de este documento ser escrito.

Desde a primeira verificação (comparação de SHA-256), mudaram `src/` (sessão, formulário interrompido, rascunho, porta,
formulário de conta e páginas, com os testes), `e2e/`, `playwright.config.ts`, o README e documentos. `nginx/`, os Composes
e `scripts/` não mudaram.

### Comandos

| Comando | Medido agora | Antes da W8 |
|---|---|---|
| `npm ci` | exit 0; 14 vulnerabilidades (8 moderadas, 6 altas) e aviso de `allowScripts`, como antes | - |
| `format:check`, `lint`, `lint:styles`, `typecheck` | zero erros e zero avisos | - |
| `npm run test:coverage` | **1816** testes em 98 arquivos, 0 ignorados. Linhas 99,08%, ramos 96,93%; `core/session` 99,21% e 95,83% | 1267 |
| `npm run test:scripts` | **208**, 0 falhas, 0 ignorados | 90 |
| `npm run api:types` e `api:types:check` | "Tipos em dia"; os gerados são iguais (SHA-256) aos da árvore | - |
| `npm run build` e `build:budget` | sem aviso; **113.041 B** (teto da fase 113.579) | 103.579 B |
| `check:contrast`, `check:no-external` | pares ok; 50 arquivos sem chamada externa | - |
| `npm run build-storybook` | sem erro | - |
| `npm run test:e2e -- --workers=2` | **435 passed (12,7 min)** | 399 |
| `npm run e2e:api -- -- --workers=2` | **221 passed (23,7 min)**; as duas linhas `x` são o `test.fail` esperado do T-423 | 166 |
| `npm run smoke` (imagem `rende-web:w8-verif3`, do código atual) | **162** (144 + 14 + 3 + 1), T-341 e T-318 ok | 95 |
| `npm run smoke -- --http` | **148** (144 + 3 + 1) | - |
| `docker build` | ok, com o mesmo aviso `SecretsUsedInArgOrEnv` de `ENV RENDE_AUTH_URL` (A4) | - |

**Memória:** nenhuma suíte falhou. A máquina seguiu apertada: amostras a cada 5 s durante toda a sessão, mediana de cerca de
111 MB livres e mínimo de 1 MB.

**`latest`:** não rodei o `e2e:api` com `RENDE_API_TAG=latest`. No registro, hoje, `latest` e o SHA fixado têm o mesmo
digest, na API (`sha256:564cb9dc...`) e no auth (`sha256:62ff59bd...`), então a rodada dos 221 usou o mesmo conteúdo. O
caminho do script que baixa a `latest` foi exercido na segunda verificação.

### Os cinco bugs do QA, à mão

Roteiro meu (`qa.mjs`, fora do repositório) contra `npm run dev:stack`, seguindo os passos do `QA-W8.md`.

| Bug | O que fiz | Resultado | Vizinhos conferidos |
|---|---|---|---|
| QA-W8-01, aviso de outra aba | Duas abas em `/entrar`, entrar e sair na segunda; também perder a sessão. Chromium e Firefox | **não se reproduz** | digitado mantido; foco que estava em "Continuar" vai ao e-mail; o aviso volta ao entrar de novo; "Continuar" entra na conta B; sair numa aba sai na outra |
| QA-W8-02, rascunho volta | Depósito recusado, "Registrar o depósito", "Início", "Sair", entrar, "Voltar", F5, "Avançar"; e sair na própria tela | **não se reproduz**; `history.state` sem o rascunho | na mesma sessão o "Voltar" mantém; renovar o token mantém; sessão perdida devolve o preenchido; F5 apaga (decisão 48) |
| QA-W8-03, anúncio de A para B | A perde a sessão no cadastro, B entra na mesma aba; e "Você saiu" seguido de nova entrada | **não se reproduz**: região vazia em Início, Investimentos, Depósitos e CDI | o aviso ainda é anunciado em `/entrar`; a confirmação de dentro da conta é anunciada |
| QA-W8-04, prazo vencido calado | Relógio controlado, `setSystemTime` de 31 min, preencher a entrada | **não se reproduz**: a tela diz que foi descartado, também só com Tab, na volta à aba e pelo temporizador | com 29 min o formulário volta; digitado e foco mantidos; ver O1 |
| QA-W8-05, área vazia | 3 s por pedido, `/inicio` sem sessão; e "Sair" com a rede lenta | **não se reproduz**: "Só um momento..." até a tela de entrada; na saída nunca ficou vazia | o primeiro instante (6,4 a 12,5 s) segue vazio, aceito no ROADMAP; ver O2 |

Também conferi, em Chromium e Firefox: criar conta, F5, sair (foco no `h1`), senha errada com o e-mail mantido, volta a
`/depositos?x=1` depois de entrar, e armazenamentos vazios. No console, só as linhas que o navegador escreve para pedidos
recusados; nenhuma violação de CSP.

Duas falhas das minhas primeiras rodadas eram do roteiro, não do app: no QA-W8-03 eu exigi que o investimento de A não
aparecesse com a própria A dentro (corrigido, repetido: 0 falhas), e no teste do O1 deixei campos obrigatórios vazios.

### Observações novas

- **O1 (baixa): depois do prazo vencido com o temporizador parado, o primeiro clique se perde.** O aviso troca no
  `focusin`, ou seja, ao apertar o botão do mouse, e o texto novo é mais curto: "Entrar" e "Criar conta" sobem 48 px em
  1280 px e 96 px em 390 px antes de o botão ser solto. Com um clique de 200 ms, nos dois casos e nas duas larguras, nada é
  enviado; o segundo clique funciona. A pessoa lê o motivo, e nada vaza. O clique instantâneo do Playwright não mostra isso.
  Pelo mesmo motivo, o resíduo descrito no `ROADMAP.md` ("só aperta Enter ou clica em Entrar ... em branco sem ler o
  motivo") vale para o Enter, que reproduzi, e não para o clique de mouse. "Entrar por outra aba" não reproduzi.
- **O2 (informação): com sessão e rede muito lenta, `/inicio` e `/depositos` ainda ficam vazios** do carregamento do `main`
  até o pedaço da rota (6,2 a 12,4 s com 3 s por pedido), sem "Só um momento...". Parte é o primeiro instante já aceito, e o
  resto é a rota preguiçosa (`/sobre-o-projeto`, pública, mostra o mesmo, de 6,2 a 12,3 s). O `QA-W8.md` cita esse número no
  "Obtido", mas os passos são sem sessão; o texto aceito no `ROADMAP.md` não menciona o caso com sessão.

### Lighthouse e capturas

| Tela | Modo | Acessibilidade |
|---|---|---|
| `/depositos/novo`, computador e celular | navegação | **100** e **100** |
| `/entrar` com o aviso de prazo vencido, computador e celular | instantâneo | **100** e **100** |

A primeira medição móvel do `/entrar` saiu sem o aviso, porque a emulação recarregou a página; refiz com a emulação ligada
antes. Capturas novas em `docs/capturas/w8/`, que olhei e conferem com o `DESIGN.md` seção 8:
`entrada-prazo-vencido-1280.png` e `-390.png`, `saida-lenta-so-um-momento-1280.png` e `-390.png`. Há também
`entrada-antes-do-prazo-1280.png` e `-390.png`, do mesmo momento. São 52 capturas na pasta.

### Critérios do ROADMAP

Na ordem do `ROADMAP.md`. "Prova antiga" é um roteiro da primeira verificação cujo código não mudou desde então.

| # | Critério | Evidência | Resultado | Pode marcar? |
|---|---|---|---|---|
| 1 | Cria, entra, recarrega e sai, Chromium e Firefox | T-405 em `conta` e `conta-firefox` (221 passed); meu roteiro nos dois motores | atendido | sim |
| 2 | Tela protegida abre depois de entrar; volta só caminho interno | T-414, T-374 (`return-url.spec.ts`); roteiro: `/depositos?x=1` | atendido | sim |
| 3 | Token só em memória e só às operações `Bearer`; armazenamentos vazios | T-354, T-355, T-381, T-419; roteiro: 0 itens nos três e `document.cookie` vazio | atendido | sim |
| 4 | Com sessão, a tela de entrada não aparece em nenhum quadro | T-405 (recarga), T-372; linha do tempo com rede lenta sem `/entrar`; prova antiga ao abrir 8 endereços (a porta mudou, só no ramo sem sessão) | atendido | sim |
| 5 | Uma renovação por vez; 2º 409 não derruba; só o 401 encerra | T-359 a T-364, T-409, T-412 | atendido | sim |
| 6 | 401 renova e repete, inclusive escrita; 503 e 429 | T-358, T-369, T-396, T-415; prova antiga do `POST` 401, 201 | atendido | sim |
| 7 | Sair, trocar ou perder tira da memória em todas as abas; duas contas | T-376, T-379, T-406 a T-412, T-416, testes do QA-W8-02; roteiro dos bugs 1 a 3 | atendido | sim |
| 8 | Formulário não se perde em silêncio; sem convite a salvar duas vezes | T-397 a T-402, T-404, T-413, T-431, T-432, testes do QA-W8-04; roteiro | atendido, com o resíduo aceito | sim: o Matheus aceitou o resíduo do prazo e o O1 depois da verificação |
| 9 | Gerenciador de senhas, colar, mostrar, erro no campo, Lighthouse 100, `axe` | T-383 a T-394, T-417; Lighthouse 100; prova antiga de colar e atributos | **em parte**: gerenciador real não provado | não, na verificação; marcado depois, com o critério ajustado pelo Matheus |
| 10 | `/api/auth/` no auth; outro site recusado; só o Nginx com porta | smoke: T-346, T-347, `outro-site.spec.ts`; `docker ps` da stack: só o `web` publica porta | atendido | sim |
| 11 | Limite por IP real no auth e na API | auth: T-427 (smoke); API: T-350 e prova antiga (30 x 201, 31ª 429; Nginx e Composes iguais) | atendido (A5 continua) | sim |
| 12 | Dois Composes pelos SHAs; smoke, `e2e:api` e `e2e-latest` verdes | smoke 162 e 148; `e2e:api` 221; `latest` com o mesmo digest | atendido pelo equivalente local | sim, sabendo que o workflow nunca rodou no GitHub |
| 13 | CSP completa sem `unsafe-inline`, sem violação nos dois motores | T-421, T-422 (smoke), T-423 nos dois motores, `scripts/csp.test.mjs` | atendido | sim |
| 14 | Cookie em `localhost`, `127.0.0.1` e `[::1]` no Chrome, Edge e Firefox | T-420 em `localhost` e `127.0.0.1` nos dois motores; `[::1]`, Chrome e Edge pela prova antiga; limite registrado | atendido, com o Firefox do Playwright | sim |
| 15 | README: atualizar stack com investimentos, repetido do zero | prova antiga, com o `pg_restore -f //dev/null` atual; desde então o README mudou no texto da conta de demonstração. Não repeti | atendido | sim |

### Critérios de aceite e de interface

| Item | Teste que cobre | Resultado |
|---|---|---|
| CA-27, CA-28 | T-388, T-405; T-383, T-414 | passou |
| CA-29, CA-30 | T-384; T-385, T-389 | passou |
| CA-31, CA-32 | T-370, T-414; T-374 | passou |
| CA-33 a CA-35 | T-372, T-405; T-373, T-415; T-361, T-415 | passou |
| CA-36 | T-355, T-358 | passou |
| CA-37, CA-38 | T-396, T-410; T-396 (só unidade) | passou |
| CA-39 | T-366, T-377, T-407, T-411 | passou |
| CA-40 | T-397 a T-401, T-413, T-431, T-432, `rascunho-do-deposito.spec.ts`, testes do QA-W8-04 | passou, com o resíduo do prazo |
| CA-41 | T-393 | **em parte** pelo texto antigo, com o gerenciador real não provado; passou pelo texto ajustado depois |
| UI-13 | T-371 a T-373, T-405, `espera-da-entrada.spec.ts` | passou (O2) |
| UI-14, UI-15 | T-374; T-359 a T-362, T-369 | passou |
| UI-16 | T-376 a T-379, T-406 a T-412, testes do QA-W8-02 e 03 | passou |

### O que não foi provado

- Gerenciador de senhas real (M1), leitor de tela real (M2), celular (M3) e o "Voltar" com a página guardada pelo navegador
  (M5).
- Os workflows no GitHub. O `e2e:rnf05` não foi repetido.
- O computador dormindo de verdade: o QA-W8-04 e o O1 foram provados com relógio controlado.

### Ambiente ao final

Docker igual ao "Retrato" da spec: `rende-api-1` `d63b8f62892a`, `rende-web-1` `e37a26e4de42`, `rende-migrator-1`
`4b0f96c9adbc` (saiu com 0), `rende-db-1` `e44ce739ca22`, `fixedincome-api` `46646979e101`, `fixedincome-db`
`829f279ad523`, com os mesmos horários de início; 10 volumes e as redes `8c78d62f0210` e `b5a47cb13269`. Nada de
`rende-e2e*`, `rende-smoke` ou `rende-dev` sobrou. `../renda-fixa-api` em `6236c39` e `../renda-fixa-auth` em `c13c565`,
limpos. Não gravei traces. Ficou a imagem local `rende-web:w8-verif3`. Logs, roteiros e relatórios do Lighthouse:
`C:\Users\matheuss\AppData\Local\Temp\claude\s\019942186838\scratchpad\w8-verif3\`.

## Veredito da segunda verificação: APROVADA, com uma ressalva

A primeira verificação reprovou a fase por falta de uma rodada verde do `e2e:api` com a `latest`. Depois da correção dos
prazos, **a rodada passou: 216 de 216**. Fica uma ressalva, do Matheus: **o gerenciador de senhas real não foi provado**, e
convém fazer essa conferência antes de marcar o nono critério no `ROADMAP.md`. **O CI remoto fica fora deste veredito**,
como na W7: `ci.yml`, `release.yml` e `e2e-latest.yml` desta árvore nunca rodaram no GitHub.

## Segunda verificação (26/12/2026, a partir das 5h40)

Mesmo commit base `fcb110d`, árvore com alterações, mesmos limites da primeira.

**O que mudou desde a primeira**, conferido pelos SHA-256 do início: só `playwright.config.ts`, `docs/ROADMAP.md` e
`docs/SPEC-W8-EXECUCAO.md`. Nada em `src/`, `e2e/`, `scripts/`, `nginx/` ou nos Composes. O `docs/QA-W8-ROTEIRO.md`, de outro
agente, apareceu durante esta verificação e não entrou nela.

### O prazo maior enfraquece algum teste?

`ACCOUNT_TIMEOUTS` (90 s por teste, 15 s por asserção) vale só para `conta`, `conta-firefox` e `conta-login-parado`. Li as
specs desses projetos e os apoios. **Não vi teste que perca o que prova.**

- Nenhum desses testes mede tempo. O único que mede é o `rnf-05`, que não mudou.
- As conferências de que o dado de uma conta não aparece não dependem de prazo: `expectNothingOf` olha o documento uma vez,
  e `watchFor` e a vigia do T-405 registram qualquer aparição, mesmo de um quadro.
- As asserções que esperam algo **sumir** (`toHaveCount(0)`, `not.toHaveURL`, `not.toHaveTitle`) passam a tolerar até 15 s,
  em vez de 5 s. Nos casos que li, o que as faz passar é um evento (canal entre abas, navegação, resposta), e não há nada no
  app que se corrija sozinho com o tempo. A ressalva é de princípio: uma limpeza que passasse a demorar entre 5 e 15 s
  seria aceita por essas asserções. Nenhuma delas foi escrita para medir isso.
- Os `test.setTimeout` das specs continuam valendo por cima do prazo do projeto. O T-417 das duas telas fixa 60 s, abaixo
  dos 90 s: não enfraquece nada, mas é o menor prazo declarado.

### Comandos

| Comando | Resultado |
|---|---|
| `format:check`, `lint`, `typecheck` | zero erros e zero avisos |
| `npm run test:scripts` | 208 passaram, 0 ignorados |
| `npm run build` e `build:budget` | ok; 112.883 B |
| `RENDE_API_TAG=latest RENDE_AUTH_TAG=latest npm run e2e:api -- -- --workers=2` | **216 passaram, 0 falhas**, 18,7 min |

- As duas `x` da saída são o `test.fail` esperado do T-423. A imagem `latest` baixada tem o mesmo ID da fixada, na API e no
  auth.
- **Memória:** 1.042 MB livres antes; durante a rodada (232 amostras, uma a cada 5 s), mediana de 63 MB e mínimo de 2 MB.
  Não foi uma máquina folgada: nas rodadas 3 a 5 da primeira verificação medi 115, 89 e 6 MB, em amostras avulsas.
- **A folga vem dos prazos novos.** O T-420 no Firefox levou 49,7 s e não teria passado com os 30 s de antes. O mais longo
  foi o T-423 com dados no Firefox, 78 s de 150. O T-423 do fixture levou 19,8 s no Firefox.
- Uma rodada só, e com 2 processos, como num runner de 4 núcleos; a primeira verificação usou o padrão desta máquina, 4. O
  resultado não mostra que a suíte passa com 4 processos e a memória como estava.
- O `SyntaxError` (achado A2) não apareceu.
- Não repeti `test:coverage`, `test:e2e`, smoke, Storybook nem as provas: o que mudou não os alcança, e os números da
  primeira continuam valendo.

### Critérios revistos

| Critério | Antes | Agora |
|---|---|---|
| Os dois Composes, smoke, `e2e:api` e `e2e-latest` verdes | não atendido no `e2e-latest` | **atendido** pelo equivalente local do `e2e-latest`; o workflow no GitHub fica com o CI remoto |
| Gerenciador de senhas, colar, mostrar a senha, erro no campo, Lighthouse, `axe` | em parte | **em parte**, sem mudança |

### O gerenciador de senhas impede a aprovação?

**Sozinho, não.** O critério diz que as duas telas "funcionam com gerenciador de senhas", e o CA-41 diz que ele "preenche as
duas telas e oferece guardar a senha nova". A spec aprovada define como isso se prova: o formulário que os gerenciadores
reconhecem (seção de implementação: `<form>`, `name`, `type="email"`, `autocomplete` `username`, `current-password` e
`new-password`, sem `maxlength` e sem bloquear colar), e liga o CA-41 a um teste só, o T-393. Essa prova existe e passa, e eu
a completei no app construído, com os atributos e o colar de verdade em Chromium, Chrome e Edge. A spec não pede conferência
manual.

O que isso **não** prova é o comportamento de um gerenciador: preencher e, principalmente, oferecer guardar, que o navegador
decide por conta própria e que num app de uma página só não se deduz dos atributos. Por isso mantenho "em parte". São alguns
minutos com o Chrome ou o Edge: criar uma conta, aceitar guardar, sair e ver se ele preenche. Se o Matheus ler o critério
como exigindo essa prova, o nono critério fica aberto até lá; se o teste falhar, é defeito e a aprovação cai.

### Pendências de documento

- A evidência do `ROADMAP.md` ainda diz que o último resultado com a `latest` é o de antes das correções. Os números de A3
  foram corrigidos.
- A4, A5 e A6 continuam como estavam. A1 está tratado nos três projetos de conta; os outros projetos seguem com 30 s e 5 s.

### Ambiente ao final da segunda verificação

Docker igual ao do início da primeira: os mesmos 6 contêineres e IDs, 10 volumes e as duas redes, sem sobra de `rende-e2e*`.
`git status`: fora os arquivos já citados, nada mudou por minha conta além deste documento.

## Veredito da primeira verificação: REPROVADA

Daqui para baixo é o registro da primeira verificação, como foi escrito. O que mudou está na seção acima.

Não achei defeito no produto. O que reprova é falta de evidência em um critério, e há outro que só o Matheus pode fechar.

| Falta | Critério | Como fechar |
|---|---|---|
| **`e2e-latest` verde.** O workflow nunca rodou no GitHub, e o equivalente local falhou nas 5 rodadas desta verificação, quase sempre por tempo esgotado, com a máquina sem memória livre | "Os dois Composes sobem com auth [...]; smoke, `e2e:api` e `e2e-latest` verdes com o login" | Uma rodada verde: `e2e:api` com `latest` numa máquina com memória livre, ou o `e2e-latest` no GitHub depois do push. Os prazos das specs de conta estão justos (achado A1) |
| **Gerenciador de senhas real.** Provei os atributos, o colar e o "Mostrar", não o preenchimento nem a oferta de guardar | "As duas telas funcionam com gerenciador de senhas [...]" | O Matheus entra e cria uma conta com o gerenciador do Chrome ou do Edge (ou outro) e registra o resultado |

Os outros 13 critérios têm evidência. As imagens `latest` são hoje **as mesmas** (mesmo ID) das fixadas, e com elas o
`e2e:api` passou **216 de 216** na rodada dos SHAs. Se o Matheus aceitar que o `e2e-latest` só se prova no GitHub, como o
CI remoto ficou fora do veredito na W7, e conferir o gerenciador de senhas, não sobra nada em aberto nos critérios.

## Comandos

| Comando | Medido nesta verificação | Linha de base (antes da W8) |
|---|---|---|
| `npm ci` | exit 0, 988 pacotes, 14 vulnerabilidades (8 moderadas, 6 altas), aviso de `allowScripts` para 4 pacotes. Nenhuma dependência mudou no `package.json` | — |
| `npm run numbers` | exit 0 | — |
| `format:check`, `lint` (`--max-warnings 0`), `lint:styles`, `typecheck` | zero erros e zero avisos | — |
| `npm run test:scripts` | **208** passaram, 0 falhas, 0 ignorados | 90 |
| `npm run api:types` e `git diff` | `schema.ts` e `auth-schema.ts` gerados são idênticos (SHA-256) aos da árvore; `api:types:check` diz "Tipos em dia" | — |
| `npm run test:coverage` | **1782** testes em 98 arquivos, 0 ignorados. Linhas 99,07%, ramos 96,79%; `core/session` 99,19% e 95,45% | 1267 |
| `npm run build` | sem aviso | — |
| `npm run build:budget` | **112.883 B** com gzip (limite 250.000; teto da fase 113.579; cresceu 9.304 B) | 103.579 B |
| `check:contrast`, `check:no-external` | 31 pares ok; 50 arquivos sem chamada externa | — |
| `npm run build-storybook` | sem erro | — |
| `npm run test:e2e` | **433** passaram, 0 falhas | 399 |
| `npm run e2e:api` (SHAs fixados) | **216** passaram (as duas linhas `x` são o `test.fail` esperado de T-423) | 166 |
| `npm run e2e:api` com `latest` | ver "e2e com a `latest`" | 166 |
| `npm run e2e:rnf05` | 3 passaram; mediana de 687 ms com 50 depósitos (limite 2000) | — |
| `npm run smoke` | **162** (144 + 14 + 3 + 1), T-341 e T-318 ok | 95 |
| `npm run smoke -- --http` | **148** (144 + 3 + 1) | — |
| `actionlint` 1.7.12 (imagem por digest) | sem saída | — |
| `zizmor` 1.33.1 (imagem por digest, `--offline`) | "No findings to report (1 ignored)" | — |
| `docker build` da imagem do front | ok, com **1 aviso** do BuildKit (achado A4) | — |

Os dois números que o `ROADMAP.md` traz como evidência não são os medidos agora: `test:e2e` 431 (medido 433) e bundle
112.860 B (medido 112.883 B).

## Contrato e imagens

- Snapshots baixados de contêineres avulsos das duas imagens fixadas (`w8verif-*`, portas 18081 e 18083, `--rm`):
  `openapi/renda-fixa-api.json` e `openapi/renda-fixa-auth.json` são **iguais byte a byte** ao que as imagens servem.
- O `git diff --exit-code src/app/api` sai com 1 só porque a mudança da W8 em `schema.ts` (respostas 401 e 503) está sem
  commit. Contra o `HEAD`, o snapshot da API só ganhou 401, 503 e `security` nas 10 operações da carteira.
- As tags `latest` da API e do auth apontam hoje para os mesmos SHAs fixados.

## e2e com a `latest`

Cinco rodadas inteiras de `RENDE_API_TAG=latest RENDE_AUTH_TAG=latest npm run e2e:api`. **Nenhuma ficou verde.**
`docker image inspect` mostra o mesmo ID para a `latest` e o SHA fixado, na API e no auth.

| Rodada | Passaram | Falharam | Não rodaram | O que falhou |
|---|---|---|---|---|
| 1 | 214 | 1 | 1 | T-423 "o fixture pega a violação" no Firefox: prazo de 30 s do teste. O rastro só mostra lentidão (abrir o Firefox 6,9 s, a página 8,3 s) |
| 2 | 157 | 1 | 58 | T-163 (`api/axe.spec.ts`, Chromium): `SyntaxError: Unexpected end of JSON input` com a pilha vazia (achado A2) |
| 3 | 212 | 3 | 1 | T-409 (o link não apareceu nos 5 s da asserção), T-423 do fixture e T-405 (30 s), os dois no Firefox |
| 4 | 208 | 7 | 1 | T-406, T-423 (três), T-405 e T-420 (dois): todos por prazo |
| 5 | 208 | 7 | 1 | T-423 (quatro), T-426, T-405 e T-420: todos por prazo |

O teste que "não rodou" nas rodadas 1, 3, 4 e 5 é o `conta-login-parado` (T-415), que depende dos projetos de conta; ele
passou na rodada dos SHAs.

- **Memória.** A máquina tem 7,4 GB, com cerca de 3,5 GB em memória comprimida e programas do Matheus abertos. Medi 115 MB
  livres na rodada 3, 89 MB na 4 e 6 MB na 5.
- **T-409, rastro da rodada 3:** as duas abas renovaram em série (200 e 200, sem 401 nem 409 na renovação) e os dois
  pedidos da carteira responderam 200; o segundo terminou no limite dos 5 s da asserção. Lentidão, não erro do app.
- A rodada dos SHAs, mais cedo e com as mesmas imagens, passou 216 de 216; nela o T-423 do fixture no Firefox já tinha
  levado 19,6 s dos 30.

## Critérios do ROADMAP

| Critério | Evidência | Resultado |
|---|---|---|
| A pessoa cria conta, entra, recarrega e sai, contra a stack real, no Chromium e no Firefox | T-405 nos projetos `conta` e `conta-firefox`, verde na rodada dos SHAs (216/216); prova de entrar, recarregar e sair em 4 navegadores | atendido |
| Tela protegida pedida sem sessão abre depois de entrar, com a mesma consulta; a volta só aceita caminho interno, por tabela de casos | T-370, T-414; T-374 é a tabela em `return-url.spec.ts` | atendido |
| Token só em memória, só na mesma origem e só às operações `Bearer`; armazenamentos vazios | T-354 compara a lista com o contrato; T-355, T-381, T-419; prova: `Authorization` só na mesma origem, armazenamentos vazios | atendido |
| Ao abrir ou recarregar com sessão, a tela de entrada não aparece em nenhum quadro | T-405 (`MutationObserver`, na recarga); prova ao **abrir** `/entrar`, `/criar-conta`, `/investimentos`, `/depositos/novo`, o detalhe, `/inicio`, `/sobre-o-projeto` e `/`, com a renovação atrasada, nos dois motores | atendido |
| Uma renovação por vez; 2º 409 não derruba; sem resposta não se repete; só o 401 encerra | T-359 a T-364 (unidade); T-409 (duas abas, stack real) | atendido |
| 401 da API renova uma vez e repete, inclusive escrita; 503 mantém a sessão; 429 na saída não mostra como fora | T-358, T-369, T-396 (unidade); prova nos dois motores: `POST` 401, renovação, 201, um depósito novo só; 503 com o auth parado e a sessão mantida | atendido |
| Sair, trocar de conta ou perder a sessão tira da memória, em todas as abas; resposta atrasada não aparece; duas contas | T-376 e T-379 (memória: store, diálogos, anúncios, provedores de raiz), T-406 a T-412 (duas contas), T-366; prova de sessão perdida com duas abas | atendido |
| Formulário preenchido não se perde em silêncio; envio sem resposta não vira convite para salvar duas vezes | T-397 a T-402, T-404, T-413, T-431, T-432; capturas `recuperado`, `recuperado-com-link` e os três avisos | atendido |
| Gerenciador de senhas, colar, mostrar a senha, erro do servidor no campo, Lighthouse 100, `axe` | T-383 a T-394, T-417; Lighthouse 100; prova de colar e dos atributos | **em parte**: gerenciador real não provado |
| `/api/auth/` no auth e o resto na API; outro site recusado; só o Nginx com porta | T-346 a T-348; prova: 403 para `cross-site` e `same-site`; só o `web` publica porta | atendido |
| Limite por IP real no auth e na API, sem contorno por `X-Forwarded-For` | auth: T-427 (smoke). API: minha prova (30 × 201, 31ª 429) | atendido (API sem teste automático de comportamento, achado A5) |
| Os dois Composes sobem com auth, banco e migração, pelos SHAs; smoke, `e2e:api` e `e2e-latest` verdes | smoke 162 e 148; `e2e:api` 216/216; SHAs conferidos nos dois arquivos; `e2e-latest`: nunca rodou no GitHub e 5 rodadas locais com falha | **não atendido** no `e2e-latest`; o resto atendido |
| CSP completa em toda resposta, sem `unsafe-inline`; nenhuma tela a viola, com e sem dados, nos dois motores | T-421 a T-426; prova: 19 de 19 respostas, zero violação com dados | atendido |
| Cookie em `localhost`, `127.0.0.1` e `[::1]` no Chrome, Edge e Firefox; o que não funciona está registrado | prova nos três endereços (Chrome e Edge instalados; Firefox do Playwright; `[::1]` por repasse); limite do `[::1]` na decisão 7 | atendido, com o Firefox do Playwright |
| README diz como atualizar uma stack com investimentos, repetido do zero, com volta e restauração | ensaio inteiro abaixo | atendido |

## Definição de pronto

| Item | Evidência | Resultado |
|---|---|---|
| Teste antes do código | Não dá para provar pelo estado final: nada está em commit. Os testes T-346 a T-432 existem e estão referenciados | sem prova |
| Build sem warning e no orçamento | `npm run build` e `build:budget`, acima | atendido |
| Lint, tipos e testes verdes | tabela de comandos | atendido |
| Nenhum cálculo financeiro no front | `core/session` e `features/conta` não tocam em dinheiro; os valores das capturas vêm da API | atendido |
| Teclado e `axe` | T-417 (claro e escuro) e suítes `axe` do `e2e:api` | atendido |
| Capturas em 1280 e 390 px | "Verificação visual" | atendido |
| Documentação | README, ESPECIFICACAO, ARQUITETURA, DESIGN e ROADMAP alterados na árvore | atendido |

## Critérios de aceite, interface e requisitos

"Unidade" é o Vitest do `test:coverage`; "e2e" é o `e2e:api` com os SHAs fixados; "prova" são os roteiros que escrevi para
esta verificação (seção "Provas avulsas").

| Item | Teste que cobre | Resultado |
|---|---|---|
| CA-24 (teclado, foco, `axe`) | T-417, T-403 e as suítes `axe` | passou |
| CA-25 (pt-BR) | testes de `shared/format` e das telas; capturas | passou |
| CA-26 (movimento reduzido) | `movimento-reduzido-w5.spec.ts` e os testes de movimento já existentes | passou |
| CA-27 (conta nova entra e vê a Início vazia) | T-388, T-405 | passou |
| CA-28 (entra e volta) | T-383, T-414 | passou |
| CA-29 (senha errada no topo) | T-384; captura `entrar-401` | passou |
| CA-30 (erro no campo, 409 com caminho) | T-385, T-389; capturas `criar-conta-409` | passou |
| CA-31 (tela protegida abre depois de entrar) | T-370, T-414 | passou |
| CA-32 (volta só para caminho do app) | T-374 | passou |
| CA-33 (sem tela de entrada com sessão) | T-372, T-405; prova em 8 endereços, Chromium e Firefox | passou |
| CA-34 (login fora ao abrir) | T-373, T-415; captura `porta-nao-deu` | passou |
| CA-35 (login fora durante o uso) | T-361, T-415; prova do 503 | passou |
| CA-36 (token vencido, inclusive escrita) | T-355, T-358; prova: `POST /api/Positions` respondeu 401, renovou uma vez, 201 | passou |
| CA-37 ("Sair" em todas as abas) | T-396, T-410 | passou |
| CA-38 (saída recusada ou sem resposta) | T-396 (só unidade) | passou |
| CA-39 (troca de conta) | T-366, T-377, T-407, T-411 | passou |
| CA-40 (formulário interrompido) | T-397 a T-401, T-413, T-431, T-432; capturas | passou |
| CA-41 (gerenciador de senhas e colar) | T-393; prova de colar em Chromium, Chrome e Edge | **em parte**: gerenciador real não provado |
| UI-12 (token só na memória) | T-354, T-355, T-381, T-419 | passou |
| UI-13 (entrada só quando se sabe) | T-371 a T-373, T-405 | passou |
| UI-14 (endereço de volta) | T-374 | passou |
| UI-15 (só o 401 da renovação encerra) | T-359 a T-362, T-369 | passou |
| UI-16 (limpeza por conta) | T-376 a T-379, T-406 a T-412 | passou |
| UI-17 (campos de conta) | T-393 | passou, com a ressalva do CA-41 |
| UI-18 (erro não diz se o e-mail existe) | T-384 | passou |
| J-04 (duas pessoas) | T-406, T-410, T-416 | passou |
| RNF-01 | `build:budget`: 112.883 B | passou |
| RNF-05 | T-430: 687 ms | passou |
| RNF-06 (CSP) | T-421 a T-426; prova de 19 respostas | passou |
| RNF-07 (`localhost`, `127.0.0.1`, contexto seguro) | T-392, T-420; prova em 4 navegadores | passou |

### Testes da spec (T-346 a T-432)

Os 87 números aparecem em pelo menos um arquivo de teste, e todos os arquivos rodaram nesta verificação.

| Testes | Onde | Rodada |
|---|---|---|
| T-346 a T-348, T-427 | `e2e/imagem/login.spec.ts`, `e2e/imagem-limite/` | smoke |
| T-349 a T-353, T-379, T-381, T-428, T-429 | `scripts/*.test.mjs` | `test:scripts` |
| T-354 a T-369 | `core/session/session*.spec.ts`, `app.config.spec.ts`, `core/http/` | `test:coverage` |
| T-370 a T-378, T-380, T-382 | guarda, porta, `return-url`, limpeza, rascunhos | `test:coverage` |
| T-383 a T-394 | `features/conta/`, `app-account.spec.ts` | `test:coverage` |
| T-395, T-396, T-403 | `account-menu.spec.ts`, `e2e/conta-cabecalho.spec.ts` | `test:coverage`, `test:e2e` |
| T-397 a T-402, T-404, T-431 | `app-interrupted.spec.ts`, `interrupted-form.spec.ts` | `test:coverage` |
| T-405 a T-420, T-432 | `e2e/conta/`, `e2e/conta-login-parado/` | `e2e:api` |
| T-421 a T-426 | `csp.spec.ts` (imagem e conta), `scripts/csp.test.mjs` | smoke, `e2e:api`, `test:scripts` |
| T-430 | `e2e/rnf-05/` | `e2e:rnf05` |

## Provas avulsas

Roteiros meus, fora do repositório, contra stacks de teste (`rende-smoke` com os **limites padrão** e `rende-dev`).

- **Cabeçalhos e recusas (19 pedidos pelo Nginx):** 19 com CSP, 19 valores de `nonce` distintos, nenhum `unsafe-*`.
  `Host` de fora 421; `Sec-Fetch-Site` `cross-site` e `same-site` 403; caminho com `%2f` 400; `jwks.json`, `openapi` e
  `swagger` 404. Só `rende-smoke-web-1` publica porta.
- **Limite de escritas da API por IP real:** 30 escritas com um `X-Forwarded-For` diferente em cada uma deram 201; a 31ª
  deu 429 com `Retry-After: 60`; sem o cabeçalho, com dois endereços, com `127.0.0.1` e com o IP do Nginx, 429; de outro
  endereço (de dentro do contêiner do front), 201.
- **Navegador, Chromium e Firefox:** abrir 8 endereços com sessão e renovação atrasada em 800 ms nunca mostrou a tela de
  entrada; escrita com token recusado concluída com uma renovação; com o auth parado e a API recriada, o 503 mostrou "Não
  conseguimos confirmar o seu acesso agora", a pessoa continuou dentro e, com o auth de volta, a carteira voltou sem entrar
  de novo; sessão perdida levou as duas abas a `/entrar`, sem sobra do nome do investimento no documento; todo
  `Authorization` foi para a mesma origem; `localStorage`, `sessionStorage`, `IndexedDB` e `document.cookie` vazios; zero
  violação de CSP.
- **Cookie de sessão (entrar, recarregar duas vezes, sair):** funcionou em `localhost`, `127.0.0.1` e `[::1]` no Chromium
  160, Chrome 159.0.8154.113, Edge 159.0.4402.78 e no Firefox 162 **do Playwright** (não há Firefox de usuário na máquina).
  O `[::1]` foi alcançado por um repasse TCP meu: o Compose publica só `127.0.0.1` (decisão 7, registrada na spec; o README
  manda abrir por `localhost` ou `127.0.0.1`).
- **Colar e atributos:** colar pela área de transferência funcionou em Chromium, Chrome e Edge; `type` `email` e
  `password`, `autocomplete` `username` e `current-password`, sem `maxlength`.

## Atualização de uma stack com investimentos (repetida do zero)

Projeto próprio `w8-verif-up` (porta 18095, rede `10.213.98.80/28`), com o `docker-compose.yml` do `c219cb8` e o desta
árvore, mudando só o `name`, e os comandos do README no Git Bash.

| Passo | Resultado |
|---|---|
| Versão antiga com 1 investimento e 1 depósito | 201 |
| Cópia (`pg_dump`, `cp`, `pg_restore -f //dev//null`) | os três com exit 0; arquivo de 58.153 B |
| Atualizar sem apagar | `up` falha no `migrator` com "Ainda há investimentos ou depósitos sem dono"; o banco continua com 1 e 1 |
| Voltar à antiga com `RENDE_WEB_IMAGE` do `c219cb8` | `/health` 200, investimento e depósito presentes |
| Apagar (passo 2), atualizar e criar conta | `DELETE 1` e `DELETE 1`; `up` com exit 0; carteira vazia |
| Voltar à antiga e recuperar a cópia | `pg_restore` com exit 0; 1 e 1 de volta, com as 4 migrações antigas |
| Atualizar de novo | exit 0 |
| Tirar a conta de demonstração (`compose.override.yml` e `DELETE`) | `DELETE 1`; a entrada dela passa a 401, também depois de reiniciar o auth |
| Versão antiga com o `compose.override.yml` na pasta | `docker compose config` falha, como o README avisa |

## Verificação visual

46 capturas em `docs/capturas/w8/` (23 estados em 1280 e 390 px), contra o build de produção servido pelo Nginx da stack
`rende-dev`. Olhei todas. Entrar e Criar conta não têm artboard: conferem com o desenho e os textos da spec (coluna
central, sem cartão e sem abas em 390 px). No cabeçalho do app, a diferença para os artboards `Main` e
`CelularInicio` é o botão "Conta" (decisão 8).
Nenhuma rolagem horizontal.

- **Lighthouse de acessibilidade: 100** em `/entrar` e `/criar-conta` (computador e celular), na Início com o painel
  "Conta" aberto (os dois) e em `/entrar` com o aviso "Você saiu da sua conta." (celular). "Best practices" 96 nas telas
  sem sessão, só pelo erro de console abaixo.
- **Console:** no `ng serve` (modo de desenvolvimento) e no build, nenhum aviso do Angular e nenhuma violação de CSP. Os
  únicos erros são as linhas que o navegador escreve para os pedidos recusados que o roteiro provocou e o 401 de
  `/api/auth/refresh` ao abrir sem sessão, exceção aceita na spec ("Critérios").

## Achados

Nenhum muda o comportamento do app.

- **A1 (média): specs de conta sensíveis a máquina lenta.** Prazo de teste de 30 s nos T-405, T-420 e no T-423 do fixture, e
  asserção de 5 s nos T-406, T-409, T-423 e T-426. Com a máquina sem memória, falham sem o app estar errado. O T-423 do
  fixture já gastava 19,6 s dos 30 na rodada verde.
- **A2 (baixa, causa desconhecida): o `SyntaxError: Unexpected end of JSON input` voltou**, uma vez, na rodada 2 com
  `latest`, no T-163. No rastro, o erro chega sem pilha enquanto o `AxeBuilder.finishRun` abria a página em branco
  (`context.newPage()`); a asserção do `axe` passou e não há quadro nosso.
- **A3 (baixa): números da evidência no `ROADMAP.md`.** Diz `test:e2e` 431 e bundle 112.860 B; medi 433 e 112.883 B.
- **A4 (baixa): aviso do `docker build`.** `SecretsUsedInArgOrEnv` em `ENV RENDE_AUTH_URL` (linha 29 do `Dockerfile`), novo
  na W8. É falso positivo (é um endereço), mas a imagem deixou de construir sem aviso.
- **A5 (baixa): o limite de escritas da API por IP real não tem teste automático de comportamento.** Há o teste de
  configuração (T-350) e, para o auth, o T-427.
- **A6 (informação):** `npm ci` acusa 14 vulnerabilidades (8 moderadas, 6 altas). A W8 não mudou dependências.

## O que não foi provado

- **Gerenciador de senhas real** (preencher e oferecer guardar): só os atributos, o colar e o "Mostrar".
- **Leitor de tela real:** só o `axe`, o Lighthouse, os papéis e o foco.
- **Safari** e **Firefox de usuário**: o Firefox usado é o do Playwright. Colar não foi provado no Firefox.
- **Runners do GitHub:** `ci.yml`, `release.yml` e `e2e-latest.yml` desta árvore nunca rodaram lá; `actionlint` e `zizmor`
  não substituem a execução.
- **Ordem "teste antes do código":** sem commits, o estado final não mostra.
- O QA exploratório da W8 não faz parte desta verificação.

## Ambiente ao final

- Docker igual ao do início: `d63b8f62892a rende-api-1`, `e37a26e4de42 rende-web-1`, `4b0f96c9adbc rende-migrator-1` (Exited 0),
  `e44ce739ca22 rende-db-1`, `46646979e101 fixedincome-api`, `829f279ad523 fixedincome-db`; 10 volumes; redes
  `8c78d62f0210` e `b5a47cb13269`. Nenhum contêiner, volume ou rede de `rende-e2e*`, `rende-smoke`, `rende-dev`,
  `w8-verif-up` ou `w8verif-*`.
- Portas de teste (4200, 18080 a 18095) livres. `../renda-fixa-api` e `../renda-fixa-auth` sem alteração.
- Ficaram, fora do Git: `dist/`, `coverage/`, `storybook-static/`, `test-results/` e a imagem local `rende-web:w8-verif`. Baixei
  a imagem do front do `c219cb8` para o ensaio.

Logs, roteiros das provas, relatórios do Lighthouse e rastros das falhas:
`C:\Users\matheuss\AppData\Local\Temp\claude\s\019942186838\scratchpad\w8-verif\`.
