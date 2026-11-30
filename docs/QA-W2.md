# QA exploratório da W2 (design system)

Executado a partir do roteiro `docs/QA-W2-ROTEIRO.md`, na versão enxuta aprovada pelo Matheus em 28/11/2026.

## 0. Decisões do Matheus na aprovação do roteiro (28/11/2026)

1. **Versão enxuta:** só S0, S1, S2, S4, S5, S6, S7, S9, S11, S14 e S18. S3, S8, S10, S12, S13, S15, S16 e S17 ficam
   `NÃO EXECUTADO` por decisão, sem virar bug.
2. **Rebuild antes de começar:** `npm run build` e `npm run build-storybook` refeitos (a árvore mudou depois da
   validação: `@types/node` 26.6.11 virou dependência direta).
3. **Firefox fora agora:** a S17 não roda. Pendência para a W3, quando entram as jornadas no Playwright. Firefox não foi
   instalado.
4. **Leitor de tela:** vale a árvore de acessibilidade do Chrome no lugar de um leitor real, onde as sessões executadas
   precisarem.
5. **Demais pontos da seção 7 do roteiro, como propostos:** zoom simulado (200% = 640x360 escala 2; 400% = 320x180 escala 4);
   Ctrl+ real, área segura do iPhone e teclado virtual como risco; rota desconhecida só descrita (é da W3).

## 1. Ambiente

| Item | Valor |
|---|---|
| Data | 28/11/2026 |
| Commit | `3b3dba1` (a W2 está sem commit: `git status --short` com 64 linhas, igual no início e no fim) |
| Build testado | `dist/renda-fixa-web/browser`: `main-3SZWODJ3.js` (266,49 kB), `styles-SBN6CSBK.css`; Storybook estático refeito em `storybook-static/` (42 histórias, 8 páginas de documentação) |
| Navegador | Chrome 158.0.0.0 nos dois MCP (`playwright` e `chrome-devtools`), janela de 1042x654 com `devicePixelRatio` 1,25, redimensionada para 1280x720 como padrão |
| Node | v26.13.1 |
| App | `node scripts/serve-static.mjs dist/renda-fixa-web/browser 4207 --spa` (`http://127.0.0.1:4207`) |
| Storybook | `node scripts/serve-static.mjs storybook-static 6107` (`http://127.0.0.1:6107`) |
| API | no ar (`http://localhost:8080/health` devolveu `Healthy`); nenhuma requisição à porta 8080 durante toda a execução |
| Servidores | os dois encerrados no fim (sem `LISTENING` em 4207 e 6107) |
| Resíduo | `.playwright-mcp/` apagado da raiz do projeto |
| Capturas | `C:\Users\matheuss\AppData\Local\Temp\claude\55e80b08ad8be6d5\f6393f36-ca5c-479c-9e91-1754c81bb2b9\scratchpad\qa-w2\` (abreviado abaixo como `<qa>`) |

Notas de ferramenta que afetam a leitura dos números:

- Com `devicePixelRatio` 1,25 o Chrome arredonda: janela pedida de 641 px aparece com `clientWidth` 642. O ponto de corte
  continua correto (`matchMedia('(max-width:640px)')` é `true` em 640 e `false` em 641), mas por isso nenhuma medida
  de 641 é à prova de 1 px.
- O anel de foco de 2 px aparece como `1.6px` computado nesse DPI (2 pixels de dispositivo). Não é defeito.
- Os fragmentos F1 a F10 do roteiro foram usados com `browser_run_code_unsafe` (laços sobre rotas e histórias).
- Todo o dado de teste foi em memória (a W2 não grava nada). `localStorage`, `sessionStorage` e `cookie` ficaram vazios.

## 2. Resultado por sessão

| Sessão | Status |
|---|---|
| S0 Linha de base | OK |
| S1 Shell só pelo teclado | RISCO (QA-W2-R2, R3); nenhum bug |
| S2 Shell nos tamanhos, toque e mouse | BUG (QA-W2-04, QA-W2-05) |
| S3 Rotas, recarga e histórico | NÃO EXECUTADO (fora da versão enxuta, decisão do Matheus) |
| S4 Zoom, reflow e texto ampliado | BUG (QA-W2-09); RISCO (QA-W2-R1) |
| S5 Movimento reduzido trocado em execução | OK |
| S6 `forced-colors` | RISCO (QA-W2-R4) |
| S7 `rf-button` | BUG (QA-W2-01, QA-W2-02, QA-W2-06, QA-W2-10, QA-W2-05) |
| S8 `rf-field` | NÃO EXECUTADO (fora da versão enxuta) |
| S9 `rf-choice` | BUG (QA-W2-06) |
| S10 `rf-amount` | NÃO EXECUTADO (fora da versão enxuta) |
| S11 `rf-composition-bar` | BUG (QA-W2-03, QA-W2-06); RISCO (QA-W2-R5) |
| S12 `rf-notice` e `rf-skeleton` | NÃO EXECUTADO (fora da versão enxuta) |
| S13 `rf-nav` no Storybook | NÃO EXECUTADO (fora da versão enxuta); um achado incidental em QA-W2-07 |
| S14 Contraste e `axe` | OK |
| S15 Documentação "Teclado" | NÃO EXECUTADO (fora da versão enxuta) |
| S16 Leitor de tela / árvore | NÃO EXECUTADO (fora da versão enxuta); conferência incidental da árvore do shell abaixo |
| S17 Firefox e outras preferências | NÃO EXECUTADO (decisão 3: Firefox fora, pendência da W3) |
| S18 Fechamento | OK |

### S0. Linha de base: OK

- `http://127.0.0.1:4207/inicio`: console sem erro e sem aviso; 7 requisições, todas na origem do app (`main-*.js`,
  `styles-*.css`, `chunk-*.js` e 3 `.woff2` locais); nenhuma à porta 8080 nem a outra origem.
- `<html lang="pt-BR">`; `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`
  (sem `user-scalable=no` nem `maximum-scale`).
- Fontes carregadas por demanda: Space Grotesk 600, Inter 400 e 600 `loaded`; as demais `unloaded` por não terem sido usadas
  na página (comportamento esperado do `@font-face`).
- `localStorage` 0, `sessionStorage` 0, `document.cookie` vazio. `favicon.svg` 200; `/favicon.ico` 404 do servidor de teste
  (o app não o pede: `<link rel="icon" href="favicon.svg">`).
- Storybook (`/`): 1 aviso do próprio Storybook (`PopoverProvider ... ariaLabel ... mandatory in Storybook 11`), invólucro,
  nota e não bug. Na página isolada `iframe.html` há um erro 404 de `favicon.ico` (ver QA-W2-08).

### S1. Shell só pelo teclado: RISCO

`/inicio` recarregada, só teclado, 1280x720 e 390x844:

- **7 paradas** nos dois tamanhos, na ordem: "Pular para o conteúdo", marca "Rende", Início, Meus investimentos
  (390: "Investimentos"), Depósitos, CDI e inflação, "Como esse projeto foi feito". Depois do último, o `Tab` sai do
  documento e recomeça no "Pular". Não há parada duplicada pelos dois rótulos (4 na navegação, não 8).
- `Shift+Tab` percorre a ordem exata inversa; nada aparece só em um sentido.
- Anel presente em todas as paradas (`outline: solid 1.6px rgb(168,221,240)` = `#A8DDF0`, afastamento de 0,8 px;
  inset na aba do desktop; 2,4 px no "Pular"); nenhum cortado pela janela, pelo cabeçalho ou pela barra
  (`<qa>\s1-tab3-390.png`, `<qa>\s1-tab4-1280.png`).
- Marca com `Enter` em `/inicio`: nada quebra. Itens com `Enter` navegam; `Espaço`, `Seta para baixo`, `Seta para a direita`,
  `End`, `Home`, `Esc` e `PageDown` num link não fazem nada (a página não rola, o foco não sai).
- "Pular para o conteúdo": `Enter` e clique levam o foco ao `<main id="conteudo">` (URL fica em `/inicio`); o `Tab`
  seguinte vai ao rodapé; `Shift+Tab` volta à última aba da navegação (o `<main>` focado fica sem contorno, o que
  é aceitável porque o conteúdo é anunciado). Carregar `/investimentos#conteudo` direto funciona.
- `Enter` e `Tab` segurados por 3 s: uma navegação só, console limpo.
- Página alta (`main` com 3000 px) em 390x844, 360x568, 390x400 e 360x300: todas as 7 paradas ficam visíveis e nenhuma
  fica atrás da barra fixa (a do rodapé para em y=723-767 contra a barra em 783; `scroll-padding-bottom` funciona).
- Foco depois de navegar e **Voltar**: o foco permanece no link da navegação, que continua no DOM, e `document.title`
  muda. Não há região viva nem gestão de foco na troca de rota (R2).

Riscos: **QA-W2-R2** (troca de rota sem anúncio) e **QA-W2-R3** (ordem do `Tab` × ordem visual no celular).

### S2. Shell nos tamanhos, com toque e com mouse: BUG (baixa)

- **Matriz** 320, 360, 390, 640, 641, 1280, 1440 × as 10 rotas da D-09: F1 em todas (70 combinações). `scrollWidth ==
  clientWidth` em todas, nenhum elemento fora da tela, nenhum erro de console, nenhuma requisição externa. `<h1>` e `title`
  de cada rota batem com a tabela do P1; `aria-current` só no item da seção (também nas rotas filhas de
  `/investimentos` e `/depositos`) e em nenhum item em `/` e `/sobre-o-projeto`.
- **Corte do `bp.mobile`:** em 640 px a barra está embaixo (`nav` em y=739 numa janela de 800) e em 641 px as abas ficam na
  segunda linha do cabeçalho (y=68), sem corte (`<qa>\s2-inicio-641x800.png`, `<qa>\s2-inicio-390x844.png`,
  `<qa>\s2-inicio-1280x720.png`, `<qa>\s2-inicio-1440x900.png`, `<qa>\s2-inicio-360x568.png`). Em 1440 o `<main>` tem 1120 px
  com margens iguais de 160 px.
- **Alvos (F3):** barra do celular 95,6x44 px (320: 78x44); marca 96x44; link do rodapé 165,5x44; abas do desktop
  67 a 169 x 67,6. Tudo acima de 44 px.
- **Toque** (`chrome-devtools`, `390x844x3,mobile,touch`): cada item navega no primeiro toque; `aria-current`, `title` e
  `h1` vão para a rota certa; toque duplo rápido no mesmo item acrescenta uma entrada só ao histórico (7 para 8).
  **Hover grudado:** ver QA-W2-05.
- **Barra fixa:** altura `--nav-bar-height` = 61 px; `env(safe-area-inset-bottom)` está em `rf-nav.scss`
  (`min-block-size` e `padding-block-end`), no `scroll-padding-bottom` do `html` e no `padding-block-end` do rodapé.
  **Área segura do iPhone: NÃO EXECUTADO** (a emulação não simula entalhe); só o CSS como indício.
- **Conteúdo curto:** com só o `<h1>` a página tem o tamanho da janela; o rodapé fica logo abaixo do título (não na base).
  Em 360x568 a barra (y=507) não cobre o título (124-163) nem o rodapé (225-363). Esperado numa fase sem conteúdo.
- **Ponteiro:** `cursor: pointer` nos links; hover muda a cor da aba (cinza para `#E6EDF3`) e sublinha o link do rodapé;
  nenhum item muda de tamanho.
- Rede da sessão inteira: só a origem `127.0.0.1:4207`.

### S4. Zoom de 200%, reflow e texto ampliado: BUG (baixa) e RISCO

- **200% (640x360, escala 2):** a barra continua embaixo; os 4 rótulos de 11 px cabem (maior: "CDI e inflação" 73 px numa
  coluna de 154 px); `scrollWidth == clientWidth`; foco vai por todas as paradas e fica acima da barra
  (`<qa>\s4-zoom200-inicio.png`, `<qa>\s4-zoom200-investimentos.png`).
- **400% (320x180, escala 4):** colunas de 74 px (já descontada a barra de rolagem de 15 px que a emulação mostra); "CDI e
  inflação" mede 73 px: cabe com folga de 1 px, sem corte e sem rolagem horizontal. A barra ocupa 61 px dos 180 (34%), mas
  com a página no fim o rodapé (42 a 180) e o `<h1>` ficam alcançáveis, e o foco no link do rodapé fica visível acima
  da barra (`<qa>\s4-zoom400-bottom.png`, `<qa>\s4-zoom400-inicio.png`). Não há rolagem em duas direções.
- **Candidato "rótulo 'CDI e inflação' cortado na barra com zoom": DESCARTADO.** Não corta em 200% nem em 400%. Com o
  espaçamento de texto da 1.4.12 (F8) em 320/360 ele quebra em duas linhas (item cresce de 44 para 57 px, sem cortar). A folga
  de 1 px a 400% é frágil: se um dia o rótulo ou a fonte crescerem, quebra em vez de cortar.
- **Texto ampliado sem zoom:** `html { font-size: 200% }` não muda nada: `h1` 34 px, corpo 15 px, rótulo da barra 11 px,
  rodapé 13 px; os tokens `--font-size-*` são em `px`. **RISCO QA-W2-R1** (confirmado).
- **Espaçamento de texto (F8):** shell em 1280, 641, 390, 360 e 320 e histórias Botão primário, Carregando, Campo com dica,
  Campo com erro, Escolha em cartões e pílulas, Aviso de erro com ação, Valor display e Barra com legenda em 1280 e 360:
  nenhum texto cortado, nenhum contêiner de altura fixa que corte (os únicos `scrollHeight > clientHeight` são os
  `cdk-visually-hidden`, esperados). Exceção em **QA-W2-09**.

### S5. Movimento reduzido ligado e desligado com a página aberta: OK

- **Página Movimento** (`fundamentos-movimento--catalogo`): `reduce` dá `document.getAnimations()` vazio e cada amostra em
  repouso (`opacity 1`, `transform none`, larguras e alturas finais, `stroke-dashoffset 0`). Passar para `no-preference`
  sem recarregar liga as 18 animações; voltar a `reduce` as para na hora. Alternado 5 vezes, trocando com as animações em curso
  (250 ms): sempre `0` animações depois e todos os elementos visíveis no repouso.
- **Esqueleto** (`componentes-esqueleto--bloco`): `rf-shimmer` roda com `no-preference`, para com `reduce` e volta; o bloco
  mantém `rgb(21,26,32)`, 336x112.
- **Botão:** com `no-preference`, apertar dá `scale(.97)`; trocar para `reduce` com o botão apertado limpa o `transform`;
  soltar não dispara pulso; com `reduce` apertar não afunda. De volta a `no-preference`, apertar afunda e soltar dispara
  `rf-pulse`. `Espaço` afunda e solta com pulso; `Enter` só o pulso.
- **Transição de tela no app** (espião F5): com `reduce`, `skipTransition` chamado (`skipped: true`); com `no-preference`
  sem recarregar, `skipped: false` e o fade (`::view-transition-old/new(root)`) aparece em `getAnimations()`; alternado por
  clique, teclado (`Enter`), **Voltar** e **Avançar** sempre acompanha a preferência atual.
- **Troca durante a transição:** mudar para `reduce` 40, 100 e 160 ms depois do clique: a tela de destino aparece, 0
  animações `view-transition` sobram, `elementFromPoint` devolve conteúdo (não pseudo-elemento) e o clique seguinte funciona.
- Observação: a **carga fria** da página, com `no-preference`, também cria uma transição de tela (uma chamada a
  `startViewTransition` em 81 ms, o conteúdo entra em fade). Não está na spec nem no roteiro; registrado como informação.
- Firefox: NÃO EXECUTADO (decisão 3).

### S6. `forced-colors`: RISCO

`forcedColors: 'active'` (`Canvas`/`CanvasText`; com `colorScheme` escuro a paleta fica preto e branco com anel ciano `rgb(26,235,255)`;
sem ele, branco e azul). Shell em 1280 e 390, 17 histórias dos 8 componentes, com `Tab`.

- **Foco:** visível em todas as paradas testadas. Botões, links, abas e pílulas usam `outline` (1,6 px computado); campos
  e cartões desenham o anel na moldura (`<qa>\s6-componentes-campo--com-erro.png`,
  `<qa>\s6-componentes-escolha--cartoes-com-descricao.png`, `<qa>\s6-componentes-escolha--pilulas-com-uma-ligada.png`).
- **Shell 1280:** aba ativa distinguida por borda inferior na cor do texto e peso 600 (inativas têm a borda na cor do fundo);
  "Pular", marca (os dois traços do "+" existem) e rodapé legíveis (`<qa>\s6-shell-1280-tab4.png`).
- **Shell 390:** o traço do topo do item ativo (`::before`, `background`) é forçado para `Canvas` (invisível); sobram o peso
  600 e `aria-current` (`<qa>\s6-shell-390-nofocus.png`). Ainda dá para ver qual é o ativo, mas só pelo peso. R4.
- **`rf-button`:** primário, secundário e `link` distinguíveis (borda, sublinhado); desabilitado em cor de sistema legível
  (`<qa>\s6-componentes-bot_o--desabilitado.png`); **carregando: o indicador (círculo) some**, sobra o espaço vazio e o rótulo
  "Salvando" (`<qa>\s6-componentes-bot_o--carregando.png`). Texto basta.
- **`rf-field`:** moldura visível, prefixo "R$" visível; **no erro a borda coral some** e o texto do erro tem a mesma
  aparência da dica; só a redação ("O valor precisa ser maior que zero...") e `aria-invalid` distinguem.
- **`rf-choice`:** cartão marcado mantém o ícone de marcado (SVG com `currentColor`) e a borda; pílula ligada mantém o ícone.
- **`rf-composition-bar`:** os segmentos e os marcadores da legenda mantêm as cores (o Chrome não força `fill` do SVG
  aqui) e a separação de 2 px aparece; a legenda traz rótulo, sinal e valor.
- **`rf-notice`:** o erro mostra triângulo de alerta (forma diferente do círculo de informação) e a ação focável.
- **`rf-skeleton`: invisível** (`<qa>\s6-componentes-esqueleto--padrao-de-conteiner.png`: tela totalmente preta).
- Não executado: `forced-colors` combinado com movimento reduzido e com `colorScheme: 'light'` (esta é da S17).

Nada de foco perdido nem de informação que só exista pela cor, então nenhum bug; vira **Risco R4**.

### S7. `rf-button` por teclado e nas bordas: BUG

Histórias: Primário, Secundário, Link, Carregando, Desabilitado, Link em frase, Como âncora, Foco, Pressionado.

- **Carregando, repetido** (contador `click` no `document`, fase de propagação): 20 cliques, duplo e triplo clique, `Enter`
  segurado por 2 s (21 `keydown`), `Espaço`, `Ctrl+clique`, `Shift+clique`, clique do meio e direito e toque (`chrome-devtools`
  com toque, toque simples e duplo): **0 ações passam**. `Tab` ainda chega ao botão (`:focus-visible`). Arrastar para fora e soltar
  não gera clique no botão (o `click` vai para o `body`, comportamento do navegador, e o pulso não dispara).
- **Ligar e desligar `loading`** com o botão focado (F9, 10 vezes): o foco permanece, `aria-disabled` aparece e some,
  "Carregando" só existe com `loading`, o rótulo não muda, **mas a largura passa de 218,5 para 242,5 px (+24 px) a cada ligada**
  (altura 44 fixa). **QA-W2-01.**
- **Desabilitado:** `Tab` pula o botão; clique real não dispara nada; cor `rgb(126,139,152)` sobre `rgb(21,26,32)`
  (5,03:1), `cursor: not-allowed`, altura 44.
- **Âncora em carregamento: NÃO EXECUTADO no componente.** As histórias "Como âncora" e "Link em frase" têm `template` fixo
  (o painel Controls e o F9 não ligam `loading`, `label` nem `variant`; `ng` não expõe a API de depuração) e o app não tem
  botão na W2. Candidato "clique do meio em âncora em carregamento": **CONFIRMADO POR LEITURA, não reproduzido no componente** (QA-W2-02).
- **Rótulo longo** (F9 `label`): com espaços (120 caracteres) em 360 e 320 o botão quebra em 4 e 5 linhas, centrado, sem
  estourar; `+` mede 60x44. **Sem espaços (120 caracteres) o botão mede 1345 px e cria rolagem horizontal** (`scrollWidth` 1377
  contra 345). QA-W2-06.
- **Anel:** primário com 3 px de afastamento visível; dentro de um `overflow: hidden` colado à borda o anel é cortado (esperado,
  problema do contêiner do consumidor: `<qa>\s7-focus-clipped.png`). Link em frase a 360 px: o anel acompanha as duas
  linhas sem cobrir o texto vizinho (`<qa>\s7-link-frase-360.png`).
- **Pressionado:** `Espaço` segurado afunda (`scale(.97)`), soltar dispara um pulso e um clique; `Enter` dispara o pulso.
- As histórias "Como âncora" e "Link em frase" ignoram os `args` do painel (QA-W2-10).

### S9. `rf-choice` por teclado e nas bordas: BUG (baixa)

- **Nenhuma marcada** (`value: null`): 0 cartões marcados; o primeiro `Tab` vai à primeira opção; `Shift+Tab` de fora vai à
  **última** (nativo do rádio); setas escolhem e giram (CDB, LCI, Tesouro, CDB); anel no cartão (`outline` de 1,6 px do cartão
  via `:has(:focus-visible)`, `<qa>\s9-null-tab1.png`); `Espaço` num já marcado não muda. Pílulas: todas `aria-pressed="false"`.
- **Valor fora da lista** (`'zzz'`): nenhum marcado, `Tab` entra, sem erro de console. **Lista vazia:** `<fieldset>` com a
  legenda visível (31,5 px) e nenhuma opção, `Tab` não para; **uma opção:** setas não fazem nada.
- **Muitas opções e textos longos:** 12 cartões (um com descrição de 300 caracteres) e 30 pílulas em 1280, 390, 360 e 320:
  sem rolagem horizontal, cartões entre 57,6 e 354 px e pílulas todas com 44 px. **Rótulo de 60 caracteres sem espaço**
  causa rolagem horizontal em 390, 360 e 320 (`scrollWidth` 620 contra 375, 345 e 305) em cartões e pílulas
  (`<qa>\s9-cards-long-320.png`). QA-W2-06.
- **Duas escolhas na mesma página** (`componentes-escolha--docs`, 5 `rf-choice`): os `name` dos rádios são `rf-choice-1`,
  `rf-choice-2`, `rf-choice-3` (um por instância); marcar LCI no grupo 1 e Tesouro no grupo 2 não altera os outros; pílula ligada
  num grupo não liga a do outro. **Candidato "rádios de grupos diferentes com o mesmo `name`": DESCARTADO.** F4 (ids
  repetidos): só os `storybook-a11y-vision-*` do addon do Storybook (invólucro); `id`, `for` e `aria-describedby` do
  componente são únicos (`rf-choice-3-option-0`/`rf-choice-3-description-0`).
- **Marcar de novo:** duplo clique no cartão marcado não desmarca. **Clique** em qualquer ponto do cartão marca.
- **Contraste da borda** (candidato do roteiro): ver S14.

### S11. `rf-composition-bar` com valores extremos: BUG, RISCO

- **Total e segmentos grandes** (1e15, 1e21, 1,79e308): barra desenha sem erro; legenda "R$ 1.000.000.000.000.000,00" e
  "R$ 1.000.000.000.000.000.000.000,00", sem notação científica e sem estourar até 1e21. Com 1,79e308 a legenda tem 309
  dígitos e cria rolagem horizontal (borda irreal; QA-W2-06).
- **Segmento minúsculo** (0,01 em 52.426; 1e-9): `width` do `<rect>` de 0,00002% e 1,9e-12%: a legenda mostra "+ R$ 0,01" e a barra
  não mostra nada. **RISCO QA-W2-R5.**
- **Soma diferente do total:** soma acima (80 + 60 de 100): o trilho recorta o segundo no fim, a barra mostra 80/20 enquanto a
  legenda diz 80 e 60 (`<qa>\s11-sumover.png`); soma abaixo: sobra trilho. Nenhum percentual em texto (`/%/` nunca aparece).
  É o que a spec decide ("sem normalizar"). R5.
- **Total inválido** (0, negativo, `NaN`, `null`, `undefined`): só o trilho, legenda completa, sem exceção.
- **Lista de segmentos:** `[]` (nenhuma legenda, só o trilho); um só; mesmo `kind` repetido (duas "Imposto de Renda"); `kind`
  desconhecido (`xyz`: `<rect>` com `data-kind="xyz"` desenhado); ordem trocada (a barra e a legenda seguem a ordem da
  lista, as duas iguais); 50 segmentos de 2%; tudo zero (legenda "R$ 0,00", nada desenhado). Sem erro de console.
- **Valores inválidos nos segmentos:** `amount` negativo some da barra e a legenda mostra "-R$ 50,00" (hífen e sem
  espaço, diferente do "−" tipográfico do resto); `NaN` some da barra e a legenda mostra **"R$ NaN"**; `null` deixa o valor
  em branco; `Infinity` gera `width="Infinity%"`, a legenda "R$ ∞" e **4 erros de console** (`<rect> attribute width/x`,
  `<line> attribute x1/x2: Expected length, "Infinity%"`). String numérica `'50'` é aceita como 50. **QA-W2-03.**
- **Barra estreita** (120 px, 4 segmentos): as três junções de 2 px somam 6 px e os quatro segmentos continuam visíveis
  (`<qa>\s11-narrow.png`).
- **Acessibilidade:** `<svg role="img" aria-label="Composição do valor de hoje">` sem valor; legenda `<dl>`; nada focável
  por `Tab`. Movimento: com `reduce`, trocar `segments` não cria animação; com `no-preference` cria `rf-grow-x`.

### S14. Contraste e `axe`: OK

- **`axe`** (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`, `best-practice`, `node_modules/axe-core/axe.min.js`):
  - app: 10 rotas × 1280 e 390 = **20 varreduras, 0 violações** (inclui `target-size`); 1 `incomplete` de `color-contrast` em
    390 `/inicio` (leitura no meio da transição);
  - Storybook: **42 histórias × 1280 e 390 = 84 varreduras, 0 violações**, limitadas ao `#storybook-root` (as regras de
    marco do invólucro ficam de fora); `incomplete` de `color-contrast` nas 3 histórias da barra (texto sobre SVG: medido abaixo);
  - estados (1280): primário, secundário e link com `loading` e foco; campo texto, com erro, data e seleção focados; cartões e pílulas
    focados; aviso de erro com a ação focada; navegação desktop focada: **0 violações**.
- **Contraste fora dos 31 pares** (WCAG 2.2; cores lidas do CSS computado e razão calculada com a fórmula da WCAG):

| Item | Razão | Limiar | Resultado |
|---|---|---|---|
| Borda do cartão do `rf-choice` desmarcado (`--color-border-field` `#56697A`) sobre `surface` `#0F1318` | 3,28:1 | 3:1 | OK |
| Borda da pílula desligada (`#56697A`) sobre `bg` `#0B0E12` | 3,41:1 | 3:1 | OK |
| Borda do campo `rf-field` (`#56697A`) sobre `surface` | 3,28:1 | 3:1 | OK |
| Borda do campo com erro (`#E0897A`) sobre `surface` | 7,13:1 | 3:1 | OK |
| Cartão marcado: borda e ícone `accent` `#A8DDF0` sobre o fundo marcado `#11161C` | 12,35:1 | 3:1 | OK |
| Dica, legenda, zero, centavos e placeholder (`text-muted` `#7E8B98`) sobre `surface` / `bg` / `track` / `danger-bg` | 5,36 / 5,56 / 5,03 / 5,18:1 | 4,5:1 | OK |
| Botão desabilitado (isento) `#7E8B98` sobre `track` | 5,03:1 | informativo | OK |
| Anel de foco sobre `danger-bg` / `track` / `bg` | 12,26 / 11,88 / 13,14:1 | 3:1 | OK |
| Indicador do botão em carregamento (`#0B0E12`) sobre o fundo gelo `#A8DDF0` | 13,14:1 | 3:1 | OK |
| Hover da aba (`#E6EDF3`) e do link do rodapé sobre `bg` | acima de 13:1 | 4,5:1 | OK |
| Ícone de informação sobre `surface` / ícone de erro sobre `danger-bg` | 12,66 / 6,90:1 | 3:1 | OK |
| Segmentos da barra sobre `track`: investido / rendimento / imposto | 3,22 / 8,16 / 6,69:1 | 3:1 | OK |
| Borda do aviso de informação (`#2A3A47`) / de erro (`#6B3A33`) | 1,59 / 1,96:1 | não se aplica (o aviso não é controle; o texto e o ícone carregam a informação) | informativo |

- **Candidato "borda do `rf-choice` como único limite e possivelmente abaixo de 3:1": DESCARTADO.** A borda do cartão e a da
  pílula usam `--color-border-field`, não as bordas decorativas; 3,28:1 e 3,41:1 passam da 1.4.11. A margem é de 0,28:1 sobre
  `surface`: uma troca de token para algo mais escuro quebra a regra sem aviso, e o `check:contrast` não lista esse par.
  Recomendo incluí-lo nos 31 pares (vira 33).

### S16. Conferência incidental da árvore de acessibilidade (a sessão NÃO foi executada)

Durante a S2, a árvore do `chrome-devtools` em 390 px mostrou: link "Pular para o conteúdo" primeiro; `banner` com o link "Rende";
`navigation "Principal"` com 4 links ("Início", "Investimentos", "Depósitos", "CDI e inflação"; o nome curto, sem duplicar o
longo); `main` com `heading` nível 1; `contentinfo` com o link do rodapé. Não substitui a S16.

### S18. Fechamento: OK

- Console e rede finais: nada novo além dos achados abaixo (404 de `favicon.ico` do Storybook isolado; 4 erros do `Infinity`
  em QA-W2-03, causados de propósito). Nenhuma requisição externa nem à porta 8080.
- Servidores nas portas 4207 e 6107 encerrados (`netstat` sem `LISTENING`); `.playwright-mcp/` apagado da raiz.
- `git status --short`: **64 linhas no início e 64 no fim, saída idêntica** (`diff` sem diferença). O `docs/QA-W2.md` passa a
  ser a única adição desta execução. Nenhum arquivo de `src/`, `e2e/`, `scripts/` ou `.storybook/` foi tocado. `dist/` e
  `storybook-static/` foram regerados no rebuild (ignorados pelo Git).

## 3. Bugs por severidade

Contagem: **Alta 0 | Média 3 | Baixa 7 | Risco 5.**

### Alta

Nenhum.

### Média

### QA-W2-01  `rf-button` aumenta 24 px de largura ao entrar em carregamento
- **Severidade:** Média        **Sessão:** S7        **Frequência:** sempre (10 de 10)
- **Ambiente:** Chrome 158, 1280x720, movimento permitido, escuro;
  `http://127.0.0.1:6107/iframe.html?id=componentes-botão--primario&viewMode=story`
- **Passos:** 1. Abrir a história e apertar `Tab` (o botão fica focado). 2. Medir a largura do `[rf-button]`
  (`getBoundingClientRect().width`). 3. Ligar `loading` pelo F9:
  `window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',{storyId:'componentes-botão--primario',updatedArgs:{loading:true}})`.
  4. Medir de novo. 5. Desligar e repetir 10 vezes.
- **Esperado:** o botão não muda de tamanho entre normal e carregando. Fonte: DESIGN §8 ("nada pula de lugar quando os
  dados chegam"; a linha trata de dados, mas o princípio vale para o estado carregando do botão) e bom senso: o botão que
  muda de largura empurra o texto e os vizinhos, e um botão centrado ou colado à direita se mexe sob o dedo, na hora em que
  a pessoa acabou de tocar nele.
- **Obtido:** 218,5 px (normal) contra 242,5 px (carregando): +24 px, nas 10 repetições; altura 44 px nos dois. Foco, rótulo
  ("Cadastrar investimento"), `aria-disabled` e "Carregando" só para leitor corretos.
- **Captura:** sem imagem; saída do F9 + `getBoundingClientRect`: `on w=242.5 h=44 ... | off w=218.5 h=44` (10 de 10).
- **Teste que provaria a correção:** Playwright `e2e/componentes/botao.spec.ts`, "não muda a largura do botão ao ligar e
  desligar o carregamento" (e Vitest `rf-button.spec.ts` se o indicador passar a reservar o espaço por CSS).

### QA-W2-02  `rf-button` como âncora com `loading` não bloqueia o clique do meio nem o `Ctrl+clique` (confirmado por leitura)
- **Severidade:** Média (não reproduzido no componente; confirmado por leitura e por equivalência)        **Sessão:** S7
  **Frequência:** o equivalente reproduz sempre (1 de 1)
- **Ambiente:** Chrome 158, 1280x720. Componente: `src/app/shared/ui/rf-button/rf-button.ts`. Equivalente no app:
  `http://127.0.0.1:4207/investimentos`, link "Pular para o conteúdo".
- **Passos:** 1. O bloqueio do `loading` é um `click` registrado na captura que chama `preventDefault()` e
  `stopImmediatePropagation()` (`rf-button.ts` linhas 57 a 62); não há ouvinte de `auxclick`. 2. Prova do mecanismo no app: em
  `/investimentos`, `Tab` (mostra o link "Pular para o conteúdo", cujo `click` também faz `preventDefault`), clicar com o
  **botão do meio** no link. 3. Uma aba nova abre em `http://127.0.0.1:4207/#conteudo` e mostra "Apresentação".
- **Esperado:** com `loading`, nenhuma ação por nenhum caminho (spec W2 P6, e o contrato de proteção contra duplo envio).
- **Obtido:** o clique do meio ignora o `preventDefault` do `click` (é um `auxclick`); numa `<a href>` o navegador abre
  o destino. Não consegui ligar `loading` numa âncora: as histórias "Como âncora" e "Link em frase" têm template fixo e o
  app não tem botão na W2. **Não reproduzido no componente.**
- **Captura:** sem imagem; saída do equivalente: `{"url":"http://127.0.0.1:4207/#conteudo","h1":"Apresentação"}`.
- **Teste que provaria a correção:** Vitest `rf-button.spec.ts`, "âncora em carregamento também bloqueia o evento auxclick" (despachar
  `auxclick` com `button: 1` e conferir `defaultPrevented`); e Playwright com a história "Como âncora" aceitando `loading`,
  "clique do meio em âncora em carregamento não abre aba".

### QA-W2-03  `rf-composition-bar` mostra "R$ NaN" e "R$ ∞" e, com `Infinity`, 4 erros de console
- **Severidade:** Média        **Sessão:** S11        **Frequência:** sempre
- **Ambiente:** Chrome 158, 1280x720, movimento permitido;
  `http://127.0.0.1:6107/iframe.html?id=componentes-barra-de-composição--investimento-tipico&viewMode=story`; args alterados por F9
- **Passos:** 1. Abrir a história. 2. F9 com `{total:100, segments:[{kind:'invested',label:'A',amount:NaN},{kind:'net-yield',label:'B',amount:30}]}`.
  3. Ler a legenda. 4. F9 com `amount: Infinity`. 5. Ler o console.
- **Esperado:** nenhum "NaN" visível e nenhum erro de console com entrada inválida. Fonte: roteiro S11 ("exceção ou erro
  de console com entrada inválida; `<rect>` com largura inválida") e o princípio do `DESIGN.md` de nunca mostrar valor inventado
  ou quebrado; UI-01 (sem valor mostra "—").
- **Obtido:** `NaN` mostra **"A R$ NaN"** na legenda (o segmento some da barra); `Infinity` mostra "A R$ ∞", desenha
  `width="Infinity%"` e gera 4 erros: `<rect> attribute width: Expected length, "Infinity%"`, `<rect> attribute x`,
  `<line> attribute x1` e `x2`; `null` deixa o valor em branco; negativo mostra "-R$ 50,00" (hífen e sem espaço, enquanto o resto
  usa "−" e espaço). A entrada é inválida pelo tipo (`number` finito vindo da API), por isso Média e não Alta.
- **Captura:** sem imagem; saída do F9 no `<qa>` (mensagens de console: `Error: <rect> attribute width: Expected length, "Infinity%".`).
- **Teste que provaria a correção:** Vitest `rf-composition-bar.spec.ts`, "trata valor não finito como sem valor, sem
  texto NaN e sem atributo inválido no SVG".

### Baixa

### QA-W2-04  O link "Pular para o conteúdo" tem `href` que abre a rota `/` fora do clique
- **Severidade:** Baixa        **Sessão:** S1/S2        **Frequência:** sempre
- **Ambiente:** Chrome 158, 1280x720; `http://127.0.0.1:4207/investimentos`
- **Passos:** 1. Abrir a página e apertar `Tab` (o link aparece). 2. Clicar nele com o botão do meio (ou "Abrir em nova aba").
- **Esperado:** abrir `/investimentos#conteudo`, ou, como nenhum destino faz sentido fora da página, não ser um link que abre outra
  rota. WCAG 2.4.1 (o bloco "pular" deve funcionar por qualquer ativação).
- **Obtido:** o `href` resolvido é `http://127.0.0.1:4207/#conteudo` (o documento tem `<base href="/">`); a aba nova carrega
  `/` com `<h1>` "Apresentação". Com clique simples ou `Enter` funciona (o foco vai ao `<main id="conteudo">`, URL fica em
  `/investimentos`).
- **Captura:** sem imagem; `browser_run_code_unsafe` com `click({button:'middle'})` devolveu
  `{"url":"http://127.0.0.1:4207/#conteudo","h1":"Apresentação"}`.
- **Teste que provaria a correção:** Playwright `e2e/shell.spec.ts`, "o link de pular aponta para o conteúdo da rota atual e não
  para a raiz".

### QA-W2-05  Hover fica preso depois do toque em `rf-button` (e nas regras de `rf-choice` e `rf-nav`)
- **Severidade:** Baixa        **Sessão:** S2/S7        **Frequência:** sempre
- **Ambiente:** Chrome 158 com `emulate` `390x844x3,mobile,touch`;
  `http://127.0.0.1:6107/iframe.html?id=componentes-botão--secundario&viewMode=story`
- **Passos:** 1. Medir `getComputedStyle(botão).backgroundColor`: `rgba(0, 0, 0, 0)`. 2. Tocar no botão (`click` do MCP com toque).
  3. Esperar 500 ms e medir.
- **Esperado:** `:hover` só onde há ponteiro que paira (`@media (hover: hover)`). Fonte: bom senso de interface móvel e roteiro S2
  ("hover grudado depois do toque", Baixa).
- **Obtido:** `matchMedia('(hover:hover)')` é `false`, mas o botão fica com `:hover` verdadeiro e `rgb(17, 22, 28)`
  (`--color-surface-hover`) até tocar em outro lugar. As regras de `:hover` de `rf-button.scss`, `rf-choice.scss`
  (cartão e pílula) e `rf-nav.scss` não estão dentro de `@media (hover: hover)`. Na navegação do app não se vê (o item tocado vira
  o ativo e a regra exclui o ativo).
- **Captura:** sem imagem; saída: `{"bg":"rgb(17, 22, 28)","hover":true,"hoverMedia":false}`.
- **Teste que provaria a correção:** Playwright `e2e/componentes/botao.spec.ts` com contexto `hasTouch`, "o toque não deixa o botão em
  estado de hover" (tocar, mover o foco e comparar o `background-color`).

### QA-W2-06  Palavra longa sem espaço estoura a largura (botão, cartão, pílula, legenda da barra)
- **Severidade:** Baixa (borda extrema; o texto real tem espaços)        **Sessão:** S7, S9, S11        **Frequência:** sempre
- **Ambiente:** Chrome 158, 360x640 e 320x640, escuro; histórias Primário, Cartões com descrição, Pílulas e Barra de composição
- **Passos:** 1. F9 `label: 'X'.repeat(120)` no Primário. 2. F9 `options: [{value:'a',label:'Z'.repeat(60)}, ...]` em Cartões e
  Pílulas. 3. F9 `segments` com `label: 'Rótulo ' + 'W'.repeat(80)` na Barra. 4. Rodar F1.
- **Esperado:** o texto quebra dentro do componente, sem rolagem horizontal em 360 a 1440. Fonte: RNF-03 e WCAG 1.4.10 (reflow).
- **Obtido:** botão 1345 px, `scrollWidth` 1377 contra 345 (360 px); cartões e pílulas com 620 e 550 px contra 375, 345 e 305;
  legenda da barra com `scrollWidth` 1082 contra 345 e 305; a barra com 1,79e308 dá 5077 contra 1265. Nenhum componente
  tem `overflow-wrap`. Com espaços tudo quebra bem.
- **Captura:** `<qa>\s9-cards-long-320.png`, `<qa>\s7-labelseq-320.png`, `<qa>\s11-longlabel-320.png`.
- **Teste que provaria a correção:** Playwright `e2e/componentes/reflow.spec.ts`, "texto sem espaço não cria rolagem horizontal em
  320 px" (uma história por componente).

### QA-W2-07  A história do `rf-nav` troca a URL do iframe e recarregar dá 404
- **Severidade:** Baixa        **Sessão:** S14 (incidental da S13)        **Frequência:** sempre
- **Ambiente:** Chrome 158; `http://127.0.0.1:6107/iframe.html?id=componentes-navegação--desktop&viewMode=story`
- **Passos:** 1. Abrir a história. 2. Observar `location.href`. 3. `Tab` e `Enter` no primeiro item. 4. Recarregar o iframe.
- **Esperado:** a história não muda a URL do documento; recarregar mostra a mesma história.
- **Obtido:** ao abrir, `location.href` já é `http://127.0.0.1:6107/investimentos` (a história navega o Router para marcar o
  ativo); depois do `Enter` vira `/inicio`; abrir `/investimentos` direto dá **404 "Não encontrado"**. No Storybook completo
  (manager) o iframe não é recarregado pela pessoa, então o efeito é só na página isolada e em ferramentas que a recarregam.
- **Captura:** sem imagem; saída: `{"href":"http://127.0.0.1:6107/investimentos","cur":["Meus investimen"]}` e `goto` devolve 404.
- **Teste que provaria a correção:** Playwright `e2e/storybook.spec.ts`, "as histórias da navegação não alteram a URL do iframe".

### QA-W2-08  Storybook isolado pede `/favicon.ico` (404, erro no console)
- **Severidade:** Baixa        **Sessão:** S0        **Frequência:** sempre
- **Ambiente:** Chrome 158; qualquer `iframe.html?id=...&viewMode=story` aberta direto
- **Passos:** 1. Abrir `http://127.0.0.1:6107/iframe.html?id=fundamentos-movimento--catalogo&viewMode=story`. 2. Ler o console.
- **Esperado:** console sem erro (roteiro S0: 404 em recurso do próprio app é Baixa). O app tem `<link rel="icon" href="favicon.svg">`.
- **Obtido:** `Failed to load resource: the server responded with a status of 404 (Not Found) @ http://127.0.0.1:6107/favicon.ico`
  (o `iframe.html` não declara ícone; o `index.html` do manager sim). Quebra a regra "console sem erro" de quem varre as histórias.
- **Captura:** sem imagem; `browser_console_messages` com o texto acima.
- **Teste que provaria a correção:** Playwright `e2e/storybook.spec.ts`, "abrir uma história isolada não gera erro de console".

### QA-W2-09  Com o espaçamento de texto, "Investimentos" passa da coluna da barra em 360 e 320 px
- **Severidade:** Baixa        **Sessão:** S4        **Frequência:** sempre
- **Ambiente:** Chrome 158, 360x640 e 320x640, escuro; `http://127.0.0.1:4207/investimentos`; F8 aplicado
- **Passos:** 1. Abrir a página e injetar o `<style>` do F8. 2. Medir o `span` "Investimentos" e o `<a>` pai.
- **Esperado:** o texto cabe na sua coluna ou quebra (WCAG 1.4.12 não exige tudo cabendo, mas não pode haver perda nem
  sobreposição).
- **Obtido:** rótulo de 92 px (peso 600) em coluna de 88 px (360) e 78 px (320): sobra 2 a 7 px para os lados; no 320 o rótulo encosta
  em "Depósitos" (texto de 75 a 167 e de 167 a 231). Sem corte e sem sobreposição; "CDI e inflação" quebra em duas linhas (item
  de 57 px). Não perde informação, mas fica no limite.
- **Captura:** `<qa>\s4-f8-shell-320.png`, `<qa>\s4-f8-shell-360.png`.
- **Teste que provaria a correção:** Playwright `e2e/shell.spec.ts`, "o rótulo da barra não passa da coluna com o espaçamento de
  texto da 1.4.12 em 320 px".

### QA-W2-10  As histórias "Como âncora" e "Link em frase" não respondem ao painel Controls
- **Severidade:** Baixa        **Sessão:** S7        **Frequência:** sempre
- **Ambiente:** Chrome 158; `iframe.html?id=componentes-botão--como-ancora` e `--link-em-frase`
- **Passos:** 1. Abrir a história. 2. F9 com `{loading:true}` ou `{label:'Outro'}`. 3. Ler o DOM.
- **Esperado:** os `args` declarados (`variant`, `loading`, `disabled`, `label`) agem sobre o componente, como nas demais histórias;
  assim a âncora em carregamento pode ser exercitada. Fonte: padrão do Storybook e roteiro S7.2.
- **Obtido:** o template é fixo ("Ver meus investimentos", `href="#investimentos"`); os args não mudam nada e `loading` fica sempre
  `false`. Isso impediu a verificação direta de QA-W2-02.
- **Captura:** sem imagem; saída: `{"cls":"rf-button rf-button--primary","ariaDisabled":null,...,"text":"Ver meus investimentos"}`.
- **Teste que provaria a correção:** Vitest do `.stories.ts` ou Playwright, "a história Como âncora liga o carregamento pelo arg `loading`".

### Risco

- **QA-W2-R1 Tokens de fonte em `px`; o tamanho de fonte do navegador não muda o texto (candidato CONFIRMADO).** Com `html {
  font-size: 200% }` o `h1` continua 34 px, o corpo 15 px e o rótulo da barra 11 px. O zoom do navegador (1.4.4) atende, a
  preferência de "tamanho de fonte" do sistema não. Decisão do `DESIGN.md` §5 com custo: quem aumenta só a fonte não vê efeito.
  Recomendação: decidir na W3 se corpo e rótulos migram para `rem` (o rótulo de 11 px da barra é o mais frágil: pequeno e
  sem alternativa de aumento).
- **QA-W2-R2 Troca de rota sem anúncio nem gestão de foco.** Depois de navegar com o teclado o foco fica no link da
  navegação (que continua no DOM), `document.title` muda e não há região viva (`aria-live`) nem foco ao `<h1>`.
  O leitor de tela não percebe a troca. A spec não define; decisão para a W3 (anunciar o título ou focar o `<h1>`).
- **QA-W2-R3 Ordem do `Tab` × ordem visual no celular.** A barra de navegação é a 3ª a 6ª parada no DOM e a última coisa que se
  vê (embaixo); o rodapé vem depois dela no `Tab` mas antes dela na tela. Sem perder função; WCAG 2.4.3 aceita com
  motivo, mas a pessoa que navega pela tela pula da marca para a barra e volta ao rodapé. Decisão de projeto
  (barra embaixo por ergonomia): deixar registrado.
- **QA-W2-R4 `forced-colors` perde cor onde a cor era o único traço.** Barra do celular: o traço do topo do item ativo some e
  sobra só o peso 600 e o `aria-current`; erro do campo: a borda coral some e a mensagem fica com a aparência da dica (só a
  redação e `aria-invalid` distinguem); botão em carregamento: o indicador some e sobra o rótulo; esqueleto: tela vazia.
  Toda a informação continua legível e o foco é visível, então é Risco e não bug. Recomendação: um prefixo "Erro:" ou ícone na
  mensagem de erro do campo (útil também sem `forced-colors`) e um traço em `border` no item ativo da barra.
- **QA-W2-R5 `rf-composition-bar`: segmento minúsculo invisível e soma diferente do total.** Valor maior que zero e menor que 1 px
  desaparece sob a linha de separação (a legenda diz "+ R$ 0,01"); soma maior que o total recorta o fim (80 + 60 de 100 mostra 80/20 contra
  80 e 60 na legenda). É o que a spec manda (sem mínimo, sem normalizar). Recomendação ao decidir: largura mínima de 1 a 2 px
  para valor positivo e, se a soma exceder o total, erro de desenvolvimento no console em vez de recortar em silêncio.

Também registrados como risco, sem número: **hover real e teclado virtual do celular** (sem emulação confiável); **zoom real do
navegador (Ctrl e +)**, simulado só por tamanho de janela e escala; **carga fria com transição de tela** (a primeira navegação
também faz fade quando o movimento é permitido; informação, não defeito).

## 4. Candidatos do roteiro

| Candidato | Resultado |
|---|---|
| Borda do `rf-choice` como único limite e possivelmente abaixo de 3:1 | **DESCARTADO.** 3,28:1 (cartão sobre `surface`) e 3,41:1 (pílula sobre `bg`), borda `--color-border-field`. Recomendo incluir o par no `check:contrast` |
| Clique do meio em âncora em carregamento | **CONFIRMADO POR LEITURA** (só `click` em captura, sem `auxclick`), e a mesma falha reproduzida no link "Pular" do app. Não reproduzido no componente (histórias de âncora com template fixo). QA-W2-02, Média |
| Tokens de fonte em px e texto ampliado | **CONFIRMADO** como Risco (R1) |
| Rótulo "CDI e inflação" cortado na barra com zoom | **DESCARTADO** (cabe em 200% e 400%; com F8 quebra, não corta); frágil, folga de 1 px a 400% |
| Rádios de grupos diferentes com o mesmo `name` | **DESCARTADO** (`name` único por instância: `rf-choice-1`, `-2`, `-3`) |

## 5. Dados criados

Nenhum. A W2 não grava nada; todo o dado de teste foi alterado em memória pelo F9. Nada com o prefixo `QA-` foi necessário.

## 6. `NÃO EXECUTADO` e pendências

| Item | Motivo |
|---|---|
| S3 Rotas inexistentes, recarga em rota funda, histórico | Fora da versão enxuta (decisão do Matheus). Recarga direta de 10 rotas e a navegação entre elas já passaram na S2/S5 |
| S8 `rf-field`; S10 `rf-amount`; S12 `rf-notice` e `rf-skeleton`; S13 `rf-nav` no Storybook | Fora da versão enxuta. Cobertura parcial incidental: `axe` (0 violações), contraste e `forced-colors` das histórias de campo, aviso e esqueleto |
| S15 Documentação "Teclado" | Fora da versão enxuta |
| S16 Leitor de tela | Fora da versão enxuta; árvore do Chrome (decisão 4) usada apenas incidentalmente |
| S17 Firefox | **Pendência para a W3** (decisão 3): entra com as jornadas no Playwright. Dependem de recurso novo: `:has(:focus-visible)` do cartão, `animation-timeline` em `@supports`, `document.startViewTransition` (cair para troca sem transição, sem erro), `color-scheme: dark` em `date` e `select`, `forced-colors` ("Cores personalizadas"), `env(safe-area-inset-bottom)`. Edge e WebKit também não executados |
| Área segura do iPhone, teclado virtual, hover de dispositivo real, zoom real (Ctrl e +) | Sem emulação confiável; só risco |
| Âncora em carregamento no componente | Histórias com template fixo (QA-W2-10); coberto por leitura em QA-W2-02 |
| Rota desconhecida | Da W3, por decisão da spec; só descrita no roteiro, não executada (S3) |

## 7. Veredito

**SEM BUGS BLOQUEANTES.**

Nenhum achado Alta. Para o Matheus decidir: (1) se QA-W2-01 (botão de carregamento maior) e QA-W2-02 (âncora em carregamento e
`auxclick`) entram antes de a W3 usar o botão em formulário; (2) se o par da borda do `rf-choice` entra no `check:contrast`;
(3) os riscos R1 a R5, em especial `rem` nos textos (R1) e anúncio de troca de rota (R2), que pedem decisão na W3.
