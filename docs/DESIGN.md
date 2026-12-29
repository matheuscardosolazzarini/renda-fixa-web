# Design — Rende

Status: **aplicado aos outros docs em 27/11/2026**, junto com a `ESPECIFICACAO.md` v2

Este documento é a fonte dos tokens e das regras visuais da W2 (D-10). As telas de referência estão no canvas
"Rende — telas do app" (https://claude.ai/artifact/2YCdvbQmu9xU7UdnZdyfH6). Quando o canvas e este documento
divergirem, vale este documento: alguns valores do canvas foram ajustados aqui para passar no contraste (seção 9).

## 1. Para quem é

O app fala com quem investe, não com quem trabalha no mercado. A pessoa quer saber duas coisas: quanto o dinheiro
rendeu e quanto fica para ela depois do imposto. Toda tela responde a uma delas antes de mostrar qualquer outra coisa.

O lado técnico existe, mas fica numa página separada, "Sobre o projeto", para quem avalia o portfólio. O app nunca
mostra stack, endpoint ou nome de regra de negócio.

## 2. Princípios

1. **Um elemento dominante por tela.** Na Início e no Detalhe é o "recebe hoje"; no CDI e inflação, os dois acumulados.
   Nada de grade de cards do mesmo peso.
2. **Português de gente.** Nenhum termo de mercado sem tradução (seção 7). Quando o termo é inevitável, como CDI, vem
   com uma explicação curta ao lado.
3. **O front não calcula dinheiro** (D-07). Todo número vem da API. A animação de um número vai de zero até o valor
   devolvido, nunca faz conta. A única conta permitida é geometria: a largura de cada segmento da barra de composição
   é a parte dividida pelo total, ambos vindos da API, e serve só para desenhar. Esse resultado nunca vira texto. Pela
   decisão de 15/12/2026 (decisão 9 da spec da W5), a mesma natureza vale para a altura de cada barra mensal (o valor
   sobre o maior absoluto da lista) e para a posição dos pontos da projeção do Detalhe (dias civis entre datas, em
   aritmética inteira, e o valor entre o menor e o maior). Com "Esconder valores" ligado, essas medidas vão ao DOM com uma casa
   decimal, para ninguém recalcular o valor pela largura (W9, 26/12/2026).
4. **Honestidade sobre o que é estimativa.** Valor projetado ou estimado vem com "cerca de" e um aviso curto (seção 8).
5. **Um único acento.** O azul gelo marca o que é ação ou "você está aqui". Nunca decora.
6. **Sem cara de template.** Sem gradiente, sem brilho, sem sombra pesada, sem card com borda colorida de um lado só,
   sem emoji.

## 3. Marca

- **Nome escrito:** Rende. É também o que os leitores de tela leem.
- **Símbolo:** um "+" em duas camadas, a barra horizontal em `--palette-steel-500` (o que você colocou) e a vertical em
  `--palette-ice-300` (o que rendeu). Repete as cores da barra de composição.
- **Posição:** o símbolo vem depois da palavra no cabeçalho. Sozinho, serve de ícone do app e favicon.
- O "+" é sempre desenhado em SVG, nunca digitado depois do nome. Evita a leitura "Rende+", que já é nome de produto da
  Wise.

## 4. Cor

Tokens em três níveis, em CSS custom properties (D-10). O app sai só no escuro (decisão de 26/11/2026). Os componentes
usam apenas os semânticos, então um modo claro futuro troca só o nível 2.

### 4.1 Primitivos (nível 1)

| Token | Valor | Uso |
|---|---|---|
| `--palette-ink-950` | `#0B0E12` | fundo da página |
| `--palette-ink-950-scrim` | `rgb(11 14 18 / 85%)` | fundo decorativo do diálogo |
| `--palette-ink-900` | `#0F1318` | superfície (cards, campos) |
| `--palette-ink-850` | `#11161C` | hover de linha e de card |
| `--palette-ink-800` | `#151A20` | trilho de barra e esqueleto |
| `--palette-ink-750` | `#1A2028` | borda sutil |
| `--palette-ink-700` | `#2A3A47` | borda forte |
| `--palette-steel-600` | `#56697A` | borda de campo |
| `--palette-steel-500` | `#526D82` | "você colocou" em gráficos |
| `--palette-steel-300` | `#9FB4C4` | rendimento em gráficos e valores positivos |
| `--palette-fog-400` | `#7E8B98` | texto secundário |
| `--palette-fog-50` | `#E6EDF3` | texto principal |
| `--palette-ice-300` | `#A8DDF0` | acento |
| `--palette-ice-100` | `#D4F0FA` | hover do acento |
| `--palette-coral-400` | `#E0897A` | imposto, IOF, erro, deflação e "Sair" (W9) |
| `--palette-coral-950` | `#1E1412` | fundo do aviso de erro |
| `--palette-coral-800` | `#6B3A33` | borda do aviso de erro |

### 4.2 Semânticos (nível 2)

| Token | Primitivo | Contraste sobre o fundo |
|---|---|---|
| `--color-bg` | ink-950 | — |
| `--color-backdrop` | ink-950-scrim | decorativa |
| `--color-surface` | ink-900 | — |
| `--color-surface-hover` | ink-850 | — |
| `--color-track` | ink-800 | — |
| `--color-border` | ink-750 | decorativa |
| `--color-border-strong` | ink-700 | decorativa |
| `--color-border-field` | steel-600 | 3,28:1 sobre a superfície (mínimo 3:1 para limite de campo) |
| `--color-text` | fog-50 | 16,37:1 |
| `--color-text-muted` | fog-400 | 5,56:1 (5,03:1 sobre o trilho) |
| `--color-accent` | ice-300 | 13,14:1 |
| `--color-accent-hover` | ice-100 | — |
| `--color-on-accent` | ink-950 | 13,14:1 sobre o acento |
| `--color-positive` | steel-300 | 9,03:1 |
| `--color-negative` | coral-400 | 7,39:1 |
| `--color-chart-invested` | steel-500 | 3,22:1 sobre o trilho |
| `--color-chart-yield` | steel-300 | — |
| `--color-chart-tax` | coral-400 | — |
| `--color-danger-bg` | coral-950 | — |
| `--color-danger-border` | coral-800 | — |
| `--color-focus` | ice-300 | 13,14:1 |

### 4.3 Regras

- **Acento só para:** botão principal, link, aba ativa, foco, filtro selecionado, marcador "hoje" e o "você está aqui" da
  régua de IR, e o interruptor ligado (W9). Número grande é branco, não azul.
- **Ganho** usa `--color-positive` com o sinal "+". **Imposto e IOF** usam `--color-negative` com o sinal "−". A cor
  nunca é a única pista: o sinal e o rótulo sempre vêm junto.
- **"Sair"** (variante `danger` do `rf-button`, W9): texto e ícone em `--color-negative`, borda em `--color-danger-border`. Com o mouse em cima, no
  foco do teclado e pressionado, o fundo fica coral e o texto em `--color-on-accent` (7,39:1).
- Verde e vermelho não entram. Ganho não é "sucesso" e imposto não é "erro".
- Gráfico: o que você colocou em `--color-chart-invested`, o rendimento em `--color-chart-yield`, imposto em
  `--color-chart-tax`. Segmentos vizinhos têm 2 px de separação e legenda com valor.
- Nenhuma cor solta no SCSS: o Stylelint bloqueia (critério da W2).

## 5. Tipografia

| Papel | Fonte | Peso | Uso |
|---|---|---|---|
| Títulos | Space Grotesk | 500 e 600 | h1 a h3, nome da marca |
| Texto | Inter | 400, 500 e 600 | todo o resto |
| Números | JetBrains Mono | 400 e 500 | dinheiro, percentual, data em tabela |

As três fontes são servidas pelo próprio app (`@fontsource` ou woff2 em `public/fonts`), só com o subconjunto latino e
`font-display: swap`. Nada de Google Fonts por CDN: evita requisição a terceiros e texto piscando nos testes visuais.

**Fonte reserva** (28/12/2026). Até a fonte do app chegar, o texto é desenhado com uma fonte da máquina ajustada à medida dela, e por isso a
chegada não muda a quebra de linha nem empurra a página:

- Cada `--font-family-*` lista a fonte do app, as reservas e só então a do sistema. As reservas são `@font-face` com `local()`, sem requisição:
  Arial ou Liberation Sans e depois Roboto, para títulos e texto; Consolas e depois Courier New, Liberation Mono ou Droid Sans Mono, para números.
- `size-adjust` iguala a largura média, e os três `*-override`, a linha de base. Há um ajuste por família, fonte local e peso.
- `src/styles/tokens/_font-fallbacks.scss` é gerado: não edite. Um teste em `test:scripts` falha se ele não bater com as fontes instaladas.
- No Firefox, quem pede a carga das reservas é `core/fonts/reserve-fonts.ts`: ele não a começa sozinho enquanto a fonte do app está chegando.

Para recalcular quando uma fonte do app mudar de versão, rode `node scripts/font-fallbacks.mjs --medir` (precisa do Chromium do Playwright). Família ou
peso novo entra antes na lista `FAMILIES` do script. Para trocar ou acrescentar uma fonte local, mude `LOCALS` e passe a pasta com todos os `.ttf`:
`--medir <pasta>`. Depois, `npm run build` e `npx playwright test --project=chromium troca-de-fontes`. Limites, suporte por navegador
e a origem dos arquivos: `SPEC-CORRECAO-PULO-DAS-FONTES.md`.

| Token | Tamanho | Altura de linha | Uso |
|---|---|---|---|
| `--font-size-display` | 64px (40px no celular) | 1 | número dominante da Início |
| `--font-size-hero` | 44px | 1,1 | número do Detalhe, título da Apresentação |
| `--font-size-h1` | 34px | 1,15 | título de tela |
| `--font-size-h2` | 20px | 1,3 | título de seção |
| `--font-size-body` | 15px | 1,6 | texto |
| `--font-size-small` | 13px | 1,5 | legenda, dica, rótulo de tabela |
| `--font-size-micro` | 11px | 1,4 | só rótulo de navegação no celular |

Os tamanhos da tabela são em px de referência, com a base de 16px do navegador. Os tokens `--font-size-*` são em `rem`
(display 4rem, hero 2,75rem, h1 2,125rem, h2 1,25rem, body 0,9375rem, small 0,8125rem, micro 0,6875rem), para o tamanho de
fonte que a pessoa escolheu no navegador valer (WCAG 1.4.4). Com a fonte padrão nada muda na tela. Espaço, raio, borda e
`--touch-min` continuam em px. Em fonte aumentada o número dominante usa `min()` com uma fração da largura da tela
(`--font-size-display-fit` e `--font-size-hero-fit`), o título e o número quebram em vez de criar rolagem horizontal, e a
barra inferior do celular aceita o rótulo em até três linhas. Decidido em 30/11/2026 (R1, pendência herdada da W2). O título de
tela (`<h1>`) usa o mesmo recurso, `--font-size-h1-fit` (`min(h1, 11vw)`): com a fonte em 200% ele encolhe para a palavra mais longa
caber inteira em 360 px, em vez de quebrar no meio dela; com a fonte padrão segue em 34px (QA-W4-07).

Regras:

- Números sempre com `font-variant-numeric: tabular-nums` e alinhados à direita em tabela.
- Nos números de 32px ou mais, os centavos ficam com metade do tamanho e em `--color-text-muted`. O valor continua
  inteiro para o leitor de tela.
- Datas no formato `dd/mm/aaaa`, sem `new Date()` (D-07). Mês por extenso só em frase ("outubro de 2026").
- Os pipes de formatação ficam em `shared/format`: `rfCurrency` (dinheiro), `rfPercent` (percentual, `fixed` ou
  `compact`), `rfDateOnly` (`aaaa-mm-dd` em `dd/mm/aaaa`, por texto), `rfMonth` (o mês de uma data, só por texto: "dez",
  "dez/2025", "dezembro de 2025" ou "2025", conforme a forma) e `rfInteger` (contagem inteira em pt-BR, com ponto nos
  milhares: `1135` vira `1.135`; não é valor financeiro).
- Letras maiúsculas só no rótulo da página "Sobre o projeto", com o espaçamento `--tracking-label` (0,12em, criado em
  15/12/2026).

## 6. Espaço, forma e grade

| Token | Valor |
|---|---|
| `--space-1` a `--space-10` | 4, 8, 12, 16, 20, 24, 28, 32, 40, 56px |
| `--radius-control` | 8px (botão, campo) |
| `--radius-card` | 14px |
| `--radius-pill` | 20px (filtro) |
| `--border-width` | 1px |
| `--content-max` | 1120px, com 32px de margem lateral |
| `--dialog-max-width` | 34rem |
| `--dialog-max-height` | altura da tela menos `--space-4` em cima e embaixo; acima disso o diálogo rola por dentro (QA-W4-04) |
| `--field-control-min` | 8 caracteres do próprio controle; abaixo disso, prefixo, controle e sufixo do `rf-field` quebram em linhas (QA-W4-01) |
| `--touch-min` | 44px |
| `--account-initial-size` | 1,75rem (o círculo da inicial em "Conta", W9) |
| `--account-icon-size` | 1rem (a seta de "Conta" e o ícone de "Sair", W9) |

- Breakpoints: até 640px é celular (navegação embaixo, número dominante em 40px); acima disso, desktop com abas no topo.
  A tabela de dados (`rf-table`) não segue esse limite: ela vira cards quando o `rf-table` tem 44rem ou menos de largura
  (container query, que acompanha a fonte do navegador). Com a fonte padrão isso vale em janelas de até ~780px (celular e
  tablet em retrato); com a fonte em 200%, sempre, no Detalhe (QA-W3-04). Os sete dígitos de um depósito são só a
  justificativa do valor de 44rem (a coluna do valor precisa caber), não uma condição.
- Marca, abas e o botão "Conta" não cabem juntos numa linha até 51em (816px com a fonte padrão; mixin
  `header-two-lines`; era 49em na W8, antes da inicial e da seta): a marca e "Conta" ficam em cima, e as abas descem. O limite é em `em`, para acompanhar a fonte
  do navegador. No celular, as abas continuam embaixo da tela.
- Os dois valores da Apresentação ("No extrato" e "Você recebe") ficam lado a lado só acima de 40em (mixin
  `mobile-by-font` em `src/styles/_breakpoints.scss`, de 17/12/2026). Numa `@media` o `em` é o tamanho de fonte do
  navegador: com a fonte padrão o limite é o mesmo de 640px, e com 200% sobe para 1280px, porque o número
  (`R$ 16.320,45`, com espaço sem quebra) não quebra no meio e não cabe em duas colunas com o texto maior.
- Sem sombra. A profundidade vem da superfície (`--color-surface`) e da borda.

## 7. Linguagem

Tom: direto, calmo, sem jargão, sem exclamação. A interface fala com "você".

### 7.1 Glossário (da API para a tela)

| API ou mercado | Na tela |
|---|---|
| Título, ativo (`asset`) | investimento |
| Nome do título (`name`) | como você quer chamar este investimento |
| Aporte, posição (`position`) | depósito |
| Valor líquido (`netAmount`) | se você resgatar hoje, recebe |
| Valor bruto (`grossAmount`) | antes do imposto |
| Rendimento (`grossYield`) | rendeu |
| Ganho líquido (`netYield`, `totalNetYield`) | ficou para você, já sem o imposto |
| IR (`taxAmount`) | Imposto de Renda, sempre por extenso |
| Data de referência | hoje, ou a data escolhida |
| Vencimento (`maturityDate`) | vence em |
| Indexador | como ele rende |
| Pós-fixado em CDI | uma porcentagem do CDI |
| IPCA+ | inflação mais uma taxa |
| Prefixado | taxa fixa ao ano |
| Isento (RN-04) | sem Imposto de Renda |
| Próxima faixa (`nextTaxRate`, `nextTaxRateDate`, RN-16) | o imposto cai para 17,5% em 08/04/2026 |
| Fim do IOF (`iofFreeDate`, RN-17) | o IOF deixa de ser cobrado em 11/04/2025 |
| Totais por título (`byAsset`, RN-18) | sem termo próprio: alimenta a lista de investimentos da Início |
| Projeção no vencimento (RN-12) | se esperar até o vencimento, recebe cerca de |
| Variação acumulada (RN-13) | o CDI rendeu / a inflação foi de |
| Login, autenticação (W8) | entrar |
| Logout (W8) | sair |
| Registro, cadastro de usuário (W8) | criar conta |
| Usuário (W8) | conta, ou o próprio e-mail |
| Sessão expirada (W8) | sua sessão terminou |
| Token, cookie, renovação (W8) | sem termo: nunca aparecem |

### 7.2 Mensagens

- Erro diz o que aconteceu e o que fazer, sem código e sem "erro:". Exemplo da RN-05: "A data do depósito (15/07/2025)
  é anterior à emissão do Carro novo (20/08/2025). Confira a data no extrato e tente de novo."
- Erro de rede: "Não conseguimos carregar seus investimentos. Seus dados continuam salvos." (D-06).
- Botão é verbo: "Cadastrar investimento", "Registrar depósito", "Tentar de novo".
- Estado vazio convida, não se desculpa: "Comece pelo seu primeiro investimento".

## 8. Estados obrigatórios

Toda tela que lê dados tem os quatro primeiros; os outros aparecem quando a API manda.

| Estado | Como aparece |
|---|---|
| Carregando | esqueleto no formato da tela, com brilho lento; nada pula de lugar quando os dados chegam. O Detalhe aberto de uma lista já mostra o nome, o tipo, a taxa e o vencimento que ela carregou; no celular, a linha de dados tem duas linhas, carregando e pronta (28/12/2026). Limites aceitos em `SPEC-ACERTOS-FRONT.md`, item 3 |
| Vazio | ícone da marca, uma frase, um botão |
| Erro | aviso com `role="alert"`, mensagem da seção 7.2 e "Tentar de novo" |
| Erro de formulário | campo com borda coral, `aria-invalid` e a mensagem logo abaixo; aviso no topo quando o erro da API não aponta um campo da tela (W7) |
| Estimado (`isEstimated`) | "cerca de" antes do valor e aviso: "A inflação mais recente ainda não saiu. Usamos a última publicada para estimar Aposentadoria." Com dois ou mais investimentos, os nomes ligados por `Intl.ListFormat` em pt-BR. Sem mês no aviso (decisão 4 da spec da W3) |
| Projetado (`isProjected`) | "cerca de" e aviso na Início e no "hoje" do Detalhe: "Para dd/mm/aaaa, supomos que o CDI e a inflação mais recentes se mantêm até lá. É uma estimativa, não uma garantia." No cartão do vencimento: "Supomos que o CDI e a inflação mais recentes se mantêm até o vencimento. É uma estimativa, não uma garantia." |
| IOF nos primeiros 30 dias | linha do IOF visível e dica com a data de `iofFreeDate`. Só aparece quando o campo vem preenchido; sem dica para LCI, cuja carência passa dos 30 dias |
| Próxima faixa de IR | "o imposto cai para X% em dd/mm/aaaa" só quando `nextTaxRate` vem preenchido. Nulo não tem texto: pode ser isento, já em 15%, faixa depois do vencimento ou título vencido, e a tela não tenta adivinhar qual |
| Envio em andamento | o botão de envio fica em `loading` (`aria-disabled`, rótulo mantido e "Carregando" para o leitor de tela). Um segundo envio, por clique ou por Enter, não sai. Os campos continuam editáveis e nada do que foi digitado se perde em nenhum erro |
| Erro de escrita no formulário | aviso de erro no topo, com `role="alert"` e o foco nele, com o texto de `write-error-message.ts`. Quando a API aponta campos da tela (`fields`, W7), a mensagem dela vai para cada um deles, com o foco no primeiro, e não há aviso no topo |
| Conflito (409) | "Outra alteração neste investimento chegou ao mesmo tempo. O que você digitou continua aqui: tente de novo." Na exclusão: "Outra alteração neste investimento chegou ao mesmo tempo. Ele não foi excluído: tente de novo." |
| Limite de escritas (429) | "Muitas alterações em pouco tempo. Aguarde alguns instantes e tente de novo. O que você digitou continua aqui." Na exclusão: "Muitas alterações em pouco tempo. Aguarde alguns instantes e tente excluir de novo." Sem contagem de segundos |
| Investimento não existe mais (404) | "Este investimento não existe mais. Ele pode ter sido excluído em outra aba." Na edição, o aviso traz o link "Ver Meus investimentos" |
| Sem resposta numa escrita | texto da operação, que não diz que está salvo nem que não está, porque a escrita pode ter acontecido. Cadastrar: "Não tivemos resposta ao salvar o investimento. Confira em Meus investimentos se ele já aparece antes de tentar de novo." Editar: "Não tivemos resposta ao salvar as alterações. Confira o investimento antes de tentar de novo." Excluir: "Não tivemos resposta ao excluir. Confira em Meus investimentos se ele ainda aparece." Registrar depósito: "Não tivemos resposta ao registrar o depósito. Confira em Depósitos se ele já aparece antes de tentar de novo." |
| Falha parcial no cadastro, depósito recusado | cadastrar investimento e o primeiro depósito são duas chamadas. Se a segunda for recusada (400, 404, 409, 429 ou 500), o investimento fica salvo, o formulário sai da tela (para não duplicar o investimento; a URL troca, sem navegar, para a do Detalhe do investimento salvo, e F5 ou Voltar não trazem o cadastro vazio de volta, QA-W4-03, 10/12/2026; no 404 a URL vira `/investimentos`) e o `<h1>` vira "Investimento salvo", com o foco. O aviso diz: "O investimento foi salvo, mas o depósito não. <motivo> Registre o depósito de novo.", com a causa antes da instrução (a mensagem da API no 400; nos outros, textos próprios sem a frase "O que você digitou continua aqui": 409 "Outra alteração neste investimento chegou ao mesmo tempo.", 429 "Muitas alterações em pouco tempo. Aguarde alguns instantes." e, nos demais, a mensagem genérica). Ação principal "Registrar o depósito", para a tela de depósito já preenchida (investimento, valor e data), e o link "Ver o investimento". No 400 sem campo (a carteira cheia, por exemplo), nada do que a pessoa digitou resolve: o aviso é só "O investimento foi salvo, mas o depósito não. <motivo>", e a única ação é "Ver o investimento" (23/12/2026, L-08). No 404 o investimento foi excluído em outra aba: o aviso é só "O investimento foi salvo, mas foi excluído antes do registro do depósito." e a ação é o link "Meus investimentos" (nada de "Registrar o depósito" nem "Ver o investimento", que levariam a um investimento que não existe) |
| Falha parcial no cadastro, sem resposta no depósito | mesmo `<h1>` "Investimento salvo". O aviso diz: "O investimento foi salvo. Não tivemos resposta sobre o depósito: confira no investimento se ele já aparece antes de registrar de novo." A ação principal é "Ver o investimento"; "Registrar o depósito" (já preenchido) fica como link secundário, para ninguém duplicar o depósito sem querer |
| Confirmação de escrita | aviso de informação (`rf-notice`, `announce`) no alto da tela de destino, que some ao recarregar. "Investimento cadastrado." (sem depósito), "Investimento cadastrado com o primeiro depósito.", "Alterações salvas.", "Depósito registrado." e, depois de excluir, na lista, "O investimento <nome> foi excluído." |
| Gravou, mas a tela seguinte não abriu (27/12/2026) | a API confirmou, e nem a carga por inteiro do endereço seguinte funcionou. No lugar do formulário, `<h1>` com o que foi feito, com o foco, e aviso de informação (`rf-notice`, `announce`), sem `role="alert"`, porque a escrita deu certo. A única ação é o link do destino, com aparência de botão principal, que carrega a página inteira. Depósito: "Depósito registrado", "O depósito foi registrado, mas não conseguimos abrir a próxima tela." e "Abrir o investimento". Cadastro, com ou sem depósito, e edição: "Investimento salvo", "O investimento foi salvo, mas não conseguimos abrir a próxima tela." e "Abrir o investimento". Exclusão: "Investimento excluído", "O investimento foi excluído, mas não conseguimos abrir a próxima tela." e "Abrir Meus investimentos". Enquanto o app tenta, o botão de envio continua em `loading`. O título da aba é o do `<h1>`. No documento novo, o mesmo aviso ocupa o lugar de "Não deu para abrir agora", só depois de a sessão ser conferida: até lá vale "Conferindo a sessão" |
| Confirmação da exclusão | diálogo de confirmação (`rf-confirm-dialog`, seção 10.2): "Excluir <nome>?", "O investimento sai da sua lista. Não dá para desfazer. Só é possível excluir um investimento sem depósitos.", com "Excluir investimento" e "Cancelar". Se a API recusar, o aviso de erro fica logo abaixo do botão "Excluir investimento" e o investimento continua existindo |
| Tesouro antes do vencimento | asterisco no "recebe hoje" (no bloco visual, `aria-hidden`; para o leitor de tela, " (veja a nota)") e a nota logo depois: "* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor." Na Início, a nota aparece uma vez, depois da lista. No gráfico de projeção do Detalhe a regra é a mesma: com o Tesouro **já vencido** na data usada nenhuma linha leva o asterisco e a nota não aparece (decisão do Matheus, 21/12/2026, QA-W5-B02) |
| Vazio de um indicador (CDI ou inflação, `/monthly` sem meses no período) | ícone da marca, uma frase e, quando o período não é "12 meses", o botão "Ver os últimos 12 meses". CDI: "Não há CDI publicado neste período. O CDI só existe em dias úteis e sai no dia útil seguinte." Inflação: "A inflação deste período ainda não saiu. O IBGE divulga a de cada mês no mês seguinte." No lugar do gráfico, só "Sem barras para este período.", sem gráfico, tabela nem botão. O outro indicador segue com os dados, porque cada um tem estado próprio |
| Erro de leitura de um indicador (CDI ou inflação) | `rf-notice` de erro no cartão. Com 400 (repetir não resolve), a mensagem da API e as ações "Escolher outras datas" e "Ver os últimos 12 meses". Com 500, a mensagem genérica e "Tentar de novo", que repete as duas leituras do indicador |
| Sem resposta na tela de CDI e inflação | por indicador: "Não conseguimos carregar o CDI agora. Tente de novo em alguns instantes." ou "Não conseguimos carregar a inflação agora. Tente de novo em alguns instantes.", com "Tentar de novo". Se os dois falharem, um aviso só no alto dos cartões: "Não conseguimos carregar o CDI e a inflação agora. Tente de novo em alguns instantes.", com "Tentar de novo" para as quatro leituras. Não fala em "seus dados" nem em conexão |
| Erro do gráfico | nas barras mensais, quando a leitura responde **400** (o período é que não vale, não houve falha), só "Sem barras para este período.", o mesmo texto do vazio, sem botão; na falha de rede e no 5xx, só "Não conseguimos carregar o gráfico." (alterado em 17/12/2026, decisão do Matheus na etapa 4). Nos dois casos sem `role="alert"` e sem botão. No gráfico de projeção do Detalhe, "Não conseguimos carregar o gráfico." com "Tentar de novo"; recusado pelo limite de leituras (429), "Muitas consultas em pouco tempo. Espere um minuto e tente de novo.", com o mesmo botão (23/12/2026). Os cartões e a tabela de depósitos não mudam |
| Erro do cartão "No vencimento" (W7) | texto próprio, nunca a mensagem da API, que pede para escolher uma data onde não há campo de data. Vencimento fora do período que a API calcula (400 com `referenceDate` em `fields`): aviso de informação, sem `role="alert"` e sem botão, porque repetir nunca resolve: "Este investimento vence depois do período que conseguimos calcular." Qualquer outro erro: aviso de erro com "Não conseguimos calcular o valor no vencimento." e "Tentar de novo". O resto do Detalhe não muda, e o gráfico de projeção não aparece |
| Conferindo a sessão (W8) | nada por 300 ms; depois, esqueleto neutro e "Só um momento…" (`role="status"`). A tela de entrada nunca aparece antes da resposta. Vale também sem sessão, ou depois de sair, até a tela de entrada chegar (QA-W8-05) |
| Login fora do ar ao abrir (W8) | no lugar do conteúdo, também em Entrar e Criar conta: `<h1>` "Não deu para abrir agora" e o aviso de erro "Não conseguimos conferir a sua entrada agora. Se você já tem conta, seus dados continuam salvos.", com "Tentar de novo". O endereço não muda |
| Acesso não confirmado durante o uso (W8) | o erro de sempre da tela, com a mensagem da API no 503 ou "Não conseguimos confirmar o seu acesso agora. Espere um pouco e tente de novo." Numa escrita: "Não conseguimos confirmar o seu acesso agora. Nada foi salvo: espere um pouco e tente de novo." Na exclusão: "…O investimento não foi excluído: espere um pouco e tente de novo." Como causa da falha parcial: "Não conseguimos confirmar o seu acesso agora. Espere um pouco." A tela e o que foi digitado ficam |
| Envio demorado em Entrar e Criar conta (W8) | depois de 15 s, abaixo do botão: "Está demorando mais que o normal. Continue nesta tela." |
| E-mail ou senha errados (W8) | aviso de erro no topo, com o foco, e a mensagem do serviço. Nenhum campo marcado, nada apagado |
| E-mail já cadastrado (W8) | a mensagem do serviço no campo do e-mail, com o link "Entrar com este e-mail" |
| Cadastro fechado, ou muitas tentativas ao entrar (W8) | aviso de erro no topo, com a mensagem do serviço. O formulário continua |
| Muitas tentativas de criar conta (W8) | "Muitas tentativas em pouco tempo. Sua conta não foi criada. Espere um minuto e tente de novo." |
| Sem resposta ao entrar (W8) | "Não conseguimos entrar agora. Espere um pouco e tente de novo." |
| Sem resposta ao criar conta (W8) | "Não tivemos resposta. A conta pode ter sido criada: tente entrar com este e-mail e esta senha antes de criar de novo.", com o link "Entrar". Se o pedido nem saiu: "Não conseguimos criar a sua conta agora. Nada foi enviado: tente de novo." |
| Sessão terminou (W8) | aviso de informação em Entrar: "Sua sessão terminou. Entre de novo para continuar." Só se a aba esteve dentro. Com formulário interrompido, soma "O que você preencheu em <tela> ainda não foi salvo. Entre com a mesma conta em até 30 minutos, sem recarregar a página, para continuar de onde parou."; com um envio sem resposta, "Não sabemos se o que você enviou em <tela> foi salvo. Entre com a mesma conta para conferir."; vencido o prazo, "O que você tinha preenchido em <tela> foi descartado depois de 30 minutos." |
| Sessão terminou no cadastro, com o investimento já salvo (W8, 26/12/2026) | aviso de informação em Entrar. Se o investimento do cadastro já foi salvo, o aviso inteiro é "Sua sessão terminou. O investimento foi salvo, mas o depósito não. Entre para registrá-lo." ou, com o depósito sem resposta, "Sua sessão terminou. O investimento foi salvo. Entre para conferir o depósito." Vencido o prazo, o aviso inteiro vira "O investimento foi salvo, mas o depósito não. Entre para registrá-lo de novo." ou, com o depósito sem resposta, "O investimento foi salvo. Entre e confira em Depósitos antes de registrar de novo." Numa saída, nesta aba ou em outra, "Você saiu da sua conta. O investimento foi salvo, mas o depósito não." ou, com o depósito sem resposta, "Você saiu da sua conta. O investimento foi salvo. Confira em Depósitos antes de registrar de novo." Se o descarte veio de uma sessão perdida, e não de uma saída, começa por "Sua sessão terminou." e segue igual. |
| Formulário descartado com envio sem resposta (W8) | no lugar do texto de descarte: "Não sabemos se o que você enviou em Registrar depósito foi salvo. Confira em Depósitos antes de registrar de novo." No cadastro, "em Meus investimentos antes de cadastrar de novo"; na edição, "Confira o investimento antes de salvar de novo" |
| Formulário recuperado (W8) | aviso de informação no alto do formulário: "Recuperamos o que você tinha preenchido. Confira e salve." Com um envio sem resposta: "Recuperamos o que você tinha preenchido. O envio anterior ficou sem resposta: confira em Meus investimentos se ele já aparece antes de salvar de novo." (ou em Depósitos, ou o próprio investimento, na edição). Com envio sem resposta, o aviso traz um link que abre em outra aba, e o texto dele diz isso: "Abrir Meus investimentos em outra aba", "Abrir Depósitos em outra aba" ou "Abrir o investimento em outra aba" (26/12/2026). Se o investimento já tinha sido salvo, a tela é a do depósito: "O investimento foi salvo. Falta registrar o depósito." O aviso, com o link, sai quando um envio sai de verdade; uma tentativa barrada pela validação o mantém. |
| Saiu (W8) | aviso de informação em Entrar: "Você saiu da sua conta." Com formulário descartado por uma saída em outra aba, soma "O que você tinha preenchido em <tela> foi descartado." |
| Entrou em outra aba (W8) | em Entrar, com algo digitado: "Você já entrou em outra aba." e o botão "Continuar". Sem nada digitado, a tela segue sozinha |
| A conta mudou em outra aba (W8) | na Início, aviso de informação: "Você entrou com outra conta em outra aba. Esta aba agora mostra a conta <e-mail>." Com formulário preenchido nesta aba, soma "O que você tinha preenchido em <tela>, na outra conta, foi descartado." ou, com envio sem resposta, "Não sabemos se o que você enviou em <tela>, na outra conta, foi salvo." |
| Endereço sem contexto seguro (W8) | "Por segurança, só dá para entrar abrindo o Rende por localhost ou por um endereço que comece com https://.", com o formulário desligado |
| Saída não confirmada (W8) | no painel "Conta", que fica aberto, com `role="alert"` e o foco. 429: "Muitas tentativas em pouco tempo. Você continua na sua conta: espere um minuto e tente sair de novo." Outros: "Não conseguimos confirmar a saída. Considere que a sua conta continua aberta neste navegador e tente de novo." |
| Valores escondidos (W9) | cada valor em reais da carteira vira quatro pontos, sempre quatro ("••••"), e o leitor de tela ouve "valor escondido". O sinal, "cerca de", o asterisco e os percentuais ficam. Quem não tem valor continua com o traço. Antes do primeiro valor da tela, em texto pequeno e apagado: "Valores escondidos. Para mostrar, abra Conta e desligue Esconder valores." A linha só aparece com algum valor escondido na tela, e o esqueleto guarda o lugar dela |
| Escolha não guardada (W9) | no painel "Conta", abaixo do interruptor, em texto apagado e anunciado: "Este navegador não guardou a escolha. Ela vale só nesta aba, até recarregar." Quando os valores foram mostrados em outra aba: "Você mostrou os valores em outra aba. Aqui eles continuam escondidos até recarregar." |

## 9. Movimento

| Token | Valor |
|---|---|
| `--duration-fast` | 150ms (pressionar) |
| `--duration-base` | 350ms (aba, cor) |
| `--duration-enter` | 600ms (entrada de seção) |
| `--duration-data` | 900ms (barras, linha do gráfico) |
| `--ease-out` | `cubic-bezier(.2, .8, .2, 1)` |
| `--motion-open-scale` | 0,96 (de onde um painel cresce ao abrir, W9) |

Catálogo, todo em CSS, sem biblioteca de animação:

- **Troca de tela:** View Transitions do Router (`withViewTransitions()`), com o fade padrão. Não misturar com
  `@angular/animations` na mesma troca.
- **Entrada de seção:** sobe 12px e aparece, com atraso de 60 a 120ms entre seções.
- **Apresentação:** seções aparecem conforme a rolagem com `animation-timeline: view()`, dentro de `@supports`. A
  entrada termina em 60% da rolagem; na Apresentação, a 6rem depois de a seção começar a entrar
  (`animation-range: entry 0% entry 6rem`, pelo parâmetro `$range-end` do mixin `scroll-reveal`, de 17/12/2026, na
  Apresentação, antes 40%): uma distância fixa, porque no celular a seção é alta e uma fração dela deixava o texto
  translúcido (0,6 a 0,9) enquanto se lê. Com o topo da seção a 85% da altura da tela a opacidade já é 1. O mixin usa
  `view(block 0)` em todos os usos (de 17/12/2026): o `scroll-padding-bottom` de `_base.scss`, que reserva a barra de
  abas no celular, atrasava a entrada no layout público, onde essa barra não existe.
- **Dados:** barras crescem a partir da base; a linha do gráfico se desenha, e a da projeção do Detalhe se desenha da
  esquerda para a direita (keyframe `rf-reveal-x` e mixin `reveal-x` em `src/styles/_motion.scss`, de 15/12/2026, na
  duração de dados); o número dominante sobe de zero até o valor da API. O número que sobe fica com
  `aria-hidden="true"`, e ao lado vai o valor final em texto só para leitor de tela, para ninguém ouvir a contagem. Com os valores
  escondidos ele não sobe, e ao mostrar de novo aparece já no valor final (W9).
- **Painel "Conta"** (W9): cresce de 96% a 100% a partir do canto superior direito, aparecendo junto (keyframe `rf-open` e mixin `open` em
  `src/styles/_motion.scss`), em `--duration-fast`, e fecha na hora. A seta gira meia volta. O botão deslizante do interruptor anda em
  `--duration-fast`.
- **Hover:** todo `:hover` fica dentro de `@media (hover: hover)` (28/12/2026, QA-W2-05). Na tela de toque o navegador guarda o hover depois de o dedo
  sair, e o estado ficava preso. A regra `rende/hover-in-media` do Stylelint reprova um `:hover` fora dela. Foco e contraste forçado não
  dependem do hover.
- **Botão de ação:** afunda 3% ao pressionar e solta um pulso do centro ao soltar (branco no primário, gelo no
  secundário). Só em botões de ação; aba e link não têm onda.
- **Esqueleto:** brilho lento de 1,4s.

`prefers-reduced-motion: reduce` desliga tudo isso, inclusive o número que sobe (aparece já no valor final). Os testes
de ponta a ponta e visuais rodam com esse modo ligado (seção 12), então nenhuma captura pega uma animação no meio.

## 10. Componentes

### 10.1 Os 8 da W2

| Componente | Variações e estados | Base de comportamento |
|---|---|---|
| `rf-button` | primário, secundário, link e, desde a W9, `danger` ("Sair"); normal, foco, pressionado, carregando | `<button>` ou `<a>` nativo |
| `rf-field` | texto, número com prefixo R$ ou sufixo %, data nativa, select; dica, erro | Signal Forms (D-08), `<select>` nativo. O campo de dinheiro aceita "1.234,56" e "1234,56", e manda à API uma string decimal com ponto ("1234.56"), sem passar por `number` |
| `rf-choice` | grupo de opções em cartão (tipo, indexador) e filtro em pílula | rádio nativo e `aria-pressed` |
| `rf-amount` | número dominante com centavos menores, rótulo, linha de apoio, "cerca de", escondido (W9) | pipes de formatação da W1 |
| `rf-composition-bar` | colocou, rendeu, imposto e IOF, com legenda; escondida (W9) | SVG próprio; largura pela regra de geometria do princípio 3 |
| `rf-notice` | informação (gelo), erro (coral) | `role="alert"` no erro, CDK `LiveAnnouncer` |
| `rf-skeleton` | linha, bloco, cartão | `aria-busy` no contêiner |
| `rf-nav` | abas no topo (desktop) e barra inferior (celular) | `<nav>` com `aria-current` |

### 10.2 Depois, sob demanda (limite de uns 15, D-10)

Feitos na W3:

- `rf-table`: tabela de dados que vira cards quando o `rf-table` tem 44rem ou menos de largura (container query): com a
  fonte padrão, em janelas de até ~780px (celular e tablet em retrato); com a fonte em 200%, sempre no Detalhe. Sete
  dígitos é só a justificativa do valor de 44rem, não condição. Cada `<td>` leva `data-label` com o nome da coluna, e
  o cartão tem `role="table"`, `row`, `columnheader` e `cell` explícitos (o `display` muda a semântica no Chromium e no
  WebKit); os papéis acompanham o layout que o CSS escolheu.
- `rf-tax-ruler`: a régua da tabela regressiva de IR, com as quatro faixas da RN-03 no texto ("até 180 dias", "de 181 a
  360 dias", "de 361 a 720 dias", "depois de 720 dias") e "você está aqui" na faixa da alíquota do depósito. Em cores
  forçadas (`forced-colors`) as faixas passadas são cheias em `CanvasText`, a atual é cheia em `Highlight` e ganha um
  contorno afastado da barra (diferença de forma, que não depende da cor do sistema: no tema claro `Highlight` e
  `CanvasText` quase se confundem), e a futura tem só o contorno tracejado.
- `rf-reference-date`: o seletor de data da Início e do Detalhe.

Feitos na W4:

- `rf-checkbox` (13º componente): `<input type="checkbox">` nativo com rótulo clicável, área de toque de `--touch-min`,
  foco visível do §12, marca em `--color-accent` e borda em `--color-border-field`. Liga-se ao `form()` dos Signal Forms.
  Usado no "Registrar também o primeiro depósito".
- `rf-confirm-dialog` (12º componente), aberto pelo serviço `RfConfirm` sobre o `Dialog` do CDK. Tem
  `role="alertdialog"`, `aria-modal`, título e mensagem ligados por `aria-labelledby` e `aria-describedby`. O foco inicial
  vai ao botão de cancelar (a ação é destrutiva), fica preso no diálogo, e Esc e clique fora cancelam. Ao fechar, o foco
  volta a quem abriu. Superfície `--color-surface`, borda `--color-border-strong`, raio `--radius-card`, largura máxima
  `--dialog-max-width`, altura máxima `--dialog-max-height` com rolagem própria, sem sombra. O fundo atrás usa `--color-backdrop` (tabela 4.2), decorativo. Com movimento
  reduzido, sem animação de entrada.
- `rf-choice` em cartões ganha `error` (mensagem abaixo da legenda, `aria-invalid`, borda coral do §8) e o método
  `focus()`, e se liga ao `form()`. `rf-notice` ganha `focusable`, para o foco ir ao aviso depois de um envio recusado.

Feitos na W5:

- `rf-choice` em pílula de escolha única (`mode="pills"` com `selection="single"`): rádios nativos com aparência de
  pílula, num `<fieldset>` com `<legend>`, com o valor em `value` como nos cartões. Ligada: borda de acento e ícone de
  marcado. Clicar na ligada não a desliga, as setas movem a escolha, e com um valor fora das opções nenhuma fica ligada.
  Foco visível do §12 na pílula. Usada nos atalhos de período de CDI e inflação. O filtro de ligar e desligar
  (`selection="multiple"`, o padrão) continua como na W4. Desde 15/12/2026, o hover da pílula fica em
  `@media (hover: hover)`, para o toque não deixar o estado preso. Desde 17/12/2026 os cartões do `rf-choice`
  (`mode="cards"`) também: o hover do `rf-choice` fica resolvido por inteiro no QA-W2-05. O resto veio na W9 e em
  28/12/2026 (regra na seção 9).
- `rf-monthly-bars` (14º componente): o gráfico mensal do CDI e da inflação, SVG próprio com os rótulos em texto que
  cresce com a fonte. Leiaute pela largura medida e pelo rótulo mais largo: colunas com valor, barras horizontais (até
  24 meses), barras horizontais empilhadas ou colunas sem rótulo de valor (até 120). Positivo em `--color-chart-yield`, deflação em `--color-chart-tax`
  com o sinal, mês contado só em parte com contorno tracejado e sem preenchimento. `aria-label` curto, sem valores, e
  "Ver em tabela" (`<details>` com `rf-table`) logo abaixo. Nas colunas a barra não passa de `--chart-bar-max` (3rem, de
  17/12/2026): com poucos meses, no limite um só, o gráfico estreita e fica centralizado, com o ano centralizado sob a
  barra, em vez de virar uma barra do tamanho da tela. A legenda acompanha o leiaute: nas colunas "Meses em que os
  preços caíram ficam abaixo da linha, em coral."; nas barras horizontais, "à esquerda da linha" (de 17/12/2026).
  O **empilhado** (QA-W5-B08, 21/12/2026) é o quarto leiaute: quando a barra ao lado do mês e do valor ficaria com menos de
  2 vezes a largura do valor mais largo (`MIN_ROW_BAR_IN_VALUES`, em múltiplos do valor para crescer com a fonte, como no
  celular com a fonte em 200%), cada mês ocupa duas linhas, o mês e o valor na de cima e a barra, na largura toda, na de
  baixo. A barra fica a `--space-1` do rótulo do seu mês e a cerca de `--space-3` do mês seguinte, para não parecer do
  mês de baixo. A legenda segue a das barras horizontais ("à esquerda da linha"). O CDI e a inflação, lado a lado na
  mesma tela, podem ficar em leiautes diferentes na mesma largura, porque o valor da inflação tem sinal (-0,32%) e é mais
  largo: diferença aceita, pelo motivo do valor com sinal.

Previstos para a W8 (nenhum componente novo, continuam 14):

- `rf-field` ganha um espaço no fim do campo para um botão de texto (`rfFieldAction`), usado no "Mostrar senha". O botão fica
  dentro da moldura, com `--touch-min` de altura e foco próprio, e não encobre o texto digitado.
- O painel "Conta" é do layout (`core/layout/account-menu`), porque só o cabeçalho o usa. Superfície `--color-surface`, borda
  `--color-border-strong`, raio `--radius-card`, sem sombra.
- Token novo: `--auth-column-max` (26rem), a largura da coluna de Entrar e Criar conta.

Feitos na W9:

- `rf-money` (15º componente): o valor em reais dentro de uma frase, de uma célula ou de uma lista. À mostra é só o texto do `rfCurrency`;
  escondido, "••••" e "valor escondido" para o leitor de tela. Todo valor em reais da pessoa passa por ele, pelo `rf-amount` ou pelo
  `rf-composition-bar`, e um teste impede uma tela de escrever reais por fora.
- `rf-checkbox` com `variant="switch"`: a mesma `<input type="checkbox">`, com `role="switch"`, o rótulo à esquerda e o interruptor à direita, na
  largura toda. Trilho de `--space-9` por `--space-6`. Desligado: borda `--color-border-field` e botão à esquerda em `--color-text-muted`. Ligado:
  trilho `--color-accent` e botão à direita em `--color-on-accent`. A posição diz o estado sem depender da cor. Em cores forçadas, as do
  sistema.
- `rf-button` com `variant="danger"`, para "Sair". O hover das quatro variantes fica em `@media (hover: hover)`: no toque nenhum estado fica
  preso, o que resolve o `rf-button` no QA-W2-05. Desde 28/12/2026 a regra vale para o app todo (seção 9).

- A linha "Valores escondidos. Para mostrar…" é o `rf-hidden-amounts-note`, em `core/preferences`, e não do design system. Toda tela com dinheiro
  da pessoa a põe antes do primeiro valor, e o esqueleto dela usa a mesma linha com `reserved`, que guarda o lugar sem mostrá-la.

Movido para a W5, com os gráficos mensais, e feito em 15/12/2026: gráfico de projeção do Detalhe (decisão 1 da spec da
W3, 30/11/2026; recomendação A da spec da W5). É componente da feature (`detail-projection-chart`), não do design
system, porque só o Detalhe o usa. Até 16 pontos, cada um com um valor da API na data do ponto; linha reta entre eles,
depósito em degrau (quadrado vazado), parte projetada tracejada, marcador "hoje" em `--color-accent`, tabela equivalente
em "Ver em tabela" e nenhuma dica ao passar o mouse.

Tokens novos da W5 (`src/styles/tokens/_primitives.scss`, de 15/12/2026). Gráfico mensal: `--chart-bar-room` (160px, a
altura útil em que cabe a barra do maior valor), `--chart-bar-max` (3rem, de 17/12/2026, a espessura máxima de uma barra
nas colunas; em `rem` para crescer com a fonte), `--chart-row-height` e `--chart-label-strip` (calculados a partir de
`--line-box-small` e do espaçamento, para crescer com a fonte), `--chart-outline-width` (1.5px) e `--chart-dash` (4 3, o
tracejado do mês parcial, sem unidade). Projeção do Detalhe: `--chart-plot-height` (200px, a área do desenho),
`--chart-line-width` (2px), `--chart-dot-radius` (3px, os pontos da API), `--chart-today-radius` (6px, o marcador
"hoje", que também é a folga lateral do desenho) e `--chart-deposit-size` (10px, o quadrado do depósito).

Os gráficos são SVG feitos à mão, não ECharts nem outra biblioteca. São poucos (barra de composição e barras mensais), o
tema escuro e o movimento já estão nos tokens, e uma biblioteca de gráfico pesaria mais que o resto do app.

## 11. Telas e rotas

| Tela no canvas | Rota |
|---|---|
| Apresentação | `/` |
| Início | `/inicio` |
| Início, primeira visita | `/inicio` sem investimentos |
| Meus investimentos | `/investimentos` |
| Detalhe do investimento | `/investimentos/:id` |
| Cadastrar investimento | `/investimentos/novo` e `/investimentos/:id/editar` |
| Depósitos | `/depositos` |
| Registrar depósito | `/depositos/novo` |
| CDI e inflação | `/cdi-e-inflacao` |
| Sobre o projeto | `/sobre-o-projeto` |
| sem artboard (W8) | `/entrar` |
| sem artboard (W8) | `/criar-conta` |

A data de referência continua na query string (`?data=`), como na D-09.

A Início monta a lista de investimentos com o `byAsset` do consolidado, numa chamada só. A coluna "Quando posso sacar"
e o filtro de liquidez do canvas saem: a API não tem esse dado.

Os números da "Sobre o projeto" (testes, mutation score, fases) vêm de um JSON gerado no build a partir dos documentos da
API, com a data da geração na tela ("números de 27/11/2026"). Nada escrito à mão, para não envelhecer.

A Apresentação e a Sobre o projeto podem ser pré-renderizadas no build (opcional, só se o deploy pedir); as outras telas
dependem da API e ficam no cliente.

### Diferenças em relação ao canvas (W3)

Intencionais: a verificação visual compara com os artboards, e estas diferenças valem sobre eles.

| Artboard | Canvas | Spec | Motivo |
|---|---|---|---|
| `Main` | "Adicionar investimento" | "Cadastrar investimento" | glossário 7.2 ("Cadastrar investimento") |
| `Main` | "ganhou R$ …" | "ficou para você R$ …, já sem o imposto" | glossário 7.1 (`totalNetYield`) |
| `Main` | legenda "Rendeu" (bruto) na barra | "Ficou para você" (`totalNetYield`) | segmentos da `rf-composition-bar` da W2 |
| `Main`, `CelularInicio` | "Ver todos" | sai | a lista da Início já tem todos; `/investimentos` é W4 |
| `Main` | painel lateral | sai | decisão 3 da spec da W3 |
| `Main` | botões "Cadastrar investimento" e "Registrar depósito" ao lado do número | sempre na linha de baixo do número, em qualquer largura (01/12/2026) | o número sobe de zero e muda de largura, e a fonte mono pode chegar depois: com os botões ao lado, eles mudavam de linha no meio da subida (CLS). Embaixo, nada depende da largura do número nem da fonte |
| `Main`, `Detalhe` | "vence em 03/2028" | "vence em dd/mm/aaaa" | §5: datas `dd/mm/aaaa` |
| `Main` | valores do cartão sem rótulo | "recebe" e "ficou para você" | achado do `revisor-ux` |
| `Main`, `Detalhe` | sem seletor de data | `rf-reference-date` | D-09, UI-08, J-02 |
| `Detalhe` | "← Meus investimentos" | "← Início" | `/investimentos` é W4; o Detalhe é aberto da Início |
| `Detalhe` | barras separadas e "Imposto de Renda (17,5%)" | `rf-composition-bar` | o mesmo componente da Início; a alíquota fica por depósito, na tabela |
| `Detalhe` | dois números de 44 px | vencimento em peso menor | princípio 1 |
| `Detalhe` | gráfico e "daqui a 470 dias" | só a data | decisões 1 e 2 da spec da W3 |
| `Detalhe` | régua "até 6 meses / 1 ano / 2 anos" | dias da RN-03 | os meses eram aproximação |
| `Detalhe` | "Em cerca de 3 meses…" e o parágrafo da régua | título com a data do `nextTaxRateDate` | seria conta de data |
| `Vazio` | parágrafo e "Ver como funciona" | uma frase e um botão | §8 ("uma frase, um botão") |

### Diferenças em relação ao canvas (W4)

Intencionais, como as da W3.

| Artboard | Canvas | Spec | Motivo |
|---|---|---|---|
| `Investimentos` | "Adicionar investimento" | "Cadastrar investimento" | glossário 7.2 |
| `Investimentos` | "4 investimentos, R$ 51.913,12 se resgatar hoje" | "4 investimentos" | o número dominante é da Início (princípio 1); o rótulo dependeria da data |
| `Investimentos` | pílula "Todos" | sem ela; nenhum filtro ligado é "todos" | o `rf-choice` `pills` da W2 é de ligar e desligar |
| `Investimentos` | "03/2028" e "faltam 15 meses" | "dd/mm/aaaa" | §5 e conta de data |
| `Investimentos` | "sem IR" | "sem Imposto de Renda" | glossário 7.1 (por extenso) |
| `Investimentos` | sem seletor de data | `rf-reference-date` | UI-08 |
| `CelularInvestimentos` | botão redondo só com "+" | botão com texto "Cadastrar investimento" | botão é verbo (§7.2) |
| `CelularInvestimentos` | pílula "Saca quando quiser" | sai | liquidez (§11) |
| `CelularInvestimentos` | "Contra a inflação", "Sem IR" | "Protege da inflação", "Sem Imposto de Renda" | `ESPECIFICACAO.md` e glossário |
| `CelularInvestimentos` | "Colocou" | "Você colocou" | glossário |
| `CelularInvestimentos` | cartão inteiro como link | só o nome como link | `rf-table` (W3) |
| `Depositos` | filtro por investimento, coluna de IR, total em R$ | saem | sem dado na API ou seria soma no front (D-07) |
| `NovoInvestimento` | "Tesouro Direto" | "Tesouro" | UI-03 |
| `NovoInvestimento` | "Cadastrar" | "Cadastrar investimento" | botão é verbo com objeto (§7.2) |
| `NovoInvestimento` | "pra você" | "para você" | tom do §7 |
| `NovoInvestimento` | "o tipo, o indexador e as datas" depois de ter depósitos | tipo e rendimento nunca mudam; datas, depois do primeiro depósito | RN-06 e `UpdateAssetRequest` |
| `NovoInvestimento` | checkbox nativo com `accent-color` | `rf-checkbox` | D-10 |
| `RegistrarDeposito` | "Já depositado R$ 5.000,00" | sai | seria soma (D-07) |
| `RegistrarDeposito` | aviso "Não deu para registrar" no topo e dica curta no campo | a frase da RN-05 no campo; a vigência na dica | o aviso do topo fica para os erros sem campo |

### Diferenças em relação ao canvas (W5)

Intencionais, como as das W3 e W4.

| Artboard | Canvas | Spec | Motivo |
|---|---|---|---|
| `Indexadores` | atalho "30 dias" | "12 meses", "Este ano" e "Escolher datas" | `ESPECIFICACAO.md` (12 meses e ano atual) |
| `Indexadores` | sem linha do período escolhido | com período escolhido à mão, ao lado de "Escolher datas": "Você escolheu de dd/mm/aaaa a dd/mm/aaaa." (17/12/2026, revisão de UX da etapa 4); só com período escolhido à mão, e com as datas pedidas | não confundir com o período que a API usou, no cartão (decisão 4) |
| `Indexadores` | "Nos últimos 12 meses, o CDI rendeu" | "O CDI rendeu" e a frase do período usado | o período é o que a API usou (decisão 4) |
| `Indexadores` | "Até 25/11/2026, a última taxa publicada" | frase só com corte (CA-22): "O Banco Central ainda não publicou o CDI de todos os dias até dd/mm/aaaa." (alterado em 17/12/2026, decisão do Matheus na etapa 4); no tom discreto nos atalhos e com destaque em "Escolher datas" | a API não diz a última cotação; UI-09 |
| `Indexadores` | "Um investimento que rende 100% do CDI acompanhou esse número" | "…aplicado no início e resgatado no fim do período rendeu isso" | diz o período |
| `Indexadores` | só o gráfico da inflação | barras do CDI e da inflação | `ESPECIFICACAO.md` e D-10 |
| `Indexadores` | rótulos "0,7" e "-0,32" | "0,70" e "-0,32" (duas casas) | `rfPercent` (decisão 6) |
| `Indexadores` | "meses com deflação em coral" | "Meses em que os preços caíram ficam abaixo da linha, em coral." | jargão; a cor não é a única pista |
| `Indexadores` | meses sem ano no eixo | ano em linha própria do eixo | períodos de mais de um ano |
| `Indexadores` | `aria-label` com todos os valores | `aria-label` curto e tabela | D-11 |
| `Indexadores` | tabela sem cabeçalho | `rf-table` com `<caption>`, "Mês" e "CDI no mês" | D-11 |
| `Indexadores` | número grande sem animação | sem número que sobe | o percentual mudaria a cada troca de período |
| `Detalhe` | linha curva com três pontos | linha reta entre até 16 pontos da API, depósito em degrau | princípio 4; decisão 1 |
| `Detalhe` | valores antes do imposto e dica no `:hover` | "receberia" (líquido) e tabela equivalente | glossário 7.1; teclado e toque |
| `Detalhe` | "Passe o mouse nos pontos" e "o CDI de hoje" | nota sem mouse; "o CDI e a inflação mais recentes" | sem dica no hover; `DESIGN.md` §8 |
| `Detalhe` | eixo "03/2025" e "03/2028" | `dd/mm/aaaa` | `DESIGN.md` §5 |
| `Detalhe` | gráfico dentro do cartão do vencimento | seção própria abaixo dos cartões | o cartão do vencimento continua com peso menor (princípio 1) |
| `Apresentacao` | "Entrar" | "Abrir o Rende" (secundário) | na W5 não havia login; desde a W8, porque serve a quem está dentro e a quem não está |
| `Apresentacao` | `<h1>` de 56 px | `--font-size-hero-fit` | `DESIGN.md` §5 |
| `Apresentacao` | "Rendeu" no exemplo | "Ficou para você, já sem o imposto" e `rf-composition-bar` | glossário 7.1; mesma barra da Início |
| `Apresentacao` | "avisa quando falta pouco para pagar menos" | "mostra quando o imposto de cada depósito cai" | o app não avisa |
| `Apresentacao` | CDI e inflação "do Banco Central" | CDI do Banco Central, inflação do IBGE | fonte correta |
| `Apresentacao` | "pra você", "Na sua mão" | "para você", "Você recebe" | tom do §7; glossário |
| `Apresentacao` | ícones e "01" a "03" em gelo | `--color-text-muted` | acento único (§4.3) |
| `SobreProjeto` | números escritos | JSON gerado no build, com a data | `ESPECIFICACAO.md`; `DESIGN.md` §11 |
| `SobreProjeto` | cartão "± R$ 0,01" | texto em "Decisões que valem contar" | não é contagem gerada |
| `SobreProjeto` | rótulo e borda da API em gelo | `--color-text-muted` e `--color-border-strong` | acento único (§4.3) |
| `SobreProjeto` | "supõe o CDI de hoje" | "o CDI e a inflação mais recentes" | `DESIGN.md` §8 |
| `SobreProjeto` | "Clean Architecture e DDD" | sai | sem fonte nos docs dos dois repositórios |
| `SobreProjeto` | "Terraform na AWS" | vira "Infraestrutura na AWS com Terraform, validada em emulador" | F11 da API mergeada e validada em emulador; ainda não está na conta real (decisão do Matheus, 21/12/2026) |
| `SobreProjeto` | "tudo com um comando" | sai | sem fonte nos docs dos dois repositórios |
| `SobreProjeto` | "CDI e IPCA+" | "Prefixado, CDI e IPCA+" | o texto só diz o que os docs sustentam (a base 252 vale para os três) |
| `SobreProjeto` | "Importação agendada" | "Importação diária" | o texto só diz o que os docs sustentam |

### Telas sem artboard (W8)

O canvas não tem Entrar, Criar conta nem o painel "Conta". O desenho deles, em 1280 e 390 px, com os estados, está na seção "Desenho
das telas" da `SPEC-W8-EXECUCAO.md` (decisão 4), e a verificação visual compara com ela. Em resumo: cabeçalho público, uma coluna
central de até 26rem sem cartão em volta, título, aviso, e-mail, senha com "Mostrar", botão na largura da coluna e o link para a outra
tela. Um elemento dominante só, o formulário (princípio 1).

O "Abrir o Rende" da Apresentação não vira "Entrar": leva à Início, que abre para quem está dentro e pede a entrada para quem não
está. "Começar agora" leva a Criar conta (decisão 9 da spec), que manda para a Início quem já está dentro. A Apresentação não
consulta a sessão.

### Painel "Conta" (W9)

Também sem artboard: a verificação visual compara com os dois desenhos da `SPEC-W9-EXECUCAO.md`. O botão tem um círculo com a inicial do
e-mail, "Conta" e a seta. O painel tem, nesta ordem: "Você entrou como", o e-mail inteiro, "Esconder valores" com o interruptor, o aviso da escolha não
guardada, quando há, o aviso da saída
não confirmada, quando há, e "Sair" na largura toda, com o ícone à direita.

## 12. Acessibilidade

- Entrar e criar conta (W8): o formulário tem os atributos padrão que um gerenciador de senhas procura, colar
  funciona, e nada pede para decorar ou transcrever (WCAG 2.2, 3.3.8). O "Mostrar senha" é um botão com nome acessível próprio. O
  e-mail digitado passa de uma tela para a outra (3.3.7).

- Contraste conferido nos semânticos (tabela 4.2). `--color-border` e `--color-border-strong` são só decorativas e
  nunca são a única borda de um campo.
- Foco visível: anel de 2px em `--color-focus`, com 1px de afastamento. No botão primário, que já é gelo, o afastamento
  é de 3px, para o anel não se fundir com o fundo do botão. O mesmo vale para "Sair" e para o interruptor (W9).
- Área de toque de pelo menos 44px no celular.
- Todo gráfico tem descrição no `aria-label` e tabela equivalente em "Ver em tabela".
- Com "Esconder valores" ligado (W9), a tabela equivalente do gráfico e a legenda da barra ficam sem os reais, e o `aria-label` do gráfico diz
  que os valores estão escondidos.
- Termos inevitáveis (CDI, IPCA) têm explicação em `<details>`, que funciona por teclado sem script.
- Playwright roda com `locale: 'pt-BR'`, `timezoneId: 'America/Sao_Paulo'`, `colorScheme: 'dark'` e
  `reducedMotion: 'reduce'`, para que vírgula decimal, datas e capturas sejam as mesmas em qualquer máquina e no CI.

## 13. O que este documento muda nos outros

Para aplicar depois da aprovação:

- `ARQUITETURA.md`: D-09 com as rotas da seção 11; D-10 com o app só no escuro e o modo claro no plano de corte.
- `ESPECIFICACAO.md`: público leigo, glossário da seção 7, telas novas (Apresentação, Depósitos, Sobre o projeto), os
  estados da seção 8, os dois endpoints novos da F12 da API e o campo `isProjected`, os campos da F13 (`netYield`,
  `totalNetYield`, `nextTaxRate`, `nextTaxRateDate`, `iofFreeDate`, `byAsset`) e a regra de geometria da D-07.
- `ROADMAP.md`: marcar o item de referências visuais e `DESIGN.md` da Etapa 0; critério de contraste da W2 só para o modo
  escuro; os 8 componentes da seção 10.1; fontes servidas pelo app e configuração do Playwright na W2.
- Canvas: tirar o texto de liquidez ("pode sacar a qualquer hora", a coluna "Quando posso sacar" e o filtro) e mostrar
  "o imposto cai para" e "o IOF deixa de ser cobrado" só nos investimentos em que o campo existiria.
