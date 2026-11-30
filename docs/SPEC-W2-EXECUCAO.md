# Spec de execução — W2 Design system

Status: aprovada

Revisada pelo `revisor-arquitetura` e pelo `revisor-ux` e aprovada pelo Matheus em 27/11/2026. Os achados incorporados e
os não incorporados estão em "Revisão da spec", no fim; as decisões da aprovação, em "Decisões do Matheus na
aprovação".

## Contexto

A W1 entregou o projeto Angular 22 com fronteiras verificadas, envelope, pipes pt-BR, shell sem estilo e CI. A W2 dá
ao app o visual do `DESIGN.md`: tokens em três níveis, fontes próprias, os 8 componentes de `shared/ui`, o catálogo de
movimento, o Storybook e a configuração do Playwright. As rotas e as pastas da W1 passam a ter os nomes da D-09 e da
D-03, revistas em 27/11/2026. Nenhuma tela com dados sai desta fase: as páginas continuam com só o `<h1>`, agora
dentro de um shell com o visual do canvas.

Fontes: `ROADMAP.md` (W2), `ARQUITETURA.md` (D-03, D-07, D-09, D-10, D-11, D-13, D-14), `DESIGN.md` (seções 3 a 6, 9,
10.1 e 12), `ESPECIFICACAO.md` (CA-24 a CA-26, UI-01, UI-09) e o canvas "Rende — telas do app" (artboards `Main` e
`CelularInicio`, para o shell).

Estado conferido em 27/11/2026:

- Branch `w2-design-system`, igual a `origin/w2-design-system`. Fora do código, a árvore tem o `ROADMAP.md` (critério
  de CI da W1 marcado) e esta spec, que podem ir num commit separado da W2.
- W1 com todos os critérios marcados (o do CI confirmado pelo Matheus: PR #1, run 44011360924).
- Linha de base: lint, stylelint e build verdes; **71 testes** em 11 arquivos; bundle inicial **65,35 kB** comprimido
  (241,63 kB bruto); `styles.css` vazio.
- API do Compose no ar (`GET /health` 200). A W2 não chama a API.
- Contraste da tabela 4.2 do `DESIGN.md` recalculado com a fórmula do WCAG: todos os valores batem.

## Fora de escopo

- Qualquer tela com dados, store, `httpResource` ou chamada à API (W3 em diante).
- Rota desconhecida (`**`) e retry de rede: continuam na W3 (decisão de 16/11/2026).
- Os componentes da seção 10.2 do `DESIGN.md` (tabela, régua de IR, gráfico de projeção, diálogo, gráfico mensal).
- Ligação do `rf-field` com Signal Forms e o campo de dinheiro da UI-10 (conversão de "1.234,56"): W4. Na W2 o
  `rf-field` é a moldura do campo em volta do controle nativo.
- Número que sobe de zero até o valor (`DESIGN.md`, seção 9): precisa de script por quadro, e a primeira tela que o usa
  é a Início (W3). Com isso, **a W2 cobre a metade de animação do CA-26**; a metade "os números aparecem já no valor
  final" fecha na W3, com teste próprio (animação por script não aparece em `document.getAnimations()`). O `rf-amount`
  já sai com o bloco visual em `aria-hidden` e o valor em texto para leitor, que é o ponto de extensão.
- Exclusividade dos filtros "Sem Imposto de Renda" e "Protege da inflação" (CA-13): decisão da W4. O `rf-choice` em
  pílulas da W2 aceita várias ligadas, como o `DESIGN.md` descreve (`aria-pressed`).
- Seções da Apresentação por rolagem: o mixin entra no catálogo agora; a página que o usa é da W5. A Apresentação fica
  dentro do shell na W2; a W5 decide o layout dela.
- `axe` nos testes de ponta a ponta e a stack do Compose no Playwright (W3).
- Firefox e Edge no Playwright: a W2 configura só o Chromium; os outros entram com as jornadas.
- Modo claro (D-10). Qualquer alteração em `../renda-fixa-api` (D-01).

## Decisões citadas

D-01, D-02 (standalone, zoneless, OnPush, signals), D-03 (pastas revistas e fronteiras), D-07 (geometria da barra de
composição é a única conta), D-09 (rotas revistas), D-10 (visual próprio, CDK, tokens em três níveis, SCSS com BEM e
Stylelint, só escuro, fontes servidas pelo app, Storybook, SVG próprio), D-11 (WCAG 2.2 AA, movimento reduzido,
equivalente textual de gráfico), D-12, D-13 (Vitest, Playwright com locale, fuso, escuro e movimento reduzido,
cobertura de 80%), D-14 (CI com build do Storybook e ponta a ponta), D-17.

## Dependências npm autorizadas

Versões exatas, conferidas no registro npm em 27/11/2026. O Angular fica em 22.2.6 e 22.2.7 (já existe 22.3.0, mas
subir o framework não é escopo desta fase). Onde o pacote é recente, a versão tem pelo menos duas semanas.

Produção:

| Pacote | Versão | Motivo |
|---|---|---|
| `@angular/cdk` | 22.2.6 | `LiveAnnouncer` do `rf-notice` e o mixin `a11y-visually-hidden` (D-10) |
| `@angular/forms` | 22.2.6 | peer obrigatório do CDK 22.2.6. Nenhum código da W2 o importa; a W4 o usa (D-08) |
| `@fontsource/space-grotesk` | 5.3.0 | títulos, só `latin-500` e `latin-600` |
| `@fontsource/inter` | 5.3.0 | texto, `latin-400`, `latin-500` e `latin-600` |
| `@fontsource/jetbrains-mono` | 5.3.0 | números, `latin-400` e `latin-500` |

Desenvolvimento:

| Pacote | Versão | Motivo |
|---|---|---|
| `storybook` | 10.6.7 | catálogo dos componentes (D-10). A 10.6.8 e a 10.6.9 saíram há menos de duas semanas |
| `@storybook/angular` | 10.6.7 | framework do Storybook para Angular |
| `@storybook/addon-docs` | 10.6.7 | página de documentação de cada componente (estados e teclado). Traz `react` e `react-dom` como dependências dele, só no desenvolvimento |
| `@storybook/addon-a11y` | 10.6.7 | `axe` no painel de cada história, como apoio do revisor de UX |
| `@angular-devkit/build-angular` | 22.2.7 | peer obrigatório do `@storybook/angular` (builder com webpack). Depende do mesmo `@angular/build` 22.2.7 do app e não o substitui |
| `@angular/platform-browser-dynamic` | 22.2.6 | peer obrigatório do `@storybook/angular` |
| `@playwright/test` | 1.65.1 | configuração do Playwright e testes de movimento, fontes e teclado (D-13) |

Notas:

- Os outros peers do `@storybook/angular` (`@angular-devkit/core` e `@angular-devkit/architect`) já chegam pelo
  `@angular/cli` 22.2.7. `zone.js` e `@angular/animations` são peers opcionais e não entram.
- **Angular Aria fica de fora nesta fase.** Nenhum dos 8 componentes o usa (o `DESIGN.md` pede `<select>` e rádio
  nativos; o `rf-nav` são links, não abas). Entra com o primeiro componente que precisar, hoje o combobox da busca de
  investimento da W4. Ver "Pontos para o Matheus decidir", item 2.
- **Sem compodoc** (`compodoc: false`; `argTypes` declarados à mão). **Sem plugin de Stylelint** (regras nativas, P3).
  **Sem test-runner do Storybook**: os `play` e o teclado são provados pelo Playwright (P9).
- **Zoneless no Storybook:** o builder 10.6.7 tem `experimentalZoneless`, `true` por padrão no Angular 21 ou mais, e
  injeta o `provideZonelessChangeDetection` sozinho. A spec o declara explícito. Se mesmo assim não renderizar sem
  zone, o P4 para e reporta.
- **`ngServerMode` no Storybook** (decisão do orquestrador na implementação do P4, 28/11/2026): o `@angular/core`
  22.2.6 lê o global `ngServerMode` sem `typeof`; o esbuild do app o define, mas o builder webpack do
  `@storybook/angular` 10.6.7 não, e toda história falha com `ReferenceError`. O `.storybook/preview.ts` define
  `ngServerMode = false` no topo, com comentário. É o mesmo valor que o build do app usa e fica só na ferramenta. As
  alternativas pediam importar o `webpack` transitivo (`DefinePlugin`) ou subir o Storybook para uma versão com menos
  de duas semanas. Revisitar quando o Storybook for atualizado.
- **Navegador do Playwright:** só o Chromium (`npx playwright install chromium`; no CI, `--with-deps chromium`).

## Implementação

Regras para todos os passos:

- Testes antes do código quando o passo tem código testável; sem `git add` nem commit; nada fora do que o passo lista.
- Ao final de cada passo: `npm run lint`, `lint:styles`, `typecheck`, `test`, `build` e `build:budget` verdes, e o
  build sem warning (atenção ao orçamento `anyComponentStyle` de 4 kB). A contagem de testes não cai (exceto onde o
  passo troca um teste por outro, e o relatório diz qual).
- Componentes em `shared/ui/<nome>/` com `.ts`, `.html`, `.scss`, `.spec.ts` e `.stories.ts`. As histórias de cada
  componente saem no mesmo passo do componente, uma por estado da tabela 10.1, com a seção **"Teclado"** na página de
  documentação.
- Nenhuma cor em atributo de SVG (`fill`, `stroke`) nem em `[style.*]`: cor por classe com token ou `currentColor`.
  Única exceção: `public/favicon.svg`, que não lê custom property, com os hexadecimais da tabela 4.1.
- Seletor com prefixo `rf`. Textos em português.

### P1 — Rotas, pastas e navegação revistas (mecânico)

- Pastas renomeadas para a D-03: `carteira` vira `inicio`, `titulos` vira `investimentos`, `aportes` vira
  `depositos`, `indexadores` vira `cdi-e-inflacao`. A `projecao` some: o Detalhe é `investimentos/:id`. Novas:
  `apresentacao` e `sobre`. Constantes e componentes com nomes em inglês que acompanhem (`HOME_ROUTES`,
  `InvestmentsPage`, etc.).
- Rotas da D-09, cada feature sob demanda por `loadChildren`:

  | Rota | Página (`<h1>`) | `title` |
  |---|---|---|
  | `/` | Apresentação | `Rende` |
  | `/inicio` | Início | `Início — Rende` |
  | `/investimentos` | Meus investimentos | `Meus investimentos — Rende` |
  | `/investimentos/novo` | Cadastrar investimento | `Cadastrar investimento — Rende` |
  | `/investimentos/:id` | Detalhe do investimento | `Detalhe do investimento — Rende` |
  | `/investimentos/:id/editar` | Editar investimento | `Editar investimento — Rende` |
  | `/depositos` | Depósitos | `Depósitos — Rende` |
  | `/depositos/novo` | Registrar depósito | `Registrar depósito — Rende` |
  | `/cdi-e-inflacao` | CDI e inflação | `CDI e inflação — Rende` |
  | `/sobre-o-projeto` | Sobre o projeto | `Sobre o projeto — Rende` |

  `novo` vem antes de `:id`. A raiz deixa de redirecionar. `index.html` com o título `Rende`.
- Links da navegação, na ordem do canvas: Início, Meus investimentos, Depósitos, CDI e inflação. Ficam no HTML do
  shell até o P8 os passar para o `rf-nav`. O nome do app no cabeçalho passa de "Renda Fixa" para "Rende".
- Os testes da W1 que citam rotas, links e o nome antigo (T-19 a T-22, T-30 e os dois sem número em `shell.spec.ts` e
  `app.spec.ts`) são reescritos antes da mudança no código.

Pronto quando: as rotas da tabela abrem a página certa com o `title` certo; nenhuma referência a `carteira`, `titulos`,
`aportes`, `projecao`, `indexadores`, `posicoes` ou "Renda Fixa" em `src/`.

### P2 — Tokens em três níveis e fontes

Em `src/styles/`, importado pelo `styles.scss`:

- `tokens/_primitives.scss`, em `:root`:
  - as 16 cores da tabela 4.1 (`--palette-*`);
  - espaço `--space-1` a `--space-10`, `--radius-control`, `--radius-card`, `--radius-pill`, `--radius-round` (50%),
    `--border-width`, `--content-max`, `--touch-min` (seção 6);
  - tipo: famílias (`--font-family-heading`, `-body`, `-mono`), pesos (`--font-weight-regular`, `-medium`,
    `-semibold`), a escala da seção 5 como pares (`--font-size-body` e `--line-height-body`, etc.) e espaçamento entre
    letras (`--tracking-tight` −0,03em do número dominante, `--tracking-brand` −0,01em da marca, do canvas);
  - movimento: as cinco durações e `--ease-out` da seção 9, mais `--duration-shimmer` (1,4 s), `--motion-rise` (12 px)
    e `--delay-step` (60 ms);
  - medidas de componente que o Stylelint obriga a virar token: `--focus-ring-width` (2 px), `--focus-offset` (1 px),
    `--focus-offset-strong` (3 px), `--nav-indicator-width` (2 px), `--nav-bar-height` (barra inferior do celular),
    `--chart-gap` (2 px), `--z-nav`.
- `tokens/_semantic.scss`: os 20 tokens da tabela 4.2 (`--color-*`), cada um apontando para um primitivo, mais
  `--color-pulse-primary` e `--color-pulse-secondary` (pulso do botão). **O "branco" do pulso no primário é o
  `--palette-fog-50`**, o branco da paleta: a tabela 4.1 não tem `#FFFFFF`, e a spec não cria cor fora dela. Os
  componentes usam só os semânticos (e os de espaço, forma, tipo e movimento).
- Tokens de componente (nível 3): no `:host` de cada componente (`--rf-button-bg`, etc.), sempre apontando para um
  semântico.
- `_breakpoints.scss`: o limite de 640 px como mixin (`@include bp.mobile { ... }`). Custom property não funciona em
  `@media`, por isso o breakpoint é a única medida em variável SCSS. `stylePreprocessorOptions.includePaths` com
  `src/styles` no `angular.json`. `--font-size-display` muda para 40 px no celular no próprio arquivo de tokens.
- `_base.scss`: `body` com `--color-bg`, `--color-text`, Inter e `--font-size-body`; `color-scheme: dark`; foco
  visível global (`:focus-visible` com anel `--focus-ring-width` em `--color-focus` e `--focus-offset`); a classe
  `cdk-visually-hidden` pelo mixin `cdk.a11y-visually-hidden()` (texto só para leitor de tela); no celular,
  `scroll-padding-bottom` com `--nav-bar-height` mais `env(safe-area-inset-bottom)`, para o elemento focado nunca ficar
  atrás da barra fixa (WCAG 2.4.11).
- `index.html`: `viewport-fit=cover` no `<meta name="viewport">`.
- Fontes: os `latin-<peso>.css` do Fontsource no array `styles` do `angular.json` (o build copia os `.woff2` para
  `dist/`). Nenhum `<link>` para fora. O passo confere o `font-display: swap` dos CSS do Fontsource.
- `scripts/check-contrast.mjs` (só `node:fs`): resolve cada semântico até o hexadecimal e calcula a razão do WCAG.
  Imprime a tabela e falha abaixo do mínimo. Script `check:contrast`. Pares:
  - **4,5:1 (texto):** `text` e `text-muted` sobre `bg`, `surface`, `surface-hover`, `track` e `danger-bg`; `accent`
    e `accent-hover` sobre `bg` e `surface`; `accent` sobre `surface-hover` e `danger-bg`; `positive` e `negative`
    sobre `bg` e `surface`; `negative` sobre `danger-bg`; `on-accent` sobre `accent` e `accent-hover`.
  - **3:1 (limite de componente e gráfico):** `border-field` sobre `bg` e `surface`; `negative` sobre `surface` (borda
    do campo com erro); `focus` sobre `bg` e `surface`; `chart-invested`, `chart-yield` e `chart-tax` sobre `track`.
- `scripts/check-no-external.mjs` (só `node:fs`): percorre `dist/renda-fixa-web/browser` e falha se algum `.html`,
  `.css` ou `.js` tiver `fonts.googleapis.com`, `fonts.gstatic.com`, ou `url(`, `src=`, `href=` ou `@import` com
  `http://` ou `https://`. Exceção declarada: os namespaces XML (`http://www.w3.org/...`), que o Angular usa e não são
  requisições. Confere também que existe pelo menos um `.woff2` de cada família. Script `check:no-external`.

Pronto quando: `check:contrast` passa e falha se `--palette-fog-400` escurecer (testar e desfazer); `check:no-external`
passa e falha com um `@import` do Google Fonts no `styles.scss` (testar e desfazer); o bundle continua no orçamento.

### P3 — Stylelint sem valor solto (mecânico)

No `.stylelintrc.json`, para `src/**/*.scss`, com `overrides` que liberam só `src/styles/tokens/**` e
`src/styles/_breakpoints.scss`:

- Cor: `color-no-hex`, `color-named: "never"`, `function-disallowed-list` com `rgb`, `rgba`, `hsl`, `hsla`, `hwb`,
  `lab`, `lch`, `oklab`, `oklch`, `color`, `color-mix`, `light-dark`, `cubic-bezier` e `steps`.
- Medida: `unit-allowed-list: ["%", "fr", "deg"]`. Qualquer outra unidade (`px`, `rem`, `em`, `vh`, `dvh`, `ms`, `s`,
  etc.) só nos arquivos liberados. Zero sem unidade continua permitido.
- Fonte e afins: `declaration-property-value-allowed-list` para `font-family`, `font-size`, `font-weight`,
  `line-height`, `letter-spacing`, `border-radius`, `z-index`, `transition-duration` e `animation-duration`, com a
  expressão `^(var\(--|calc\(.*var\(--|inherit|initial|unset)`. `property-disallowed-list` com `font` (o atalho
  esconderia valores soltos).
- O `selector-class-pattern` de BEM da W1 continua.

Fora do alcance do Stylelint (`.html` e `.ts`), o `verificador-de-fase` faz a busca por `#[0-9a-fA-F]{3,8}\b` e
`\d+px` em `src/app/**/*.{html,ts}`, sem os specs, e registra o resultado.

Pronto quando: o Stylelint passa e o implementador mostra, com violações temporárias desfeitas em seguida, que
`color: #fff`, `padding: 12px`, `height: 10dvh`, `font-family: Arial` e `transition: color 200ms` num componente
quebram o `npm run lint:styles`, e que o mesmo valor em `tokens/_primitives.scss` passa (a fonte com família genérica
de reserva, `Arial, sans-serif`: a `font-family-no-missing-generic-family-keyword` da config padrão continua valendo
nos tokens, decisão da implementação em 27/11/2026).

### P4 — Ferramentas: Storybook e Playwright (mecânico)

Antes dos componentes, para que cada passo seguinte feche com lint e typecheck verdes.

- Instalar as dependências da tabela.
- `.storybook/main.ts` com `@storybook/angular`, `addon-docs` e `addon-a11y`. `.storybook/preview.ts` com
  `applicationConfig` (`LOCALE_ID` pt-BR, `provideRouter([])`), fundo da página `--color-bg` e `parameters.a11y`.
- Alvos `storybook` e `build-storybook` no `angular.json`, os dois com `compodoc: false`, `experimentalZoneless: true`,
  `styles` (o `styles.scss` e os CSS do Fontsource, os mesmos do app) e `stylePreprocessorOptions.includePaths:
  ["src/styles"]`. Estilos e fontes entram pelo alvo, não por import no `preview.ts`.
- `.storybook/tsconfig.json` incluindo `src/**/*.stories.ts` e `.storybook/*.ts`. `*.stories.ts` fora do
  `tsconfig.app.json` e da cobertura.
- `playwright.config.ts`: `locale: 'pt-BR'`, `timezoneId: 'America/Sao_Paulo'`, `colorScheme: 'dark'`,
  `reducedMotion: 'reduce'` (D-13, seção 12); projeto `chromium`; testes em `e2e/`; dois `webServer` com o
  `scripts/serve-static.mjs` (só `node:http` e `node:fs`): `storybook-static/` e `dist/renda-fixa-web/browser`, com
  volta para o `index.html` nas rotas. `e2e/tsconfig.json` próprio.
- `eslint.config.js`:
  - `parserOptions.project` com o `.storybook/tsconfig.json` e o `e2e/tsconfig.json`;
  - em `boundaries`, um elemento `tooling` para `.storybook/**`, `e2e/**` e `playwright.config.ts`, que pode importar
    `shared` e ninguém importa; as histórias de `shared/ui` continuam no elemento `shared` (importam só `shared` e o
    Storybook);
  - `storybook-static/**`, `playwright-report/**` e `test-results/**` no `globalIgnores` (e no `.gitignore` e no
    `.prettierignore`);
  - `@angular-eslint/component-selector` passa a aceitar `type: ['element', 'attribute']`, em kebab-case com prefixo
    `rf`, para o `rf-button` (P6). Mudança na configuração da W1, autorizada aqui.
- Script `typecheck` acrescido de `tsc --noEmit -p .storybook/tsconfig.json` e `-p e2e/tsconfig.json`.
- Scripts: `storybook`, `build-storybook`, `test:e2e` (só `playwright test`, sobre builds já feitos) e `e2e:full`
  (build do app, build do Storybook e `test:e2e`, para a máquina).
- Prova do passo: uma história mínima provisória e um teste mínimo do Playwright que a abre, os dois apagados no fim do
  passo.

Pronto quando: `build-storybook` gera o `storybook-static/` sem `zone.js`; `e2e:full` roda o teste provisório; lint,
typecheck e fronteiras passam com os arquivos novos.

### P5 — Catálogo de movimento

Em `src/styles/_motion.scss`, só CSS, sem `@angular/animations` (seção 9):

- Keyframes **globais**, no `styles.scss` (nomes com prefixo `rf-`). Os mixins dos componentes só referenciam os
  nomes, para o encapsulamento emulado não renomear nada e o CSS de cada componente ficar pequeno.
- Mixins: `enter($order)` (sobe `--motion-rise` e aparece, atraso `--delay-step` por ordem), `scroll-reveal`
  (`animation-timeline: view()` dentro de `@supports`), `grow-from-base($axis)`, `draw-line`, `shimmer`, `press`
  (afunda 3%) e `pulse($tone)`.
- **Toda animação e toda transição do app moram dentro de `@media (prefers-reduced-motion: no-preference)`**, pelo
  mixin `motion.allowed { ... }`. Fora dele o estado é o de repouso: com movimento reduzido nada roda (nem o afundar
  do botão) e nada fica invisível esperando animação.
- Troca de tela: `withViewTransitions({ onViewTransitionCreated })` no `app.config.ts`. A função, em
  `core/layout/view-transitions.ts`, chama `transition.skipTransition()` quando
  `matchMedia('(prefers-reduced-motion: reduce)')` casa. Ela recebe a janela por injeção (`DOCUMENT`), para o teste
  substituir o `matchMedia`, que o jsdom não tem.

Testes primeiro (Vitest): T-32 e T-33.

### P6 — `rf-button`, `rf-skeleton` e `rf-notice`

Testes primeiro. OnPush, signals, `input()`.

- **`rf-button`**: componente de atributo em `button[rf-button]` e `a[rf-button]`, sem trocar o elemento nativo.
  - `variant`: `primary`, `secondary`, `link`. Hover do primário em `--color-accent-hover`; estado desabilitado com
    `disabled` nativo no `<button>`.
  - `loading`: mantém o rótulo, põe `aria-disabled="true"` e acrescenta um texto `cdk-visually-hidden` "Carregando"
    dentro do botão (o `aria-busy` quase não é anunciado em botão); indicador visual com `aria-hidden`. Continua
    focável. **Bloqueio da ação:** listener de clique na fase de captura no host
    (`addEventListener('click', h, { capture: true })`) com `preventDefault()` e `stopImmediatePropagation()`
    enquanto `loading()` estiver ligado. Isso barra o `(click)` do consumidor, o `submit` do formulário e o
    `routerLink`.
  - Pressionar afunda 3% e soltar dispara o pulso (`motion.press`, `motion.pulse`), só em `primary` e `secondary`.
  - Foco: anel com `--focus-offset-strong` no primário (seção 12). Altura mínima `--touch-min` no primário, no
    secundário e no `link` solto; o `link` dentro de frase segue a exceção de alvo em linha do WCAG 2.5.8.
- **`rf-skeleton`**: `shape`: `line`, `block`, `card`; `aria-hidden="true"`; brilho com `motion.shimmer` do
  `--color-track` para o `--color-surface-hover`. A documentação mostra o padrão de uso: contêiner com
  `aria-busy="true"` e "Carregando" em `cdk-visually-hidden`.
- **`rf-notice`**: `tone` `info` ou `error`; mensagem projetada e um slot de ação (`[rfNoticeAction]`, para o "Tentar
  de novo").
  - `error`: o `role="alert"` fica **só no invólucro da mensagem**, com a ação fora dele, para o alerta não ler o
    botão. Fundo `--color-danger-bg`, borda `--color-danger-border`, texto `--color-text`, ícone coral.
  - `info`: superfície `--color-surface`, borda `--color-border-strong`, ícone gelo, sem `role`. Entrada `announce`
    (falsa por padrão): quando verdadeira, o texto projetado é anunciado uma vez com
    `LiveAnnouncer.announce(texto, 'polite')` depois do primeiro render. Só para aviso que nasce de uma ação (a
    confirmação da UI-07); os avisos fixos da seção 8 não são anunciados, a pessoa os lê no fluxo.
  - Ícones de formas diferentes no erro e na informação, com `aria-hidden`.
  - A documentação registra, para a W3: um alerta com o mesmo texto não é lido de novo; depois de um "Tentar de novo"
    que falha, o aviso precisa sair e voltar ao DOM.

### P7 — `rf-amount` e `rf-composition-bar`

Testes primeiro. Nenhuma conta de dinheiro (D-07, UI-01).

- **`rf-amount`**: `value: number | null`, `label: string`, `size` `display`, `hero` ou `body`, `approximate`
  (booleano) e conteúdo projetado para a linha de apoio.
  - Formata com o `rfCurrency` da W1 e separa os centavos **na string formatada** (a parte depois da última vírgula),
    sem aritmética.
  - **O bloco visual inteiro** (parte principal e centavos) fica com `aria-hidden="true"`, e o valor completo vai num
    `cdk-visually-hidden` ao lado: o leitor lê "R$ 51.913,12" uma vez só.
  - Em `display` e `hero`, centavos com metade do tamanho (`calc(var(--font-size-…) / 2)`) e em
    `--color-text-muted`; em `body` não separa. "cerca de" em `--font-size-body`, não no tamanho do número.
    `tabular-nums` e JetBrains Mono, com `--tracking-tight` em `display`.
  - `null`: traço visível com `aria-hidden` e "sem valor" em `cdk-visually-hidden`. Nada inventado (UI-09).
- **`rf-composition-bar`**: SVG próprio.
  - Entradas: `total` (o `grossAmount` da API, na fase que o usar) e `segments`, lista de `{ kind: 'invested' |
    'net-yield' | 'tax' | 'iof', label: string, amount: number }`. Os quatro valores vêm da API (colocou,
    `netYield`, Imposto de Renda e IOF) e somam o bruto. Rótulos do glossário 7.1: "Você colocou", "Ficou para você",
    "Imposto de Renda", "IOF". O componente nunca soma `amount` para descobrir o total.
  - **Geometria** (exceção da D-07): cada segmento tem `x` e `width` em `%` do trilho; a largura é `amount / total` e o
    `x` é a soma das frações anteriores. As duas contas são de posição, não de dinheiro, e nunca viram texto nem
    `aria-label`. A separação de `--chart-gap` é uma linha na cor da superfície sobre cada junção, em px reais (o SVG
    não escala por `viewBox`), sem tirar área dos segmentos. Se a soma das frações passar de 1, o trilho recorta
    (`overflow: hidden`), sem normalizar. `total` menor ou igual a zero desenha só o trilho.
  - Segmento com `amount` zero não é desenhado e continua na legenda. `amount` chega como magnitude; o sinal sai do
    `kind`. Se o `net-yield` chegar negativo (deflação), a legenda mostra "−" em `--color-negative` e o segmento não é
    desenhado.
  - Cores: `invested` em `--color-chart-invested`, `net-yield` em `--color-chart-yield`, `tax` e `iof` em
    `--color-chart-tax`; trilho `--color-track`. Cresce a partir da base com `motion.grow-from-base`.
  - Legenda em `<dl>` (rótulo em `<dt>`, valor em `<dd>`), com marcador de cor, JetBrains Mono e `tabular-nums`.
    Sinais da seção 4.3: "+" no `net-yield`, "−" (U+2212) no imposto e no IOF, separados do "R$" por U+00A0; valor zero
    sem sinal e em `--color-text-muted`. Cor, sinal e rótulo sempre juntos.
  - O SVG tem `role="img"` e `aria-label` curto, sem valores ("Composição do valor de hoje", por entrada `label`).
    **A legenda é o equivalente textual que a D-11 exige deste gráfico**: a W3 não precisa de um "Ver em tabela" para
    ele.

### P8 — `rf-field`, `rf-choice`, `rf-nav` e o shell

Testes primeiro.

- **`rf-field`**: moldura em volta de um `<input>` ou `<select>` nativo projetado, marcado com a diretiva
  `rfFieldControl`.
  - Entradas: `label`, `hint`, `error` (texto ou `null`), `prefix` ("R$"), `suffix` ("%") e `unitLabel` (texto só
    para leitor acrescentado ao rótulo, por exemplo ", em reais").
  - A diretiva dá `id` ao controle, liga o `<label for>`, **acrescenta** os ids da dica e do erro ao
    `aria-describedby` que o controle já tenha (sem sobrescrever) e põe `aria-invalid="true"` quando há erro.
  - Erro: borda em `--color-negative` (o `--color-danger-border` não chega a 3:1 e não serve de limite de campo) e
    mensagem logo abaixo. Borda normal em `--color-border-field`.
  - Prefixo e sufixo visíveis com `aria-hidden`; clicar neles foca o controle. Anel de foco na moldura inteira, por
    `:focus-within`.
  - A história do campo de dinheiro usa `type="text" inputmode="decimal"`, nunca `type="number"` (ele recusa
    "1.234,56", seção 10.1). `<input type="date">` estilizado com `color-scheme: dark`.
- **`rf-choice`**:
  - `mode="cards"`: `<fieldset>` com `<legend>` e rádios nativos em cartões, com o mesmo `name`. O rádio fica com
    `cdk-visually-hidden` (nunca `display: none`, que o tira do Tab). Nome acessível só pelo rótulo; a `description`
    vai por `aria-describedby`. Foco no cartão por `:has(:focus-visible)`. Marcado: borda `--color-accent` e ícone de
    marcado (pista além da cor). A seção 4.3 permite o acento em "filtro selecionado"; o cartão escolhido é registrado
    como o mesmo caso.
  - `mode="pills"`: `role="group"` com `aria-labelledby` e `<button type="button" aria-pressed>`; ligada com ícone de
    marcado além da cor; altura mínima `--touch-min`.
  - Entradas `options` (`{ value, label, description? }`) e `legend`; `model()` com o valor (em `pills`, a lista dos
    ligados).
- **`rf-nav`**: um único `<nav aria-label="Principal">` com uma lista de links, mudando só o CSS entre os tamanhos.
  - Entrada `items`: `{ label, shortLabel?, link, icon }`, com `icon` entre `home`, `list`, `plus`, `chart` (os SVG do
    artboard `CelularInicio`, `aria-hidden`, `stroke="currentColor"`). `routerLink` e `routerLinkActive` com
    `ariaCurrentWhenActive="page"`.
  - Os dois textos (`label` e `shortLabel`) são renderizados, e o que não aparece no tamanho atual fica com
    `display: none`. Assim o nome acessível é sempre o texto visível (WCAG 2.5.3).
  - Acima de 640 px: abas no topo; ativo em `--color-text` com sublinhado `--nav-indicator-width` em `--color-accent`.
  - Até 640 px: barra fixa embaixo com altura `--nav-bar-height` mais `env(safe-area-inset-bottom)` e `z-index`
    `--z-nav`; ícone e rótulo em `--font-size-micro`; ativo em `--color-accent` **com traço de
    `--nav-indicator-width` no topo do item e rótulo em `--font-weight-semibold`** (gelo contra cinza dá 2,36:1, então a
    cor sozinha não basta, WCAG 1.4.1); área de toque `--touch-min`.
- **Shell** (`core/layout/shell`):
  - Link "Pular para o conteúdo" antes do cabeçalho, visível no foco, levando ao `<main id>`.
  - Cabeçalho do artboard `Main`: "Rende" em Space Grotesk 600 com `--tracking-brand`, seguido do "+" em SVG (barra
    horizontal em `--color-chart-invested`, vertical em `--color-accent`, por classe, `aria-hidden`), como link para
    `/inicio` com nome acessível "Rende" (seção 3). Com `flex-wrap`, como no canvas, para caber em 641 px.
  - `rf-nav` com os quatro itens do P1 (`shortLabel` "Investimentos" no "Meus investimentos").
  - `<main>` com `--content-max` e margens da seção 6; no celular, `padding-bottom` com `--nav-bar-height` para a
    barra não cobrir o fim da página.
  - Rodapé com o link "Como esse projeto foi feito" para `/sobre-o-projeto` (artboard `Main`).
  - Favicon: o símbolo em `public/favicon.svg` (`#526D82` e `#A8DDF0`, tabela 4.1), no lugar do ícone do `ng new`.

### P9 — Fundamentos no Storybook e testes no navegador

- Páginas de fundamentos em `src/app/shared/ui/foundations/`: **Cores** (primitivos e semânticos com amostra e nome)
  e **Movimento** (uma amostra de cada animação do catálogo do P5). A tabela de contraste fica na saída do
  `check:contrast` e na `VALIDACAO-W2.md`, não duplicada à mão no Storybook.
- Testes do Playwright T-60 a T-75, todos sobre `iframe.html?id=…&viewMode=story` (sem a interface do Storybook) ou
  sobre o build do app. A lista de histórias vem do `index.json` do build, só as entradas `type: 'story'`.
- Uma história com `play` só passa se o `play` terminar: o teste espera o evento `storyRendered` do canal do preview e
  falha com `playFunctionThrewException` ou `storyThrewException`.

### P10 — CI e documentação (mecânico)

- `ci.yml`: depois de `build:budget`, os passos `check:contrast`, `check:no-external`, `build-storybook`, instalação do
  Chromium (`npx playwright install --with-deps chromium`) e `test:e2e` (sobre os builds já feitos, sem refazê-los).
  Relatório do Playwright como artefato só em falha. `timeout-minutes` revisto (30) ou ponta a ponta num job próprio,
  à escolha do implementador, com o motivo no relatório. Actions novas fixadas por SHA obtido com `git ls-remote
  --tags`.
- `README.md`, seção "Desenvolvimento": `npm run storybook`, `e2e:full`, `test:e2e` e a instalação do Chromium.
- `CLAUDE.md`, "Verificação visual": componente de `shared/ui` é conferido no Storybook (captura da história em 1280 e
  390 px); o shell é conferido contra os artboards `Main` e `CelularInicio`.

## Testes

A W2 cobre a metade de animação do CA-26 (a dos números fecha na W3) e começa o CA-24 nos componentes. Teclado de
verdade (Enter, Espaço, Tab, setas) é provado no Playwright, porque o jsdom não executa a ativação nativa nem move o
foco com Tab. No Vitest fica o que o jsdom prova: estrutura, atributos, estado e eventos.

| Critério do ROADMAP | Evidência |
|---|---|
| Nenhuma cor, medida ou fonte solta no SCSS (Stylelint) | `lint:styles` no CI; verificador põe `#fff`, `12px`, `10dvh`, `Arial` e `200ms` num componente, registra a falha e desfaz; busca de hex e px em `.html` e `.ts` |
| Os 8 componentes no Storybook, cada um com estados e uso por teclado | `build-storybook` no CI; T-61 (todas as histórias abrem e os `play` terminam); páginas "Teclado"; T-68 a T-75 (teclado no navegador); T-34 a T-59 (Vitest) |
| Contraste dos tokens semânticos dentro do WCAG 2.2 AA (tabela 4.2) | `check:contrast` no CI, com a tabela impressa; verificador escurece um primitivo, registra a falha e desfaz |
| Nenhuma requisição a CDN de fontes no build | `check:no-external` no CI; T-63 no navegador |
| Com movimento reduzido, nenhuma animação roda (CA-26, metade de animação) | T-60 e T-62, com as contraprovas T-64 e T-67 |

Valores esperados de moeda nos testes escrevem ` ` entre "R$" e o número, como T-10 a T-12.

Testes do P1 (reescrita dos da W1):

- T-19 o shell mostra a navegação "Principal" com Início, Meus investimentos, Depósitos e CDI e inflação, cada um com
  o destino certo
- T-20 a raiz mostra a Apresentação, sem redirecionar
- T-21 cada rota da tabela do P1 carrega a página da feature e mostra o `<h1>` dela
- T-22 o link da rota ativa recebe `aria-current="page"`
- T-30 cada rota tem o `title` da tabela
- Os dois testes sem número de `shell.spec.ts` e `app.spec.ts` passam a esperar "Rende"

Testes do P5:

- T-32 com `prefers-reduced-motion: reduce` (`matchMedia` substituído), a função chama `skipTransition()` do
  `ViewTransitionInfo` falso
- T-33 sem movimento reduzido, a mesma função não chama `skipTransition()`

Testes do P6:

- T-34 `rf-button` em `<button>` aplica a classe da variante e continua sendo o `<button>` nativo, sem `tabindex`
- T-35 `rf-button` em `<a>` continua sendo um link com `href`
- T-36 `rf-button` em carregamento põe `aria-disabled`, mantém o rótulo, acrescenta "Carregando" só para leitor e
  continua focável (`focus()` funciona)
- T-37 `rf-button` em carregamento barra o `(click)` do consumidor, o `submit` de um `<form>` e a navegação de um `<a>`
  com `routerLink`; fora do carregamento, os três funcionam
- T-38 `rf-skeleton` renderiza o formato pedido com `aria-hidden="true"`
- T-39 `rf-notice` de erro tem `role="alert"` só no invólucro da mensagem, e a ação projetada fica fora dele
- T-40 `rf-notice` de informação com `announce` anuncia o texto uma vez em `polite`, mesmo depois de um segundo ciclo de
  detecção de mudanças (`LiveAnnouncer` substituído por `vi.fn()`)
- T-41 `rf-notice` de informação sem `announce` não chama o `LiveAnnouncer` e não tem `role`
- T-42 `rf-notice` mostra a ação projetada como elemento focável

Testes do P7:

- T-43 `rf-amount` em `display` mostra `R$ 51.913` e `,12` em marcação separada, o bloco visual inteiro com
  `aria-hidden`, e `R$ 51.913,12` num único texto só para leitor
- T-44 `rf-amount` com `approximate` mostra "cerca de" antes do valor, para o olho e para o leitor
- T-45 `rf-amount` com `value` nulo mostra o traço e "sem valor" só para leitor, sem número (UI-09)
- T-46 `rf-amount` em `body` não separa os centavos
- T-47 `rf-composition-bar` com `total` 52426 e segmentos 48200, 3713.12, 512.88 e 0 desenha três retângulos; o de
  48200 tem a largura `48200 / 52426` do trilho e o segundo começa onde o primeiro termina
- T-48 o segmento de `amount` zero não é desenhado e continua na legenda, como `R$ 0,00` sem sinal
- T-49 com `total` zero desenha só o trilho, sem erro
- T-50 a legenda é uma `<dl>` com "Ficou para você" `+ R$ 3.713,12` e "Imposto de Renda"
  `− R$ 512,88`, com o sinal U+2212
- T-51 o `aria-label` do SVG é o rótulo curto, sem valores, e nenhum percentual aparece no texto do componente (D-07)
- T-76 `net-yield` negativo sai na legenda com "−" e a classe de negativo, e não é desenhado

Testes do P8:

- T-52 `rf-field` liga o rótulo ao controle projetado (`for` e `id`) e acrescenta o `unitLabel` só para leitor
- T-53 `rf-field` com dica acrescenta o id dela ao `aria-describedby`, preservando um id que o controle já tinha
- T-54 `rf-field` com erro põe `aria-invalid="true"`, mostra a mensagem e acrescenta o id dela; sem erro, tira os dois
- T-55 `rf-field` mostra prefixo e sufixo com `aria-hidden`, e clicar no prefixo foca o controle
- T-56 `rf-choice` em cartões usa `<fieldset>`, `<legend>` e rádios nativos com o mesmo `name`, a descrição no
  `aria-describedby`, e escolher uma opção atualiza o `model()`
- T-57 `rf-choice` em pílulas tem `role="group"` com rótulo, alterna `aria-pressed` no clique e atualiza o `model()`
- T-58 `rf-nav` renderiza um `<nav aria-label="Principal">` com um link por item e marca o ativo com
  `aria-current="page"` e a classe de ativo
- T-59 `rf-nav` renderiza `label` e `shortLabel` em elementos separados, e os ícones têm `aria-hidden`
- T-65 o shell tem o link da marca com nome acessível "Rende", destino `/inicio` e SVG com `aria-hidden`
- T-66 o shell tem o rodapé com "Como esse projeto foi feito" para `/sobre-o-projeto` e o link "Pular para o
  conteúdo" apontando para o `<main>`

Testes do P9 (Playwright, Chromium, configuração da D-13):

- T-60 com movimento reduzido, cada história termina de carregar sem nenhuma animação em `document.getAnimations()`, e
  continua assim depois de passar o mouse e pressionar os botões (CA-26)
- T-61 cada um dos 8 componentes tem pelo menos uma história; todas abrem sem erro no console e os `play` terminam
  sem exceção
- T-62 com movimento reduzido, navegar de `/inicio` para `/investimentos` chama `document.startViewTransition` (envolto
  num `addInitScript`) e a transição é pulada (`skipTransition` chamado)
- T-63 numa história que usa as três famílias, e no app depois de `document.fonts.load` das três, todas as
  requisições ficam na mesma origem e as fontes chegam como `.woff2` locais
- T-64 contraprova do T-60: sem movimento reduzido, o `rf-skeleton` (animação infinita) e a história "Movimento"
  medida logo depois da carga têm animação rodando
- T-67 contraprova do T-62: sem movimento reduzido, a transição é criada e não é pulada
- T-68 `rf-button` dispara a ação com Enter e com Espaço, e em carregamento não dispara
- T-69 `rf-notice`: Tab chega à ação projetada
- T-70 `rf-field`: Tab chega ao controle, e o anel de foco aparece na moldura
- T-71 `rf-choice` em cartões: setas mudam a opção escolhida; em pílulas, Espaço alterna `aria-pressed`
- T-72 `rf-nav`: Tab percorre os links na ordem e Enter navega
- T-73 shell em 390 px: o rótulo do item ativo é o curto, o nome acessível dele é "Investimentos" e o ativo tem o traço
  do topo; em 1280 px, "Meus investimentos"
- T-74 shell em 390 px: ao focar por Tab o último link do rodapé, o retângulo dele não cruza o da barra fixa (WCAG
  2.4.11)
- T-75 shell: o primeiro Tab mostra "Pular para o conteúdo", e Enter leva o foco ao `<main>`

## Revisão e QA nesta fase

- `revisor-arquitetura` e `revisor-ux` na spec e na implementação.
- Verificação visual do `CLAUDE.md`: o shell capturado em 1280 e 390 px (e em 641 px, o limite do cabeçalho) e
  comparado com os artboards `Main` e `CelularInicio` (cabeçalho, navegação e rodapé; o conteúdo do canvas ainda não
  existe); cada componente capturado no Storybook; Lighthouse de acessibilidade no shell. Registro na
  `VALIDACAO-W2.md`.
- QA exploratório: roteiro com o shell (teclado e toque, os dois tamanhos, foco visível), o Storybook (cada componente
  por teclado e, se houver, com leitor de tela) e uma captura em `forced-colors` (cartões e pílulas que dependem de
  fundo costumam sumir nesse modo; fora do AA, registrado como risco).

## Critérios

Os cinco critérios da W2 no `ROADMAP.md`, mais a definição de pronto. Cobertura de 80% vale para `shared/ui` como já
vale para `core` e `shared` (D-13). A `VALIDACAO-W2.md` registra como pendência da W3 a metade dos números do CA-26.

## Pontos para o Matheus decidir

1. **Número que sobe.** A spec o deixa para a W3, quando a Início o usar. Os dois revisores concordam. O `rf-amount` já
   sai com a estrutura que ele precisa. Alternativa: entrar no `rf-amount` já na W2.
2. **Angular Aria.** A spec não o instala na W2, porque nenhum dos 8 componentes o usa. Os dois revisores concordam.
   Se aprovado, o passo da W2 no ROADMAP troca "com Aria e CDK" por "com CDK (o Aria entra com o primeiro componente
   que o usar, na W4)".
3. **Branco do pulso.** A spec usa o `--palette-fog-50` como o "branco" do pulso no botão primário, para não criar uma
   cor fora da tabela 4.1. Alternativa: um primitivo `--palette-white` (`#FFFFFF`) no `DESIGN.md`.

## Decisões do Matheus na aprovação (27/11/2026)

1. **Número que sobe** fica para a W3, com a metade dos números do CA-26.
2. **Angular Aria** fora da W2. O passo da W2 no ROADMAP passa a dizer "com CDK (o Aria entra com o primeiro
   componente que o usar, na W4)".
3. **Pulso do botão primário** usa o `--palette-fog-50`; nenhuma cor nova no `DESIGN.md`.
4. **Texto do rodapé** sobre recomendação de investimento fica fora da W2. O rodapé tem só o link "Como esse projeto
   foi feito".

## Decisões na implementação (28/11/2026)

Desvios do texto acima, aceitos pelo `revisor-arquitetura` e pelo `revisor-ux` na revisão da implementação:

- **`rf-choice` com dois `model()`**: `value: string | null` nos cartões e `values: string[]` nas pílulas, em vez de um
  modelo com união. Mantém os dois tipos estreitos.
- **Espaço da barra fixa no rodapé** (`.rf-shell__footer-inner` no celular), não no `<main>`: o rodapé vem depois do
  `<main>` e ficaria sob a barra. O T-74 prova o efeito.
- **Entrada `inline` no `rf-button`**: o mecanismo da exceção de alvo em linha do WCAG 2.5.8 que o P6 cita.
- **Token `--motion-press-scale`** (0,97) nos primitivos, para o "afunda 3%".
- **Fundamentos fora do `tsconfig.app.json`**: só o Storybook os usa; dentro do app eles estouravam o orçamento de
  estilo. Lint e typecheck continuam cobrindo os arquivos.
- **Dois tsconfig do Storybook**: `.storybook/tsconfig.json` (o que o builder compila: histórias e `preview.ts`) e
  `.storybook/tsconfig.typecheck.json` (também o `main.ts`, só para o `typecheck`), para o build não avisar de arquivo
  sem uso. `webpackFinal` desliga as dicas de tamanho do webpack, que só valem para o Storybook.
- **`withDisabledInitialNavigation()`** no `preview.ts`: sem ele o Router tenta casar `/iframe.html` e suja o console.
- **`rf-field` com `ViewEncapsulation.None`**: o controle projetado não recebe o atributo de escopo; os seletores são
  todos `.rf-field…`.
- **Captura do canal do Storybook** nos testes por setter em `window.__STORYBOOK_ADDONS_CHANNEL__`: detalhe interno do
  Storybook 10.6.7, que falha por tempo esgotado (nunca passa em falso) se mudar. Revisitar ao atualizar o Storybook.
- **Um só `play`**: a história "Foco" do `rf-button` foca o botão por script. O resto do teclado é provado pelo
  Playwright (T-68 a T-75), como o P4 prevê; o mecanismo de falha de `play` do T-61 foi provado uma vez com uma
  história provisória que lança erro. O estado pressionado não tem `play`: `:active` não vem de evento sintético, e a
  história "Pressionado" mostra o repouso e aponta para a amostra da página Movimento.
- **Tokens de medida de componente acrescentados aos primitivos** (o Stylelint obriga, e eles substituem os
  multiplicadores sobre tokens de espaço que a revisão apontou): `--icon-stroke-width` (1,7, traço dos ícones de aviso,
  cartão e navegação), `--line-box-body`, `--legend-column-min`, `--radius-swatch`, `--skeleton-block-height`,
  `--skeleton-card-height` e `--choice-card-min`. Os valores em px são os que já estavam em uso. As medidas das páginas
  de fundamentos (`--swatch-*`, `--motion-sample-*`, `--motion-stage-*`, `--motion-bar-*`, etc.) ficam num arquivo de
  tokens próprio das fundações, incluído só no `:host` delas, para não irem ao CSS do app.
- **Atraso escalonado** `calc(var(--delay-step) * #{$order})` no mixin `enter`: é tempo pela posição na ordem, não
  medida, e fica.

### Pendência para o fechamento

- **`@types/node` transitivo**: o `e2e/tsconfig.json` usa os tipos do Node, que hoje chegam só como dependência de
  `webpack-dev-server` (via `@angular-devkit/build-angular`), na versão 26.6.11. Risco: uma atualização do builder pode
  tirá-los e quebrar o `typecheck`. **Decidido pelo Matheus em 28/11/2026:** `@types/node` 26.6.11 entra como
  dependência direta de desenvolvimento, com versão exata, para os tipos de `node:fs`, `node:path` e `process` do
  `e2e/`, do `playwright.config.ts` e dos scripts.

## Relatório

Ao fim: arquivos criados e renomeados, dependências instaladas com versão, contagem de testes (71 antes), tamanho do
bundle inicial comprimido (65,35 kB antes) e do `styles.css`, cobertura de `core` e `shared`, tabela do
`check:contrast`, resultado de cada critério com a evidência (`docs/VALIDACAO-W2.md`), capturas da verificação visual e
a mensagem de commit sugerida (`W2: design system`).

## Revisão da spec (27/11/2026)

Incorporados todos os achados `bloqueante` e `importante` dos dois revisores:

- Arquitetura: Storybook e Playwright configurados antes dos componentes, com tsconfig, ESLint e fronteiras (B-1, novo
  P4); seletor de atributo do `rf-button` autorizado na regra do ESLint (B-2); T-63 com as três fontes de fato
  carregadas (I-1); T-62 com o mecanismo certo e contraprova T-67 (I-2); CA-26 pela metade (I-3); teclado no
  Playwright, não no jsdom (I-4, T-68 a T-75); `play` verificado pelo canal do preview (I-5); bloco visual do
  `rf-amount` inteiro em `aria-hidden` (I-6); geometria da barra fixada (I-7); Stylelint com lista de unidades
  permitidas, expressão para `calc` e `inherit`, tokens novos e busca em `.html` e `.ts` (I-8); Storybook configurado
  pelo `angular.json` com `experimentalZoneless` (I-9); testes do shell T-65 e T-66 (I-10); bloqueio do clique na
  captura (I-11); `test:e2e` sem refazer builds e timeout do CI (I-12).
- UX: segmentos da barra são colocou, ficou para você, Imposto de Renda e IOF, somando o bruto (B1); traço e peso no
  item ativo do celular (B2); `scroll-padding-bottom`, `viewport-fit=cover` e T-74 (B3); "Carregando" para leitor e
  bloqueio na captura (I1); `role="alert"` só na mensagem e `announce` opcional, visual do aviso de informação (I2);
  legenda em `<dl>` como equivalente textual e `aria-label` sem valores (I3); sinal pelo `kind`, negativo e zero (I4);
  CA-26 pela metade (I5); pares de contraste acrescentados (I6); tokens de tracking, brilho, barra e pulso (I7);
  estado visual e semântica do `rf-choice` (I8); campo de texto com `inputmode`, `aria-describedby` acrescentado,
  `:focus-within` e clique no prefixo (I9).
- Sugestões aceitas: dependências e datas registradas; exceção dos namespaces XML no `check:no-external`; T-32 e T-40
  com dublês; keyframes globais e orçamento de 4 kB; Apresentação dentro do shell; borda de erro em `--color-negative`;
  nome acessível do `rf-nav` pelos dois textos (S1); "Pular para o conteúdo", cabeçalho em 641 px e hexadecimais do
  favicon (S2); hover, desabilitado e `link` em frase no `rf-button`, sem afundar com movimento reduzido (S3); "sem
  valor" e "cerca de" no tamanho do texto (S4); histórias pelo `iframe.html` (S5); `forced-colors` no QA (S6).

Não incorporados, com o motivo:

- **Tabela de contraste na página "Cores" do Storybook** (sugestão da arquitetura): exigiria o script gravar um JSON
  versionado e um check de divergência. A tabela fica na saída do `check:contrast` e na `VALIDACAO-W2.md`; a página
  Cores mostra só os tokens.
- **Linha "Rendeu" (bruto) na legenda da barra, sem segmento** (UX, B1, opcional): o canvas a mostra, mas a W2 não tem
  tela que a use. O componente aceita só os quatro segmentos; se a Início da W3 precisar do bruto, ele vai fora da
  barra, no `rf-amount` ou no texto de apoio.
- **Texto do rodapé "não é recomendação de investimento"** (UX, S2): não está na ESPECIFICACAO nem no `DESIGN.md`, e o
  canvas o junta com "Os valores vêm da API", que fere a seção 1 ("nunca mostra stack, endpoint"). Fica para o
  Matheus decidir, fora da W2.
