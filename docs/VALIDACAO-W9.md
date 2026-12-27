# Validação da W9 — Menu "Conta" e esconder valores

Verificação independente, feita pelo `verificador-de-fase` em 27/12/2026, a partir das 2h30 (relógio da máquina).

Commit `60953ca` (Etapa 1), branch `w9-menu-conta`, base da fase `afa814a`, árvore com alterações (a Etapa 2 está sem commit:
102 arquivos modificados ou novos). Windows 11, Docker 29.10.1, Node 26.13.1, npm 11.20.0.

Nenhum código, teste, outro documento ou critério do `ROADMAP.md` foi alterado: os SHA-256 dos 102 arquivos do início e dos
arquivos rastreados conferem, e o `git status` era o mesmo antes de este documento ser escrito. As mutações foram feitas em
cópias fora do repositório.

## Veredito: APROVADA

Os 12 critérios do `ROADMAP.md` e os CA-42 a CA-53 têm prova. Todas as suítes passaram na primeira tentativa, sem tempo
esgotado. Os achados são baixos e nenhum segura a fase (seção "Achados"). Antes de marcar os critérios, ver o A3.

Falta, fora desta verificação: o fechamento, que é do Matheus, e o CI remoto, porque a Etapa 2 não está em commit.

## Comandos

| Comando | Medido agora | Linha de base (`afa814a`) |
|---|---|---|
| `npm ci` | exit 0; 14 vulnerabilidades (8 moderadas, 6 altas) e aviso de `allowScripts`, como na W8 | - |
| `format:check`, `lint`, `lint:styles`, `typecheck` | zero erros e zero avisos | - |
| `npm run test:coverage` | **1938** testes em 105 arquivos, 0 ignorados. Comandos 98,62%, ramos 97,01%, funções 98,32%, linhas 99,12% | 1816 |
| `npm run test:scripts` | **216**, 0 falhas, 0 ignorados | 208 |
| `npm run check:contrast` | **32** pares dentro do mínimo | 31 |
| `npm run api:types:check`; `api:types` e `git diff --exit-code src/app/api` | "Tipos em dia"; sem diferença | - |
| `npm run build` | sem aviso | - |
| `npm run build:budget` | **114.095 B** (+1.054 B; teto da fase +2.048 B) | 113.041 B (refiz a base: 113.039 B) |
| `npm run check:no-external` | 51 arquivos sem chamada externa | - |
| `npm run build-storybook` | sem erro | - |
| `npm run test:e2e -- --workers=2` | **504 passed (9,9 min)** | 435 |
| `npm run e2e:api -- -- --workers=2` | **239 passed (16,6 min)**; as duas linhas `x` são o `test.fail` esperado do T-423 | 221 |
| `docker build --tag rende-web:w9-verif .` | ok, com o aviso `SecretsUsedInArgOrEnv` de `ENV RENDE_AUTH_URL` (já existia na W8). Camadas em cache; conferi os 51 arquivos da imagem contra o `dist/`, por SHA-256: iguais | - |
| `npm run smoke` (imagem `rende-web:w9-verif`) | **162** (144 + 14 + 3 + 1), T-341 e T-318 ok | 162 |
| `npm run smoke -- --http` | **148** (144 + 3 + 1) | 148 |

- **Dependências:** `package.json` e `package-lock.json` sem diferença desde `afa814a`.
- **Testes ignorados:** nenhum `.only` ou `.skip` novo. O único `test.skip` é o condicional de `e2e/api/cdi-e-inflacao.spec.ts`,
  igual ao da base.
- **Testes existentes alterados:** só os da lista da spec, os de "Decisões pequenas" e acréscimos. Das linhas removidas, o que
  muda asserção é: os limites do T-403 (816/817), o T-61 (14 para 15), `gain.spec.ts` e `deposit-texts.spec.ts` (partes no lugar
  da frase), e a leitura do nome do botão sem o que é `aria-hidden`. As duas funções movidas para `e2e/support/cadastro.ts` são
  idênticas às da base. `e2e/support/axe.ts` ganhou um parâmetro opcional, sem mudar o padrão.
- **Cobertura:** `core/preferences` e `rf-money` em 100%. `core/assets` e `core/routing` têm 75% de ramos; os dois não mudaram
  nesta fase.
- **Memória:** a máquina ficou apertada (houve amostra com cerca de 15 MB livres). Uma suíte pesada por vez.

## Provas próprias

Roteiros meus, fora do repositório, contra a stack `rende-dev` com o build final, em contas criadas para isso. O build da base
foi feito de um `git archive` de `afa814a`.

| O que provei | Como | Resultado |
|---|---|---|
| Com os valores à mostra, as telas são as da base | 11 telas, 1280 e 390 px, Chromium e Firefox: texto visível, árvore de acessibilidade e pixels, base contra atual, com a mesma conta e os mesmos dados | Texto e árvore iguais, com duas diferenças esperadas: "14" para "15" componentes na Sobre o projeto, e o asterisco do Tesouro que deixa de cair sozinho em "Ver em tabela" no celular. Nas demais, os pixels diferentes são suavização de texto (olhei os recortes no Chromium) |
| Valor fora do DOM | Telas com dinheiro, com depósitos de centavos distintos (431 valores da API, 1454 formas): `outerHTML`, propriedades, pseudo-elementos, `history.state`, endereço, árvore de acessibilidade do Playwright e, no Chromium, a do CDP | Nada, e nem "R$". "valor escondido" presente em todas |
| Nem por um instante | Observador meu, ligado antes do app, que lê cada registro de mutação e amostra cada quadro, com movimento permitido; também navegação sem recarga e troca de data | 0 ocorrências nos dois motores. Controle com a escolha desligada: 175 |
| O observador da suíte pega o que diz pegar | O mesmo código de `watchMoneyFromTheStart` contra um build mutado, que lê a preferência 2,5 s depois | Acusa 6 textos com "R$"; no build real, 0. A primeira mutação (só o signal atrasado) não vazou porque o `pageshow` relê a preferência: há dois caminhos de leitura |
| Geometria | Atributos da barra de composição e alturas do gráfico, com e sem esconder | À mostra há medidas como `78.00120329703387%` e `99.31%`; escondido, nenhuma com mais de uma casa (12 da barra, 48 alturas). As posições horizontais do gráfico, que vêm de datas, mantêm duas |
| Mostrar numa aba não mostra nas outras | Três abas: ligar, desligar, `visibilitychange`, `pageshow`, evento `storage`, navegação dentro da aba, recarga, e uma aba aberta na Apresentação | Esconder vale na hora, sem pedido à API; a outra continua escondida, com o aviso; recarregar segue a escolha |
| Só a chave no armazenamento | `localStorage`, `sessionStorage`, IndexedDB, Cache, service worker, `document.cookie` | Só `rende-esconder-valores` = `1`. No contexto, só o cookie `HttpOnly` de renovação, do login |
| Navegador que recusa o armazenamento | `localStorage` lançando erro no acesso | O app abre, esconde na aba e mostra o aviso, sem erro de página |
| "Sair" em cada estado | Contraste medido nos pixels, Chromium e Firefox | Repouso e saindo 7,13:1; hover, foco e pressionado 7,39:1 |
| Toque, teclado, movimento reduzido | 390 px com toque; Tab, Espaço, Esc | Toque na linha e no interruptor; nenhum hover preso em "Conta" nem em "Sair"; ordem Conta, interruptor, Sair; nada no painel com animação ou transição |
| Painel apertado | 320 px, fonte do navegador em 32 px, e-mail longo começado por número, os dois avisos | Dentro da tela, sem corte nem rolagem de lado; inicial "7" |

### Mutações, em cópia temporária

| Mutação | Quem acusou |
|---|---|
| O `rf-money` esconde só por CSS, e o número fica no DOM | `rf-money.spec.ts` e os `*-page-hidden.spec.ts` |
| Geometria sem arredondar (barra e gráfico) | T-450 e T-456: 5 falhas |
| Desligar em outra aba passa a mostrar aqui | T-445 e T-446: 6 falhas |
| A preferência não é criada no início do app | T-445 e T-447 |
| Grava uma segunda chave | T-444 |
| O número sobe mesmo escondido | T-449: 2 falhas |
| Reais por fora em quatro formas e um campo da API interpolado | os cinco casos do T-459 |

## Critérios do ROADMAP

Na ordem do `ROADMAP.md`. Não marquei nenhum.

| # | Critério | Evidência | Resultado |
|---|---|---|---|
| 1 | Botão com inicial, "Conta" e seta; painel sem corte em 320 px e fonte 200% | T-435, T-436, T-439 (`test:e2e` 504); meu roteiro em 320 px; capturas | provado |
| 2 | "Sair" com contraste AA em todos os estados; nenhum hover preso | T-440, T-441, T-434 (32 pares); pixels medidos; no bundle, os hovers do `rf-button` estão em `@media (hover: hover)` | provado. O `rf-nav` segue pendente, como registrado |
| 3 | Movimento reduzido: nada se move aos poucos | T-441, T-451; meu roteiro | provado |
| 4 | Abrir, fechar, foco, carregamento e aviso de saída como na W8 | T-395, T-396 e `account-menu.spec.ts`; o que mudou neles foi o Tab a mais e a leitura do nome | provado |
| 5 | Nenhum real nas quatro telas com a escolha ligada | T-452 a T-456, T-460; minha varredura do DOM e da árvore | provado |
| 6 | Fora de `aria-label`, texto oculto, anúncio, título, atributo e animação; geometria não recalcula | T-449, T-450, T-456, T-460; DOM, geometria e mutações acima | provado. Ficam as proporções do desenho, aceitas na spec (decisão 5 e "Aceitos por natureza") |
| 7 | Vale em todas as abas, na recarga e depois de sair, nem por um instante; mostrar numa aba não mostra nas outras | T-461, T-462; meu observador, a mutação do observador e as três abas | provado |
| 8 | Interruptor por mouse, toque e teclado, na hora, sem fechar; as telas dizem como mostrar | T-466, T-467, T-468; meu roteiro | provado |
| 9 | Só a preferência no navegador; recusado, o app funciona e avisa | T-444, T-465, T-381; meu roteiro | provado |
| 10 | Percentuais, taxas, datas, barras, linhas, digitado e Apresentação continuam | T-457, T-458, T-460 (mesmo texto e mesmas marcas), T-463, T-464 | provado |
| 11 | Um teste impede tela nova de mostrar reais por fora | T-459, visto falhar na mutação | provado para pipe, `Intl`, "R$" escrito, outro formatador e interpolação pelo nome do campo (ver A1) |
| 12 | Lighthouse 100 e `axe` sem violação, com o painel aberto e escondido | T-433, T-442, T-464; Lighthouse abaixo | provado. Em cores forçadas, o `axe` confere só o cabeçalho (artefato registrado no QA, R10) |

## Critérios de aceite

| CA | Testes | Resultado |
|---|---|---|
| CA-42 | T-435, T-436 (`account-menu.spec.ts`) | atendido |
| CA-43 | T-436, T-439 (`conta-menu.spec.ts`) | atendido |
| CA-44 | T-433, T-434, T-440 | atendido |
| CA-45 | T-441, T-451 (`componentes/checkbox.spec.ts`) | atendido |
| CA-46 | T-395, T-396, T-437 | atendido |
| CA-47 | T-445, T-446, T-452 a T-456, T-460, T-462, T-467 | atendido |
| CA-48 | T-448 a T-450, T-456, T-460 | atendido. Leitor de tela de verdade sem prova |
| CA-49 | T-443 a T-446, T-461, T-462 | atendido |
| CA-50 | T-457, T-460, T-463 | atendido |
| CA-51 | T-458 (`presentation-page.spec.ts`), T-464 (`valores-escondidos.spec.ts`) | atendido |
| CA-52 | T-451, T-466 | atendido |
| CA-53 | T-452 a T-455, T-468 (também `carregamento-sem-pulo.spec.ts`) | atendido |

Os testes T-433 a T-468 existem todos no repositório.

## Verificação visual

Lighthouse (`chrome-devtools`, modo instantâneo, valores escondidos, dados carregados):

| Tela | Computador | Celular (390 px) |
|---|---|---|
| Início | 100 | 100 |
| Início com o painel aberto | 100 | 100 |
| Meus investimentos | 100 | 100 |
| Depósitos | 100 | 100 |
| Detalhe | 100 | 100 |

- **Console:** sem erro nem aviso nos meus roteiros. No `chrome-devtools` houve só o 401 de quem ainda não entrou e um 409 de
  renovação, quando a troca de emulação recarregou a página em cima de outra carga (a repetição do 409 é da W8).
- **Capturas:** 30 arquivos em `docs/capturas/w9/` (12 `conta-*`, 14 `esconder-*`, 4 do QA). Olhei seis, e elas conferem com os
  desenhos da spec (ver A2). Vi também, sem gravar em `docs/`, o painel final com erro e saindo em 1280 e 390 px: como o
  desenho.

## Documentos

`ARQUITETURA.md` (D-03, D-04, D-07, D-10, D-11, D-18), `ESPECIFICACAO.md` (CA-42 a CA-53, UI-19, UI-20), `DESIGN.md`,
`CLAUDE.md` e `ROADMAP.md` batem com o código conferido: chave e arquivo únicos, exceção do ESLint, 15 componentes, geometria
com uma casa, 51em, `rf-open`, tokens e o interruptor. Os números do "Andamento" da spec (1938, 216, 32, 504, 239, 162, 148 e
114.095 B) são os que medi.

## Achados

- **A1 (baixo): o T-459 não pega um valor ligado por atributo ou propriedade.** Numa cópia, acrescentei a uma tela
  `[attr.title]="row.totalNetAmount"` e `[textContent]="row.netAmount"`, e os cinco casos passaram. O comentário do teste só
  fala do campo com outro nome. Nenhuma tela de hoje faz isso: a varredura do DOM não achou valor.
- **A2 (baixo): os estados "com erro" e "saindo" do painel final não estão nas capturas.** Os `conta-5-*` e `conta-6-*` são da
  Etapa 1, sem o interruptor. A spec pede os dois desenhos nesses estados. Conferi à vista, e não há defeito.
- **A3 (fechamento): ao marcar os critérios, a seção W9 do `ROADMAP.md` precisa trazer "N testes Vitest".** O
  `scripts/project-numbers.mjs` lê a última seção com tudo marcado e falha sem esse texto, e com ele `build`, `lint`,
  `typecheck` e os testes. Hoje a Sobre o projeto ainda mostra 1.816, o da W8.
- **A4 (informação): observações do QA sem decisão registrada.** A OBS-1 entrou em "Riscos" da spec. Copiar um valor escondido
  cola `••••valor escondido` (OBS-2); as OBS-3 a OBS-5 também seguem só no `QA-W9.md`.

## O que não foi provado

- Leitor de tela de verdade, aparelho com toque, Safari e WebKit, tema de contraste do Windows.
- "Voltar" com a página guardada pelo navegador: não refiz; o T-462 simula os eventos, e o QA a viu no Chrome, não no Firefox.
  Aba descartada ou restaurada pelo navegador.
- Os itens M1 a M4 do `QA-W9.md`, que são do Matheus.
- O CI remoto e o `e2e:api` com a `latest`.

## Ambiente ao final

- `rende-dev`: parei os seis contêineres antes das suítes (`docker stop`) e religuei (bancos e SGS, depois auth, API e web).
  `http://127.0.0.1:18082/health` em 200, servindo o `dist/` final (JavaScript e CSS iguais por SHA-256; o `index.html` difere
  só no nonce da CSP). Ficaram nela as contas e os dados de teste desta verificação (`verif-w9*@example.com`).
- `rende`, `fixedincome` e os volumes: não toquei; os horários de início e as contagens de reinício são os do começo.
- `rende-e2e` e `rende-smoke`: derrubadas pelos scripts, sem contêiner sobrando.
- A imagem `rende-web:w9-verif` ficou no Docker.
- Roteiros e registros, temporários: `C:\Users\matheuss\AppData\Local\Temp\claude\s\876932372599\scratchpad\verif9\`.
