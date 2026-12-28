# Spec de execução — W9 Menu "Conta" e esconder valores

Status: aprovada pelo Matheus em 26/12/2026, com as oito recomendações de "Decisões confirmadas"

Escrita em 26/12/2026. A aprovação inclui a mudança da decisão 4 (esconder vale em todas as abas; mostrar, só na aba em que a pessoa
clicou), a 7 (só o número some) e a 8 (linha discreta nas quatro telas). O ponto em que a fase está fica em "Andamento".

## Andamento

Para retomar em outra sessão: leia esta seção, confira `git status` e continue do primeiro item aberto.

- [x] Spec aprovada (26/12/2026)
- [x] Etapa 0: revisão da spec pelo `revisor-arquitetura`, releitura do `revisor-ux` e do `revisor-seguranca`, linha de base (26/12/2026)
- [x] Etapa 1: P1 (`rf-button`), 26/12/2026. 1819 testes Vitest, 209 de scripts, 32 pares de contraste, bundle 113.376 B, build sem aviso
  (`rf-button.scss` 3.930 B)
- [x] Etapa 1: P2 (painel e cabeçalho), 26/12/2026. 1825 testes Vitest, 209 de scripts, `test:e2e` 466, `e2e:api` 221, bundle 113.571 B, build
  sem aviso. Lighthouse 100 de acessibilidade com o painel aberto, em computador e celular, na Início com dados. Capturas em
  `docs/capturas/w9/conta-*` (fechado, aberto, hover, foco, erro e saindo, em 1280 e 390 px)
- [x] O Matheus aprovou o visual do menu "Conta" (26/12/2026)
- [x] Etapa 2: P3 (preferência), 27/12/2026. 22 testes vistos falhar antes do código; 37 de `hidden-amounts` e `app.config` e 5 de scripts passando
- [x] Etapa 2: P4 (componentes), 27/12/2026. 28 testes vistos falhar antes do código; 102 dos quatro componentes passando, 100 de ponta a ponta
  das histórias e da caixa de marcar, 15 componentes no Storybook, conferidos em 1280 e 390 px
- [x] Etapa 2: P5 (telas), 27/12/2026. 35 testes vistos falhar antes do código; 861 das telas passando, sem mudar nenhuma asserção de
  página, e 214 de scripts. Bundle 114.053 B, build sem aviso. Em 10 telas e 2 larguras, comparado com a versão da Etapa 1: o texto visível
  e a árvore de acessibilidade são iguais, e escondido não sobra "R$"
- [x] Etapa 2: P6 (interruptor no painel), 27/12/2026. 7 testes de unidade vistos falhar antes do código; 217 de layout e preferência passando, e
  60 de ponta a ponta do cabeçalho (T-395, T-439 a T-442, com o interruptor, o aviso da escolha não guardada e o da saída, em 320, 390 e
  1280 px, com a fonte em 100% e 200%, sem violação do `axe`). Painel conferido em 1280 e 390 px, sem erro de console
- [x] Etapa 2: P7 (ponta a ponta e documentos), 27/12/2026. T-460 a T-465, T-467 e T-468 em `e2e/conta/esconder-valores.spec.ts` (18 testes, com a
  stack de verdade), `e2e/valores-escondidos.spec.ts` (2) e `e2e/carregamento-sem-pulo.spec.ts` (4 a mais). Bundle 114.093 B
- [x] Etapa 2: revisões de arquitetura, UX e segurança, 27/12/2026: as três aprovaram, sem achado alto. Os médios e a maioria dos baixos foram
  corrigidos (ver "Decisões pequenas"). Depois disso: lint, estilos, tipos, formato e build sem aviso; 1938 testes Vitest (98,62% dos comandos,
  97,01% dos ramos), 216 de scripts, 32 pares de contraste, `test:e2e` 504, `e2e:api` 239, bundle 114.095 B
- [x] Etapa 2: smoke 162 e `--http` 148 com a imagem `rende-web:w9`; Lighthouse 100 de acessibilidade nas quatro telas com os valores escondidos e
  com o painel aberto, em computador e celular, sem mensagem no console; capturas em `docs/capturas/w9/esconder-*`, 27/12/2026
- [x] Etapa 2: QA exploratório, 27/12/2026 (`QA-W9.md`): nenhum bug
- [x] Etapa 2: verificação independente, 27/12/2026 (`VALIDACAO-W9.md`): aprovada, com os 12 critérios do ROADMAP provados e só achados baixos.
  Depois dela mudaram o T-459, os documentos, duas capturas e o número de testes na Sobre o projeto
- [ ] Fechamento, commit, PR e CI remoto. **PARADO: são do Matheus**

### Decisões pequenas tomadas na implementação

- **P1:** a cor do texto de "Sair" espera 100 ms na volta, metade da diferença entre `--duration-base` e `--duration-fast`; com a diferença
  inteira o texto sumiria no meio do caminho. Com o fundo preenchido, a borda também fica coral: a borda escura deixava um filete.
- **P2:** o `rf-open` não ganha amostra na página Movimento do Storybook, como o `rf-reveal-x`.
- **P2, defeito encontrado e corrigido:** com a fonte em 200% e o cabeçalho numa linha só, "Conta" podia descer sozinha para a esquerda, e o
  painel saía da tela. Agora ela fica à direita em qualquer largura.
- **P2:** com o fundo coral preenchido, o fundo do próprio botão também fica coral no fim do trajeto: sem isso sobrava um vão escuro nos
  cantos. Em cores forçadas, as cores do preenchido não se aplicam.
- **P2:** o `axe` em cores forçadas confere só o cabeçalho. No corpo da Sobre o projeto ele acusa o botão primário (1,08:1), que esta fase não
  mudou em repouso. Conferido no QA em 27/12/2026: é artefato, e não defeito. O texto é pintado na
  cor do sistema; o Chromium continua devolvendo a cor do autor em `-webkit-text-fill-color`, e o `axe` lê essa propriedade antes da `color`. Um
  `<button>` isolado, sem o app, dá o mesmo alerta. Nada a mudar no estilo.
- **P4:** o sinal do negativo escrito pelo formatador também fica ("-••••"): só o número some. Sem valor, o `rf-money` não escreve nada.
- **P5, asterisco do Tesouro no celular:** em "Ver em tabela" ele descia sozinho para outra linha do cartão. Com o valor e ele no mesmo
  elemento, isso foi corrigido. É a única diferença visível com os valores à mostra.
- **P5, rascunho do depósito:** a spec mandava apagá-lo depois de gravar. Quem sai da tela com o envio em andamento já está em outra entrada
  do histórico, e a dele não poderia mais ser alterada. O rascunho sai no envio e volta se o envio falhar com a pessoa ainda na tela.
- **P6, testes da própria Etapa 1:** quatro testes de `e2e/conta-menu.spec.ts` chegavam a "Sair" com um Tab, como o T-395 e o T-417, e também
  ganham um Tab a mais. As asserções finais são as mesmas. Eles não estavam na lista de "Testes existentes que mudam" porque nasceram nesta
  fase.
- **P7, defeito encontrado e corrigido:** em Meus investimentos, o esqueleto dos filtros era mais alto que os filtros no computador e mais
  baixo no celular, e a tabela mudava até 36 px de lugar quando os dados chegavam. Vinha da W4. Com a linha da decisão 8 logo abaixo, o CA-53
  não passava. O esqueleto agora tem a altura exata.
- **P7, aceito:** no Detalhe em celular, a descrição do investimento ocupa uma ou duas linhas conforme o texto dele, e o esqueleto não a
  conhece. Quando são duas, o que vem abaixo desce 24 px, com os valores escondidos ou não. Já era assim antes desta fase.
- **P7, envio em andamento:** quem sai do registro de depósito com o envio no ar é levado ao investimento quando a API confirma. É o
  comportamento da W4 e não mudou; o T-463 confere que a entrada do formulário no histórico fica vazia.
- **Revisões, corrigidos:** (1) em cores forçadas com tema claro, o anel de foco da caixa de marcar e do interruptor ficava gelo sobre branco;
  agora é a cor do sistema. (2) O rascunho do depósito voltava ao histórico também quando o depósito era gravado e a tela seguinte não abria.
  (3) O T-459 não pegava um valor escrito sem "R$", por outro formatador ou cru no template.
- **Revisões, aceitos:** (1) limpar os dados do site com o app aberto mostra o aviso "Você mostrou os valores em outra aba", que não é o
  que houve; os valores continuam escondidos, e a consequência descrita está certa. (2) Em Meus investimentos sem nenhum depósito, a linha
  não aparece e a tabela sobe a altura dela: o esqueleto não tem como saber antes. (3) Numa aba que continua escondida, guardar a escolha
  de novo sem mostrar os valores nela se faz ligando na outra aba; o aviso não diz isso.
- **Revisões, extração:** `createInvestment` e `refuseFirstDeposit` saíram de `e2e/conta/rascunho-do-deposito.spec.ts` para
  `e2e/support/cadastro.ts`, sem mudar nada, porque o T-463 os usa.
- **Revisões, simulação do quadro:** o `beforeEach` do `rf-amount.spec.ts` passou a simular também o `cancelAnimationFrame`, para provar que
  esconder cancela a subida. Nenhuma asserção que já existia mudou.
- **Verificação, corrigido:** o T-459 também pega um campo em reais ligado a um atributo ou ao texto de um elemento.
- **QA, aceitos:** copiar um valor escondido cola "••••valor escondido", porque o texto do leitor de tela vai junto, sem nenhum real; o Enter não
  troca o interruptor, como em toda caixa de marcar nativa; saltos pequenos no carregamento de Depósitos (6 px) e do Detalhe em 390 px, que não
  vêm desta fase; botões ilegíveis no Firefox com cores do sistema forçadas por configuração, também anteriores e sem prova de defeito.
- **P5, antes do primeiro depósito:** a linha da decisão 8 aparece junto com o gráfico, abaixo do que já está na tela, e não precisa de lugar
  reservado.
- **CI #71, teste instável corrigido (27/12/2026):** o T-426 reprovou uma vez no projeto `conta` (Chromium), por uma violação de
  `form-action` que sobrou na lista; os outros 237 testes passaram. O defeito era do teste, que vem da W8: a proteção funcionou. Ele faz dois
  envios recusados, o Enter com o script parado e o `form.submit()`, e o aviso do Enter às vezes chega depois do `flushCsp`. Em 60 medidas com a
  CPU sob carga, não veio em 27, veio antes em 29 e depois em 4. Repetir o teste antigo 100 vezes não reproduziu a falha; atrasar só o aviso do
  Enter em 20 ms, sim, com o mesmo erro. Agora o `form.submit()` leva outro e-mail, que no Chromium identifica a recusa dele, e a lista só é
  conferida com a página fechada, quando nenhum aviso chega mais. O aviso do Enter pode vir a qualquer momento ou não vir; toda violação tem de
  ser `form-action`. Sem o `form-action` numa cópia do Nginx, o teste reprova no Chromium e no Firefox. App, Nginx, política e o fixture
  `e2e/support/csp.ts` não mudaram.
- **CI #74 e Release #8, teste instável corrigido (27/12/2026):** o T-441 "o painel abre crescendo a partir do canto superior direito" esgotou
  os 30 s no clique em "Conta", com "`<html>` intercepts pointer events". O defeito era do teste: para examinar a abertura do painel, ele
  pausava todas as animações CSS do documento. Quando a transição de tela da navegação ainda andava, as dela também paravam, ela não terminava
  nunca, e a camada dela ficava por cima da página recebendo os cliques. Atrasar a transição em 600 ms reproduz o mesmo erro no mesmo passo.
  Agora o teste espera a transição terminar (`html:active-view-transition`, em `e2e/support/transicao.ts`) e pausa só o `rf-open` do painel.
  Sem a origem no canto, ou sem a escala, ele reprova. Em contêiner Linux com 2 CPUs ocupadas passou 100 vezes em 100.
- **Mesma causa, `e2e/apresentacao.spec.ts`:** o T-302 "a seção ainda não vista aparece animada" lia a opacidade da seção durante a transição,
  antes do primeiro quadro, quando a animação ligada à rolagem ainda não vale: vinha 1 em vez de menos de 1. Usa a mesma espera. Os outros testes
  com movimento permitido que abrem o app, com e sem a API, passaram com a transição atrasada e não mudaram por isso.
- **Achados na repetição sob carga, corrigidos nos testes:** os arquivos da W9 que usam a API rodaram 10 vezes (440 execuções, 438 passaram).
  (1) O T-460 reprovou uma vez sem nenhum valor na tela: a API mandou R$ 6.677,00, e o "6677" procurado coincidiu com um pedaço do nonce da
  CSP, que é sorteado a cada página. A busca agora ignora só os identificadores gerados inteiros (nonce, GUID e o número de estilo do Angular);
  um "6677" posto em qualquer outro lugar continua reprovando. (2) O T-423 sem conta passou uma vez dos 90 s no Firefox, sem espera travada nem
  violação: ele abria `/entrar` e `/criar-conta` duas vezes cada, e agora abre uma, com as mesmas conferências. Nenhum prazo mudou.
- **T-300, defeito do app e não do teste:** sob carga ele também reprovou, pela troca de fontes na Apresentação. Fica como está; a pendência
  está na W9 do `ROADMAP.md`.

## Contexto

A W8 trouxe o login e o painel "Conta", com o e-mail e "Sair", no desenho mais simples possível. Esta fase tem duas etapas:

1. **Menu "Conta":** o desenho escolhido pelo Matheus. Só visual e movimento; a sessão não muda.
2. **Esconder valores:** um interruptor no painel que troca os valores em reais por "••••" nas telas com dinheiro da pessoa. Serve
   para abrir o app perto de outras pessoas ou ao compartilhar a tela.

**O que "Esconder valores" não é:** proteção contra quem mexe no computador. Quem está com o navegador na mão desliga o interruptor,
e os valores continuam na memória da página e nas respostas da API. E quem já conhece um valor, por ter visto a pessoa digitar um
depósito, chega perto dos outros pelas barras, pelas taxas e pelos percentuais. O que protege a conta é sair.

Fontes: `DESIGN.md` (seções 4, 5, 8, 9, 10 e 12), `ESPECIFICACAO.md`, `ARQUITETURA.md` (D-03, D-04, D-07, D-10, D-11, D-18) e o
código em `afa814a`.

**Linha de base,** repetida em 26/12/2026 no código em `afa814a` e igual à do fim da W8: 1816 testes Vitest (98 arquivos), 208 de scripts,
31 pares de contraste, `test:e2e` 435, `e2e:api` 221, smoke 162, smoke `--http` 148 (na primeira tentativa, com a máquina compilando ao mesmo tempo, o T-421 passou dos 30 s), bundle inicial de 113.041 B gzip (limite de
250.000 B). Cobertura: 98,56% dos comandos e 96,93% dos ramos. Lint, estilos, tipos e build sem aviso.

## O que foi medido antes de escrever

Num protótipo descartável, fora do repositório, com os tokens e as fontes do projeto, no Chromium e no Firefox do Playwright:

| Pergunta | Resultado |
|---|---|
| Quanto o botão novo cresce? | De 93,4 para 125,4 px (32 px) com a fonte padrão; de 136,7 para 212,7 px com a fonte em 200% |
| O cabeçalho ainda cabe numa linha em 785 px? | **Não.** A conta que deu 49em (marca, abas e "Conta" em 758 px) passa a 790 px, mais 15 px da barra de rolagem: 805 px. O limite sobe para 51em (816 px) |
| Cabe em 320 px, com a fonte em 100% e em 200%? | Sim, sem rolagem de lado, com e-mail longo. Em 200% o botão desce para a linha dele, à direita, e o painel fica com 256 px |
| A JetBrains Mono do projeto tem o "•"? | Sim |
| Uma aba fica sabendo da escolha feita na outra? | Sim: o evento `storage` chega às outras abas, e não à que gravou |
| E a página guardada pelo navegador ("Voltar")? | **Sem prova.** O navegador do teste não guardou a página. O desenho não conta com o evento: a preferência é lida de novo na volta |
| O valor escondido pode sair do desenho? | **Sim, na barra de composição.** A largura vai ao DOM com todas as casas. De `92.84743432874002%` se tira a fração 301250/324457, que é "você colocou" sobre o total, em centavos, dividida por 16. A mesma posição se repete nas linhas de separação. Ver "Geometria" |
| `rf-button.scss` comporta uma variante nova? | Não: são 3.981 bytes comprimidos, e o build avisa em 4 kB. A variante vai num segundo arquivo |

Contrastes, calculados com os tokens:

| Par | Razão | Mínimo |
|---|---|---|
| "Sair" em repouso: coral sobre a superfície | 7,13:1 | 4,5 |
| "Sair" com o fundo coral: `--color-on-accent` sobre coral | 7,39:1 | 4,5 |
| "Você entrou como": texto apagado sobre a superfície | 5,36:1 | 4,5 |
| Inicial no círculo: texto sobre o trilho | 14,80:1 | 4,5 |
| Interruptor desligado: borda sobre a superfície | 3,28:1 | 3 |
| Interruptor desligado: botão deslizante sobre a superfície | 5,36:1 | 3 |
| Interruptor ligado: gelo sobre a superfície, e o botão escuro sobre o gelo | 12,66:1 e 13,14:1 | 3 |
| Anel de foco sobre a superfície | 12,66:1 | 3 |
| Borda de "Sair" (`--color-danger-border`) sobre a superfície | 2,02:1 | decorativa: quem identifica o botão é o texto |

## Fora de escopo

- Trocar senha, sair de todos os aparelhos, excluir conta e login com Google: dependem do `renda-fixa-auth`. Ficam no ROADMAP como
  próximos passos.
- Mudar qualquer coisa na sessão, em `../renda-fixa-api` ou em `../renda-fixa-auth` (D-01).
- Pedir senha para mostrar os valores de novo, ou esconder sozinho depois de um tempo.
- Guardar a preferência na conta: a API e o login não têm onde.
- Levar a aparência de "Sair" ao "Excluir investimento".
- O hover preso no `rf-nav` (resto do QA-W2-05).

## Decisões citadas

**Precisam ser revistas** (aprovadas em 26/12/2026; os textos mudam no P7): D-18 e a regra do ESLint (nada no armazenamento do navegador), D-04 (estado
compartilhado só na carteira e na sessão), D-03 (`core/preferences`), D-10 (15º componente), D-07 (geometria com uma casa quando
escondida) e D-11 (a tabela do gráfico e a legenda da barra continuam, com "valor escondido" no lugar dos reais, por escolha da
pessoa). Citadas sem mudar: D-01, D-13, D-14, D-15.

## Dependências npm autorizadas

Nenhuma.

## Decisões confirmadas

Confirmadas pelo Matheus em 26/12/2026, todas pela recomendação. As seis primeiras partem da preferência do Matheus. As duas últimas nasceram do levantamento. A 4 e a 8 mudaram com as revisões.

| Nº | Decisão | Recomendação |
|---|---|---|
| 1 | Percentuais e taxas continuam visíveis; só os reais somem | **Manter.** Sozinhos, os percentuais da tela não levam a um valor em reais |
| 2 | Nos formulários, o que a pessoa digita continua visível | **Manter.** Quem digita precisa conferir, e depósito não pode ser apagado. Vale também para o campo que volta preenchido, depois de uma falha parcial ou de a sessão terminar |
| 3 | A escolha fica neste navegador e vale ao recarregar, sem mostrar nada nem por um instante | **Manter, com uma exceção à D-18.** Hoje a D-18, o ESLint e o T-381 proíbem o `localStorage`. A exceção é de um arquivo só, uma chave e um valor fixo, sem conta, e-mail nem dinheiro. Se o navegador recusar a gravação, o painel avisa que a escolha não vale depois de recarregar. Alternativas piores: um cookie iria ao servidor em todo pedido, e só na memória não sobreviveria à recarga |
| 4 | A escolha vale em todas as abas e continua depois de sair | **Mudar um ponto: esconder vale na hora em todas as abas; mostrar vale só na aba em que a pessoa clicou.** As outras mostram ao recarregar, ou quando ela desligar nelas. Motivo: com uma aba projetada numa reunião e outra no monitor ao lado, desligar na segunda exibiria a carteira na projeção, sem ninguém tocar nela. Custo: com várias abas abertas, é um clique em cada. Continuar depois de sair: **manter,** sabendo que a escolha é do navegador, e não da conta. Se outra pessoa entrar aqui e mostrar os valores, eles estarão à vista quando a primeira voltar. Guardar por conta deixaria um identificador dela no navegador depois de sair |
| 5 | Barras e linhas continuam desenhadas, sem os números | **Manter, com um ajuste e um custo.** Ajuste: escondido, a geometria vai ao DOM com uma casa. Sem isso, dá para calcular o valor a partir dela. O desenho muda cerca de 1 px. Custo: quem vê continua com a curva e as proporções, e quem usa leitor de tela fica só com datas e depósitos, porque a tabela equivalente também se esconde. Descrever a tendência em texto exigiria conta no front (D-07) |
| 6 | Os exemplos da Apresentação não são escondidos | **Manter.** O mesmo vale para o "± R$ 0,01 sobre R$ 1.000" da Sobre o projeto |
| 7 | O que fica em volta do número | **Só o número some.** Sinal, cor, "cerca de", asterisco e a frase "perdeu" continuam: "+ ••••", "cerca de ••••". Uma regra só, e os avisos de estimativa continuam com sentido. Custo: quem olha ainda sabe se a pessoa ganhou ou perdeu, o que a barra desenhada também mostra, e reconhece um zero, que não tem sinal. Alternativa: tirar também sinal, cor e "perdeu" |
| 8 | Como a pessoa descobre por que só vê "••••" | **Uma linha discreta nas quatro telas com dinheiro,** antes do primeiro valor: "Valores escondidos. Para mostrar, abra Conta e desligue Esconder valores." Pela decisão 4, quem entra num navegador em que outra pessoa ligou o interruptor encontraria a carteira sem número nenhum e sem explicação, e pode chegar direto a qualquer uma delas. Alternativas: só na Início, ou não dizer nada |

## Etapa 1 — Menu "Conta"

### Desenho

```
1280 px, fechado                                        390 px, aberto
┌───────────────────────────────────────────────┐      ┌────────────────────────────┐
│ Rende +   Início  Investim…  …   ( M  Conta ⌄ )│      │ Rende +       ( M  Conta ⌃ )│
└───────────────────────────────────────────────┘      │   ┌──────────────────────┐ │
                                                        │   │ Você entrou como     │ │
   "Sair" em repouso      hover ou foco                 │   │ pessoa@example.com   │ │
   ┌──────────────────┐   ┌──────────────────┐          │   │                      │ │
   │ Sair          [→ │   │█Sair██████████[→█│          │   │ Esconder valores (●) │ │ ← etapa 2
   └──────────────────┘   └──────────────────┘          │   │ ┌──────────────────┐ │ │
   coral, borda discreta  fundo coral, texto escuro     │   │ │ Sair          [→ │ │ │
                                                        │   │ └──────────────────┘ │ │
                                                        │   └──────────────────────┘ │
                                                        └────────────────────────────┘
```

**Botão.** `rf-button` secundário em pílula (`--radius-pill`), com altura mínima `--touch-min`, recuo de `--space-2` antes do círculo
e `--space-3` depois da seta, e `--space-2` entre as partes. Em cima e embaixo, `--space-1`: com a fonte em 200% o círculo tem 56 px e
encostaria na borda.

- Círculo de 1,75rem (token novo, `--account-initial-size`), para crescer com a fonte. Fundo `--color-track`, borda
  `--color-border-strong`, texto em `--font-size-small`. Sem gelo: o acento nunca decora (`DESIGN.md` §4.3).
- A inicial é o primeiro caractere do e-mail, em maiúscula. Se for número ou símbolo, aparece como é.
- Seta em SVG, 1rem, traço `--icon-stroke-width`. Gira 180 graus com `aria-expanded="true"`.
- Círculo e seta são `aria-hidden="true"`. O nome acessível continua "Conta", e o estado continua no `aria-expanded`.

**Painel.** Largura, borda, raio e posição de hoje. Dentro, nesta ordem: "Você entrou como" (`--font-size-small`,
`--color-text-muted`) com o e-mail logo abaixo; o interruptor, na etapa 2; o aviso de erro da saída, quando houver; "Sair". O aviso
continua logo antes do botão que falhou.

**"Sair".** Variante nova do `rf-button`, `danger`: texto `--color-negative`, borda `--color-danger-border`, fundo transparente. Na
largura do painel, com o texto à esquerda e o ícone à direita (SVG decorativo).

| Estado | Aparência |
|---|---|
| Repouso | texto e ícone coral, borda discreta |
| Hover (só com mouse) e foco pelo teclado | o fundo coral atravessa da esquerda para a direita, texto e ícone passam a `--color-on-accent`, e o ícone anda `--space-1` para a direita |
| Pressionado | o mesmo fundo coral, também no toque e com movimento reduzido. Afunda 3% e solta o pulso do primário, como os outros botões de ação |
| Foco | além do fundo, o anel de sempre com afastamento `--focus-offset-strong`: gelo encostado no coral daria só 1,78:1 |
| Saindo (`loading`) | cores de repouso, sem fundo coral, com o anel de carregamento antes do texto e "Carregando" para o leitor de tela |
| Cores forçadas | cores do sistema. O foco se vê pelo anel |

O fundo atravessa em `--duration-base`, e a cor de cada parte troca em `--duration-fast`, quando o fundo passa por ela: na ida, o texto
primeiro e o ícone depois; na volta, o ícone primeiro e o texto depois. Sem essa ordem, um dos dois some por um instante, da cor do
fundo em que está. Vale também ao clicar, quando "Saindo" recolhe o fundo.

**Carregando vence** hover, foco e pressionado: quem aciona "Sair" pelo teclado fica com o foco e a saída em andamento juntos, e as cores
são as de repouso. O anel de foco continua, com o mesmo afastamento.

O ícone é do `account-menu`, e não do `rf-button`, que não alcança conteúdo projetado: a cor e o movimento dele ficam no estilo do
painel, com as mesmas condições de hover, foco, pressionado e saindo.

O anel de carregamento do `rf-button` conta com o recuo de `--space-6` e fica junto do texto. Por isso o botão mantém esse recuo, alinha
tudo ao início, e o ícone vai para a direita com margem automática.

### Movimento

| O quê | Como | Com movimento reduzido |
|---|---|---|
| Painel abre | aparece e cresce de 96% (token `--motion-open-scale`) a partir do canto superior direito, em `--duration-fast`. Keyframe novo `rf-open` no catálogo | aparece pronto |
| Painel fecha | some na hora, como hoje | igual |
| Seta | gira em `--duration-base` | já aparece virada |
| Interruptor (etapa 2) | o botão desliza e o trilho troca de cor em `--duration-fast` | troca de lado e de cor na hora |
| "Sair" | como acima | só a cor muda, na hora; o ícone não anda e o botão não afunda |

Com movimento reduzido, nada se move aos poucos. A seta virada e o interruptor do outro lado são estado, e não movimento.

### O que não muda

Abrir, fechar (Esc, clique fora, troca de tela, Tab para fora), devolver o foco, não fechar durante a saída, o carregamento, os textos
de falha com `role="alert"` e foco, a limpeza ao trocar de conta. Os testes T-395 e T-396 continuam com as mesmas asserções.

Só dois tipos de mudança em teste existente são aceitos nesta etapa (os da etapa 2 estão em "Testes existentes que mudam"):

- quem acha ou confere o botão pelo `textContent` passa a ignorar o que é `aria-hidden`, porque a inicial entra no texto do DOM;
- os limites de largura do T-403 passam de 784/785 para 816/817, e 800 px passa a ter as abas na linha de baixo.

### P1 — `rf-button`

- Variante `danger`, num segundo arquivo de estilo. O fundo que atravessa é o `::before`, atrás do texto; o `::after` continua sendo o
  do pulso, no tom do primário. Para ficar atrás do texto projetado, o `::before` usa `z-index` negativo calculado de um token, com
  `isolation: isolate` no botão (o Stylelint recusa o número solto).
- As regras de hover de **todas** as variantes também vão para o segundo arquivo: no `rf-button.scss` sobram 19 bytes até o aviso, e
  separar o `:active` do hover repete cada regra. No primeiro ficam só as de `:active`.
- O hover de todas as variantes vai para `@media (hover: hover)`, e o `:active` fica fora. O botão "Conta" é um secundário, então
  "sem hover preso no toque" depende disso. Fecha a parte do `rf-button` no QA-W2-05 e vale para os botões do app todo.
- História no Storybook e o par "`--color-on-accent` sobre coral" no `check-contrast`.

**Aceite:** build sem aviso de tamanho de estilo. As outras variantes ficam idênticas com mouse e teclado.

### P2 — Painel e cabeçalho

- `account-menu` com o desenho acima. Nenhuma linha de `toggle`, `close`, `onEscape`, `onDocumentClick`, `onFocusOut` nem `signOut`
  muda.
- **O lugar reservado do cabeçalho** (`.rf-shell__account::before`) é a largura do botão antigo. Passa à do novo, para nada pular
  quando ele chega.
- `header-two-lines` passa a 51em, com o motivo no comentário.

**Aceite:** T-395, T-396 e T-403; capturas em 1280 e 390 px comparadas com este desenho; Lighthouse 100 com o painel aberto.

## Etapa 2 — Esconder valores

### Desenho

Uma linha no painel, entre o e-mail e "Sair": o rótulo "Esconder valores" à esquerda e o interruptor à direita, tudo clicável, com
`--touch-min` de altura. O efeito é imediato, e o painel continua aberto.

- É o `rf-checkbox` numa segunda aparência: a mesma `<input type="checkbox">`, com `role="switch"`. O leitor de tela ouve "Esconder
  valores, interruptor, ligado". Ligado quer dizer escondido. Nenhum anúncio à parte.
- Trilho de `--space-9` por `--space-6` e botão deslizante de `--space-4`. Desligado: borda `--color-border-field`, botão à esquerda em
  `--color-text-muted`. Ligado: trilho `--color-accent`, botão à direita em `--color-on-accent`. A posição diz o estado sem depender da
  cor. Em cores forçadas, as do sistema, como na caixa de marcar.
- Funciona também com a saída em andamento, porque não tem relação com a sessão.
- Se o navegador não guardar a escolha, uma linha apagada aparece logo abaixo, ligada ao interruptor e anunciada: "Este navegador não
  guardou a escolha. Ela vale só nesta aba, até recarregar."
- O mesmo lugar avisa quando esta aba continua escondida e a escolha já não está guardada, porque a pessoa mostrou os valores em
  outra aba: "Você mostrou os valores em outra aba. Aqui eles continuam escondidos até recarregar." Sem isso, o interruptor diria
  "ligado" igual a quando a recarga é segura, e um F5 na aba projetada mostraria a carteira.
- A linha é ligada ao interruptor por `aria-describedby` (entrada nova do `rf-checkbox`) e anunciada pelo `LiveAnnouncer` só quando
  aparece com o painel aberto.
- O foco do interruptor usa `--focus-offset-strong`: ligado, o trilho é gelo, como o anel.

**A explicação** (decisão 8) é um texto pequeno e apagado, antes do primeiro valor da Início, de Meus investimentos, de Depósitos e do
Detalhe. A regra é uma só: aparece se, e só se, houver "••••" na tela. Carregando, com erro, vazia ou na primeira visita não há valor, e ela
não aparece. No Detalhe com data anterior ao primeiro depósito, a tela diz que não há depósito, mas o gráfico tem valores: ela aparece
antes do gráfico. Em Meus investimentos, não aparece com o filtro sem resultado nem quando nenhuma linha visível tem valor. Não é
anunciada, porque quem acabou de ligar o interruptor já ouviu o estado dele.

Com a escolha ligada, o esqueleto das quatro telas reserva a altura da linha (a mesma linha, com `visibility: hidden`), para nada pular
quando os dados chegam (`DESIGN.md` §8).

**Na tela,** cada valor vira quatro pontos, sempre quatro, no lugar de "R$ 1.234,56" inteiro. O tamanho do valor não aparece.

```
Valores escondidos. Para mostrar, abra Conta e desligue Esconder valores.

Se você resgatar tudo hoje, recebe        Carro novo                     recebe    ficou para você
cerca de ••••*                            CDB · 110% do CDI · vence…     ••••      + ••••
Você colocou •••• e ficou para você
cerca de ••••, já sem o imposto.          rendeu  + ••••
                                                  − •••• de Imposto de Renda
                                                  − •••• de IOF (40% do rendimento)
```

O leitor de tela ouve "valor escondido" no lugar de cada um: "Você colocou valor escondido e ficou para você cerca de valor escondido,
já sem o imposto."

### Regras

1. **O número sai do DOM.** Não é CSS por cima: com os valores escondidos, o texto formatado nem chega a ele.
2. **Uma fonte só.** O sinal "escondido ou não" é lido por quem desenha o valor. Nenhuma tela decide por conta própria.
3. **Quem não tem valor continua sem valor.** O traço e "sem valor" (UI-09) não viram "••••". O zero vira.
4. **A animação não roda escondida.** Esconder no meio da subida para a contagem na hora. Mostrar de novo traz o valor final, sem subir
   do zero; a subida continua só quando um valor chega.
5. **Trocar não recarrega nada:** nenhum pedido à API, nenhum foco perdido, nenhuma rolagem.
6. **O que vem de fora só esconde.** Outra aba, a volta do histórico ou um armazenamento apagado nunca mostram os valores. Só o clique
   nesta aba ou a recarga mostram (decisão 4).

**Geometria.** Com os valores escondidos, toda medida que nasce de dinheiro vai ao DOM com uma casa decimal:

- na `rf-composition-bar`, a posição e a largura dos segmentos **e as linhas de separação**, que repetem a posição
  (`rf-composition-bar.ts:108-111`). Arredondam-se as fronteiras entre os segmentos; a largura é a diferença entre duas fronteiras,
  arredondada de novo (`100 - 92.8` dá `7.200000000000003`), com mínimo de 0,1%. Assim não sobra fresta, que apareceria se cada medida
  fosse arredondada sozinha. O que passar de 100% é recortado pelo `<svg>`, como hoje. Um segmento mínimo no fim da barra pode cair
  inteiro fora do trilho: hoje ele já some sob a linha de separação, e puxá-lo para dentro abriria um vão que não existe;
- no gráfico do Detalhe, a altura dos pontos, dos segmentos e do marcador "hoje". Hoje saem com duas casas (`projection-points.ts:226`).
  Como são até 16 alturas na mesma escala, juntas elas podem denunciar a diferença entre o maior e o menor valor quando ela é pequena.
  Com uma casa, as alturas sozinhas deixam de permitir isso a partir de R$ 10 de diferença; com duas, só a partir de R$ 100. A posição
  horizontal vem de datas e não muda.

O que sobra é a proporção, que o próprio desenho mostra (decisão 5). Ver também "Aceitos por natureza".

### Onde há dinheiro da pessoa

Levantado no código em `afa814a`. "Texto montado" é uma frase pronta feita em TypeScript: um texto só não consegue mostrar "••••" para
quem vê e dizer "valor escondido" para quem ouve, então ela vira partes no template.

| # | Tela | Valor | Onde | Hoje |
|---|---|---|---|---|
| 1 | Início | "Se você resgatar tudo hoje, recebe" | `home-summary.html:1` | `rf-amount`, com animação e texto para leitor de tela |
| 2 | Início | "Você colocou… e ficou para você…" (ou "perdeu…") | `home-summary.ts:34` | texto montado, 2 valores |
| 3 | Início | legenda de "Para onde vai o seu dinheiro" | `home-breakdown.html:5` | `rf-composition-bar`, 4 valores e a geometria |
| 4 | Início | "recebe" de cada investimento | `investment-card.html:11` | `rf-amount` |
| 5 | Início | "ficou para você" de cada investimento | `investment-card.html:25` | texto montado em `gain.ts:13` |
| 6 | Meus investimentos | "Você colocou" | `investments-page.html:140` | `rfCurrency` |
| 7 | Meus investimentos | "Recebe hoje" | `investments-page.html:153` | `rfCurrency` |
| 8 | Meus investimentos | "ficou para você" | `investments-page.html:165` | texto montado em `gain.ts:13` |
| 9 | Depósitos | "Valor" | `deposits-page.html:90` | `rfCurrency` |
| 10 | Detalhe | "Se você resgatar hoje, recebe" | `detail-today.html:1` | `rf-amount`, com animação |
| 11 | Detalhe | legenda da composição | `detail-today.html:17` | `rf-composition-bar` |
| 12 | Detalhe | cartão "No vencimento" | `detail-maturity.html:16` | `rf-amount` |
| 13 | Detalhe, gráfico | rótulo "vencimento" | `detail-projection-chart.ts:186` | texto montado |
| 14 | Detalhe, gráfico | rótulo "hoje" | `detail-projection-chart.ts:221` | texto montado, com o asterisco junto |
| 15 | Detalhe, "Ver em tabela" | coluna "Receberia" | `detail-projection-chart.ts:87` | texto montado |
| 16 | Detalhe, "Ver em tabela" | "depósito de R$…" ao lado da data | `detail-projection-chart.ts:91` | texto montado, com lista |
| 17 | Detalhe, "Seus depósitos" | valor depositado | `detail-deposits.html:23` | `rfCurrency` |
| 18 | Detalhe, "Seus depósitos" | "Rendeu" | `deposit-texts.ts:48` | texto montado |
| 19 | Detalhe, "Seus depósitos" | "− R$… de Imposto de Renda" | `deposit-texts.ts:60` | texto montado |
| 20 | Detalhe, "Seus depósitos" | "− R$… de IOF (40% do rendimento)" | `deposit-texts.ts:67` | texto montado. O percentual fica |
| 21 | Detalhe, "Seus depósitos" | "Recebe hoje" | `detail-deposits.html:56` | `rfCurrency` |

O `aria-label` do gráfico do Detalhe não tem valor, mas termina em "Os valores estão em Ver em tabela, logo abaixo.", o que deixaria
de ser verdade. Escondido, termina em "Os valores estão escondidos, também em Ver em tabela, logo abaixo.", porque a tabela ainda tem as
datas e os depósitos.

**Conferidos, sem dinheiro da pessoa:** os `aria-label` e a descrição da barra; o eixo do gráfico, que só tem datas; o gráfico não tem
dica ao passar o mouse; o título da aba; os anúncios do `LiveAnnouncer` (data, avisos, filtros, período e conta); os avisos de
estimativa, de projeção e de vencido; as confirmações de escrita; o diálogo de exclusão; os textos do formulário interrompido; os
`data-label` das tabelas; CDI e inflação, que só tem percentuais.

**Mostrados mesmo com os valores escondidos:**

- os dois campos "Valor" (`investment-form.html:111` e `deposit-create-page.html:65`), pela decisão 2. **Um caso é corrigido no P5:** o
  depósito que falhou no cadastro viaja no `history.state` até a tela de registro, e hoje continua lá depois de gravado. "Voltar" mostraria
  de novo o valor já salvo. O rascunho passa a ser apagado quando o depósito é gravado, antes de navegar, e na entrada do histórico
  dele: quem sai da tela com o envio em andamento não pode encontrá-lo no "Voltar";
- os exemplos da Apresentação (`presentation-example.html` e `presentation-compare.html`) e o texto da Sobre o projeto, pela 6;
- as mensagens da API. A única que cita reais traz o teto do depósito ("precisa ser menor que R$…"), que não é da pessoa. O front não
  mexe nelas (D-06);
- o nome que a pessoa deu ao investimento. Se ela o chamou de "Meus 50 mil", é texto dela.

### Como funciona

- **`core/preferences/hidden-amounts.ts`** (`HiddenAmounts`): lê a preferência ao nascer, de forma síncrona, e a expõe como signal. É o
  único arquivo do app que usa o `localStorage`. Chave `rende-esconder-valores`. Ligado grava `1`; desligado apaga a chave. Na leitura,
  a chave com qualquer valor, inclusive o texto vazio, vale como escondido (`getItem(...) !== null`). Ele continua depois da saída de
  propósito (decisão 4), e o comentário diz isso.
- **Navegador que recusa:** só acessar `localStorage` já pode lançar erro. O acesso, a leitura e a gravação ficam protegidos: leitura
  recusada vale como sem preferência, e o app abre normalmente; gravação recusada (bloqueio ou falta de espaço) vale na aba e mostra a
  linha do painel.
- **`shared/format/amounts-hidden.ts`** (`AMOUNTS_HIDDEN`): o token de injeção com o signal, porque `shared` não importa `core` (D-03).
  O padrão é "não escondido", que serve ao Storybook. Declarado com `providedIn: 'root'` escrito, para o T-379 enxergá-lo. A página da
  Apresentação o sobrescreve com "não escondido" para ela e os filhos.
- **`provideHiddenAmounts()`,** em `core/preferences`, liga o token ao serviço e cria o serviço no início do app. O `app.config.ts` só o
  chama: ele não pode importar `shared` (D-03), e o `provideDialogDismissal()` já faz o mesmo. Criar no início é parte da regra 6: uma
  aba aberta na Apresentação precisa ter lido a preferência antes de outra aba a apagar.
- **Nem por um instante:** o app desenha tudo no navegador, e os valores só chegam da API. A preferência já foi lida quando o primeiro
  componente nasce. Não precisa de script no `index.html`, e a CSP não muda.
- **Outras abas:** o evento `storage` avisa, e só esconde (regra 6). Não há mensagem nova no BroadcastChannel da sessão.
- **Página que volta do histórico, ou aba que volta a aparecer:** a preferência é lida de novo no `pageshow` e no `visibilitychange`, também
  só para esconder. No `pageshow`, o conteúdo da conta já fica fora de vista até a sessão ser conferida (W8), então a leitura acontece
  antes. No `visibilitychange` não há esse véu: a leitura é a primeira coisa que a aba faz, mas um quadro antigo pode aparecer (ver
  "Riscos").
- **`rf-money`** (`shared/ui`, 15º componente): o valor em linha, dentro de frase ou célula. Mostra o texto do `rfCurrency` ou, escondido,
  os pontos (`aria-hidden`) e "valor escondido" só para o leitor de tela. `rf-amount` e `rf-composition-bar` têm marcação própria do
  número e usam os mesmos dois textos.

### P3 — Preferência

- `HiddenAmounts`, `AMOUNTS_HIDDEN`, `provideHiddenAmounts()` e a chamada no `app.config.ts`. Os dois provedores de raiz entram na
  lista do T-379 como "sem dado da conta".
- ESLint: exceção para esse arquivo, pelo caminho exato, só para o `localStorage`, num bloco depois do atual; `sessionStorage` e
  `indexedDB` continuam proibidos nele, e a exceção
  precisa repeti-los nas duas regras (`no-restricted-globals` e `no-restricted-properties`), porque um bloco posterior do ESLint
  substitui as opções do anterior. O T-381 passa a
  aceitar exatamente esse arquivo, e a mensagem da regra passa a citar a exceção.

**Aceite:** com a preferência desligada, os três armazenamentos continuam vazios (o T-419 não muda).

### P4 — Componentes

- `rf-money`; `rf-amount` e `rf-composition-bar` com o estado escondido; `rf-checkbox` com a aparência de interruptor e a entrada para o
  `aria-describedby`. Histórias dos
  quatro, com os valores escondidos e à mostra.

**Aceite:** com os valores à mostra, nenhum teste existente dos três componentes muda.

### P5 — Telas

- As 21 linhas da tabela. As funções que devolvem frase com valor (`gain.ts`, `deposit-texts.ts`, `home-summary.ts` e o modelo do
  gráfico) passam a devolver as partes (sinal, valor, texto), e o template monta. A lista de depósitos do mesmo dia usa
  `Intl.ListFormat.formatToParts`.
- Nos cartões do `rf-table`, cada filho direto da célula vira uma linha da grade: valor, sinal e asterisco ficam dentro de um
  elemento só.
- A Apresentação sobrescreve o token. A linha da decisão 8 entra nas quatro telas, por um componente pequeno em `core/preferences`,
  porque uma feature não importa a outra.
- O registro de depósito apaga o rascunho do `history.state` depois de gravar, com o `withoutDraft` que já existe.
- Um teste de script impede que uma tela nova volte a escrever reais por fora: `RfCurrencyPipe` e `rfCurrency` só em `rf-money`,
  `rf-amount`, `rf-composition-bar` e Apresentação, `style: 'currency'` só no próprio pipe, e o texto `R$` em template ou código só numa
  lista curta de exceções (o prefixo dos dois campos, a Sobre o projeto e o `indexOf('R$')` da `rf-composition-bar`). O teste ignora
  comentários, `*.spec.ts`, `*.stories.ts` e `testing/`.

**Aceite:** com os valores à mostra, o texto de cada tela é idêntico ao de hoje, inclusive os espaços sem quebra. As asserções de texto
das páginas não mudam; só mudam os testes das funções que trocam de retorno.

### P6 — Interruptor no painel

Entra depois do P5, para nunca existir um interruptor que esconde só uma parte. Repete o T-439 com o interruptor, o aviso da escolha não
guardada e o aviso de erro da saída.

**Aceite:** ligar, desligar, recarregar e trocar de aba. A ordem do Tab é "Conta", interruptor e "Sair". Trocar não fecha o painel.

### P7 — Ponta a ponta e documentos

Os testes abaixo e os documentos da seção seguinte.

### Testes existentes que mudam

Além destes, nenhum. Um teste antigo que quebre fora da lista é um defeito, e não um teste a ajustar.

| Passo | Teste | O que muda |
|---|---|---|
| P3 | T-379 (`root-providers.test.mjs`) | os dois provedores novos classificados |
| P3 | T-381 (`browser-storage.test.mjs`) | o segundo teste aceita o arquivo da exceção. O primeiro não muda |
| P4 | T-61 (`historias.spec.ts`) | de 14 para 15 componentes |
| P5 | `gain.spec.ts`, `deposit-texts.spec.ts` e os das funções que trocam de retorno | partes no lugar da frase |
| P6 | T-395 (`conta-cabecalho.spec.ts`) e T-417 (`conta/telas.spec.ts`) | um Tab a mais, porque o interruptor fica entre "Conta" e "Sair". As asserções finais são as mesmas |

## Documentos que mudam depois da aprovação

Nenhum foi alterado nesta sessão, além do ROADMAP.

| Documento | O que muda |
|---|---|
| `ARQUITETURA.md` | D-18: a regra geral (o app não grava nada no navegador), hoje só no ESLint e no T-381, e a exceção da preferência. D-04: a preferência é um serviço com signal em `core`. D-03: `core/preferences` e o token em `shared/format`. D-10: 15 componentes. D-07: a geometria com uma casa. D-11: tabela e legenda sem os reais quando escondidos |
| `ESPECIFICACAO.md` | "Conta e sair" com o interruptor; CA-42 a CA-53; UI-19 e UI-20, abaixo; UI-01 com o arredondamento da geometria |
| `DESIGN.md` | §2 (geometria arredondada), §4.1 (o coral também marca "Sair"), §4.3 (interruptor ligado em acento), §6 e §9 (tokens, `rf-open`, 51em), §8 (estado "Valores escondidos" e o aviso de gravação), §10 (`danger`, `rf-money`, interruptor), §11 (o painel, sem artboard), §12 (foco afastado também no `danger`; a tabela equivalente do gráfico e a legenda da barra sem valores quando escondidos) |
| `CLAUDE.md` | "Estado compartilhado só…" ganha a preferência |
| `ROADMAP.md` | QA-W2-05: resta só o `rf-nav` |

- **UI-19.** Todo valor em reais da carteira passa por `rf-money`, `rf-amount` ou `rf-composition-bar`. Com "Esconder valores" ligado,
  ele não existe no DOM, e o leitor de tela ouve "valor escondido".
- **UI-20.** O app só grava no navegador a preferência "Esconder valores": uma chave com valor fixo, sem dado da conta nem da carteira.

## Critérios de aceite

- **CA-42.** Dada a pessoa dentro, então o botão do cabeçalho mostra a inicial do e-mail, "Conta" e a seta, com o nome acessível
  "Conta", e a seta aponta para cima com o painel aberto.
- **CA-43.** Dado o painel aberto, então mostra "Você entrou como", o e-mail inteiro e "Sair", sem cortar nem rolar de lado, em 320 px e
  com a fonte em 200%.
- **CA-44.** Dado "Sair" com o mouse por cima ou com o foco do teclado, então o fundo fica coral e o texto escuro, com contraste de pelo
  menos 4,5:1. No toque, nenhum hover fica preso.
- **CA-45.** Dado movimento reduzido, então nada se move aos poucos: a cor, a seta e o interruptor trocam na hora, e nada cresce, anda nem
  afunda.
- **CA-46.** Dado o painel novo, então abrir, fechar, foco, carregamento e aviso de saída não confirmada funcionam como na W8.
- **CA-47.** Dado "Esconder valores" ligado numa aba, então nenhuma das 21 linhas da tabela mostra reais, em nenhuma aba aberta, sem novo
  pedido à API. Dado desligado numa aba, então só ela mostra os valores, e as outras continuam escondidas até recarregar.
- **CA-48.** Dado o mesmo, então o valor não está em texto, `aria-label`, texto só para leitor de tela, anúncio, título da aba nem
  atributo, e o leitor de tela ouve "valor escondido".
- **CA-49.** Dada a página recarregada, ou aberta em outra aba, com a escolha guardada, então nenhum valor aparece em nenhum momento, nem
  na animação do número. O mesmo vale depois de sair e entrar. Se a escolha não está guardada (o navegador recusou, ou a pessoa mostrou os valores em outra aba), o painel diz isso.
- **CA-50.** Dado o mesmo, então percentuais, taxas, datas, contagens, sinais, "cerca de", barras e linhas continuam, e o campo "Valor"
  mostra o que foi digitado.
- **CA-51.** Dada a Apresentação, então os exemplos aparecem com os valores, com a escolha ligada ou não.
- **CA-52.** Dado o painel aberto, então o interruptor fica entre o e-mail e "Sair", funciona com mouse, toque e teclado, diz ao leitor de
  tela o nome e o estado, age na hora, também durante a saída, e não fecha o painel.
- **CA-53.** Dado algum valor escondido na tela, então as quatro telas com dinheiro dizem como mostrar. Sem valor na tela, a linha não
  aparece, e nada pula de lugar quando os dados chegam.

## Testes

Escritos antes do código, e vistos falhar pelo motivo certo.

**Dos critérios aos testes:** CA-42 T-435, T-436 · CA-43 T-436, T-439 · CA-44 T-433, T-434, T-440 · CA-45 T-441, T-451 · CA-46 T-395, T-396,
T-437 · CA-47 T-445, T-446, T-452 a T-456, T-460, T-462, T-467 · CA-48 T-448 a T-450, T-456, T-460 · CA-49 T-443 a T-446, T-461, T-462 ·
CA-50 T-457, T-460, T-463 · CA-51 T-458, T-464 · CA-52 T-451, T-466 · CA-53 T-452 a T-455, T-468.

| Teste | Passo | O que prova |
|---|---|---|
| T-433 | P1 | `danger`: classe, carregamento sem reação ao hover, pulso; história sem violação do `axe` |
| T-434 | P1 | `check-contrast` cobre o texto escuro sobre coral |
| T-435 | P2 | inicial em maiúscula, com letra, número e símbolo; círculo e seta `aria-hidden`; nome acessível "Conta" |
| T-436 | P2 | painel com o rótulo, o e-mail inteiro e "Sair", nesta ordem; sem o e-mail no DOM quando fechado |
| T-437 | P2 | com erro na saída, o aviso fica antes de "Sair" e recebe o foco; T-395 e T-396 com as asserções da W8 |
| T-438 | P2 | T-403 com 816 e 817 px, e nenhum deslocamento quando o botão chega ao lugar reservado |
| T-439 | P2 | painel em 320, 390 e 1280 px, com a fonte em 100% e 200% e e-mail longo: dentro da tela, sem rolagem de lado |
| T-440 | P2 | cores calculadas de "Sair" em repouso, hover, foco, pressionado e saindo; com toque emulado, "Conta", "Sair", o primário e o link voltam ao repouso |
| T-441 | P2 | com movimento reduzido, nenhuma animação nem transição de movimento, seta já virada, ícone parado e botão sem escala; com movimento, o painel abre a partir do canto, e texto e ícone nunca ficam da cor do fundo: com as transições paradas em 25, 50, 75 e 100% do trajeto, na ida e na volta, cada um tem pelo menos 3:1 sobre o fundo em que está |
| T-442 | P2 | `axe` com o painel aberto, com e sem erro, e em cores forçadas |
| T-443 | P3 | sem chave, à mostra; com a chave em qualquer valor, inclusive vazio, escondido; a leitura é síncrona; com o acesso ao `localStorage` lançando erro, à mostra e sem falha |
| T-444 | P3 | ligar grava só a chave e o valor fixos; desligar apaga; com a gravação lançando erro, a escolha vale na aba e o serviço diz que não foi guardada |
| T-445 | P3 | `storage`: ligar em outra aba esconde; desligar em outra aba, ou apagar tudo, mantém escondido, e o serviço diz que a escolha já não está guardada; outra chave não muda nada; o serviço nasce com o app, também numa aba aberta na Apresentação |
| T-446 | P3 | `pageshow` e `visibilitychange` releem e só escondem |
| T-447 | P3 | ESLint, com a configuração calculada para o arquivo da exceção: `localStorage` passa, `sessionStorage` e `indexedDB` não; o T-381 aceita só esse arquivo; o `app.config` liga o token ao serviço |
| T-448 | P4 | `rf-money`: positivo, negativo, zero e nulo, à mostra e escondido |
| T-449 | P4 | `rf-amount` escondido: sem o valor em nenhum nó, sem pedir quadro de animação; esconder no meio da subida; mostrar sem subir do zero |
| T-450 | P4 | `rf-composition-bar` escondida: sem reais na legenda; nenhum atributo numérico do `<svg>` com mais de uma casa, linhas de separação incluídas; cada segmento começa onde o anterior termina, ou antes; segmento pequeno continua no DOM |
| T-451 | P4 | interruptor: `role="switch"`, rótulo, descrição, teclado, estado por posição, cores forçadas, movimento reduzido |
| T-452 | P5 | Início: linhas 1 a 5, no ganho, na perda e no zero |
| T-453 | P5 | Meus investimentos: linhas 6 a 8; sem a linha da decisão 8 com o filtro sem resultado e com o consolidado em erro |
| T-454 | P5 | Depósitos: linha 9 |
| T-455 | P5 | Detalhe: linhas 10 a 12 e 17 a 21; o percentual do IOF continua; com data anterior ao primeiro depósito, a linha da decisão 8 vem antes do gráfico |
| T-456 | P5 | gráfico: linhas 13 a 16, com dois depósitos no mesmo dia, o `aria-label` novo e nenhuma altura com mais de uma casa |
| T-457 | P5 | "cerca de", sinal, asterisco e "(veja a nota)" continuam em volta do valor escondido |
| T-458 | P5 | Apresentação com os valores, com a escolha ligada |
| T-459 | P5 | nenhum arquivo fora da lista usa o pipe, `style: 'currency'` ou o texto `R$` |
| T-460 | P7 | nas quatro telas, com dados e a escolha ligada: nenhum "R$" nem valor da API (`1234.56`, `1234,56` e `1.234,56`) no HTML inteiro, na árvore de acessibilidade, no título ou na região de anúncios, também depois de trocar a data. Fora dos valores e da linha da decisão 8, o texto e o número de marcas do desenho são os mesmos da tela à mostra |
| T-461 | P7 | recarregar, abrir em outra aba e sair e entrar, com a escolha ligada e o movimento permitido: um observador posto antes do app não vê valor em nenhuma mudança do DOM |
| T-462 | P7 | duas abas: ligar numa esconde na outra, e desligar numa não mostra na outra; sair e entrar com a mesma conta e com outra mantém; página guardada, simulada com `pagehide` e `pageshow` como em `conta-cabecalho.spec.ts`, com a chave ligada no meio, já reaparece escondida |
| T-463 | P7 | o campo "Valor" mostra o digitado, também depois da falha parcial e do formulário recuperado; gravado o depósito, "Voltar" encontra o campo vazio, também para quem saiu da tela com o envio em andamento |
| T-464 | P7 | Apresentação e Sobre o projeto iguais com a escolha ligada; `axe`, 320 px e fonte em 200% com os valores escondidos |
| T-465 | P7 | com a escolha ligada, o armazenamento tem só a chave e o valor fixos, e o `document.cookie` continua vazio |
| T-466 | P6 | interruptor entre o e-mail e "Sair", na ordem do Tab; trocar age na hora, não fecha o painel e funciona durante a saída; gravação recusada, e escolha desligada em outra aba, mostram cada uma a sua linha no painel |
| T-467 | P7 | trocar não faz pedido à API, não tira o foco do interruptor e não muda a rolagem |
| T-468 | P5 | a linha da decisão 8 aparece se, e só se, houver valor escondido: não aparece carregando, com erro, vazia sem valor nenhum, na primeira visita nem com os valores à mostra. Com a escolha ligada, os casos de `carregamento-sem-pulo` não têm deslocamento |

## Critérios

Os do `ROADMAP.md` (W9). Em todos os passos: teste antes do código, lint, Stylelint, tipos, cobertura e build sem aviso. O bundle
inicial cresce no máximo 2 KB gzip na fase: o painel já carrega à parte, e no pedaço inicial entram só o serviço, o token e os estilos do
botão.

**No fim de cada etapa,** também `test:scripts`, `check:contrast`, `build:budget`, Storybook, `test:e2e` e `e2e:api`: o T-417, o T-418 e o T-419
passam pelo painel e só existem no último.

**Verificação visual:** os dois desenhos desta spec, em 1280 e 390 px, com o painel fechado, aberto, com erro e saindo, e as quatro telas
com dinheiro com os valores escondidos, cada uma com 100 de acessibilidade no Lighthouse. O canvas não tem artboard para isso.

## Riscos

| Risco | O que fazemos |
|---|---|
| Uma tela futura mostrar reais por fora | o T-459 quebra o CI |
| O limite de 51em pôr as abas na segunda linha entre 785 e 816 px | aceito: é o que cabe. Aparece em janela estreita e em alguns tablets |
| Trocar as frases por partes mudar um espaço ou uma quebra | as asserções de texto das páginas não mudam, e o T-460 compara as telas |
| A mudança do hover no `rf-button` atingir todas as telas | só muda no toque; o T-440 confere, e as capturas da fase comparam o resto |
| Página guardada pelo navegador | o Playwright não a guarda: o T-462 simula os eventos. Testar à mão no Chrome e no Firefox, no QA |
| Aba parada em segundo plano | o navegador pode congelá-la e mostrar por um instante o último quadro ao voltar, e as miniaturas do sistema são imagens antigas. A página não controla isso. Testar à mão no QA |
| Aba descartada pelo navegador para economizar memória, ou sessão restaurada | é uma recarga: segue a escolha guardada. Uma aba que continuava escondida porque os valores foram mostrados em outra volta com eles à mostra, como o aviso do painel diz ("até recarregar"), mas sem a pessoa ter recarregado. Apontado no QA, por raciocínio, sem teste. **Aceito pelo Matheus em 27/12/2026** |
| Leitor de tela de verdade | sem prova, como na W8. O teste confere o texto exposto, não a fala |

**Aceitos por natureza:** a preferência é por endereço (`localhost` e `127.0.0.1` são dois); limpar os dados do navegador a apaga; em
janela anônima ela dura até fechar; quem tem o navegador na mão vê os valores. **Quem lê o DOM** do gráfico de um investimento pequeno
(algumas centenas de reais de diferença entre os pontos, ou menos) e junta a taxa e as datas, que continuam à vista, pode testar
candidatos e chegar perto do valor. Pela imagem não dá: uma casa vale 0,2 px. Quem lê o DOM também pode desligar o interruptor.

## Revisão da spec

### Segunda rodada, depois da aprovação (26/12/2026)

`revisor-arquitetura` (primeira leitura): reprovou o texto, com 1 bloqueante e 7 importantes. `revisor-ux` e `revisor-seguranca` (releitura
das correções): aprovaram, com 3 e 1 importantes. O bloqueante antigo, da geometria, está resolvido: o `revisor-ux` simulou 200 mil
carteiras. **Nenhum achado mudou uma das oito decisões.** Os bloqueantes, os importantes e os menores foram incorporados no texto acima:

- **bloqueante:** o `app.config.ts` não pode importar o token de `shared` (`provideHiddenAmounts()`);
- o hover de todas as variantes no segundo arquivo de estilo, senão o build avisa;
- a preferência criada no início do app, também na aba da Apresentação;
- a linha da decisão 8 no Detalhe sem depósitos na data e com gráfico, e o espaço dela no esqueleto;
- o interruptor "ligado" sem a escolha guardada, com aviso próprio;
- a D-07 e a D-11 na lista das que mudam, a lista de testes existentes que mudam e o alcance do T-459.

**Só um achado não foi incorporado:** limitar a posição do último segmento a 99,9% (`revisor-seguranca`, menor, visual). O `revisor-ux`
mediu o contrário: puxá-lo para dentro abriria um vão de cerca de 4 px que hoje não existe.

### Primeira rodada, antes da aprovação

Em 26/12/2026, por `revisor-ux` (reprovou, com 1 bloqueante) e `revisor-seguranca` (aprovou, sem bloqueante).

**Bloqueante, incorporado:** as linhas de separação da barra repetem a posição com todas as casas, e a primeira versão só arredondava os
segmentos.

**Importantes, todos incorporados:**

- desligar numa aba mostrava os valores em outra, talvez projetada (decisão 4 e regra 6);
- navegador que recusa o armazenamento: o app podia não abrir, e a gravação falhava em silêncio;
- o gráfico escondido deixa quem usa leitor de tela sem equivalente (custo escrito na decisão 5);
- o critério de movimento reduzido reprovaria a própria seta virada;
- regras sem teste: o interruptor no painel, a troca sem pedido nem perda de foco, e o hover dos outros botões;
- a explicação só na Início não cobria quem chega direto a outra tela (decisão 8).

**Menores:** todos incorporados. Num deles, só a altura do gráfico é arredondada, e não a posição horizontal, que vem de datas.

## Relatório

O de sempre: o que mudou por passo, testes e bundle antes e depois, capturas, veredito de cada revisor e o que ficou aberto.
