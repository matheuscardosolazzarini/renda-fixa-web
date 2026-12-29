# Spec — Quatro acertos: F5 depois de gravar, hover no toque, pulo no Detalhe e navegadores no CI

Rodada curta, sem fase (28/12/2026), na branch `acertos-front`. Fecha três pendências do `ROADMAP.md` e uma falha do CI #84. Sem dependência nova e
sem mudança na CSP, na API ou no login. Sem texto novo na interface.

## 1. F5 depois de gravar

**Causa.** O roteador só troca o endereço quando a tela seguinte está pronta. Enquanto o navegador busca o pedaço dela, o endereço é o do formulário.

**Solução**, toda no `AfterWrite.open`:

1. Assim que a API confirma, a entrada do formulário no histórico passa a ser a do destino, com a confirmação e a conta (`markDestination`, que só
   era usado na falha).
2. A navegação substitui essa entrada (`replaceUrl`), em vez de pôr outra na frente.
3. Se a entrada **de trás** já é a tela de destino (Detalhe → "Registrar depósito" ou "Editar" → Detalhe), a aba volta para ela e a confirmação
   aparece ali. Sem isso, "Voltar" mostraria o mesmo Detalhe outra vez. A entrada de trás é lida pela Navigation API, só quando é do mesmo documento.
   O navegador avisa quando voltou, e a tela espera esse aviso. Se ele não vier em 2 segundos, o app segue para o destino pela navegação normal, no
   lugar do formulário: o custo é "Voltar" mostrar o mesmo Detalhe mais uma vez. Se a pessoa já pediu outra tela, vale a dela. Não dá para provar que
   o aviso sempre vem: o navegador pode descartar a volta, por exemplo quando outra troca de endereço chega antes. Sem isso, o teste fica preso.
4. Quem já saiu da tela não é levado a lugar nenhum. Quem clicou num link que ainda não abriu vai para o link; se ele falhar, aparece o aviso do que foi
   gravado, como antes.

**"Voltar" depois de gravar:**

| Situação | Antes | Agora |
|---|---|---|
| Início ou lista → formulário → gravou | formulário vazio | a tela de onde a pessoa abriu o formulário |
| Detalhe → depósito ou edição → gravou | formulário vazio | o que vinha antes do Detalhe |
| Detalhe → edição → excluiu | a edição do que foi excluído ("não encontrado") | o Detalhe do que foi excluído ("não encontrado") |
| Clicou em outro link durante a espera | formulário vazio | a tela de destino, com a confirmação |
| Saiu durante o envio, e a API gravou depois | era levado ao destino | fica onde está; "Voltar" abre um formulário vazio |

A última linha é mudança de comportamento: o T-463 registrava a pessoa sendo levada de volta.

**Limites.** Sem a Navigation API (Safari antes do 26.2, Firefox antes do 147), ou com um F5 no próprio formulário, o caso 3 não vale: "Voltar" mostra o
Detalhe mais uma vez. No caso 3, "Avançar" fica disponível e leva ao mesmo Detalhe. Quem sai durante o envio não vê a confirmação, e o formulário
que ficou para trás abre vazio: o app não alcança uma entrada do histórico que não é a atual.

## 2. Hover preso no toque

Os cinco `:hover` que faltavam (`rf-nav`, `public-nav`, link do rodapé, `investment-card` e botão do `rf-field`) entram em `@media (hover: hover)`.
Uma regra local do Stylelint, `rende/hover-in-media` (`scripts/stylelint-hover-in-media.mjs`), reprova um `:hover` fora dela: vale no `lint:styles`, no
commit e no CI.

## 3. Pulo no Detalhe em celular

**Medido** com a API segurada e o build de hoje. Quanto desce o que vem abaixo do título, em px (deslocamento entre parênteses; limite 0,01):

| Caso | 360 px | 390 px | 768 px | 1280 px |
|---|---|---|---|---|
| CDB ou Tesouro, sem depósito, texto curto | 0 | 0 | 0 | 0 |
| CDB ou Tesouro, com depósito | 24 (0,0161) | 24 (0,0162) | 24 (0,0123) | 0 |
| LCI ou LCA, % do CDI | 24 a 48 (0,0313) | 24 (0,0163) | 24 (0,0122) | 0 |
| LCI ou LCA, inflação + taxa, 12 depósitos | 48 (0,0313) | 48 (0,0317) | 24 (0,0122) | 0 |
| Nome de duas linhas | 63 (0,0455) | 63 (0,0461) | 63 (0,0355) | 0 |
| Nome de 85 letras | 219 (0,1484) | 180 (0,1226) | 180 (0,0853) | 39 (0,0142) |

- O emissor não aparece nessa linha: o tamanho dele não muda nada.
- A linha chega em duas etapas: o investimento e, depois, "· 2 depósitos". Cada uma pode dar mais uma linha.
- **O nome também empurra**, e mais que a linha de dados. Antes da resposta, o app não sabe quantas linhas ele terá.

A linha de dados se resolve dividindo-a em duas no celular: tipo e taxa em cima, vencimento e depósitos embaixo. Com nome curto, o pulo medido é
de 0 px em 360, 390 e 1280 px para CDB, Tesouro e LCI/LCA típicos. O que resta é o nome do investimento, que ocupa de uma a várias linhas: ou sobra
um vão no nome curto, ou o nome longo empurra.

### Decisão do item 3 (Matheus, 28/12/2026): opção 2

Captura: [opções em 390 px](capturas/acertos-front/opcoes-do-titulo-390.png).

| Opção | Nome curto | Nome de duas linhas | Contra |
|---|---|---|---|
| 1. Só a linha de dados em duas linhas | 0 px | empurra 39 px (0,029) | nomes longos passam do limite de 0,01 |
| **2. A 1, mais o nome que a lista já carregou** | 0 px | 0 px vindo da lista; 39 px por F5 ou link direto | não cobre a abertura direta |
| 3. A 1, mais duas linhas reservadas para o título no celular | 0 px, com vão fixo de 39 px | 0 px | vão visível; três linhas ou mais ainda empurram |

**O que a lista empresta ao Detalhe.** Enquanto a API não responde, o título, a linha de dados e o título da aba usam o que alguma tela já carregou.

- **Onde fica:** em `known`, no `PortfolioStore`, só em memória. Nada vai para o `history.state`, a URL ou o armazenamento do navegador.
- **O que é:** nome, tipo, indexador, taxa e vencimento, por `id`. Os botões, os valores e a contagem de depósitos esperam a API.
- **Quem preenche:** o consolidado (Início e Meus investimentos), a lista de investimentos (Meus investimentos, Depósitos e o registro de depósito) e
  a leitura do próprio investimento (Detalhe e edição), para um nome mudado em outra aba não voltar ao antigo.
- **De quem é:** da conta que carregou. Sair, perder a sessão ou trocar de conta apaga, junto com o resto do store.
- **Depois de uma escrita:** a edição e a exclusão apagam o que se sabia ao enviar e de novo ao terminar, com ou sem resposta. Uma leitura que saiu
  antes disso não o traz de volta, mesmo que chegue depois.
- **Falha:** "não encontrado" e erro são os de antes, sem o nome da lista.
- **Leitor de tela:** o `<h1>` já nasce com o nome, e a resposta igual não o escreve de novo, nem o título da aba.

**Limites aceitos pelo Matheus:**

- Por F5 ou link direto, nome de duas linhas ou mais ainda empurra (39 px o de duas linhas).
- LCI ou LCA com taxa longa e muitos depósitos ainda empurra 24 px no celular.

O primeiro vale também logo depois de cadastrar ou de editar: ali o app ainda não leu o nome novo, e a tela começa em "Investimento".

Capturas em `capturas/acertos-front/`: `detalhe-lista-{360,390,1280}-{carregando,pronto}.png` e, para o limite aceito, `detalhe-direto-390-*.png`.

## 4. Navegadores no CI

`scripts/install-browsers.mjs` é o único lugar que instala navegador, chamado pelos três workflows. Só módulos nativos do Node.

- Duas etapas: as bibliotecas do sistema (`playwright install-deps`, só no Linux) e o download (`playwright install`).
- Cada tentativa tem 3 minutos para o que falta, e são até 3: o pior caso, uns 9 minutos, cabe no limite dos jobs. A etapa que já deu certo não se
  repete. Esgotadas, o passo falha dizendo a etapa e o motivo.
- Vencido o prazo, todos os processos que a tentativa abriu recebem `SIGTERM` e, 10 s depois, `SIGKILL`. São achados pela árvore, e não pelo grupo:
  o `sudo` e o `apt` põem os filhos em outra sessão. O apt roda como root, então o sinal vai por `sudo`. A tentativa seguinte só começa com todos
  encerrados.
- Antes de repetir as bibliotecas, `dpkg --configure -a` conserta uma instalação interrompida no meio. As travas do apt são do núcleo e somem com o processo.
- É nova tentativa só da instalação. Os testes continuam sem retry, e nenhum nome de job muda.

## Testes

| Teste | O que prova |
|---|---|
| T-484 | depósito, com o pedaço da tela seguinte segurado: F5 abre o investimento com a confirmação, um `POST` e um depósito |
| T-485 | cadastro com e sem depósito, edição e exclusão, com a troca de tela segurada: F5 abre o destino com a confirmação, sem segundo envio |
| T-486 | "Voltar" depois de gravar, pelos caminhos da tabela |
| T-487 | outro link durante a espera: a aba vai para ele e fica; "Voltar" abre o investimento com a confirmação |
| T-488 | quem saiu durante o envio não é levado de volta |
| T-489 | F5 já com outra conta: a confirmação não aparece |
| T-491 | vindo da lista com nome curto, de duas linhas e longo, e por link direto com nome curto, em 360, 390 e 1280 px: nada desce e o deslocamento fica abaixo de 0,01. De cada lista, o título certo antes da API, sem botões nem valores, e o nome fora do histórico, da URL e do armazenamento. Também no Vitest |
| T-492 | depois de editar, o nome antigo não aparece no título nem na aba, com a leitura segurada |
| T-493 | "Voltar" ao investimento excluído: "Investimento" e depois "não encontrado", sem o nome |
| T-494 | outra conta na mesma aba, no endereço do investimento da anterior: sem o nome |
| T-490 | toque emulado: os cinco voltam às cores de repouso; com mouse, o hover continua |
| T-470 | (Vitest) o `AfterWrite`, com os casos novos |
| `scripts/stylelint-hover-in-media.test.mjs` | a regra reprova o `:hover` solto e aceita o que está na media query |
| `scripts/install-browsers.test.mjs` | instalador que trava, que falha e que funciona na segunda tentativa |
