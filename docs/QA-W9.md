# QA exploratório — W9 Menu "Conta" e esconder valores

Status: **executado em 27/12/2026.** O roteiro são os dez cenários pedidos, na tabela "Execução por cenário".

## Veredito

**SEM BUGS BLOQUEANTES.** Não apareceu bug de nenhuma severidade no que foi executado. Com "Esconder valores" ligado, nenhum
valor da API foi achado na página, e nada que venha de fora (outra aba, cache de voltar, aba congelada, armazenamento
apagado) mostrou os valores.

O alerta do `axe` em cores forçadas (color-contrast 1,08:1) é **artefato da ferramenta com a emulação**, e não defeito do
app (R10).

Ficam observações que não seguram a fase, e uma delas vale a decisão do Matheus: a recarga que o próprio navegador faz
(OBS-1) mostra os valores numa aba que a pessoa julgava escondida.

| Placar dos 10 cenários | Quantos | Quais |
| --- | --- | --- |
| OK | 8 | R01, R02, R03, R04, R06, R07, R09, R10 |
| OK, com observação | 2 | R05 (Firefox sem prova do cache), R08 (Firefox em cores forçadas) |
| BUG | 0 | |
| NÃO EXECUTADO | em parte | ver "O que não foi executado" |

## Ambiente

- Data: 27/12/2026, da 01:50 às 02:35 (America/Sao_Paulo). Commit `60953ca` (branch `w9-menu-conta`), com a etapa 2 da W9 sem
  commit.
- Stack `rende-dev` em `http://127.0.0.1:18082`, com o SGS falso e o `dist/` que já estava lá (nenhum build foi feito).
- Navegadores, um por vez: Chromium do Playwright; Chrome 159.0.8154.113 instalado, com janela (R05); Firefox 162.0 do
  Playwright.
- Simulado: perda (resposta da API alterada no navegador, porque os dados reais não dão rendimento negativo), recusa do
  armazenamento (`localStorage` e `Storage.prototype` trocados), 401, 429 e 500 (`page.route`), toque, movimento reduzido,
  cores forçadas, impressão e zoom (janela de 320 e 640 px). API e login parados de verdade, um de cada vez.
- Console: nenhum erro nem aviso além dos HTTP provocados. Nenhuma violação de CSP.
- Scripts e capturas de trabalho:
  `C:\Users\matheuss\AppData\Local\Temp\claude\s\876932372599\scratchpad\qa9\`.

## Execução por cenário

| Id | Cenário | Resultado | O que foi visto |
| --- | --- | --- | --- |
| R01 | Ligar e desligar; ganho, perda e zero; número subindo | OK | Mouse (rótulo e vão da linha), toque e teclado nas quatro telas: 0 "R$" ligado, todos de volta desligado, sem pedido à API, foco no interruptor, painel aberto, Esc devolve a "Conta". 21 cliques seguidos terminam coerentes. Rolagem igual em três posições. Perda: "perdeu ••••" e "− ••••". Zero: "••••" sem sinal. Esconder no meio da subida para a contagem no clique; mostrar traz o final direto. Ver OBS-4 (Enter) |
| R02 | Procurar o valor e recalcular pela geometria | OK | 72 valores da API, em várias formas, mais "R$": nada em texto, atributos, SVG, título, `history.state`, árvore de acessibilidade nem anúncios, em seis endereços, e também depois de trocar a data e navegar. Armazenamento só com a chave; `cookie` vazio para o script; sem IndexedDB nem Cache. Nenhuma altura com mais de uma casa; barra e gráfico diferem no máximo 0,076 ponto percentual do desenho à mostra, e voltam idênticos. As posições horizontais têm duas casas (datas, previsto) |
| R03 | Duas e três abas | OK | Esconder numa esconde nas outras na hora, sem pedido à API; mostrar numa não mostra nas outras; o aviso aparece, é anunciado e some quando a outra aba esconde de novo; recarregar mostra. Aba na Apresentação que depois vai à Início fica escondida. Sair e entrar com a mesma conta e com outra não mostra nada nas abas que estavam escondidas |
| R04 | Armazenamento recusado e apagado | OK | Acesso, leitura e gravação recusados: o app abre, esconde na aba, mostra e anuncia "Este navegador não guardou a escolha…", e o F5 mostra, como o aviso diz. Só o apagar recusado: o aviso aparece ao desligar. `clear()` por outra aba mantém escondido, com o aviso. `clear()` na mesma aba mantém escondido e o aviso chega na volta à aba. Chave com "", "0", "false" ou "nao" vale como escondido |
| R05 | Cache de voltar e aba em segundo plano | OK no Chrome | Chrome com janela: a página **veio do cache** (`pageshow` com `persisted: true`, sem `notRestoredReasons`), na Início e no Detalhe. Controle: sem mudança lá fora, os valores voltam a aparecer depois de 3 ou 4 quadros. Escondidos enquanto fora: 0 valor visível em 20 quadros seguidos. Mostrados em outra aba enquanto fora: continua escondido, com o aviso. Aba congelada (`Page.setWebLifecycleState`) e solta: escondida. Firefox: `persisted: false`, **sem prova do cache** |
| R06 | Registro de depósito com os valores escondidos | OK | O campo mostra o digitado; 500, 400 real e falha parcial não perdem nada; na falha parcial o valor não aparece na tela "Investimento salvo". Depois de gravar, Voltar e Avançar acham os campos vazios e o `history.state` sem rascunho, também saindo com o envio no ar. Sessão perdida: a tela de entrada não tem o valor, o formulário volta preenchido e continua escondido |
| R07 | Lentidão, API fora e estados vazios | OK | Com 1,5 s de atraso, a linha não aparece carregando, e nenhum salto é causado por ela. API parada: 0 "R$" e sem a linha. 500 em cada leitura: sem a linha, menos quando sobram valores na tela. Filtro sem resultado, data antes do primeiro depósito (Início), investimento sem depósito e carteira vazia: sem a linha. Data antes do primeiro depósito no Detalhe: a linha vem antes do primeiro "••••". Ver OBS-5 |
| R08 | Painel, fonte, zoom, cores forçadas, movimento, saída | OK | E-mail de 156 caracteres em 320 px e fonte 200%: sem corte nem rolagem de lado, também com os dois avisos, e "Sair" alcançável rolando. Larguras de 320 a 900 e as quatro telas a 200%: sem rolagem de lado. Anel de foco do interruptor visível em cores forçadas claro e escuro. Movimento reduzido: nenhuma animação ao abrir, trocar ou passar por "Sair". Toque: nada de hover preso. Durante a saída o interruptor age; 429 recusado mostra o texto certo, com o foco. Ver OBS-3 |
| R09 | Impressão e copiar e colar | OK | Nas quatro telas, PDF e texto copiado (`text/plain` e `text/html`) sem "R$". Ver OBS-2 |
| R10 | Alerta do `axe` no botão principal | Artefato | Ver a seção abaixo |

## R10: o alerta do `axe` em cores forçadas

**Conclusão: artefato. Não há defeito no app, e a W9 não o criou.**

Onde aparece, no Chromium com `forcedColors: 'active'`: no botão principal de **todas** as telas em que ele existe e foi medido
(Sobre o projeto, Apresentação, Entrar, Criar conta e Início), com o tema escuro, sempre `#0b0e12` sobre `#000000`, 1,08:1.

A prova é a cor calculada contra a cor pintada, contando os pixels do miolo do botão (sem a borda):

| Tema emulado | Tela | `color` calculado | `-webkit-text-fill-color` calculado | Pixels na cor de `color` | Pixels `#0b0e12` |
| --- | --- | --- | --- | --- | --- |
| escuro | Sobre o projeto | `rgb(255, 255, 0)` | `rgb(11, 14, 18)` | 364 | 0 |
| escuro | Entrar | `rgb(255, 255, 255)` | `rgb(11, 14, 18)` | 93 | 0 |
| claro | Sobre o projeto | `rgb(0, 0, 159)` | `rgb(11, 14, 18)` | 251 | 0 |
| claro | Entrar | `rgb(0, 0, 0)` | `rgb(11, 14, 18)` | 65 | 0 |

- **O que acontece:** em cores forçadas, o Chromium pinta o texto na cor do sistema, mas o `getComputedStyle` continua
  devolvendo em `-webkit-text-fill-color` a cor do autor. O `axe-core` 4.14.1 lê essa propriedade antes de `color`
  (`axe.js`, linha 29716). O app não a declara em lugar nenhum.
- **Sem o app:** uma página com um único `<button>` de fundo gelo e texto escuro dá o mesmo alerta e os mesmos zero pixels
  escuros.
- **Nada confunde o `axe` por fora:** `forced-color-adjust` é `auto`, o `::before` não existe no primário e o `::after` está
  com opacidade zero. A reprodução mínima não tem pseudo-elemento nem fundo atrás do texto.
- **No tema claro é o mesmo artefato, em escala maior:** o `axe` acusa 62 nós na Sobre o projeto, 28 na Apresentação, 10 em
  Entrar e 65 na Início (texto `#e6edf3` sobre `#ffffff`, 1,18:1, entre outros), enquanto a captura mostra tudo em preto e
  azul sobre branco (`qa-w9-contraste-inicio-cores-forcadas-claro.png`).
- **Firefox:** `color` e `-webkit-text-fill-color` calculados são iguais, e o `axe` não acusa o botão principal, nem com a
  emulação nem com `browser.display.document_color_use = 2`.
- **Antes da W9:** por leitura do `rf-button.scss` em `afa814a`, o primário já tinha o mesmo `color: var(--color-on-accent)`
  sobre `var(--color-accent)`.
- **O que fazer:** nada no CSS. No teste, em cores forçadas, desligar só a regra `color-contrast` (o contraste ali é o do
  tema do sistema) e conferir a página inteira, em vez de só o cabeçalho. Trocar a nota de "Decisões pequenas" (P2).

Capturas: `docs/capturas/w9/qa-w9-contraste-sobre-escuro.png`, `qa-w9-contraste-sobre-claro.png`,
`qa-w9-contraste-entrar-escuro.png` e `qa-w9-contraste-inicio-cores-forcadas-claro.png`.

## Bugs

Nenhum, de nenhuma severidade.

## Observações e riscos

- **OBS-1, recarga feita pelo navegador (não executado; raciocínio sobre o desenho).** Uma aba que ficou escondida depois de a
  pessoa mostrar os valores em outra volta a mostrá-los em qualquer carga nova. Isso inclui as que ela não pede: aba
  descartada pela economia de memória do Chrome ou do Edge e recarregada ao voltar, ou sessão restaurada depois de reiniciar
  o navegador. A linha "Aba parada em segundo plano" de "Riscos" fala de um quadro antigo por um instante; aqui os valores
  ficam. A decisão 4 aceita "mostrar ao recarregar", e o aviso diz "até recarregar", mas quem não recarregou nada pode não
  esperar. Para decidir: aceitar e escrever em "Riscos", ou a aba guardar em `history.state` que continua escondida.
- **OBS-2, copiar e colar.** Com os valores escondidos, cada valor é colado como `••••valor escondido` (os pontos e o texto
  do leitor de tela, grudados). Nenhum dinheiro vai junto. Cosmético; `user-select: none` num dos dois resolve, se
  incomodar.
- **OBS-3, Firefox com cores sobrepostas.** Com `document_color_use = 2` e o esquema escuro do Playwright, o texto de todos os
  `<button>` fica quase branco sobre branco: "Conta" e "Sair", e também "Ver valores", que é anterior à W9. Com o esquema
  claro e com a emulação de cores forçadas, fica certo. Parece mistura de duas paletas do ambiente de teste, mas não dá para
  provar aqui: conferir à mão num Firefox de verdade.
- **OBS-4, Enter no interruptor.** Só o Espaço (além do clique e do toque) troca. É o comportamento da caixa de marcar nativa,
  e o padrão de interruptor da WAI-ARIA trata o Enter como opcional.
- **OBS-5, saltos pequenos que não vêm da linha nova.** Em Depósitos, quando os dados chegam, as linhas sobem até 6 px
  (deslocamento de 0,003), à mostra ou escondidos. No Detalhe em 390 px à mostra, o número grande quebra em duas linhas
  durante a subida e empurra a composição 49 px; escondido não acontece, e o modelo e o estilo do `rf-amount` não mudaram
  desde `afa814a` (anterior à W9 por leitura, sem rodar o build antigo). No mesmo Detalhe, os 24 px da descrição em duas
  linhas já são aceitos.
- **Riscos aceitos:** nenhum dos conferidos se mostrou pior que o descrito, fora a ressalva da OBS-1. A geometria com uma
  casa, o sinal e o zero reconhecíveis, o campo "Valor" à mostra e o aviso depois de limpar os dados se comportam como a
  spec diz.

## O que não foi executado

- Cache de voltar no Firefox: o navegador do Playwright não restaurou a página (`persisted: false`). Aba congelada também só no
  Chrome.
- Recusa de armazenamento pela configuração real do navegador (foi simulada).
- Leitor de tela de verdade: só o texto exposto e a região de anúncios.
- Tema de contraste do Windows, zoom real do navegador, toque em aparelho, Safari e WebKit.
- Descarte de aba e restauração de sessão (OBS-1).
- Lighthouse e as suítes do projeto: não fazem parte deste roteiro.

## Só o Matheus faz

- **M1, cache de voltar no Firefox (3 min):** entrar, abrir a Início, ir a `http://127.0.0.1:18082/health`; noutra aba, ligar
  "Esconder valores"; voltar com o botão Voltar. Passa se nenhum valor aparecer, nem por um instante.
- **M2, contraste do Windows e Firefox com cores próprias:** abrir o painel e a "Sobre o projeto". Passa se "Conta", "Sair" e o
  botão principal forem legíveis e o foco do interruptor aparecer.
- **M3, leitor de tela (NVDA):** o interruptor é lido como "Esconder valores, interruptor, ligado", e cada valor como "valor
  escondido".
- **M4, aba parada:** deixar a aba escondida em segundo plano por um bom tempo, ou usar `chrome://discards`, e ver o que volta
  (OBS-1). Conferir também as miniaturas do sistema.

## Dados criados

Só na `rende-dev`, e continuam lá: contas `qa-w9-a-…`, `qa-w9-b-…`, `qa-w9-vazia-…`, `qa-w9-semdep-…` e uma de 156 caracteres
(todas `@…example.com`), investimentos "QA-W9 …" e os depósitos deles. As senhas ficaram só na pasta de scripts.

## Recursos do Matheus

`rende-dev-api-1` e `rende-dev-auth-1` foram parados e religados, um de cada vez, uma vez cada; a stack ficou no ar. Nenhum
pedido foi feito às portas 8080 e 8090, e nenhum comando tocou nas stacks `rende` e `fixedincome` nem nos volumes: os
contêineres delas continuam com o tempo de início anterior ao QA. Nenhum código, teste ou outro documento mudou.
