# Spec — CI e ponta a ponta mais rápidos, com os mesmos testes

Rodada curta, sem fase (28/12/2026). Não muda o código do app, o ruleset, nem a API e o login. Decisão afetada: D-16.

## Meta

PR em até 8 minutos e Release em até 12, com exatamente os mesmos testes.

Linha de base (Release #10, run 52366831280, 28/12/2026): Verificações rápidas 2min27; Build e testes 12min55, só depois das rápidas;
Release inteira 18min31. No mesmo push, o `ci.yml` rodou outra vez sozinho (CI #80, 15min27).

## O que muda

1. **Jobs do `ci.yml`.** O `completo` vira jobs que começam juntos, sem depender entre si nem do `rapido`:

   | Job | O que roda | O que prepara |
   |---|---|---|
   | `imagem` | `docker build` e `smoke --http` | dependências, números, Chromium |
   | `e2e-sem-api` (partes 1 e 2) | `test:e2e --shard` | builds do app e do Storybook; Firefox só na parte que o usa |
   | `e2e-com-api` (`carteira` e `contas`) | `e2e:api --parte` | build do app, Chromium e Firefox; sem Storybook |

   Nenhum cancela o outro (`fail-fast: false`). Relatórios e logs têm nome por job e parte.
2. **Job final, "Build e testes".** Depende de todos os jobs acima, roda com `always()` e só passa se todos terminarem em `success`.
   `failure`, `cancelled`, `skipped`, um valor desconhecido ou uma lista vazia reprovam. A regra fica em `scripts/check-job-results.mjs`, com teste.
   Outro teste confere que o job final depende de todos os jobs do `ci.yml`, menos o `rapido`, que é um check exigido próprio.
3. **O nome do check no push de branch.** No push, o job final é pulado, e um job pulado publica o check no SHA do commit, que é o mesmo do
   PR. O check do PR só nasce quando os `needs` terminam. Até lá, o único "Build e testes" do SHA seria o pulado, que o ruleset aceita como
   aprovado. Isso já acontecia (PR #27), por cerca de 2 minutos, e passaria a uns 6. Por isso o nome só é "Build e testes" quando o job roda de verdade.
4. **Sem artefato entre jobs.** O build do app leva 7 s e o do Storybook, 30 s. Um job só para compilar poria na frente dos outros o tempo
   dele, com a própria preparação, mais o envio e o download. O build repetido custa menos relógio.
5. **`main`.** O push na `main` não dispara mais o `ci.yml`: quem o roda é o `release.yml`. O selo de CI sai do README, porque ficaria parado;
   o de Release cobre o CI, que é a primeira etapa dela.
6. **`e2e:api` em duas partes.** `--parte=carteira` e `--parte=contas`, cada uma com a própria stack em outra máquina. Sem o argumento, tudo
   roda como antes, na mesma ordem (máquina local e `e2e-latest.yml`).

## A dependência dos projetos de conta

`conta` e `conta-firefox` dependem de `escritas` só por ordem. Cada teste cria a própria conta e a própria carteira. De fora, usam:

- a conta B, vazia, em que nenhum teste grava, e o e-mail da conta A, que precisa já ter dono;
- as cotações de CDI e IPCA importadas.

As duas coisas vêm do `api-pronta`. `conta-login-parado` para o login da stack, e continua por último, depois dos outros de conta.

Na parte `contas`, a mesma preparação (esperar a importação e criar as contas A e B) roda no `globalSetup` do Playwright, com o mesmo código dos
dois testes do `api-pronta`. Os testes ficam só na `carteira`, para a soma das partes dar a mesma lista, sem repetir.

## O que não muda

Nenhum teste sai, muda de asserção ou ganha prazo. Sem retry. 2 workers no CI, agora escrito no `playwright.config.ts`. Trace na falha.
Actions fixadas por SHA, permissão só de leitura, nenhum cache em job que publica imagem.

## Prova

- `playwright test --list` antes e depois: a soma das partes é a mesma lista, sem faltar nem repetir.
- Regra do job final testada com `success`, `failure`, `cancelled` e `skipped`.
- `actionlint` e `zizmor` limpos, `test:scripts` verde, ponta a ponta com e sem API verdes na máquina.

## Resultado (28/12/2026)

### Contagem

| Conjunto | Antes | Depois |
|---|---|---|
| `test:e2e` | 504 | 252 + 252 = 504 |
| `e2e:api` | 251 | 179 (`carteira`) + 72 (`contas`) = 251 |
| smoke `--http` | 148 | 148 |

Listas comparadas título a título (`playwright test --list`): nenhum falta, nenhum se repete. Na máquina, as cinco execuções ficaram verdes, sem
retry. `test:scripts`: 246 (eram 217). `actionlint` 1.7.12 e `zizmor` 1.33.1 limpos.

O `e2e:api` sem `--parte` não foi executado inteiro depois da mudança: a lista de testes e os projetos, com as dependências, são idênticos aos de antes.

### Tempo por job

"Estimado" divide o tempo dos testes do Release #10 na proporção medida na máquina e soma a preparação de cada job.

| Job | Antes | Estimado | Depois (GitHub) |
|---|---|---|---|
| Verificações rápidas | 2min27 | 2min27 | 2min11 |
| Imagem e smoke | dentro do Build e testes | 2min10 | 1min55 |
| Ponta a ponta sem API (1 de 2) | dentro do Build e testes | 3min30 | 2min54 |
| Ponta a ponta sem API (2 de 2) | dentro do Build e testes | 4min | 4min13 |
| Ponta a ponta com a API (carteira) | dentro do Build e testes | 3min40 | 4min12 |
| Ponta a ponta com a API (contas) | dentro do Build e testes | 4min | 3min24 |
| Build e testes | 12min55 | 10 s | 6 s |
| **PR inteiro** (meta: 8 min) | 12min04 (CI #79) | 4min30 | 4min34 |
| **Release inteira** (meta: 12 min), Release #11 | 18min31 | 7min30 | 15min42 |
| **Release inteira** (meta: 12 min), Release #12 | 18min31 | 7min30 | **7min02** |

"Depois (GitHub)" é o PR #28 (CI #82) e, nas duas últimas linhas, a Release #11 e a #12. A #11 passou da meta porque o checkout do job de contas travou por
9min08 no GitHub; nos outros jobs ele levou de 2 a 4 s. Sem isso, ela teria levado uns 7min40. **A meta da Release foi
cumprida na #12, com 7min02.**

Separar o `e2e:api` corta o tempo dele de 5min24 para uns 3 min, e por isso passa do critério de 1 minuto.

### Tempo dos testes

Medido na máquina, com 2 workers por execução e outra execução ao lado: vale a proporção, não o valor absoluto.

| Projeto | Testes | Soma |
|---|---|---|
| `chromium` | 458 | 938 s |
| `firefox-componentes` | 46 | 231 s |
| `conta` | 60 | 508 s |
| `chromium-api` | 143 | 421 s |
| `conta-firefox` | 11 | 124 s |
| `escritas` | 21 | 65 s |
| `firefox` | 3 | 55 s |
| `conta-login-parado` | 1 | 42 s |
| `api-vazia`, `j01`, `api-pronta` e `api-dados` | 12 | 34 s |

Os 20 mais lentos do `test:e2e`:

| s | Projeto | Arquivo | Teste |
|---|---|---|---|
| 15,2 | `firefox-componentes` | `componentes/cores-forcadas.spec.ts:46` | as quatro faixas têm borda visível, e a ainda não alcançada é tracejada |
| 12,4 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:125` | os mesmos 13 meses são colunas com a fonte padrão e barras horizontais com a fonte em 200%, na mesma largura |
| 10,8 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:142` | um mês só e todos em zero também não sobrepõem nada em 360 px |
| 10,3 | `firefox-componentes` | `componentes/cores-forcadas.spec.ts:65` | a faixa atual se distingue das passadas e da que vem depois por cor de sistema, além do texto "você está aqui" |
| 7,9 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:85` | com a fonte padrão, de 360 a 1440 px |
| 7,8 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:480` | sem violação do axe: colunas sem rótulo, com a tabela aberta |
| 7,7 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:104` | com a fonte do navegador em 200%, de 360 a 1440 px |
| 7,4 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:104` | com a fonte do navegador em 200%, de 360 a 1440 px |
| 7,3 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:104` | com a fonte do navegador em 200%, de 360 a 1440 px |
| 6,9 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:85` | com a fonte padrão, de 360 a 1440 px |
| 6,3 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:480` | sem violação do axe: barras horizontais, com a tabela aberta |
| 6,2 | `chromium` | `componentes/grafico-mensal.spec.ts:104` | com a fonte do navegador em 200%, de 360 a 1440 px |
| 6,2 | `chromium` | `componentes/grafico-mensal.spec.ts:125` | os mesmos 13 meses são colunas com a fonte padrão e barras horizontais com a fonte em 200%, na mesma largura |
| 6,1 | `chromium` | `componentes/tabela-fonte-grande.spec.ts:48` | de 641 a 1280 px (depósitos) a tabela nunca corta uma coluna e os papéis acompanham o layout |
| 6,0 | `chromium` | `componentes/grafico-mensal.spec.ts:104` | com a fonte do navegador em 200%, de 360 a 1440 px |
| 6,0 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:85` | com a fonte padrão, de 360 a 1440 px |
| 5,9 | `firefox-componentes` | `componentes/cores-forcadas.spec.ts:84` | a faixa atual se distingue também pela forma (contorno com respiro), não só pela cor do sistema |
| 5,9 | `chromium` | `conta-menu.spec.ts:637` | em 1280 px, sem violação do axe com o painel aberto, sem e com o erro da saída (T-442) |
| 5,9 | `firefox-componentes` | `componentes/grafico-mensal.spec.ts:480` | sem violação do axe: colunas, com a tabela aberta |
| 5,6 | `chromium` | `componentes/dialogo-de-confirmacao.spec.ts:7` | rf-confirm-dialog: teclado, restauração do foco e axe em 1280 e 390 px (T-183) |

Os 20 mais lentos do `e2e:api`:

| s | Projeto | Arquivo | Teste |
|---|---|---|---|
| 45,6 | `conta` | `conta/csp.spec.ts:77` | T-423 todas as rotas, com dados, sem violação: navegação, painel "Conta", diálogo e gráficos |
| 42,4 | `conta-login-parado` | `conta-login-parado/login-parado.spec.ts:49` | T-415 com o login parado, quem está dentro continua com o token que tem; quem abre vê "Tentar de novo" |
| 40,3 | `conta` | `conta/csp.spec.ts:68` | T-423 todas as rotas, com a conta vazia, sem violação |
| 32,1 | `conta-firefox` | `conta/csp.spec.ts:77` | T-423 todas as rotas, com dados, sem violação: navegação, painel "Conta", diálogo e gráficos |
| 29,6 | `firefox` | `jornadas/acompanhar-cdi-e-inflacao.spec.ts:22` | J-03 acompanhar o CDI e a inflação: 12 meses, este ano, um período escolhido, a URL e o F5 |
| 26,1 | `conta-firefox` | `conta/csp.spec.ts:68` | T-423 todas as rotas, com a conta vazia, sem violação |
| 23,7 | `conta` | `conta/csp.spec.ts:48` | T-423 todas as rotas, sem conta, sem violação, com os erros dos formulários à vista |
| 21,3 | `chromium-api` | `api/axe-escritas.spec.ts:17` | T-244 axe nas telas e estados de escrita da W4 em 1280 e 390 px |
| 19,5 | `conta-firefox` | `conta/csp.spec.ts:48` | T-423 todas as rotas, sem conta, sem violação, com os erros dos formulários à vista |
| 19,1 | `conta` | `conta/duas-contas.spec.ts:55` | T-406 o que a conta A cadastra não aparece para a conta B, nem pelo "Voltar" nem pelo endereço |
| 19,1 | `conta` | `conta/esconder-valores.spec.ts:359` | T-464 as quatro telas escondidas em 1280 px com a fonte em 100%: sem violação do axe nem rolagem de lado |
| 18,5 | `conta` | `conta/esconder-valores.spec.ts:359` | T-464 as quatro telas escondidas em 320 px com a fonte em 100%: sem violação do axe nem rolagem de lado |
| 15,6 | `conta` | `conta/esconder-valores.spec.ts:145` | T-461 recarregar, abrir outra aba e sair e entrar não mostram valor em nenhum momento |
| 15,4 | `conta` | `conta/esconder-valores.spec.ts:359` | T-464 as quatro telas escondidas em 1280 px com a fonte em 200%: sem violação do axe nem rolagem de lado |
| 15,0 | `chromium-api` | `jornadas/acompanhar-cdi-e-inflacao.spec.ts:22` | J-03 acompanhar o CDI e a inflação: 12 meses, este ano, um período escolhido, a URL e o F5 |
| 13,6 | `conta` | `conta/esconder-valores.spec.ts:65` | T-460 nas quatro telas, o valor não está em lugar nenhum, e o resto da tela é o mesmo |
| 13,5 | `conta` | `conta/esconder-valores.spec.ts:359` | T-464 as quatro telas escondidas em 320 px com a fonte em 200%: sem violação do axe nem rolagem de lado |
| 13,4 | `conta` | `conta/duas-contas.spec.ts:197` | T-408 o depósito da conta A no ar durante a saída não navega nem confirma na conta B |
| 13,3 | `conta` | `conta/duas-contas.spec.ts:237` | T-408 o cadastro da conta A no ar durante a saída não manda o depósito nem navega na conta B |
| 13,1 | `firefox` | `jornadas/entender-um-investimento.spec.ts:42` | J-02 entender um investimento: da Início ao Detalhe, mudar a data, recarregar e voltar |

**Nenhum corte nos testes.** Os lentos percorrem muitas telas, larguras ou o `axe`, ou rodam no Firefox; não têm espera ociosa. As esperas fixas da suíte (300 a
1200 ms, em 6 testes de navegação ou animação) provam que algo não acontece, e encurtá-las enfraqueceria a prova. Juntar cenários perderia diagnóstico.

## Instalação dos navegadores com prazo (28/12/2026)

Na primeira tentativa do CI #84, o passo "Instalar navegadores" travou por 22min56 (normal: 20 a 35 s), e o job de carteira foi cancelado pelo limite de
tempo. Nenhum teste falhou. Os três workflows agora instalam navegador só por `scripts/install-browsers.mjs`: tentativas de até 3 minutos, até 3, com as
bibliotecas do sistema separadas do download e tudo o que a tentativa interrompida abriu encerrado antes da seguinte. É nova tentativa só da instalação: os
testes continuam sem retry. Detalhes e provas em `SPEC-ACERTOS-FRONT.md`, item 4.

**Repetir uma execução com job cancelado:** "Re-run failed jobs" repete só o check final, "Build e testes", que lê o mesmo `cancelled` e reprova de novo.
Use **"Re-run all jobs"**.

## Em aberto

- O nome do job pulado no push só aparece no GitHub. Seja qual for o nome mostrado, ele não é "Build e testes".
- Com três merges seguidos, o do meio fica sem CI próprio. O GitHub aceita `queue: max` no `concurrency` do `release.yml`, que roda todos em
  ordem, uma release inteira para cada um.
- O `e2e-latest.yml` ainda compila o Storybook (30 s), que o `e2e:api` não usa. É semanal e ficou como estava.
