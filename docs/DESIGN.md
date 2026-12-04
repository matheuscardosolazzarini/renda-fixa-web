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
   é a parte dividida pelo total, ambos vindos da API, e serve só para desenhar. Esse resultado nunca vira texto.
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
| `--palette-coral-400` | `#E0897A` | imposto, IOF, erro, deflação |
| `--palette-coral-950` | `#1E1412` | fundo do aviso de erro |
| `--palette-coral-800` | `#6B3A33` | borda do aviso de erro |

### 4.2 Semânticos (nível 2)

| Token | Primitivo | Contraste sobre o fundo |
|---|---|---|
| `--color-bg` | ink-950 | — |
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
  régua de IR. Número grande é branco, não azul.
- **Ganho** usa `--color-positive` com o sinal "+". **Imposto e IOF** usam `--color-negative` com o sinal "−". A cor
  nunca é a única pista: o sinal e o rótulo sempre vêm junto.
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
barra inferior do celular aceita o rótulo em até três linhas. Decidido em 30/11/2026 (R1, pendência herdada da W2).

Regras:

- Números sempre com `font-variant-numeric: tabular-nums` e alinhados à direita em tabela.
- Nos números de 32px ou mais, os centavos ficam com metade do tamanho e em `--color-text-muted`. O valor continua
  inteiro para o leitor de tela.
- Datas no formato `dd/mm/aaaa`, sem `new Date()` (D-07). Mês por extenso só em frase ("outubro de 2026").
- Letras maiúsculas só no rótulo da página "Sobre o projeto".

## 6. Espaço, forma e grade

| Token | Valor |
|---|---|
| `--space-1` a `--space-10` | 4, 8, 12, 16, 20, 24, 28, 32, 40, 56px |
| `--radius-control` | 8px (botão, campo) |
| `--radius-card` | 14px |
| `--radius-pill` | 20px (filtro) |
| `--border-width` | 1px |
| `--content-max` | 1120px, com 32px de margem lateral |
| `--touch-min` | 44px |

- Breakpoints: até 640px é celular (navegação embaixo, número dominante em 40px); acima disso, desktop com abas no topo.
  A tabela de dados (`rf-table`) não segue esse limite: ela vira cards quando o `rf-table` tem 44rem ou menos de largura
  (container query, que acompanha a fonte do navegador). Com a fonte padrão isso vale em janelas de até ~780px (celular e
  tablet em retrato); com a fonte em 200%, sempre, no Detalhe (QA-W3-04). Os sete dígitos de um depósito são só a
  justificativa do valor de 44rem (a coluna do valor precisa caber), não uma condição.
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
| Carregando | esqueleto no formato da tela, com brilho lento; nada pula de lugar quando os dados chegam |
| Vazio | ícone da marca, uma frase, um botão |
| Erro | aviso com `role="alert"`, mensagem da seção 7.2 e "Tentar de novo" |
| Erro de formulário | campo com borda coral, `aria-invalid` e a mensagem logo abaixo; aviso no topo quando o erro vem da API |
| Estimado (`isEstimated`) | "cerca de" antes do valor e aviso: "A inflação mais recente ainda não saiu. Usamos a última publicada para estimar Aposentadoria." Com dois ou mais investimentos, os nomes ligados por `Intl.ListFormat` em pt-BR. Sem mês no aviso (decisão 4 da spec da W3) |
| Projetado (`isProjected`) | "cerca de" e aviso na Início e no "hoje" do Detalhe: "Para dd/mm/aaaa, supomos que o CDI e a inflação mais recentes se mantêm até lá. É uma estimativa, não uma garantia." No cartão do vencimento: "Supomos que o CDI e a inflação mais recentes se mantêm até o vencimento. É uma estimativa, não uma garantia." |
| IOF nos primeiros 30 dias | linha do IOF visível e dica com a data de `iofFreeDate`. Só aparece quando o campo vem preenchido; sem dica para LCI, cuja carência passa dos 30 dias |
| Próxima faixa de IR | "o imposto cai para X% em dd/mm/aaaa" só quando `nextTaxRate` vem preenchido. Nulo não tem texto: pode ser isento, já em 15%, faixa depois do vencimento ou título vencido, e a tela não tenta adivinhar qual |
| Falha parcial no cadastro | cadastrar investimento e o primeiro depósito são duas chamadas. Se a segunda falhar, o investimento fica salvo e a tela diz isso: "O investimento foi salvo, mas o depósito não. Registre o depósito de novo." com botão para a tela de depósito já preenchida |
| Tesouro antes do vencimento | asterisco no "recebe hoje" (no bloco visual, `aria-hidden`; para o leitor de tela, " (veja a nota)") e a nota logo depois: "* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor." Na Início, a nota aparece uma vez, depois da lista |

## 9. Movimento

| Token | Valor |
|---|---|
| `--duration-fast` | 150ms (pressionar) |
| `--duration-base` | 350ms (aba, cor) |
| `--duration-enter` | 600ms (entrada de seção) |
| `--duration-data` | 900ms (barras, linha do gráfico) |
| `--ease-out` | `cubic-bezier(.2, .8, .2, 1)` |

Catálogo, todo em CSS, sem biblioteca de animação:

- **Troca de tela:** View Transitions do Router (`withViewTransitions()`), com o fade padrão. Não misturar com
  `@angular/animations` na mesma troca.
- **Entrada de seção:** sobe 12px e aparece, com atraso de 60 a 120ms entre seções.
- **Apresentação:** seções aparecem conforme a rolagem com `animation-timeline: view()`, dentro de `@supports`.
- **Dados:** barras crescem a partir da base; a linha do gráfico se desenha; o número dominante sobe de zero até o valor
  da API. O número que sobe fica com `aria-hidden="true"`, e ao lado vai o valor final em texto só para leitor de tela,
  para ninguém ouvir a contagem.
- **Botão de ação:** afunda 3% ao pressionar e solta um pulso do centro ao soltar (branco no primário, gelo no
  secundário). Só em botões de ação; aba e link não têm onda.
- **Esqueleto:** brilho lento de 1,4s.

`prefers-reduced-motion: reduce` desliga tudo isso, inclusive o número que sobe (aparece já no valor final). Os testes
de ponta a ponta e visuais rodam com esse modo ligado (seção 12), então nenhuma captura pega uma animação no meio.

## 10. Componentes

### 10.1 Os 8 da W2

| Componente | Variações e estados | Base de comportamento |
|---|---|---|
| `rf-button` | primário, secundário, link; normal, foco, pressionado, carregando | `<button>` ou `<a>` nativo |
| `rf-field` | texto, número com prefixo R$ ou sufixo %, data nativa, select; dica, erro | Signal Forms (D-08), `<select>` nativo. O campo de dinheiro aceita "1.234,56" e "1234,56", e manda à API uma string decimal com ponto ("1234.56"), sem passar por `number` |
| `rf-choice` | grupo de opções em cartão (tipo, indexador) e filtro em pílula | rádio nativo e `aria-pressed` |
| `rf-amount` | número dominante com centavos menores, rótulo, linha de apoio, "cerca de" | pipes de formatação da W1 |
| `rf-composition-bar` | colocou, rendeu, imposto e IOF, com legenda | SVG próprio; largura pela regra de geometria do princípio 3 |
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

Movido para a W5, com os gráficos mensais: gráfico de projeção do Detalhe (decisão 1 da spec da W3, 30/11/2026). Ainda
por fazer: diálogo de confirmação com CDK (W4) e gráfico mensal com tabela equivalente (W5).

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

## 12. Acessibilidade

- Contraste conferido nos semânticos (tabela 4.2). `--color-border` e `--color-border-strong` são só decorativas e
  nunca são a única borda de um campo.
- Foco visível: anel de 2px em `--color-focus`, com 1px de afastamento. No botão primário, que já é gelo, o afastamento
  é de 3px, para o anel não se fundir com o fundo do botão.
- Área de toque de pelo menos 44px no celular.
- Todo gráfico tem descrição no `aria-label` e tabela equivalente em "Ver em tabela".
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
