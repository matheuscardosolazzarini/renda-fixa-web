# Roteiro de QA exploratório — W2 Design system

Status: **rascunho, aguardando aprovação do Matheus.** Nada deste roteiro foi executado. O relatório da execução vai
para `docs/QA-W2.md` (formato na seção 4).

Fontes: `SPEC-W2-EXECUCAO.md` ("Revisão e QA nesta fase" e "Decisões na implementação"), `VALIDACAO-W2.md` (o que já
está provado e o "Não foi possível verificar"), `DESIGN.md` (4.3, 8, 9, 10.1, 12), `ESPECIFICACAO.md` (CA-24 a CA-26,
RNF-02, RNF-03) e `CLAUDE.md`.

## 1. Objetivo e limites

A W2 não tem tela com dados e não chama a API. O que existe para usar é:

- o **shell** (cabeçalho, `rf-nav`, `<main>` com o `<h1>` da página, rodapé) nas 10 rotas da D-09;
- os **8 componentes** (`rf-button`, `rf-field`, `rf-choice`, `rf-amount`, `rf-composition-bar`, `rf-notice`,
  `rf-skeleton`, `rf-nav`) e as 2 páginas de fundamentos, só no Storybook (42 histórias e 8 páginas de documentação).

O objetivo é achar o que a spec e os 108 testes do Playwright não previram: bordas de dado, de viewport, de preferência
do sistema e de teclado. O roteiro é **caixa-preta**: quem executa não lê `src/` antes de reproduzir o comportamento
(só abre o código para entender um bug já reproduzido). Quem executa **não corrige nada** e só cria `docs/QA-W2.md`.

Fora do alcance, por decisão da spec (não é bug se faltar): qualquer tela com dados, número que sobe (W3), rota
desconhecida `**` e retry (W3), campo de dinheiro com conversão de "1.234,56" e Signal Forms (W4), exclusividade dos
filtros "Sem Imposto de Renda" e "Protege da inflação" (W4), Apresentação por rolagem (W5), `axe` nos testes de ponta a
ponta (W3), texto "não é recomendação" no rodapé (decisão 4), Edge e Firefox no Playwright (entram com as jornadas).

## 2. Preparação (sessão S0)

### 2.1 Subir os dois servidores

Os builds de `dist/` e `storybook-static/` já existem (`ls dist/renda-fixa-web/browser storybook-static/index.json`),
mas foram feitos antes da última alteração da árvore (`@types/node` direto). Para testar o que está na árvore agora,
refaça os dois, na raiz do `renda-fixa-web`:

```bash
npm run build              # app -> dist/renda-fixa-web/browser
npm run build-storybook    # Storybook estático -> storybook-static/
```

Depois, dois servidores estáticos, cada um em segundo plano (são os mesmos comandos do `playwright.config.ts`; as portas
estão em `e2e/support/servers.ts`):

```bash
node scripts/serve-static.mjs dist/renda-fixa-web/browser 4207 --spa   # app:        http://127.0.0.1:4207
node scripts/serve-static.mjs storybook-static 6107                    # Storybook:  http://127.0.0.1:6107
```

- **Não use** `npm run storybook` nem `ng serve`: o roteiro testa o artefato que o CI publica e que os testes provam.
- Se uma porta estiver ocupada (outro `serve-static` esquecido), confira de quem é com `netstat -ano | findstr :4207`
  antes de reutilizar; um servidor velho serve build velho. Troque a porta e registre.
- O Storybook abre cada história isolada em
  `http://127.0.0.1:6107/iframe.html?id=<id>&viewMode=story` (o `id` leva acento: `componentes-botão--primario`) e a
  documentação em `...&viewMode=docs` (`id` como `componentes-botão--docs`). A interface completa do Storybook (com o
  painel **Controls** e o **A11y**) está em `http://127.0.0.1:6107/?path=/story/<id>`.
- A API do Compose (`http://localhost:8080/health`) **não é necessária**. Confira só para registrar, e use a ausência de
  qualquer requisição à porta 8080 como verificação (seção S2). **Nunca** rode `docker compose down -v`.
- Ao final, encerre os dois servidores (`netstat` sem `LISTENING` em 4207 e 6107).

### 2.2 Ferramentas

| Ferramenta | Para quê |
|---|---|
| MCP `playwright` (`browser_navigate`, `browser_resize`, `browser_press_key`, `browser_snapshot`, `browser_take_screenshot`, `browser_evaluate`, `browser_emulate_media`, `browser_run_code_unsafe`) | Roteiros de teclado, viewport, `forced-colors`, movimento reduzido, captura, scripts da seção 2.4 |
| MCP `chrome-devtools` (`emulate`, `resize_page`, `take_snapshot`, `list_console_messages`, `list_network_requests`, `get_css_styles`, `lighthouse_audit`, `evaluate_script`) | Árvore de acessibilidade, console e rede, estilos computados, emulação de toque e densidade de pixels, Lighthouse |
| Console do navegador e o painel **A11y** do Storybook (`@storybook/addon-a11y`) | Conferência pontual |
| `node_modules/axe-core/axe.min.js` (já instalado, dependência do addon) | Varredura `axe` local, sem rede (S14) |
| Firefox, se existir na máquina | RNF-02 (S17). Hoje **não está instalado** (`ms-playwright` só tem Chromium 1255) |
| Leitor de tela (NVDA, Narrador do Windows), se existir | S16. Sem ele, a árvore de acessibilidade do Chrome DevTools |

Capturas e arquivos temporários vão para o diretório de rascunho da sessão (o `scratchpad`), não para o repositório. O
MCP `playwright` recria `.playwright-mcp/` na pasta do projeto: use o parâmetro de nome de arquivo com o caminho do
`scratchpad` e, no fim, apague só essa pasta (resíduo da ferramenta, como a `VALIDACAO-W2.md` já fez) e registre.

Convenções de teste: todo dado digitado em campo começa com `QA-`. A W2 não grava nada; confira em S0 que `localStorage`,
`sessionStorage` e cookies ficam vazios depois de navegar.

### 2.3 Registro do ambiente (primeira seção do `QA-W2.md`)

Data, `git rev-parse --short HEAD` e `git status --short | wc -l` (o trabalho da W2 está sem commit), nome do arquivo
`main-*.js` e `styles-*.css` do `dist` testado, versão do Chrome de cada MCP, versão do Node, se a API estava no ar, e
portas usadas.

### 2.4 Fragmentos reutilizados (rodar com `browser_evaluate` ou `evaluate_script`)

**F1. Rolagem horizontal e elementos que passam da tela**

```js
() => {
  const w = document.documentElement.clientWidth;
  const out = [...document.querySelectorAll('body *')].filter((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && (r.right > w + 0.5 || r.left < -0.5) && getComputedStyle(e).position !== 'fixed';
  }).map((e) => `${e.tagName}.${String(e.className).slice(0, 40)} direita=${Math.round(e.getBoundingClientRect().right)}`);
  return { innerWidth, clientWidth: w, htmlScrollWidth: document.documentElement.scrollWidth,
           bodyScrollWidth: document.body.scrollWidth, passam: out.slice(0, 15) };
}
```

Bug se `htmlScrollWidth > clientWidth` ou se houver elemento fora da tela mesmo sem barra (um `overflow-x: hidden` pode
esconder o problema: o conteúdo cortado também é perda).

**F2. Foco: onde está e como se vê**

```js
() => {
  const e = document.activeElement, s = getComputedStyle(e), r = e.getBoundingClientRect();
  return { tag: e.tagName, nome: (e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 40),
           outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} offset ${s.outlineOffset}`,
           boxShadow: s.boxShadow, retangulo: [r.x, r.y, r.width, r.height].map(Math.round),
           naTela: r.top >= 0 && r.bottom <= innerHeight };
}
```

**F3. Alvos de toque** (tamanho dos controles visíveis)

```js
() => [...document.querySelectorAll('a,button,input,select,summary,label,[tabindex]')]
  .filter((e) => e.getClientRects().length).map((e) => {
    const r = e.getBoundingClientRect();
    return `${e.tagName} "${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 28)}" ${Math.round(r.width)}x${Math.round(r.height)}`;
  })
```

**F4. Ids repetidos** (importa nas páginas de documentação, onde várias histórias dividem o mesmo documento)

```js
() => { const c = {}; document.querySelectorAll('[id]').forEach((e) => { c[e.id] = (c[e.id] || 0) + 1; });
        return Object.entries(c).filter(([, n]) => n > 1); }
```

**F5. Animações em curso e espião de View Transitions (instala sem recarregar)**

```js
() => document.getAnimations().map((a) => `${a.animationName || a.transitionProperty}:${a.playState}`)
```

```js
() => { if (window.__vt) return 'já instalado'; window.__vt = [];
  const original = document.startViewTransition.bind(document);
  document.startViewTransition = (cb) => { const t = original(cb); const rec = { skipped: false };
    const skip = t.skipTransition.bind(t); t.skipTransition = () => { rec.skipped = true; skip(); };
    window.__vt.push(rec); return t; }; return 'ok'; }
```

**F6. Mudar uma preferência com a página aberta** (`browser_run_code_unsafe`, função `async (page) => { ... }`)

```js
await page.emulateMedia({ reducedMotion: 'no-preference' });   // ou 'reduce'
await page.emulateMedia({ forcedColors: 'active' });           // ou 'none'
await page.emulateMedia({ colorScheme: 'light' });             // ou 'dark'
```

**F7. Zoom equivalente** (a ferramenta não aperta Ctrl e +). Zoom de 200% numa janela de 1280 px equivale a 640 px de
largura CSS com o dobro de pixels por ponto; 400% equivale a 320 px. Com CDP, na mesma `page`:

```js
const c = await page.context().newCDPSession(page);
await c.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 360, deviceScaleFactor: 2, mobile: false });
// 400%: width 320, height 180, deviceScaleFactor 4.  Para voltar: Emulation.clearDeviceMetricsOverride
```

No `chrome-devtools`, o `emulate` com viewport `640x360x2` faz o mesmo. O zoom real do navegador (Ctrl e +) com janela
visível fica como `NÃO EXECUTADO` se ninguém o fizer à mão, e isso vai como risco.

**F8. Espaçamento de texto da WCAG 1.4.12** (injetar `<style>` e olhar corte e sobreposição)

```js
() => { const s = document.createElement('style'); s.id = 'qa-spacing';
  s.textContent = '*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important}p{margin-bottom:2em !important}';
  document.head.append(s); }
```

**F9. Mudar os argumentos de uma história aberta em `iframe.html`** (equivale a editar no painel Controls; funciona com
qualquer texto, o que a URL `&args=` não faz, pois a URL rejeita acento e pontuação). Os nomes dos args são os do
painel Controls de cada história; abaixo uso os da spec (`variant`, `loading`, `label`, `value`, `segments`, ...):

```js
() => window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',
  { storyId: new URLSearchParams(location.search).get('id'), updatedArgs: { loading: true } })
```

Se o canal não existir (Storybook mais novo), usar o painel Controls em `/?path=/story/<id>` e registrar a troca.

**F10. Varredura `axe` local** (`browser_run_code_unsafe`; `<raiz>` é o caminho absoluto do projeto)

```js
await page.addScriptTag({ path: '<raiz>/node_modules/axe-core/axe.min.js' });
const r = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
return r.violations.map((v) => ({ id: v.id, impacto: v.impact, alvos: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
```

## 3. O que fica de fora por já estar coberto

Não se repete aqui (os 164 testes Vitest, os 108 do Playwright e a `VALIDACAO-W2.md` já provam). Só se **estende** além
disso, nas bordas que a coluna da direita aponta.

| Já provado | Onde | O roteiro faz diferente |
|---|---|---|
| Todas as 42 histórias abrem sem erro de console e o `play` termina | T-61 | Só reabre com **dados fora do normal** (F9) |
| Com movimento reduzido nenhuma história anima, mesmo depois de mouse e cliques; contraprova sem redução | T-60, T-64 | **Troca a preferência com a página aberta** (S5), o que nenhum teste faz (a preferência é fixa por contexto) |
| Transição de tela pulada com redução e criada sem redução; função com `matchMedia` falso | T-62, T-67, T-32, T-33 | Troca de preferência **entre uma navegação e outra** na mesma sessão (S5) |
| Fontes locais, mesma origem, `.woff2` | T-63, `check:no-external` | Só observa a rede de passagem (S0, S2); não repete |
| Botão: Enter e Espaço disparam; em carregamento não dispara e continua focável | T-68, T-34 a T-37 | Cliques repetidos, clique do meio, Enter segurado, ligar e desligar `loading` com o botão focado (S7) |
| `rf-notice`: Tab chega à ação | T-69 | Texto longo, várias ações, região viva (S12) |
| `rf-field`: Tab chega ao controle e o anel aparece na moldura | T-70 | Dica e erro longos, campo desabilitado, data, select, 320 px (S8) |
| `rf-choice`: setas em cartões, Espaço em pílulas | T-71 | Nenhuma opção marcada, lista vazia, valor fora da lista, duas escolhas na mesma página (S9) |
| `rf-nav`: Tab na ordem, Enter navega, aria-current | T-72, T-58, T-59 | Itens demais, rótulo longo, 200% de zoom (S4, S13) |
| Shell: rótulo curto em 390 e longo em 1280, traço do topo; último link do rodapé fora da barra; "Pular para o conteúdo" | T-73, T-74, T-75 | Os cinco tamanhos pedidos, 640 e 641, 320, páginas curtas, toque (S1, S2) |
| Aba ativa em contraste forçado no desktop | T-77 | Os outros 7 componentes, a barra do celular e os controles (S6) |
| Botão afunda só com movimento permitido | T-78 | Pulso e hover em preferência trocada (S5) |
| Lighthouse de acessibilidade do shell em `/inicio`: 100 desktop e 100 celular | `VALIDACAO-W2` | `axe` em **todas** as rotas e **todas** as histórias, em vários estados (S14) |
| Contraste dos 31 pares da tabela 4.2 | `check:contrast` | Estados **fora** dos 31 pares: borda de cartão e pílula, placeholder, desabilitado, foco sobre fundo de erro (S14) |
| Nada de cor, medida ou fonte solta; fronteiras D-03; bundle no orçamento | Stylelint, ESLint, `build:budget` | Fora de escopo do QA |
| Sem requisição a CDN, sem `zone.js`, `title` por rota, 10 rotas carregam a página certa | T-21, T-30, `check:no-external` | Só rotas **fora** da tabela e recarga em rota funda (S3) |

## 4. Severidade, status e formato do relatório

### 4.1 Severidade

| Severidade | Definição | Exemplos |
|---|---|---|
| **Alta (bloqueante)** | Uma pessoa não consegue usar, ou o app mostra algo errado sem avisar. Perda de conteúdo ou de função. Falha de critério A ou AA da WCAG 2.2 em fluxo principal. | Foco invisível ou preso; controle inalcançável por teclado; botão em carregamento dispara a ação; rolagem horizontal em 360 a 1440 px; item da navegação cortado e ilegível; tela em branco ou exceção que derruba o shell; valor financeiro exibido errado ou duplicado |
| **Média** | Falha de WCAG AA com contorno, desvio claro da spec ou do `DESIGN.md` sem perder a função, quebra de layout em borda realista. | Texto longo sai da caixa; nome acessível duplicado; controle com limite abaixo de 3:1; item ativo só pela cor num modo; ícone ou marcador some em `forced-colors` mas o texto basta; erro de console recorrente sem efeito visível |
| **Baixa** | Cosmético, borda extrema irreal (valor de 22 dígitos), inconsistência de documentação, melhoria. | Divergência de 1 px; história com nome enganoso; texto da documentação que não bate |
| **Risco** | Não é defeito comprovado: limitação de ferramenta, decisão de projeto com custo, ou comportamento que a spec deixa em aberto. Vai com a recomendação de quem decide. | `forced-colors` que perde a cor mas mantém sinal e rótulo (fora do AA); tokens em px que não seguem o tamanho de fonte do navegador (decisão do `DESIGN.md`, zoom atende a 1.4.4); Firefox não executado; leitor de tela real não usado |

Qualquer achado **Alta** dá o veredito `COM BUGS BLOQUEANTES`. Só Média, Baixa e Risco dá `SEM BUGS BLOQUEANTES`, com a
lista do que o Matheus deve decidir. Regra do `forced-colors`: se **toda** informação continua legível (texto, sinal,
ícone, anel de foco), é Risco; se algo some ou o foco desaparece, é Média ou Alta.

### 4.2 Status de cada sessão

`OK`, `BUG` (com os números dos bugs), `RISCO` ou `NÃO EXECUTADO` (com o motivo). Não invente resultado: o que não
rodar, diga.

### 4.3 Formato de cada bug no `docs/QA-W2.md`

```
### QA-W2-NN  <título curto, no sintoma>
- **Severidade:** Alta | Média | Baixa | Risco        **Sessão:** Sx        **Frequência:** sempre | às vezes (n de m)
- **Ambiente:** navegador e versão, viewport (largura x altura x escala), preferências (movimento, cores, esquema),
  URL exata (app ou `iframe.html?id=...`), args alterados
- **Passos:** 1. ... 2. ... (cada um executável por outra pessoa; teclas escritas como `Tab`, `Shift+Tab`, `Enter`)
- **Esperado:** o que deveria acontecer, **com a fonte** (CA-xx, UI-xx, RNF-xx, D-xx, DESIGN §x.x, WCAG x.x.x ou bom senso)
- **Obtido:** o que aconteceu, com o valor medido (px, razão de contraste, texto lido na árvore)
- **Captura:** caminho absoluto do arquivo (e, se for comportamento, o fragmento F1 a F10 usado e a saída)
- **Teste que provaria a correção:** nome em português e onde viveria (Vitest `...spec.ts` ou Playwright `e2e/...spec.ts`)
```

O relatório tem: ambiente; uma seção por sessão com o status e o que foi visto (inclusive o que passou, em uma linha);
bugs por severidade; dados criados (`nenhum`, se for o caso); riscos e `NÃO EXECUTADO`; veredito.

## 5. Sessões

Regras para todas: console e rede abertos o tempo todo (`list_console_messages` e `list_network_requests` no fim de cada
sessão; qualquer erro, aviso ou requisição fora da origem é achado); capturar o que sustenta cada bug; testar com o
mouse **e** só com o teclado; voltar à configuração-padrão (1280x720, escuro, movimento permitido, sem `forced-colors`)
antes de cada sessão nova. "Padrão" quer dizer: a janela do MCP em 1280x720, nenhuma emulação.

---

### S0. Linha de base (10 min)

**Objetivo:** provar o que está sendo testado e que o terreno está limpo.

**Passos:** subir os servidores (2.1); abrir `http://127.0.0.1:4207/inicio` e `http://127.0.0.1:6107/`; registrar o
ambiente (2.3); `list_network_requests` e `list_console_messages` na primeira carga; `localStorage`, `sessionStorage` e
`document.cookie`; conferir a `<meta name="viewport">` e o `lang` do `<html>`.

**Observar:** nenhuma requisição à porta 8080 nem a outra origem; console sem erro e sem aviso; as três famílias de
fonte carregadas (`document.fonts`); `404` em qualquer recurso (um `favicon.ico` pedido e inexistente, por exemplo,
conta); armazenamento vazio.

**Bug se:** erro ou aviso no console na carga (Média); requisição externa ou à API (Alta: RNF/D-10 e W2 sem API);
`viewport` com `user-scalable=no` ou `maximum-scale` abaixo de 5 (Alta, WCAG 1.4.4); `lang` diferente de `pt-BR` (Média);
`404` em recurso do próprio app (Baixa).

---

### S1. Shell só pelo teclado (25 min)

**Objetivo:** tudo o que o shell oferece é alcançável, visível e na ordem certa sem mouse. CA-24, WCAG 2.1.1, 2.4.3,
2.4.7, 2.4.11.

**Passos** (a cada `Tab`, rodar F2 e capturar o foco em 1280x720 e em 390x844; sem tocar no mouse depois de abrir a
página):

1. Abrir `/inicio`, recarregar, e apertar `Tab` até o foco sair do documento e voltar ao começo. Anotar a ordem e o
   número de paradas. Esperado de projeto: pular, marca, 4 itens da navegação, rodapé (7 paradas).
2. `Shift+Tab` do fim ao começo. A ordem é a inversa? Algum elemento só aparece em um sentido?
3. Repetir em 390x844. A navegação passou a ficar visualmente embaixo: a ordem do `Tab` ainda faz sentido (a barra é a
   segunda parada, mas é o último que se vê)? Registrar como observação de ordem (WCAG 2.4.3), e como **Risco** se a ordem do `Tab` não bater com a da
   leitura visual.
4. Em cada parada, o anel é visível (2 px, `#A8DDF0`, 1 px de afastamento; 3 px no botão primário), não é cortado pela
   borda da janela, do cabeçalho ou da barra fixa, e tem contraste visível sobre o fundo da parada.
5. Marca: `Enter` leva a `/inicio` (já em `/inicio`, nada deve quebrar). Itens: `Enter` navega; `Espaço` num link **não**
   deve ativar (comportamento nativo; se ativar, registrar). Setas, `Home`, `End` e `Esc` na navegação não fazem nada
   estranho (nada de rolar a página sem foco claro).
6. "Pular para o conteúdo": `Tab` no primeiro foco mostra o link; `Enter` leva o foco ao `<main>` (T-75 já prova). Além
   disso: depois do salto, o próximo `Tab` vai ao rodapé (nada focável em `main` na W2); `Shift+Tab` volta ao pular, ou
   à marca? O foco no `<main>` tem anel visível ou some (`main` focado sem contorno é aceitável se o conteúdo foi
   anunciado; anotar o que se vê)? Atualizar a página com `#conteudo` na URL e repetir.
7. **Foco depois de navegar:** com o teclado, ativar "Meus investimentos". Onde está o foco (`document.activeElement`)?
   O título da página (`document.title`) mudou? Usar o botão **Voltar** do navegador e ver onde fica o foco (provável:
   `body`). A spec não define gestão de foco na troca de rota; registrar o que acontece como **Risco** (leitor de tela
   não percebe a troca; decisão para a W3), e como **Média** apenas se o foco ficar num elemento que **deixou de
   existir** (o `Tab` seguinte recomeça do topo sem aviso) ou for parar fora da tela.
8. Segurar `Tab` (repetição de tecla) e `Enter` em link (repetição) por 3 segundos: nada de navegação duplicada, nada de
   erro no console.
9. Em 390x844 com a página alta (`document.querySelector('main').style.minHeight='3000px'`, o mesmo artifício do T-74),
   `Tab` por todos os itens e conferir que cada parada fica visível acima da barra (`F2.naTela`); repetir em 360x568 e
   em 390x400 (janela baixa, como teclado virtual aberto ou paisagem pequena).

**Observar:** anel sempre presente; foco nunca atrás da barra fixa nem do cabeçalho; ordem lógica; `aria-current`
só no item da rota; nenhum item focável escondido (`display: none` no texto longo/curto não pode virar parada extra:
confirmar que são 4 paradas na navegação nos dois tamanhos, não 8).

**Bug se:** parada sem anel (Alta, 2.4.7); parada que não alcança (Alta, 2.1.1); foco atrás da barra (Alta, 2.4.11);
parada duplicada por causa dos dois rótulos (Média); ordem do `Tab` diferente da ordem de leitura sem motivo (Média,
2.4.3).

---

### S2. Shell nos cinco tamanhos, com toque e com mouse (40 min)

**Objetivo:** RNF-03 (360 a 1440 px sem rolagem horizontal; até 640 px a navegação embaixo) e área de toque de 44 px.

**Matriz:** larguras **320** (extra, abaixo do RNF), **360**, **390**, **640**, **641**, **1280**, **1440**; alturas 800
(e 568 a 360 para o celular baixo). Em cada largura, abrir as **10 rotas** da tabela da D-09 (`/`, `/inicio`,
`/investimentos`, `/investimentos/novo`, `/investimentos/abc`, `/investimentos/abc/editar`, `/depositos`,
`/depositos/novo`, `/cdi-e-inflacao`, `/sobre-o-projeto`) e rodar F1 (rolagem horizontal) em cada uma.

**Passos por largura:**

1. F1 em todas as rotas. Registrar também onde cai o limite: **640 px** tem a barra embaixo e **641 px** tem as abas no
   topo? (`bp.mobile` é `max-width: 640px`; testar com `browser_resize` exatos e checar `matchMedia('(max-width:640px)')`
   e a posição do `rf-nav`.)
2. Capturar e comparar a olho com os artboards `Main` (1280) e `CelularInicio` (390) do canvas: cabeçalho, navegação,
   rodapé. Em 641, cabeçalho em duas linhas (marca e depois as abas) sem corte (`flex-wrap`); em 1440, `main` centrado em
   1120 px com margens iguais.
3. F3 (alvos): navegação, marca, rodapé. Esperado no celular: itens da barra com pelo menos 44 px de altura e largura
   (`--touch-min`); no desktop, abas com altura adequada. O link do rodapé e a marca são alvos pequenos? Pela WCAG 2.5.8
   o mínimo AA é 24x24 CSS px, e o `DESIGN.md` §12 pede 44 px no celular.
4. **Toque de verdade:** o MCP `chrome-devtools` com `emulate` em modo celular com toque (`390x844x3,mobile,touch`) ou,
   no `playwright`, um contexto com `hasTouch`. Tocar (`tap`) em cada item da barra: navega ao primeiro toque? O item
   que recebeu o toque fica com `:hover` ou foco preso depois (hover "grudado")? O `aria-current` e o traço do topo vão
   para o item certo? Tocar duas vezes rápido no mesmo item não duplica entradas de histórico nem quebra.
5. Barra fixa (≤ 640): a altura é `--nav-bar-height` (conferir em `get_css_styles`) e `env(safe-area-inset-bottom)` está
   no cálculo. A emulação do Chrome **não** simula entalhe: registrar `NÃO EXECUTADO` para a área segura, com a conferência
   do CSS computado como único indício, e risco para o iPhone real.
6. Conteúdo curto: com só o `<h1>`, o rodapé fica logo abaixo do título ou na base da janela? Em 1440x900 e em
   390x844, a página parece vazia ou quebrada? Em 360x568 o rodapé fica visível sem ficar debaixo da barra? A barra não
   cobre o título nem o rodapé em nenhuma altura testada.
7. Ponteiro: passar o mouse nas abas (cor de hover), na marca e no rodapé; cursor `pointer` nos links; clicar na
   marca em `/inicio`. Nenhum item muda de tamanho ao passar o mouse (nada pula).
8. Rede: durante toda a sessão, nenhuma requisição à porta 8080 e nenhuma a outra origem (S0).

**Bug se:** `htmlScrollWidth > clientWidth` ou elemento fora da tela entre 360 e 1440 (Alta, RNF-03); em 320 (Média, é
abaixo do RNF mas dentro da WCAG 1.4.10); barra embaixo em 641 ou abas em 640 (Alta, RNF-03); alvo da barra abaixo de
44 px no celular (Média, `DESIGN.md` §12); alvo abaixo de 24 px em qualquer lugar (Alta, 2.5.8); hover grudado depois do
toque (Baixa); barra cobre conteúdo (Alta).

---

### S3. Rotas inexistentes, recarga em rota funda e histórico (25 min)

**Objetivo:** as bordas das rotas, que os testes só provam no caminho feliz (T-21, T-30). Aqui a spec **não** define
rota desconhecida (`**` é da W3): o objetivo é descrever o que acontece e achar o que quebra feio.

**Passos:**

1. **Recarga em rota funda:** abrir `/investimentos/abc/editar` direto na barra de endereço e recarregar (`F5`) e
   recarregar forçado. Esperado: shell inteiro, `<h1>` "Editar investimento", `title` "Editar investimento — Rende", e
   console limpo. Repetir com `/investimentos/abc`, `/investimentos/novo`, `/depositos/novo`, `/sobre-o-projeto`.
2. `:id` fora do normal (a W2 não valida o id): `/investimentos/0`, `/investimentos/-1`, `/investimentos/%20`,
   `/investimentos/<muito longo, 500 caracteres>`, `/investimentos/%E0%A4%A` (percent-encoding inválido),
   `/investimentos/..%2F..%2Fetc`, `/investimentos/novo/editar` (o `:id` seria "novo"), `/investimentos/ABC` e
   `/INVESTIMENTOS`. Esperado: nenhuma exceção não tratada; o shell continua de pé.
3. Barras, query e âncora: `/investimentos/`, `//investimentos`, `/inicio?data=2025-13-45`, `/inicio?data=`,
   `/inicio#conteudo`, `/index.html`, `/inicio/`. A query `?data=` não faz nada na W2 e não pode quebrar nada.
4. **Rota inexistente:** `/nao-existe`, `/investimentos/abc/editar/extra`, `/carteira` (nome da W1), `/titulos`. Descrever:
   o shell aparece? O `<h1>` some? Há erro de console (`NG04002`)? A página fica em branco? A **spec adia** o `**`
   (registrar como **Risco/lacuna conhecida da W3**, não bug), **exceto** se o app inteiro (cabeçalho e navegação) sumir
   ou travar: aí a pessoa fica sem como sair, e isso é **Média**.
5. Arquivo estático: `/favicon.svg` abre; `/favicon.ico`, `/robots.txt`, `/main-inexistente.js` dão 404 do servidor, sem
   quebrar a leitura (anotar a mensagem do 404 em português; é só o servidor de teste).
6. **Histórico:** abrir `/inicio`, ir por clique a `/investimentos`, `/depositos`, `/cdi-e-inflacao`, depois **Voltar** três
   vezes e **Avançar** três vezes. A cada passo: `<h1>`, `title` e `aria-current` coerentes, foco e rolagem plausíveis,
   console limpo. Clicar cinco vezes no item da rota atual e depois **Voltar** uma vez: a pessoa deve ir à página
   anterior, não ficar na mesma (o Router não deve empilhar entradas iguais).
7. Abrir um item da navegação em **nova aba** (`Ctrl+clique` e clique do meio) com `/investimentos`: a aba nova carrega a
   rota direto, via recarga fria (o servidor com `--spa` devolve o `index.html`).
8. **Nome da seção em rota filha:** em `/investimentos/novo`, `/investimentos/abc` e `/investimentos/abc/editar`, o item
   "Meus investimentos" aparece como ativo e com `aria-current`? Em `/` e `/sobre-o-projeto` nenhum item deve estar ativo
   (não existem na navegação). Registrar o que acontece: as duas escolhas (pai ativo ou nenhum) são defensáveis, mas a
   pessoa que está em "Editar investimento" precisa saber em que seção está. Se nenhum item ficar marcado em rota filha,
   é **Risco**; se o item errado ficar marcado (por exemplo "Início" em `/inicio-qualquer`), é **Média**.
9. `title` por rota (tabela do P1) em todas as rotas ao abrir direto, ao navegar e ao voltar.

**Bug se:** exceção não tratada que deixa a tela em branco numa rota **da tabela** (Alta); `title` errado ou preso na
rota anterior (Média, T-30 aceita só o caminho direto); `aria-current` em mais de um item ou no item errado (Média);
entradas de histórico duplicadas (Baixa); erro de console numa rota válida (Média).

---

### S4. Zoom de 200%, reflow e texto ampliado (35 min)

**Objetivo:** WCAG 1.4.4 (redimensionar texto até 200% sem perder conteúdo ou função), 1.4.10 (reflow a 320 px de
largura CSS, ou seja, 400% de zoom numa janela de 1280), 1.4.12 (espaçamento de texto).

**Passos:**

1. **Zoom 200%** (F7: 640x360, escala 2) no shell em `/inicio` e `/investimentos`. O 640 px **ainda é celular**
   (`max-width: 640px`): a barra inferior aparece com os rótulos já dobrados. Medir: o rótulo "CDI e inflação" (14 letras,
   11 px desenhados a 22 px de tela, em colunas de 160 px) cabe, quebra em duas linhas ou é cortado? O traço e o ícone
   ficam alinhados? A barra cobre o `<h1>`? Navegar a todos os itens por teclado e conferir que o foco continua acima da
   barra, que agora ocupa uma fração grande de uma janela de 360 px de altura (S1.9).
2. **Zoom 400%** (F7: 320x180, escala 4): a mesma conferência. Colunas de 80 px e rótulo do mesmo tamanho: o texto
   "CDI e inflação" e "Depósitos" cabem? Há rolagem horizontal (F1)? Há **rolagem em duas direções**, proibida em
   1.4.10 salvo conteúdo que exija (aqui nada exige). Há conteúdo cortado pela altura fixa da barra (`--nav-bar-height`
   é medida fixa)? O rodapé aparece inteiro?
3. **Texto ampliado sem zoom:** os tokens são em px por decisão do `DESIGN.md` (seção 5), então o tamanho de fonte do
   navegador não muda nada. Provar uma vez: `document.documentElement.style.fontSize = '200%'` e medir o tamanho
   computado do `h1`, do rótulo da barra e do `<body>`. Se nada mudar, registrar **Risco** (não é bug: a 1.4.4 é atendida
   pelo zoom), com a recomendação de decidir se rótulos e corpo devem ir a `rem` quando a W3 chegar.
4. **Espaçamento de texto** (F8) no shell e, no Storybook, nas histórias Botão primário, Campo com dica e com erro,
   Escolha em cartões e pílulas, Aviso de erro com ação, Valor display, Barra com legenda. Ver se o texto vaza, é
   cortado, sobrepõe o vizinho, ou se algum contêiner de altura fixa (botão, pílula, item da barra) corta uma segunda
   linha.
5. Em cada passo, confirmar os `title`/`aria` intactos e o console limpo.

**Bug se:** texto cortado ou sobreposto, ou controle sem rótulo legível no zoom de 200% (Alta, 1.4.4); rolagem horizontal
a 320 px de largura CSS (Média, 1.4.10; é abaixo do RNF-03, que começa em 360 px); barra que cobre conteúdo sem como
alcançar (Alta); perda de conteúdo com o espaçamento de texto (Média, 1.4.12). Fonte em px que ignora a preferência do
navegador: **Risco**.

---

### S5. Movimento reduzido ligado e desligado com a página aberta (25 min)

**Objetivo:** CA-26 (metade de animação) quando a **preferência muda durante o uso**. T-60 e T-64 testam duas páginas
diferentes com a preferência fixa; ninguém testa a mesma página mudando. `matchMedia` lido uma vez no boot (e não a cada
transição) seria um bug típico.

**Passos** (F6 e F5; começar com a preferência `reduce`):

1. **Storybook, página Movimento** (`fundamentos-movimento--catalogo`): com `reduce`, `document.getAnimations()` deve ser
   vazio. Passar `no-preference` **sem recarregar**: as amostras passam a animar? (as animações CSS dentro de
   `@media (prefers-reduced-motion: no-preference)` entram sozinhas.) Passar para `reduce` de novo: **param na hora** e
   o elemento fica no estado de repouso, **visível** e no lugar certo (nem a 12 px abaixo, nem com opacidade 0, nem com
   barra em largura zero). Alternar 5 vezes.
2. **Troca no meio de uma animação:** com `no-preference`, aplicar `reduce` enquanto a barra de 900 ms ou o brilho está
   em curso (F5 mostra `running`). Nada fica congelado em estado intermediário.
3. **Esqueleto** (`componentes-esqueleto--bloco`): `no-preference` mostra o brilho infinito; `reduce` o tira; o bloco
   continua visível (cor de repouso).
4. **Botão primário e secundário:** com `no-preference`, segurar o botão (mouse apertado) afunda; soltar dispara o pulso.
   Trocar para `reduce` com o botão **apertado**. Soltar: nenhum pulso. Com `reduce`, apertar: sem afundar.
5. **Transição de tela no app** (espião F5, instalado com a página aberta): ir de `/inicio` a `/investimentos` com `reduce`
   (transição criada e **pulada**). Mudar para `no-preference` **sem recarregar** e navegar a `/depositos`: a transição
   é criada e **não** pulada, e `document.getAnimations()` mostra o fade (`::view-transition` no meio da troca). Voltar a
   `reduce` e navegar: pulada de novo. Confirmar também por teclado (`Enter` na navegação) e por **Voltar**.
6. **Troca durante a transição:** navegar com `no-preference` e, no instante do clique, mudar para `reduce` (script
   atrasado em `setTimeout`). A tela de destino aparece sem ficar presa em `view-transition` (nenhum elemento
   `::view-transition-*` fica cobrindo a página, o clique seguinte funciona).
7. Repetir 1 e 5 no Firefox, se existir (S17).

**Bug se:** animação que continua com `reduce` ligado (Alta, CA-26); elemento invisível ou fora do lugar depois de
desligar o movimento (Alta); transição que usa a preferência do boot e ignora a troca (Média; Alta se `reduce` ligado
depois do boot continuar animando); tela presa na transição (Alta); pulso depois de soltar com `reduce` (Alta);
`matchMedia` sem escuta que exige recarregar para refletir a preferência (Média).

---

### S6. `forced-colors` no shell e nos 8 componentes (35 min)

**Objetivo:** a captura que a spec pede. Cartões e pílulas que dependem de fundo costumam sumir nesse modo. Fora do AA,
registra como **Risco**, salvo perda de informação ou de foco (regra da seção 4.1).

**Passos:** F6 `forcedColors: 'active'` (o Chrome usa o tema de alto contraste do sistema; registrar se a paleta aparece
com `Canvas`/`CanvasText`). Para cada item abaixo: **capturar** em 1280 e em 390, **navegar com `Tab`** e ler o anel (F2,
`outline-color`, `box-shadow` não conta no modo; só `outline` e borda aparecem). Perguntar sempre: sem cor, ainda dá para
(a) ver o limite do controle, (b) ver o foco, (c) ver o estado (marcado, ligado, ativo, erro, carregando, desabilitado),
(d) ler o texto?

| Item | O que observar |
|---|---|
| Shell, 1280 | Abas: ativa diferente das inativas (T-77 já prova a borda e o peso; aqui olhar a imagem), anel de foco, "Pular para o conteúdo", marca com o "+" (os dois traços ainda existem?), rodapé |
| Shell, 390 | Barra inferior: o **traço do topo do item ativo** é `background` e o modo o apaga; sobram só o peso 600 e `aria-current`. Ainda dá para ver qual é o ativo? Ícones (`currentColor`) visíveis? |
| `rf-button` | Primário, secundário e `link` distinguíveis entre si (o primário perde o fundo gelo: sobra borda?); carregando (indicador visível e rótulo legível; ainda diferente do normal?); desabilitado (cor de texto desabilitado do sistema); foco; âncora |
| `rf-field` | Moldura visível, anel na moldura, erro (a borda coral some: sobram só a mensagem e `aria-invalid`; a mensagem tem ícone ou palavra que a distingue da dica?), prefixo e sufixo, `date` com o ícone do seletor, `select` com a seta |
| `rf-choice` cartões | Cartão marcado × desmarcado: o ícone de marcado (SVG) sobrevive? A borda marcada era só `--color-accent`; sem cor, os dois cartões parecem iguais? Foco (`:has(:focus-visible)`) aparece? |
| `rf-choice` pílulas | Ligada × desligada: ícone de marcado e `aria-pressed`; borda; foco |
| `rf-amount` | Texto legível; centavos menores (fora cor); "cerca de"; traço do "sem valor" |
| `rf-composition-bar` | `fill` de SVG é forçado: os segmentos podem ficar todos da mesma cor e o trilho igual; a separação de 2 px é uma linha na cor da superfície: existe? A **legenda** (rótulo, sinal "+"/"−" e valor) carrega a informação? O marcador de cor da legenda some? A ordem da legenda é a mesma da barra? |
| `rf-notice` | Informação e erro distinguíveis (a forma do ícone, como a spec manda); ação focável; borda |
| `rf-skeleton` | O brilho some e o fundo vira `Canvas`: a pessoa vê tela vazia durante o carregamento? Só há "Carregando" para leitor de tela. **Risco** (nada visível) |
| `rf-nav` | As duas variantes (Desktop e Celular em 390) |
| Fundamentos (Cores) | Só para registrar; a amostra de cor perde o sentido por definição, sem bug |

Fazer também: `forced-colors` **com** movimento reduzido, e `forced-colors` com `colorScheme: 'light'` (S17.4).

**Bug se:** foco invisível em qualquer parada (Alta, 2.4.7); estado marcado/ligado/ativo que só existe por cor e sem
ícone, peso, forma ou texto (Média, 1.4.1 e 1.4.11); perda de texto ou de ícone (Média); controle sem limite visível
(Média). Barra com segmentos iguais mas legenda completa, esqueleto invisível e marcador de cor perdido: **Risco**.

---

### S7. `rf-button` por teclado e nas bordas (25 min)

**Histórias:** `componentes-botão--primario`, `--secundario`, `--link`, `--carregando`, `--desabilitado`,
`--link-em-frase`, `--como-ancora`, `--foco`.

**Passos:**

1. **Em carregamento, repetido:** na história Carregando (ou Primário com `loading: true` por F9), contar cliques que
   chegam ao documento (mesmo contador do T-68: `document.addEventListener('click', ...)`) e fazer: 20 cliques rápidos
   com o mouse; duplo e triplo clique; `Enter` **segurado** por 2 s (repetição de tecla); `Espaço` apertado, mouse
   arrastado para fora e solto; `Ctrl+clique`, `Shift+clique` e clique com o **botão do meio** e o **direito**; toque
   (modo celular). Esperado: nenhuma ação passa (contador em 0) e o botão continua focável.
2. **Âncora em carregamento:** na história Âncora, ligar `loading` por F9. Clique do meio e `Ctrl+clique` abrem o
   destino em outra aba? (O bloqueio é por `click` na captura; o clique do meio é `auxclick`, que não passa por ele.)
   `Enter` na âncora é bloqueado? Esperado: nenhuma navegação com `loading`, por nenhum caminho.
3. **Ligar e desligar `loading` com o botão focado** (F9, 10 vezes seguidas): o foco permanece; o rótulo não muda; a
   largura e a altura do botão **não mudam** (anotar `getBoundingClientRect` antes e depois: nada pula); o texto
   "Carregando" só existe com `loading` (conferir na árvore de acessibilidade); `aria-disabled` some ao desligar.
4. **Desabilitado:** `Tab` **pula** o botão `<button disabled>`; o mouse não dispara nada; a cor segue legível. Em
   `a[rf-button]` com `aria-disabled`, o link ainda navega? (Um `<a>` não tem `disabled`.)
5. **Rótulo longo:** `label` (ou o conteúdo da história) com 120 caracteres, com e sem espaços, em 360 px e em 320 px:
   quebra, corta, transborda ou estica a página? A altura mínima de 44 px se mantém e o texto de duas linhas fica
   centrado. Rótulo de um caractere ("+"): alvo ainda de 44 px.
6. **Anel de foco:** no primário, o anel de 3 px de afastamento não é cortado quando o botão está encostado na borda
   do contêiner da história ou dentro de um `overflow: hidden`. Nos três botões, o anel é visível sobre o fundo da
   história.
7. **Pressionado:** segurar `Espaço` num botão (o `:active` do Chrome vale para `Espaço`, não para `Enter`): afunda; soltar
   dispara o pulso uma vez; soltar com o foco fora (arrastar) não dispara pulso nem clique.
8. **Link em frase:** em 360 px a frase quebra no meio do link: o anel envolve as duas linhas direito (não só uma
   caixa retangular que cobre o texto vizinho)? O alvo em linha é a exceção da 2.5.8 (anotar só se o link ficar menor
   que 24 px **fora** de frase).
9. **Teclas ao contrário:** `Shift+Tab` do botão volta ao anterior sem recortar o anel; `Tab` pelos três botões da
   página de documentação (`viewMode=docs`): ordem do DOM e nenhum botão repetido.

**Bug se:** qualquer ação que passa em `loading`, por qualquer caminho (Alta, é o contrato da spec e a proteção contra
duplo envio); o botão pula de tamanho ao carregar (Média, `DESIGN.md` §8 "nada pula de lugar"); foco que se perde ao
ligar `loading` (Média); texto cortado sem ser acessível (Média); anel cortado (Alta, 2.4.7 se invisível, Média se parcial).

---

### S8. `rf-field` por teclado e nas bordas (30 min)

**Histórias:** `componentes-campo--texto`, `--dinheiro`, `--percentual`, `--data`, `--selecao`, `--com-dica`, `--com-erro`
(note: o id da seleção é `componentes-campo--selecao`).

**Passos:**

1. **Dica e erro longos** (F9: `hint` e `error` com 300 caracteres de frase e, em outro teste, 80 letras **sem espaço**):
   em 1280, 390, 360 e 320 px. O texto quebra dentro da moldura, não empurra a tela para os lados (F1), não é cortado,
   e o campo não perde o rótulo. Rótulo (`label`) de 200 caracteres: quebra. `prefix` e `suffix` longos
   ("R$ valor") em 320 px: o controle ainda tem largura útil?
2. **Dica e erro juntos:** só a mensagem de erro, ou as duas? Se as duas, a ordem no `aria-describedby` é lógica (erro
   primeiro ou dica primeiro, e consistente)? Ligar e desligar o erro (F9, 10 vezes): o campo e os vizinhos abaixo
   **não pulam** de lugar de forma inesperada (medir `getBoundingClientRect` do campo seguinte; o erro **aparecer**
   desloca o que está abaixo, o que é normal, mas o campo em si não pode tremer).
3. **Nome acessível** (`take_snapshot` do Chrome DevTools): com `prefix: "R$"` e `unitLabel: ", em reais"`, o nome é
   "Valor investido, em reais" (uma vez), e o "R$" visual (`aria-hidden`) não entra. A descrição lida inclui a dica
   e o erro, e `aria-invalid="true"` só aparece com erro.
4. **Digitação** (campo Dinheiro, `type="text" inputmode="decimal"`): `1.234,56`, `1234,56`, `abc`, `-1`, `1e3`, texto
   com emoji, texto de 500 caracteres, colar `R$ 1.234,56`. A W2 **não** converte nem valida (W4), então todo texto é
   aceito; o que se observa é: o campo não quebra a moldura e rola o texto por dentro; `Home` e `End` funcionam; o
   `inputmode` oferece o teclado numérico no modo celular (`inputmode` no DOM; teclado virtual é `NÃO EXECUTADO`).
5. **Data:** com o teclado, preencher cada segmento com `Tab`/setas; dia 31 em mês de 30, 29/02 de ano comum, ano
   `0001` e `275760`; apagar com `Backspace`; abrir o seletor com `Alt+Seta para baixo`. Em 320 px o `<input type="date">`
   cabe na moldura (os campos de data do Chrome têm largura mínima própria)? O ícone do seletor é visível no tema escuro
   (`color-scheme: dark`)? O foco no ícone de calendário (parada interna do Chrome) mantém um anel visível?
6. **Select:** abrir com `Espaço`, `Enter` e `Alt+Seta para baixo`; escolher com setas, `Home`, `End`, digitando a
   inicial; `Esc` fecha sem trocar. A lista aberta usa as cores escuras. Uma opção de 120 caracteres: a lista e o valor
   fechado em 360 px quebram ou transbordam?
7. **Clique:** clicar no rótulo foca o controle; clicar no prefixo (R$), no sufixo (%) e no espaço **entre** o prefixo e o
   texto digitado foca o controle (T-55 prova o prefixo no jsdom; aqui no navegador real). Duplo clique no prefixo
   seleciona o prefixo? (Não deveria: tem de focar, não selecionar texto decorativo; baixa.)
8. **Foco:** o anel fica na moldura inteira (T-70), e **também** com o campo **com erro** (o anel de gelo sobre a borda
   coral é distinguível) e dentro de um contêiner estreito. Com `Shift+Tab` o foco sai do campo sem anel preso.
9. **Estados que a história não mostra** (aplicar o atributo direto no controle com `evaluate`): `disabled`, `readonly`,
   `required`. A moldura mostra que está desabilitada (cor, cursor) ou o campo desabilitado parece igual ao normal?
   Registrar como Baixa (a spec não pede estado desabilitado do campo, mas o bom senso pede).
10. **Placeholder:** se alguma história usa `placeholder`, medir o contraste do texto de exemplo sobre a moldura (tabela
    do S14.3); abaixo de 4,5:1 é Média (1.4.3).
11. **Preencher e recarregar:** digitar `QA-teste` e recarregar a história: o Storybook zera, o navegador não oferece
    preenchimento automático estranho (cor de autofill clara quebrando o tema escuro).

**Bug se:** texto de dica ou erro sai da moldura ou da tela (Média; Alta se provocar rolagem horizontal em 360 a 1440);
nome acessível ausente ou duplicado (Média, 4.1.2); anel ausente (Alta); `aria-invalid` sem erro ou o contrário (Média);
ícone do seletor de data invisível no tema escuro (Média); campo de data estoura a moldura em 320 (Baixa).

---

### S9. `rf-choice` por teclado e nas bordas (25 min)

**Histórias:** `componentes-escolha--cartoes`, `--cartoes-com-descricao`, `--pilulas`, `--pilulas-com-uma-ligada`, e a
**página de documentação** `componentes-escolha--docs`.

**Passos:**

1. **Nenhuma opção marcada** (F9: `value` nulo, e nas pílulas `values: []`): em cartões, `Tab` entra no grupo; o primeiro
   `Tab` vai à **primeira** opção e `Shift+Tab` de fora do grupo vai à **última** (comportamento nativo do rádio sem
   seleção)? Em ambos, o anel aparece **no cartão** e não só no rádio escondido. As setas escolhem. Nenhum cartão fica
   marcado antes de qualquer ação. Em pílulas, todas desligadas, `aria-pressed="false"` em todas.
2. **Valor fora da lista** (F9: `value: 'zzz'`): nenhum cartão marcado, sem erro de console, e o `Tab` ainda entra.
3. **Lista vazia** (`options: []`) e **uma só opção**: o `<fieldset>` vazio não quebra a tela; o `<legend>` aparece; a
   árvore de acessibilidade não anuncia um grupo sem conteúdo de forma enganosa. Com uma opção, setas não fazem nada
   perigoso.
4. **Muitas opções** (12 cartões; 30 pílulas) e **textos longos** (legenda de 200 caracteres, descrição de 300, opção de
   60 caracteres sem espaço) em 1280, 390, 360 e 320: os cartões quebram em linhas, a grade não estoura a largura (F1),
   as pílulas passam para a linha de baixo sem cortar, e todas têm 44 px de altura.
5. **Duas escolhas na mesma página:** abrir `componentes-escolha--docs`, onde as histórias de cartões ficam juntas no
   mesmo documento. Marcar uma opção num grupo: **o outro grupo muda?** (rádios com o mesmo `name` em grupos diferentes
   se roubam a seleção, e a tela de cadastro da W4 terá dois grupos, tipo e indexador.) Rodar F4 (ids repetidos) e F3. O
   mesmo na página de pílulas: ligar uma pílula numa história não liga na outra.
6. **Marcar de novo:** clicar duas vezes num cartão marcado não o desmarca (rádio); numa pílula alterna. `Espaço` num
   cartão já marcado não faz nada. `Enter` num rádio não envia nem navega.
7. **Descrição:** o `aria-describedby` do cartão aponta para a descrição certa mesmo com dois grupos na página.
8. **Mouse e toque:** o clique em qualquer ponto do cartão (ícone, rótulo, descrição, margem interna) marca. Alvo de 44 px
   nas pílulas (F3) e nos cartões; toque em modo celular.
9. **Fim do grupo:** nas setas, ao chegar à última opção, o foco volta à primeira (rotação nativa do rádio) ou para?
   Anotar; nenhuma das duas é bug, mas a documentação "Teclado" (S15) deve dizer a que acontece.

**Bug se:** grupos que se influenciam (Alta, perde dado); anel de foco só no rádio escondido ou ausente (Alta); cartão
marcado sem outra pista além da cor, **ou** a borda do cartão e da pílula desmarcados abaixo de 3:1 contra a superfície
(S14.3, Média); texto longo que estoura a grade (Média; Alta se rolagem horizontal em 360 a 1440); erro de console com
lista vazia ou valor desconhecido (Média).

---

### S10. `rf-amount` nas bordas de valor (20 min)

**Histórias:** `componentes-valor--display`, `--hero`, `--corpo`, `--cerca-de`, `--sem-valor`.

**Passos** (F9, em 1280, 360 e 320; ver o visual e a árvore de acessibilidade):

| `value` | Esperado (UI-01, UI-09, CA-25) |
|---|---|
| `null` | traço visível, "sem valor" só para leitor, **nenhum número** |
| `undefined` | o mesmo que `null` ou erro tratado? Não pode sair "NaN" nem "undefined" na tela |
| `0` | `R$ 0,00` (com centavos), sem sinal |
| `0.005`, `0.004`, `0.001` | arredondamento do pipe da W1; **não** pode virar `R$ 0,00` em um e `R$ 0,01` em outro entre o visual e o texto do leitor (compare os dois textos) |
| `-1234.5` | sinal de menos coerente nos dois textos (o visual e o do leitor), "−" ou "-"; o separador dos centavos continua certo |
| `12345678.9`, `1e9`, `1e12`, `1e15`, `1e21` | agrupamento por pontos, centavos separados na última vírgula, sem notação científica ("1e+21" na tela é bug) |
| `Number.MAX_SAFE_INTEGER`, `1.7976931348623157e308` | não pode quebrar a tela; mostrar o que o pipe formatar |
| `NaN`, `Infinity`, `'abc'`, `'1234.5'` (string) | nenhum "NaN" visível e nenhuma exceção; se mostrar, anotar a saída |
| `0.1 + 0.2` (0.30000000000000004) | `R$ 0,30` |

Mais:

1. **Estouro:** `display` (64 px, 40 px no celular) com 1e12 em 360 e 320 px: o número **quebra** ou **transborda**
   (F1)? Não se aceita rolagem horizontal. Os centavos continuam alinhados à base.
2. **`approximate` + `null`:** "cerca de" **sem** número lê "cerca de sem valor" ou fica pendurado? (UI-09: nada
   inventado, "cerca de" vem **antes de um valor**.) E `approximate` com `0`.
3. **Leitor:** na árvore de acessibilidade o valor aparece **uma vez** ("R$ 51.913,12"), "cerca de" uma vez, e o bloco
   visual está oculto. Selecionar tudo e copiar (`document.getSelection().toString()` com `Ctrl+A`): o texto copiado traz
   o valor duas vezes (o visual + o texto escondido para leitor)? Registrar como Baixa se sim (o texto copiado dobra).
4. **Linha de apoio e rótulo longos:** 200 caracteres no `label` e no conteúdo projetado, em 360 px.
5. **Tamanho `body`:** nunca separa centavos, nem com 1e12.
6. **Ampliação:** 200% e F8 (S4).
7. **Locale:** a formatação é do `LOCALE_ID` do app (pt-BR). Se a ferramenta permitir trocar o idioma do navegador
   (`chrome-devtools` `emulate` com `locale`, ou `--lang=en-US`), abrir o Storybook com o navegador em en-US: continua
   `R$ 1.234,56` (CA-25) ou muda para `1,234.56`? Sem a opção na ferramenta, `NÃO EXECUTADO`.

**Bug se:** "NaN", "undefined", notação científica ou exceção (Média; Alta se a tela inteira cair); número que
transborda a tela (Alta se causar rolagem horizontal, Média se só cortar); texto do leitor diferente do visual (Alta:
valor financeiro errado); "cerca de" diante de "sem valor" (Média, UI-09); locale do navegador mudando a formatação
(Média, CA-25).

---

### S11. `rf-composition-bar` com valores extremos (30 min)

**Histórias:** `componentes-barra-de-composição--investimento-tipico`, `--com-iof`, `--com-zero`, `--total-zero`,
`--rendimento-negativo`. Entradas: `total` e `segments` (`{ kind, label, amount }`). F9 com `segments` como lista.

**Passos:**

1. **Total muito grande** com um segmento normal: `total: 1e15`, `1e21`, `1.7976931348623157e308`, e segmentos
   `[{invested, 'Você colocou', 1e15}, {net-yield, 'Ficou para você', 1}]`. Barra desenha sem erro; a legenda mostra
   `R$ 1.000.000.000.000.000,00` sem estourar a coluna em 360 e 320 px (F1); sem notação científica.
2. **Segmento minúsculo:** `total: 52426`, `net-yield: 0.01`, e também `1e-9`. A largura é menos que 1 px: o segmento
   **some** por baixo da linha de separação? A legenda mostra "+ R$ 0,01" e o segmento sem forma. **Risco** (não há valor
   mínimo e a geometria é só proporção: deve decidir se um valor maior que zero precisa de pelo menos 1 px; a spec manda
   o zero ficar sem desenho, não o minúsculo). Com dois minúsculos vizinhos, as duas linhas de 2 px encobrem tudo?
3. **Segmento enorme com os outros diminutos:** `invested: 1e12`, `net-yield: 1`, `tax: 1`, `iof: 1`: trilho cheio,
   legenda completa.
4. **Soma diferente do total:** a soma passa do total (spec: o trilho recorta, sem normalizar) e fica **abaixo** (sobra de
   trilho). Nenhum dos dois pode virar texto ("100%", "120%": D-07 e T-51 proíbem percentual).
5. **Valores inválidos nos segmentos:** `amount` negativo (a spec diz que chega como magnitude), `NaN`, `null`,
   `Infinity`, string. Esperado: nada de `<rect>` com largura negativa ou `NaN` (o Chrome loga "Error: <rect> attribute
   width: A negative value is not valid" no console; é achado) e nada de quebra da legenda.
6. **Total inválido:** `0`, negativo, `NaN`, `null`, `undefined`: só o trilho (spec: total ≤ 0), sem exceção; a legenda
   continua.
7. **Lista de segmentos:** `[]`; **um** só; **vários do mesmo `kind`** (duas linhas "Imposto de Renda"); `kind` fora da
   lista (`'xyz'`); ordem trocada (`tax` antes de `invested`: a barra segue a ordem da lista ou a ordem fixa? e a
   legenda a mesma da barra?); 50 segmentos; rótulos de 80 caracteres sem espaço em 320 px.
8. **`net-yield` negativo** (já tem história), **`tax` zero e `iof` zero**, **tudo zero** com `total` positivo: legenda
   "R$ 0,00" sem sinal e em tom apagado, nada desenhado.
9. **Separação de 2 px:** em uma barra estreitada (por `evaluate`, a largura do contêiner em 120 px), as três junções
   somam 6 px: ainda dá para ver os três segmentos? Em 320 px de tela a barra tem tamanho útil.
10. **Acessibilidade:** `<svg role="img">` com `aria-label` curto, **sem valor**; a legenda é uma `<dl>`; **nada** na barra é
    focável por `Tab` (nem o SVG); em `forced-colors` (S6) e em 200% (S4).
11. **Movimento:** o crescimento a partir da base roda só com `no-preference`; trocar `segments` por F9 com a página aberta
    **não** cria uma animação enganosa com `reduce`.

**Bug se:** exceção ou erro de console com entrada inválida (Média); `<rect>` com largura inválida (Média); legenda que
estoura a tela em 360 a 1440 (Alta se rolagem horizontal); a barra mostra proporção **diferente** da legenda (soma
errada: Alta, é dado financeiro desenhado errado); percentual em texto (Alta, D-07); legenda e barra em ordens
diferentes (Média); `aria-label` com valor (Média, T-51).

---

### S12. `rf-notice` e `rf-skeleton` nas bordas (20 min)

**Histórias:** `componentes-aviso--informacao`, `--informacao-anunciada`, `--erro`, `--erro-com-acao`;
`componentes-esqueleto--linha`, `--bloco`, `--cartao`, `--padrao-de-conteiner`.

**Passos:**

1. **Texto longo** (F9 ou edição do conteúdo projetado): 1.000 caracteres e 120 letras sem espaço, em 320 e 360 px. O aviso
   cresce em altura, não corta e não estoura a largura. O ícone não amassa nem encolhe.
2. **Ação:** rótulo de 100 caracteres; **duas** ações; ação que é um link e a que é um botão. `Tab` percorre todas, o
   `Enter` e o `Espaço` as disparam, e o anel é visível sobre o fundo coral (anel de gelo sobre `danger-bg`).
3. **Região viva:** no erro, só a mensagem tem `role="alert"` (não a ação). Na árvore: o alerta contém a mensagem e
   **não** o botão. Em "Informação anunciada" (`announce`), olhar o `LiveAnnouncer` (`.cdk-live-announcer-element`, em
   `aria-live="polite"`): o texto aparece **uma vez** e **não** reaparece ao interagir com a página; ao trocar o texto por
   F9 anuncia o novo. `announce` ligado com **texto vazio** não anuncia nada.
4. **Alerta repetido:** trocar `tone` de erro para informação e voltar (F9): o alerta volta ao DOM? (A documentação diz que
   um alerta com o mesmo texto não é lido de novo; só registrar o comportamento.)
5. **Esqueleto:** `aria-hidden="true"`; nada focável dentro; o "Padrão de contêiner" tem `aria-busy="true"` e "Carregando"
   para leitor; o contêiner não tem altura zero; em 320 px os blocos não estouram; as alturas fixas (`--skeleton-*`)
   não cortam nada com o espaçamento de texto (F8 é irrelevante, não tem texto). Com `reduce`, o bloco fica visível
   (S5). `shape` inválido por F9 (`'xyz'`) não deve sumir silenciosamente nem dar exceção.
6. `forced-colors` (S6) e 200% (S4).

**Bug se:** alerta que lê o botão (Alta, spec P6); alerta que repete a cada interação (Média); aviso que estoura a largura
(Média); `aria-live` que anuncia o texto duas vezes (Média); esqueleto focável (Média); exceção por entrada inválida (Média).

---

### S13. `rf-nav` no Storybook nas bordas (15 min)

**Histórias:** `componentes-navegação--desktop` e `--celular`, em 1280 e em 390 px.

**Passos:**

1. **Pareamento história × tamanho:** a história "Celular" aberta numa janela de 1280 mostra a barra? (O corte é por
   `media query` da **janela**, não da história; se "Celular" a 1280 mostra abas no topo, o nome da história engana.
   Registrar como Baixa e dizer em que largura deve ser aberta.) A de "Desktop" em 390 mostra a barra.
2. **Itens demais:** 1 item, 2, 6 e 10 itens (F9). Na barra, colunas ficam com `1/n`: com 6 itens em 360 px (60 px por
   item) o rótulo cabe? Com 10, rótulos se sobrepõem? O alvo de 44 px continua? (O produto usa **4**, mas a regra do
   componente é geral; aqui o interesse é só o que quebra feio.) No desktop, 10 itens quebram para a linha de baixo ou
   passam da tela (F1)?
3. **Rótulo longo e sem `shortLabel`:** "Meus investimentos" no celular, sem `shortLabel`, em 360 px: quebra? Corta? Rótulo de
   40 caracteres sem espaço.
4. **Ícone desconhecido** (`icon: 'xyz'`): nada de quadrado quebrado, sem exceção; ícone ausente.
5. **Nome acessível:** em 390 o nome do item "Meus investimentos" é "Investimentos" (curto; T-73), e **não** "Meus
   investimentos Investimentos" (texto duplicado). Os dois textos nunca são lidos juntos (o que está `display: none` não
   conta).
6. **Teclado:** `Tab` 4 paradas; setas não navegam; `Enter` ativa e o `aria-current` troca; o anel aparece em cada
   parada na barra (a barra fixa, sem recorte nas bordas da tela).
7. **Barra fixa em página longa:** em `viewMode=story` a barra é `position: fixed`: sobre o resto da história. Registrar,
   não é bug se a história pedir (a página de documentação mostra um quadro isolado ou a barra cobre o texto da doc?).
8. **Estados de hover e de toque** (S2.4).

**Bug se:** nome acessível duplicado (Média, 2.5.3); rótulo ilegível a 360 px com **4** itens (Alta); item sem ícone quebra
a barra (Média); barra que cobre conteúdo de documentação sem como ler (Baixa).

---

### S14. Contraste e `axe` além do que já foi provado (30 min)

**Objetivo:** os 31 pares do `check:contrast` e o Lighthouse 100 do shell cobrem cores e uma página. Faltam estados.

**S14.1. `axe` em tudo** (F10, regras `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`, `best-practice`):

- no app, as **10 rotas** em 1280 e em 390 px (inclui a regra `target-size` da 2.5.8);
- no Storybook, **todas as histórias** (`iframe.html?id=...`), cada uma com `viewMode=story`; pode-se percorrer a lista
  de `storybook-static/index.json` com um laço. Para cada violação: regra, impacto, nó, e se é do componente ou do
  invólucro do Storybook (as histórias vivem em um documento sem `<main>`: as regras `region`, `landmark-one-main`,
  `page-has-heading-one` **não** são achados do componente, só registrar).

**S14.2. Estados** que o `axe` só vê se o estado estiver ligado: refazer F10 com `loading` ligado, com erro ligado,
com a opção marcada, com a pílula ligada, em `forced-colors` e com o foco em cada controle.

**S14.3. Contraste fora dos 31 pares** (medir com `get_css_styles` e a fórmula do WCAG; o `check:contrast` não os
lista):

| Item | Limiar |
|---|---|
| Borda do **cartão** do `rf-choice` desmarcado sobre `surface` (`--color-border` e `--color-border-strong` são decorativas pelo `DESIGN.md` §12 e "nunca a única borda de um campo"; como o rádio fica escondido, a borda do cartão é o limite do controle) | 3:1 (1.4.11) |
| Borda da **pílula** desligada | 3:1 |
| Cartão **marcado**: borda `accent` sobre `surface`, e o ícone de marcado | 3:1 |
| Texto de **dica**, de **zero** na legenda e **centavos** em `text-muted` sobre `surface`, `track` e `danger-bg` | 4,5:1 |
| **Placeholder** de campo, texto vazio do `date` | 4,5:1 |
| Botão **desabilitado** (isento da 1.4.3, mas medir para a decisão) | informativo |
| Anel de foco (`focus`) sobre `danger-bg` (aviso de erro, ação) e sobre `track` | 3:1 |
| Botão primário em carregamento: indicador × fundo gelo | 3:1 |
| Hover de aba e link sobre `bg` | 4,5:1 |
| Ícone do aviso de informação (gelo) sobre `surface` e do erro (coral) sobre `danger-bg` | 3:1 |

**Bug se:** violação `critical` ou `serious` do `axe` num componente ou rota (Alta se bloqueia uso, Média caso
contrário); limite de controle abaixo de 3:1 (Média, 1.4.11); texto abaixo de 4,5:1 (Média, 1.4.3). Violação só do invólucro
do Storybook: registrar como nota, não como bug.

---

### S15. A documentação "Teclado" confere com o comportamento (20 min)

**Objetivo:** cada página de documentação tem uma seção "Teclado" (a `VALIDACAO-W2` confirmou que ela aparece). Verificar
que o que ela **diz** é o que o componente **faz**, e que a página de documentação funciona.

**Passos:** para cada uma das 8 páginas `componentes-<nome>--docs` (`viewMode=docs`): ler a seção "Teclado" e executar
**cada afirmação**, tecla por tecla, nas histórias da página (sem tocar no mouse). Anotar as diferenças: tecla que a
documentação promete e não funciona, tecla que funciona e não está escrita (Baixa), exemplo de código que não compila ou
não bate com os `args` do painel. Rodar F4 (ids repetidos) e F1 em cada página de documentação: várias histórias dividem um
documento, e `for`/`id`/`aria-describedby`/`name` gerados podem colidir (S8, S9). Clicar no rótulo de **cada** campo da
página de Campo e conferir que o foco vai para o controle **do mesmo bloco**, e não para o do bloco acima.

**Bug se:** a documentação promete tecla que não funciona (Média, a doc é parte do critério 2); ids repetidos que fazem o
rótulo focar o campo errado (Alta; Média se só na página de documentação e não no app, porque o app tem um por página:
dizer onde reproduz e que o risco real está na W4, com vários campos por tela).

---

### S16. Leitor de tela e árvore de acessibilidade (30 min)

**Objetivo:** ouvir (ou ler na árvore) o que os componentes dizem.

**Se houver leitor de tela** (NVDA ou Narrador, com o Chrome): percorrer o shell em `/inicio` e `/investimentos/abc/editar`
(ordem, landmarks "banner", "navegação Principal", "principal", "informação do conteúdo"; "link de pular"; troca de rota
anunciada ou muda?), e cada uma das 8 histórias em `iframe.html`. Anotar o texto lido, não só "ok".

**Se não houver** (o caso provável): registrar `NÃO EXECUTADO: sem leitor de tela` e fazer a conferência com
`take_snapshot` do `chrome-devtools` (árvore de acessibilidade) e `browser_snapshot` do `playwright`, que dão nome, papel,
estado e descrição:

| Alvo | Esperado |
|---|---|
| Shell | `banner` (com a marca "Rende" como link), `navigation` "Principal" com **4 links** e `aria-current="page"` só no atual, `main` com o `heading` nível 1, `contentinfo` com o link do rodapé; link "Pular para o conteúdo" primeiro |
| `rf-button` | `button` com o rótulo; em carregamento, o mesmo nome **mais** "Carregando", `aria-disabled=true` |
| `rf-field` | `textbox`/`combobox` com nome = rótulo (+ unidade), descrição = dica e erro, `invalid` com erro |
| `rf-choice` cartões | `radiogroup`/`group` com nome da legenda; cada `radio` com nome do rótulo e descrição; marcado coerente |
| `rf-choice` pílulas | `group` nomeado; `button` com `pressed` |
| `rf-amount` | texto do valor completo **uma vez**; nada de "R$" e "51.913" soltos |
| `rf-composition-bar` | `img` com nome curto; lista de descrição `term`/`definition` com os valores |
| `rf-notice` | erro: `alert` com a mensagem apenas; informação: sem papel |
| `rf-skeleton` | ausente da árvore; contêiner `busy` |
| `rf-nav` | `navigation` "Principal" em 390 e 1280, mesma árvore |

**Bug se:** nome ausente ou diferente do texto visível (Média, 2.5.3 e 4.1.2); papel errado (Média); informação só visual
sem equivalente (Alta se for dado financeiro). A troca de rota sem anúncio é **Risco** (S1.7).

---

### S17. Firefox, outros navegadores e preferências extras (20 min)

**Objetivo:** RNF-02 (duas últimas versões do Chrome, Edge e Firefox). A spec configura só o Chromium; o Firefox não
está instalado.

1. **Firefox:** conferir se existe (`C:\Program Files\Mozilla Firefox\firefox.exe`). Se **não** existir, **não instalar
   nada sem aprovação do Matheus** (`npx playwright install firefox` baixa um navegador, não uma dependência npm; mas
   altera a máquina). Pedir autorização. Sem ela: `NÃO EXECUTADO` e **Risco**, listando o que depende de recurso novo e
   deve ser visto no Firefox: `:has(:focus-visible)` do cartão do `rf-choice`, `animation-timeline` dentro de `@supports`,
   View Transitions do Router (`document.startViewTransition` pode faltar: o app deve cair para troca sem transição, sem
   erro), `color-scheme: dark` no `date` e no `select`, `forced-colors` (o modo do Firefox se chama "Cores personalizadas",
   desligado por padrão), `env(safe-area-inset-bottom)`. Com Firefox: repetir S1 (passos 1 a 6), S2 (F1 em 360, 641,
   1280), S5 (passos 1 e 5), S6 e os 8 componentes de relance.
2. **Edge:** é Chromium, mesma engine do Chrome; **Risco baixo**, registrar `NÃO EXECUTADO: sem Edge`, se não houver.
3. **Safari/WebKit:** fora do RNF-02. Se o Playwright tiver WebKit instalado, nota. Caso contrário, nada.
4. **Esquema claro:** F6 `colorScheme: 'light'` com a página aberta. D-10 diz só escuro: a página **continua escura**, os
   controles nativos (data, select, barra de rolagem) escuros, nada branco no meio. Combinar com `forced-colors`.
5. **`prefers-contrast: more`** (se a emulação existir): só observar; sem critério de bug.
6. **Impressão** (`Ctrl+P` visualização): só observar, fora do escopo.

**Bug se:** a página ficar clara com esquema claro (Média, D-10); `startViewTransition` ausente derruba a navegação
(Alta, RNF-02).

---

### S18. Fechamento (10 min)

1. `list_console_messages` e `list_network_requests` finais, de cada aba usada.
2. Encerrar os servidores nas portas 4207 e 6107 (`netstat`). Apagar `.playwright-mcp/` se a ferramenta o criou.
3. Conferir que `git status --short` ficou **igual** ao do início, com a única diferença sendo `docs/QA-W2.md` (e
   `docs/QA-W2-ROTEIRO.md`, se ainda não estiver na árvore). Nenhum arquivo de `src/`, `e2e/`, `scripts/` e `.storybook/` alterado.
4. Escrever o `docs/QA-W2.md`: ambiente; uma seção por sessão com o status; bugs por severidade; dados criados (`nenhum`);
   `NÃO EXECUTADO` e riscos; veredito `SEM BUGS BLOQUEANTES` ou `COM BUGS BLOQUEANTES`.

## 6. Estimativa de tempo

| Sessão | Min |
|---|---|
| S0 Linha de base | 10 |
| S1 Shell por teclado | 25 |
| S2 Shell em cinco tamanhos, toque e mouse | 40 |
| S3 Rotas, recarga e histórico | 25 |
| S4 Zoom, reflow e texto ampliado | 35 |
| S5 Movimento reduzido trocado em execução | 25 |
| S6 `forced-colors` | 35 |
| S7 `rf-button` | 25 |
| S8 `rf-field` | 30 |
| S9 `rf-choice` | 25 |
| S10 `rf-amount` | 20 |
| S11 `rf-composition-bar` | 30 |
| S12 `rf-notice` e `rf-skeleton` | 20 |
| S13 `rf-nav` no Storybook | 15 |
| S14 Contraste e `axe` | 30 |
| S15 Documentação "Teclado" | 20 |
| S16 Leitor de tela / árvore | 30 |
| S17 Firefox e outras preferências | 20 |
| S18 Fechamento | 10 |
| **Execução** | **470 min (cerca de 8 h)** |
| Escrever o `QA-W2.md` com as capturas | cerca de 60 min |

Com tempo curto, a **versão enxuta** (cerca de 4 h 30 min) mantém **S0, S1, S2, S4, S5, S6, S7, S9, S11, S14 e S18**, que
são onde a spec apostou (teclado, tamanhos, preferências e os componentes que têm função, `loading`, grupos e dado
financeiro). As outras ficam `NÃO EXECUTADO` com o motivo "fora da versão enxuta". Ordem recomendada: S0, S2, S1, S3, S5,
S4, S6, S7 a S13, S14, S15, S16, S17, S18; as duas primeiras de uma vez, porque uma rolagem horizontal em 360 px muda
tudo o que vem depois.

## 7. Pontos para o Matheus aprovar antes da execução

1. **Rebuild:** autoriza `npm run build` e `npm run build-storybook` antes da execução (escreve em `dist/` e em
   `storybook-static/`, ambos ignorados pelo Git)? Alternativa: testar os builds de hoje, registrando a data deles.
2. **Firefox:** autoriza `npx playwright install firefox` (um navegador de cerca de 90 MB em `ms-playwright`, sem tocar
   no `package.json`)? Sem a autorização, S17 fica como Risco, sem execução.
3. **Leitor de tela:** há NVDA ou outro na máquina para S16? Se não, a árvore de acessibilidade do Chrome é o substituto.
4. **Zoom real do navegador:** o roteiro simula 200% e 400% pelo tamanho de janela e pela escala de pixels (F7). Se quiser
   o Ctrl e + de verdade, alguém precisa fazê-lo à mão no Chrome visível; isso fica `NÃO EXECUTADO` por padrão.
5. **Área segura do iPhone, teclado virtual e hover de dispositivo real** não têm emulação confiável: ficam como Risco,
   sem execução.
6. **Rota desconhecida** (`**`): a spec a deixa para a W3. O roteiro só descreve o que aparece e só abre bug se o shell
   desaparecer. Concorda?
7. **Sufixo de teste:** o roteiro não cria dados (a W2 não grava nada). A convenção `QA-` vale se algum teste digitar em
   campo.
