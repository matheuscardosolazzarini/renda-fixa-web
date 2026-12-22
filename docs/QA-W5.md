# QA exploratório da W5 (versão enxuta)

Veredito: **COM BUGS BLOQUEANTES** (1 Alta, 2 Médias, 7 Baixas, 12 Riscos).

Roteiro: `docs/QA-W5-ROTEIRO.md` (60 casos, R01 a R60). O Matheus aprovou a versão enxuta: só os 28 casos marcados com
★ (R01, R02, R04, R05, R08, R12, R13, R15, R16, R17, R22, R23, R26, R27, R28, R29, R30, R31, R33, R34, R41, R42, R43,
R48, R49, R53, R59, R60), em duas sessões. Os outros 32 estão em "Não executado". Nenhum código foi alterado; o único
arquivo do repositório criado ou alterado foi este. O build regenerou `src/app/features/sobre/data/project-numbers.json` e
`dist/` (os dois ignorados pelo Git), como o `npm run build` faz por desenho.

## 1. Ambiente

| Item | Valor |
| --- | --- |
| Data | 2026-12-21 (relógio da máquina, fuso America/Sao_Paulo; "hoje" do app = 2026-12-21 nos testes sem relógio falso) |
| Commit | `b7c2869` (branch `w5-indexadores-e-graficos`), com a W5 ainda não commitada: 98 linhas em `git status --short` no início e no fim (mais este arquivo ao final) |
| Build | `npm run build` antes de tudo: sucesso, terminou em 2026-12-21T20:18:57Z. Inicial 89,94 kB (`main-7GNKLLQT.js` 87,50 kB); chunks lazy: investimentos 32,30 kB, cdi-e-inflacao 11,55 kB, apresentacao 4,51 kB, sobre 3,92 kB. Servido de `dist/renda-fixa-web/browser` |
| App, sessão 1 (L) | `node scripts/serve-static.mjs dist/renda-fixa-web/browser 4340 --spa --proxy http://localhost:8080` (PID 29464; o primeiro, PID 32096, caiu com o pedido `//`, ver QA-W5-B10) |
| App, sessão 2 (E) | mesmo servidor na porta 4350 com `--proxy http://127.0.0.1:18080` (PID 32592) |
| API, L | Compose do Matheus em `localhost:8080`, `/health` = `Healthy`. **Só `GET`.** Contagem no início: `Assets` 101, `Positions` 355 (conferida de novo no meio e no fim, sem mudança) |
| API, E | stack `rende-e2e` (`e2e/compose.yml`), porta 18080, imagem `ghcr.io/matheuscardosolazzarini/renda-fixa-api:4a78c1924e4f7742b2d4b613d4d1dc92fce30b08`, importação do BCB ligada (CDI desde 2020: 84 meses; o CDI da stack vai até 2026-12-21, o do Compose só até 2026-12-17: ver QA-W5-K08) |
| Navegador | Chromium 159.0.8154.6 (Playwright 1.65.1), Node v26.13.1, headless. R22 e R27 com perfil persistente e `default_font_size: 32` (fonte a 200%, confirmado `getComputedStyle(documentElement).fontSize === '32px'`), `headless: false` |
| Ferramentas | Scripts Playwright em Node na pasta de rascunho (nada no repositório); `@axe-core/playwright` (wcag2a/aa, 21a/aa, 22aa e best-practice). Sem NVDA nesta máquina: árvore de acessibilidade (`ariaSnapshot`) e axe no lugar. Edge e Firefox existem, mas ficaram fora da versão enxuta |
| Guarda | F26 em todo contexto que abre a 4340 (aborta a porta 8080, origens externas e escrita em `/api/`, e registra tudo); F20 na 4350 (mesma ideia). Ao fim, `__bloqueios` sem nenhum `PORTA 8080 DIRETA`, `ESCRITA TENTADA` ou `ORIGEM EXTERNA` fora dos disparos deliberados do R01 |
| Dados reais de hoje | CDI 12 meses: 13 meses, `effectiveTo` 2026-12-17, acumulado 13,90%. IPCA 12 meses: 12 meses, `effectiveTo` 2026-11-30, acumulado 4,82% (inclui ago/2026 = -0,32%). Os valores esperados vieram sempre da resposta real da API, não do roteiro (os de 17/12 mudaram) |
| Estados forçados | `page.route` com o envelope `{statusCode, success, message, data}`; atrasos com `setTimeout` + `fallback`; `page.clock` onde indicado; CDP para CPU 6x e rede lenta |
| Capturas | Só na pasta de rascunho, com o prefixo `qa-w5-` (decisão do Matheus): `C:\Users\matheuss\AppData\Local\Temp\claude\s\954723024284\scratchpad\qa5\` |

Modo de cada caso: REAL, REAL com relógio falso, ou FORÇADO. Ambientes: L (Compose, só leitura), E (stack e2e), I
(interceptação), C (relógio falso).

## 2. Resultado por cenário

| Caso | Resultado |
| --- | --- |
| R01 Estado inicial e guarda | OK |
| R02 Textos e dados do CDI e inflação | OK |
| R04 Período por URL (40 URLs) | OK + QA-W5-B03 (Média) + QA-W5-B05 (Baixa) |
| R05 Períodos contra a API (16) | OK + OBSERVADO |
| R08 Escolher datas | OK + OBSERVADO |
| R12 Troca rápida de período | OK |
| R13 Frase de corte | OK |
| R15 Vazio | OK |
| R16 Erro 400 | OK + QA-W5-B06 e QA-W5-B07 (Baixas, FORÇADOS) |
| R17 Sem resposta e "Tentar de novo" | OK + RISCO QA-W5-K01 |
| R22 Gráfico mensal, matriz de larguras e fonte | OK + QA-W5-B08 (Baixa) |
| R23 Ver em tabela | OK |
| R26 Teclado e árvore de acessibilidade | OK + OBSERVADO |
| R27 Fonte a 200% e 360 px | **BUG QA-W5-B01 (Alta)** |
| R28 Gráfico de projeção, CDB com 3 depósitos | OK |
| R29 "cerca de", tracejado e asterisco | OK + QA-W5-B02 (Média) |
| R30 Vencido, vencendo hoje, eixo de 0 dias | OK + OBSERVADO |
| R31 Muitos depósitos e datas difíceis | OK |
| R33 Falhas do gráfico de projeção | OK + OBSERVADO |
| R34 Corridas e troca de investimento | OK |
| R41 Âncoras da Apresentação | OK + OBSERVADO |
| R42 Âncora por URL e nova aba | OK + QA-W5-B04 (Baixa) |
| R43 Entrada por rolagem | OK + OBSERVADO |
| R48 Números da Sobre | OK + OBSERVADO |
| R49 Afirmações da Sobre contra os docs | OK + RISCOS |
| R53 Rotas, foco e `aria-current` | OK + QA-W5-B09 (Baixa) + QA-W5-B10 (Baixa, ferramenta) |
| R59 Acessibilidade (axe) | OK; Lighthouse NÃO EXECUTADO |
| R60 Encerramento | OK |

### R01 Estado inicial e guarda: OK (L e E, REAL)
- A guarda aborta `POST /api/Assets`, `http://127.0.0.1:8080/health` e `https://example.com/` e registra os três (disparos deliberados).
- Nas 5 rotas só há `GET` na API. `/` e `/sobre-o-projeto` não chamam a API. `/cdi-e-inflacao` faz exatamente 4 `GET` (`/Indexes/Cdi/monthly`, `/Cdi/accumulated`, `/Ipca/monthly`, `/Ipca/accumulated`, com `from=2025-12-21` e `to=2026-12-21`).
- Console vazio; `lang="pt-BR"`; viewport `width=device-width, initial-scale=1, viewport-fit=cover` (sem `user-scalable`); `localStorage`, `sessionStorage` e cookies vazios.
- Títulos: "Rende" (Apresentação), "CDI e inflação — Rende", "Sobre o projeto — Rende", "Início — Rende", "Meus investimentos — Rende".

### R02 Textos e dados do CDI e inflação: OK (L, REAL)
- Textos exatamente como a spec; o cartão mostra `from` e `effectiveTo` da API ("De 21/12/2025 a 17/12/2026."; IPCA "De dezembro de 2025 a novembro de 2026."). `<details>` fechado por padrão; duas casas decimais em pt-BR; nenhum "Nos últimos 12 meses". As tabelas de "Ver em tabela" batem com a API.

### R04 Período por URL: OK + QA-W5-B03 + QA-W5-B05 (L, REAL)
- 40 URLs em carga fria. URL inválida, incompleta, de formato errado, de data inexistente, invertida, de datas iguais ou de mais de 10 anos cai nos 12 meses com `replaceState` (o `history.length` não cresce), sem nenhuma leitura com data inválida, sem script executado (0 diálogos). `?de=2028-02-29&ate=2028-06-30` (válido) cai no estado vazio; `?de=2020-01-01&ate=2030-01-01` é válido (96,07%). Vetores repetidos, `DE` e `Periodo` ficam estáveis (`DE` fica na URL, mas vale 12 meses). Voltar depois de uma URL inválida vai a `/inicio` (não prende a pessoa). A barra final (`/cdi-e-inflacao/?de=…`) se normaliza e funciona.
- Achados: QA-W5-B03 e QA-W5-B05.

### R05 Períodos contra a API: OK + OBSERVADO (L, REAL)
- 16 períodos (2020-01-01 a 31 e 01-02 a 03 com dados; 400 do calendário para CDI e IPCA "Cotação de IPCA ausente para 2019-12/06", L-07; fins de semana, feriados e futuro em estado vazio; CDI com dados e IPCA vazio). Estado, meses e `effectiveTo` iguais à API em todos; frases de corte certas; nenhum `NaN` nem `undefined`.
- OBSERVADO: IPCA de um só mês diz "Em novembro de 2026." (texto não previsto na spec).

### R08 Escolher datas: OK + OBSERVADO (L, REAL)
- "Escolher datas" é um botão fora do `fieldset` "Período"; `aria-expanded` falso para verdadeiro (sem `aria-controls`); o formulário abre com o período atual e `max` = hoje; novo clique fecha.
- Mensagens exatas: "Escolha a data de início.", "Escolha a data final.", "Escolha uma data depois de dd/mm/aaaa." (igual ou anterior), "Escolha um período de até 10 anos."; `aria-invalid` e `aria-describedby`; foco no primeiro campo inválido; 0 leituras com dado inválido; a mensagem some quando se corrige. Enter envia; clique duplo gera uma só mudança; Espaço funciona.
- Envio válido: URL `?de=&ate=`, um único anúncio educado "Valores de dd/mm/aaaa a dd/mm/aaaa.", foco continua em "Ver o período", formulário continua aberto (pendência já conhecida).
- OBSERVADO: Esc não fecha o formulário (QA-W5-K04); um valor digitado e não aplicado persiste ao fechar e reabrir (QA-W5-K05).

### R12 Troca rápida de período: OK (L, REAL e I)
- 10 cliques: 10 anúncios, 40 leituras, estado final coerente. 10 trocas por setas: 40 leituras e um só anúncio (vale o último). Com um indicador demorando (`aria-busy`, sem esqueleto) ele mantém o par antigo enquanto o outro troca, e as barras nunca se misturam com o acumulado de outro período. Resposta antiga (4 s) não ressuscita depois do erro novo. Sair da rota com leituras pendentes: console limpo.

### R13 Frase de corte: OK (L, REAL)
- Cor `--color-text-muted` (126,139,152) em 12 meses e Este ano; `--color-text` (230,237,243) com "Escolher datas" (`ate` = hoje); a frase do IPCA é sempre apagada. Sem frase quando `ate` ≤ `effectiveTo`; a frase aparece com `ate` em 18/12 (sex), 20/12 (dom) e, no IPCA, `ate=2026-12-01`.

### R15 Vazio: OK (L, REAL e FORÇADO)
- Dois vazios: ícone, frases exatas, "Ver os últimos 12 meses" (um por cartão, nomes iguais), "Sem barras para este período." duas vezes, sem SVG nem tabela, sem `role=alert`, o 400 nunca aparece. O vazio sai em 185 ms mesmo com o `accumulated` atrasado 6 s (o mensal decide).
- FORÇADOS: 12 meses vazio (sem botão); mensal vazio com acumulado 200 (vazio); mensal com dados e acumulado 400 (erro "Erro qualquer 400 do acumulado." com o gráfico "Sem barras…").
- "Ver os últimos 12 meses": limpa a URL, um anúncio, o foco vai ao rádio "12 meses". Sair do vazio por "Este ano" funciona.

### R16 Erro 400: OK + QA-W5-B06 + QA-W5-B07 (L, REAL e FORÇADO)
- 400 REAL (datas de 2019): cada cartão mostra a mensagem da API; ações "Escolher outras datas" e "Ver os últimos 12 meses", sem "Tentar de novo"; 2 `role=alert`. "Escolher outras datas" abre o formulário com `aria-expanded` verdadeiro e foco em "De"; "Ver os últimos 12 meses" leva o foco ao rádio "12 meses". 400 só no IPCA (FORÇADO): o CDI mantém os dados. Console: 4 erros, todos o 400 aceito.
- Mensagens hostis (FORÇADO): com espaços, HTML, quebras de linha, emoji ou GUID, tudo escapado (0 `img`, 0 diálogos, `scrollWidth` 345). `null` e `''` viram "Ocorreu um erro inesperado. Tente de novo.". Achados: QA-W5-B06 e QA-W5-B07.

### R17 Sem resposta e "Tentar de novo": OK + RISCO QA-W5-K01 (L, FORÇADO)
- Só o CDI, só o IPCA, os dois, só o mensal, só o acumulado, `connectionreset`, `connectionrefused`, `internetdisconnected` e `timedout`: textos exatos, um único botão "Tentar de novo" (nunca dois ao mesmo tempo), o gráfico diz "Não conseguimos carregar o gráfico." sem `role=alert`. Os dois fora: um alerta combinado e um botão; o retry faz as 4 leituras e o foco vai ao `<h1>`. Um indicador: 2 leituras e foco no parágrafo do cartão. 3 tentativas automáticas antes do erro (~2,2 s). Nenhum texto diz "seus dados" nem "conexão".

### R22 Gráfico mensal, matriz de larguras e fonte: OK + QA-W5-B08 (L, REAL e FORÇADO)
- Matriz: meses {1 (forçado), 3, 12/13, 24, 25, 60, 84, 120 (forçado)} contra larguras {320, 360, 390, 640, 641, 768, 1024, 1280, 1440} (redimensionando ao vivo de 1440 a 320), com fonte padrão e a 200%: sem rolagem horizontal em nenhuma célula, sem `NaN`, sem sobreposição (descontada a sonda invisível de medição). Colunas com rótulos de valor até 13 meses; linhas até 24 meses quando estreito ou com fonte a 200%; acima de 24 meses sem rótulos de valor e eixo só de anos.
- Achado: QA-W5-B08.

### R23 Ver em tabela: OK (L, REAL)
- `<details>` fechado; resumo "Ver em tabela o CDI mês a mês"; Enter, Espaço e clique alternam; o `<summary>` é a única parada de foco do gráfico. `<caption>` "CDI mês a mês" e "Inflação mês a mês"; colunas "Mês", "CDI no mês"/"Inflação no mês" (`scope=col`). Formas parciais exatas ("dez/2025, a partir de 15/12/2025", "dez/2026, até 15/12/2026", "dez/2026, de 03/12/2026 a 10/12/2026", "out/2026, até 30/10/2026"). Valores negativos com "-". 84/83 linhas sem rolagem horizontal (tabela de 263 px a 360). A tabela continua aberta ao trocar de período (OBSERVADO).

### R26 Teclado e árvore de acessibilidade: OK + OBSERVADO (L, REAL)
- Um `h1` e dois `h2`; `group "Período"` com os rádios "12 meses" e "Este ano"; botão "Escolher datas"; regiões com `img` de `aria-label` sem valores; textos do gráfico em `aria-hidden` (o "0,70%" não aparece na árvore).
- Teclado: o grupo de rádios é uma parada só; seta direita troca o período (4 leituras); Tab chega a "Escolher datas"; Enter abre o formulário (foco continua no botão); anéis de foco visíveis (2 px, rgb(168,221,240)); Enter em "Ver o período" envia e mantém o foco; o Tab seguinte vai a "O que é o CDI?".
- OBSERVADO: Home e End não fazem nada no grupo de rádios; Esc não fecha o formulário.

### R27 Fonte a 200% e 360 px: BUG QA-W5-B01 (L, REAL)
- Com `default_font_size: 32`: estado de dados, tabelas, formulário com erros, vazio, sem resposta e 84 meses ficam sem rolagem horizontal em 360 e 320 px; espaçamento de texto (F8) sem cortes. O estado 400 estoura: QA-W5-B01.
- OBSERVADO: pílulas com 39 px de altura a 200% (WCAG 2.2 AA pede 24 px; abaixo dos 44 px do DESIGN); a barra de abas fixa ocupa ~16% da altura de 360x800 a 200% e parte palavras ("Investi-mentos"); o herói forçado "1.234,56%" quebra em 2 linhas a 320 px e 200% (valor irreal).

### R28 Gráfico de projeção, `QA-W5 CDB 3 depósitos`: OK (E, REAL)
- `<h2>` "Quanto você receberia ao longo do tempo" em seção própria, largura total (1056 px) abaixo dos dois cartões. `aria-label` exato: "Gráfico de quanto você receberia ao longo do tempo, de 03/02/2025 ao vencimento em 02/01/2035. Os valores estão em Ver em tabela, logo abaixo."
- 16 pontos (2025-02-03; véspera e dia 2025-07-31/08-01 e 2026-08-02/08-03; dias 1 dos meses; hoje 2026-12-21; vencimento 2035-01-02). F28 (cada linha da tabela contra `/projection?referenceDate=`): todos os valores iguais a `totalNetAmount`, "cerca de" se e somente se projetado, sem datas repetidas.
- Leituras: 3 do Detalhe + 14 a mais, nenhuma repetida. 3 quadrados de depósito vazados, 6 segmentos cheios em `--color-chart-yield` e 9 tracejados (`4px 3px`) em `--color-text-muted`; só o círculo de "hoje" usa o acento. "Hoje" R$ 2.599,19 e vencimento "cerca de R$ 6.651,21" iguais aos cartões; datas nas duas pontas; textos da nota exatos, sem "passe o mouse". Capturas em 1280 e 390 conferidas.

### R29 "cerca de", tracejado e asterisco: OK + QA-W5-B02 (E, REAL)
- `QA-W5 Prefixado`: 16 pontos todos cheios, sem "cerca de", nota só com a primeira frase. `QA-W5 CDB IPCA+`: 12 de 16 pontos "cerca de"/tracejados (flag da API), frase do tracejado presente; a API não marcou `isEstimated`, então a linha de aviso de estimativa não se aplica. `QA-W5 Tesouro IPCA+`: asterisco no valor de "hoje" (bloco `aria-hidden`), linhas "R$ 3.000,00* (veja a nota)", nota "* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor." embaixo do gráfico; 14 de 16 "cerca de". CDB comum: sem asterisco. F28 sem nenhuma falha nos cinco. Console vazio. Achado: `Tesouro vencido` (QA-W5-B02).

### R30 Vencido, vencendo hoje ou amanhã, eixo de 0 dias: OK + OBSERVADO (E, REAL)
- `CDB vencido`: linha do primeiro depósito ao vencimento toda cheia, sem marcador "hoje", sem frase do tracejado, vencimento = "Venceu em 01/06/2026" do cartão, sem "cerca de". F28 sem falhas.
- `Vence ontem` e `Vence hoje` (a API já diz "venceu em" no dia do vencimento): cheios, sem marcador. `Vence amanhã`: "hoje" (21/12) colado ao vencimento (22/12); rótulos "hoje" e "vencimento" sem sobreposição em 1280 e 360 px (F31). `Um depósito recente`: hoje a 7 dias do depósito; o marcador "hoje" cobre o quadrado do depósito (OBSERVADO; esperado pelo roteiro).
- `Depósito no vencimento` (a API aceitou o depósito em 2027-06-01, igual ao vencimento): eixo de 0 dias; **o gráfico não aparece e não há mensagem** (por desenho: `projection-points.ts` devolve `null` quando o primeiro depósito é o próprio vencimento). Sem `NaN`, console limpo, o resto da página normal. OBSERVADO (QA-W5-K09).
- `Tesouro vencido`: ver QA-W5-B02. Nenhum caso com `NaN`, exceção ou marcador fora do eixo; console vazio em todos, em 1280 e 360 px.

### R31 Muitos depósitos e datas difíceis: OK (E, REAL)
- `Depósitos 06/07/30/100`, `Dep. mesmo dia`, `Dep. virada`: sempre 16 pontos, datas únicas e crescentes, 16 leituras de projeção sem repetição. Depósitos 06: primeiro mais os 5 seguintes, cada um com véspera e dia. Depósitos 07: escolhe 5 dos 6 seguintes e inclui o mais recente. 30 e 100: 5 seguintes a intervalos iguais mais o último, o resto vai só para "Seus depósitos" (que lista todos: 6, 7, 30, 100 linhas).
- `Dep. mesmo dia` (3 depósitos em 02/03/2026 e 2 em 03/03/2026): uma data cada, textos "02/03/2026, depósitos de R$ 100,00, R$ 200,00 e R$ 300,00" e "03/03/2026, depósitos de R$ 50,00 e R$ 60,00". OBSERVADO: a tabela de depósitos lista os da mesma data em ordem inversa (300, 200, 100) e o gráfico em ordem crescente.
- `Dep. virada`: véspera por string certa (2023-12-31/2024-01-01, 2024-02-28/29, 2024-02-29/03-01, 2024-12-31/2025-01-01), sem duplicar. F28 sem falhas; console vazio.

### R33 Falhas do gráfico de projeção: OK + OBSERVADO (E e I)
- Uma vaga com 500: "Não conseguimos carregar o gráfico." num `role=alert`, um só botão "Tentar de novo", os cartões e a tabela de depósitos não mudam; o retry refaz só a vaga que falhou (1 leitura) e, com a API de volta, o gráfico aparece (F28: 16 pontos sem falhas; foco no `<h2>` do gráfico). Três vagas falhando com 400, 404 e 500: um alerta e um botão; o retry refaz só as 3. Falha só no primeiro depósito, só numa véspera, ou em todas as 14 vagas (3 tentativas por vaga em erro de rede): sempre o mesmo aviso.
- Só a projeção de hoje com 500 ou `/Assets/{id}` com 500: a página inteira vira "Ocorreu um erro inesperado. Tente de novo." com "Tentar de novo". Só o vencimento com 500: o cartão do vencimento mostra o erro, o gráfico não aparece, "Tentar de novo" refaz e traz o gráfico (15 leituras). `QA-W5 Vence 2052`: o 400 do calendário "Data 2052-01-02 fora do período coberto pelo calendário (2020-01-01 a 2050-12-31)." aparece no cartão do vencimento com "Tentar de novo" (OBSERVADO, L-07; QA-W5-K10), sem gráfico. `Vence 2050`: 16 pontos normais.
- Troca de data com 500: a página vira o erro genérico, o cabeçalho mostra "Investimento" (sem o nome) e o foco fica em "Ver valores" (OBSERVADO, comportamento da W4).

### R34 Corridas e troca de investimento: OK (E e I)
- Abrir `CDB 3 depósitos` com 5 s de atraso nos pontos, Voltar e abrir `Prefixado` antes da resposta: nenhum ponto do primeiro aparece no segundo (datas da tabela e F28 sem falhas, 16 pontos de 01/04/2025 a 03/03/2030). Respostas em ordem inversa: pontos crescentes e sem repetição. Voltar/Avançar 10 vezes e F5: a rota certa, F28 sem falhas, console vazio. Troca de data durante o carregamento: o ponto "em 30/06/2027" certo, as 14 vagas pedidas só depois do vencimento chegar (sem leituras duplicadas); com a página carregada a troca faz só 1 leitura.
- Um ponto a 20 s: esqueleto ("Carregando o gráfico") por 15 s e depois "Não conseguimos carregar o gráfico." (o timeout de 15 s é do `network-retry.interceptor`, decisão da W3). 3G + CPU 6x: gráfico em 19,8 s, F28 sem falhas. Sair da rota durante a carga: console limpo.

### R41 Âncoras da Apresentação: OK + OBSERVADO (REAL)
- 1280x720, 390x844 e 844x390, com e sem movimento reduzido. "Como funciona" e "Ver como funciona" levam a `#como` (título "Começar leva poucos minutos"), "Dúvidas" a `#duvidas`; rolagem suave só sem `reduce` (38 posições distintas contra 2); o foco vai à seção (`tabindex=-1`); o cabeçalho é `position: static` e não cobre títulos; depois do clique do mouse não há `focus-visible`; o Tab seguinte vai ao primeiro foco depois da seção ("Preciso conectar…"); repetir a âncora depois de rolar para longe funciona toda vez; console limpo. "Pular para o conteúdo" leva a `/#conteudo`, foco em `MAIN#conteudo`.
- OBSERVADO: depois de Enter, a seção fica `:focus-visible` mas com `outline: none`, sem anel; a URL não muda (`/`, sem hash), `history.length` não cresce e Voltar sai do app (QA-W5-K03).

### R42 Âncora por URL e nova aba: OK + QA-W5-B04 (REAL)
- `/#como` e `/#duvidas` em carga fria chegam à seção com foco; F5 mantém. Com o chunk `apresentacao-routes` atrasado 3 s e CPU 6x ainda chega (~6 s). Hashes estranhos (`#abc`, `#COMO`, `#como%20`, `#Dúvidas`, `#como#duvidas`, `#`): sem exceção, ficam no topo. `/?x=1#como` funciona; `/inicio#como` e `/sobre-o-projeto#x` ignoram o hash. Voltar de `/inicio` retorna a `/#como` na rolagem 1420. Os links são `<a href="/#como">` reais; botão do meio abre nova aba e chega à seção.
- OBSERVADO: F5 no meio da página sem hash não restaura a rolagem (vai a 0); em `/#como`, "Dúvidas" rola mas a URL fica `/#como`.

### R43 Entrada por rolagem: OK + OBSERVADO (REAL)
- A animação `rf-enter` (`ViewTimeline`, opacidade 0 a 1 e `translateY` 12 px a 0) age no div interno de cada seção. Em 6 viewports (1280x720, 1280x400, 390x844, 360x640, 1280x1600, 360x2000) em passos de 3 a 5%: seção com topo até 85% da tela sempre em opacidade 1; em repouso e depois de End, Ctrl+Home e Espaço, nenhum texto translúcido nem transform preso; 6 animações; `animation-timeline: view()` suportado.
- OBSERVADO: 0,98 de opacidade em 84 a 85% na 1280x400 (arredondamento). Não testados: fonte a 200% (R43-1), Ctrl+F, redimensionar com a página rolada.

### R48 Números da Sobre: OK + OBSERVADO (REAL)
- 1.135 testes da API, 94,48% de mutação no Domain, 704 testes do front, 14 componentes (`rf-*` em `src/app/shared/ui`), "Números das fases concluídas até 21/12/2026." (= data do build). Fontes conferidas: ROADMAP da API (F15, "1135 testes", "94,48%"), ROADMAP do front (W4, "704 testes Vitest"), `ls src/app/shared/ui`. Zero chamadas à API. OBSERVADO: a W5 ainda não está marcada como concluída no ROADMAP, então o número do front vai de 704 para 1.114 quando for; a Sobre usa o cabeçalho do app (abas), não o público.

### R49 Afirmações da Sobre contra os docs: OK + RISCOS (REAL)
- Conferidos com a fonte: .NET 8, PostgreSQL 16, EF Core, Testcontainers, NetArchTest, Stryker, base 252 e calendário ANBIMA 2020 a 2050, Calculadora do Cidadão ±R$ 0,01 sobre R$ 1.000 (F7), retry e resiliência, CI da API (push, mutation semanal, release no GHCR depois do smoke), etapas do CI do front, "Spec-Driven Development". Ausentes (certo): "Clean Architecture", "DDD", "Terraform", "AWS", "tudo com um comando", imagem Docker do front, W6. Nenhum termo técnico (API, endpoint, Swagger, RN-, `effectiveTo`, JSON) vazou em `/`, `/cdi-e-inflacao` e `/inicio`. Links para os dois repositórios sem `target`/`rel`; o `curl -I` dos dois destinos é do R50, fora da enxuta.
- RISCO QA-W5-K06 ("Importação diária" contra o intervalo de 6 horas da API) e RISCO QA-W5-K07 (nome completo sem fonte nos docs).

### R53 Rotas, foco e `aria-current`: OK + QA-W5-B09 + QA-W5-B10 (REAL)
- Títulos, `h1` e `lang` certos. Carga fria deixa o foco no `BODY` (esperado); troca de rota por clique, Voltar e Avançar põe o foco no `<h1>` (também `/` para `/inicio`, `/inicio` para a aba CDI, rodapé para a Sobre, "Voltar para o Rende" para `/`). `aria-current="page"` em "CDI e inflação" com e sem query; nenhum em `/` nem em `/sobre-o-projeto`; `/` usa o cabeçalho público. `?data=` só nas abas Início e Meus investimentos (não na CDI); `?periodo` e `?de` não vazam para as outras abas.
- Páginas não encontradas mantêm a URL ("Página não encontrada — Rende", saída "Ir para o início"): `/cdi-e-inflacao/x`, `/CDI-E-INFLACAO`, `/cdi`, `/sobre-o-projeto/x`, `/sobre`, `/apresentacao`. `/index.html` vai a `/`; `/#/cdi-e-inflacao` cai na Apresentação; `/inicio/` se normaliza.

### R59 Acessibilidade (axe): OK; Lighthouse NÃO EXECUTADO (L e E)
- axe (wcag2a/aa, 21a/aa, 22aa, best-practice) com 0 violações em 1280x720 e 390x844 para: CDI com dados, "Escolher datas" aberto, dois erros com foco, tabelas e `details` abertos, vazio, 400 dos dois, 400 só IPCA (FORÇADO), sem resposta só CDI e dos dois, 84 meses, durante o esqueleto, Apresentação (carga, meio, fim, dúvidas abertas), Sobre, Página não encontrada.
- Detalhe (E, guarda F20): com gráfico, tabela aberta, erro do gráfico, esqueleto, `CDB vencido`, `Tesouro IPCA+` (asterisco) com tabela aberta, `Tesouro vencido`, `Vence amanhã`, `Vence 2052` (sem gráfico), `Depósitos 100`, data escolhida (marcador "em dd/mm"): 0 violações em 1280 e 390.
- Lighthouse NÃO EXECUTADO: o navegador do `chrome-devtools` não aceita a guarda F26, e a regra é não abrir a 4340 sem ela.

### R60 Encerramento: OK
- `Assets` 101 e `Positions` 355 no Compose, iguais ao início. `git -C ../renda-fixa-api status --short` vazio. Guarda sem nenhum bloqueio fora dos disparos deliberados. Detalhes na seção 7.

## 3. Bugs

### Alta (bloqueante)

**QA-W5-B01 — Estado 400 do CDI e inflação: os dois botões de cada aviso estouram o cartão e a largura da tela**
- Casos R27 e R16. Navegador: Chromium 159. Frequência: sempre. Modo: REAL. Ambiente: L.
- Passos: abrir `/cdi-e-inflacao?de=2019-06-01&ate=2019-12-31` (a API devolve 400 do calendário nos dois indicadores) em 768 px de largura; ou, com a fonte do navegador a 200% (`default_font_size: 32`), em qualquer largura a partir de 641 px.
- Esperado: sem rolagem horizontal e com as duas ações dentro do aviso (os botões quebram de linha). Fonte: RNF-03 e WCAG 1.4.10 (reflow); o estado 400 da spec do R16 pede as duas ações visíveis.
- Obtido: os botões "Escolher outras datas" e "Ver os últimos 12 meses" (`.rf-notice__action`) ficam lado a lado, não quebram e saem do aviso e da janela. Fonte padrão, rolagem horizontal entre 671 e 881 px (768 px: `scrollWidth` 828 contra 768; 700 px: 794 contra 700). Fonte a 200%, em todas as larguras a partir de 641 px (1440: 1494 contra 1425; 1280: 1414 contra 1265; 768: 1158 contra 753); a 1024 px com `html { font-size: 125% }` ou mais também estoura. Até 640 px está certo.
- Captura: `C:\Users\matheuss\AppData\Local\Temp\claude\s\954723024284\scratchpad\qa5\qa-w5-r27-400-768-overflow.png` e `...\qa-w5-r27-200-1280-400.png`.
- Teste que provaria a correção: e2e `estado 400 do CDI e inflação não gera rolagem horizontal de 641 a 1440 px em fonte padrão e a 200%` em `e2e/api/rolagem-horizontal-w5.spec.ts`.

### Média

**QA-W5-B02 — Tesouro vencido: a nota "Vendendo antes do vencimento…" e os asteriscos continuam no gráfico**
- Caso R29 (e R30-5). Frequência: sempre. Modo: REAL. Ambiente: E, `QA-W5 Tesouro vencido` (vence 15/08/2026), também com `?data=2040-01-01`.
- Passos: abrir o Detalhe do Tesouro já vencido, rolar até o gráfico, abrir "Ver em tabela".
- Esperado: o roteiro (R29-3) diz que o Tesouro depois do vencimento fica sem asterisco e sem a nota; DESIGN.md §8 e CA-17 limitam o asterisco ao "Tesouro antes do vencimento".
- Obtido: nos cartões ("Se você resgatar hoje") não há asterisco, mas o gráfico cita embaixo "* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor." e 14 das 15 linhas da tabela têm "R$ 4.000,00* (veja a nota)"; só a última linha (o vencimento) não tem. O texto "Vendendo antes do vencimento" num título que já venceu confunde.
- Observação sobre a severidade: pela regra literal do roteiro ("asterisco no Tesouro vencido: Alta") seria Alta. Classifiquei Média porque cada ponto antes do vencimento é de fato um valor "se vendesse naquele dia" pela taxa contratada, e a spec do gráfico (SPEC-W5, "a nota do asterisco também vale para os pontos") não distingue o vencido. É decisão do Matheus: se a regra do roteiro prevalecer, vira Alta.
- Captura: `...\scratchpad\qa5\qa-w5-r29-tesouro-vencido.png`.
- Teste: `Tesouro vencido não cita a nota do asterisco embaixo do gráfico nem marca os pontos` (ou, se o Matheus confirmar o comportamento atual, `nota do Tesouro vencido não fala em vender antes do vencimento`), em `e2e/api/detalhe-grafico.spec.ts`.

**QA-W5-B03 — `%` solitário na query de qualquer rota leva à Apresentação, com dois avisos do Angular no console**
- Caso R04. Frequência: sempre. Modo: REAL. Ambiente: L.
- Passos: abrir `/cdi-e-inflacao?y=%` (também `/inicio?y=%`, `/investimentos?y=%`, `/sobre-o-projeto?y=%` e `?y=%E0%A4%A`).
- Esperado: a rota abre normalmente e ignora o parâmetro malformado (como faz com `%25`); console sem aviso (CA de console limpo; regra do roteiro: aviso do Angular com redirecionamento silencioso é Média).
- Obtido: a navegação vai para `/` (Apresentação) com 2 avisos `NG04018` no console; a pessoa perde a tela que pediu sem mensagem.
- Teste: `URL com porcentagem malformada na query abre a rota pedida sem aviso no console` em `src/app/app.routes.spec.ts` (ou `e2e/api/cdi-e-inflacao.spec.ts`).

### Baixa

**QA-W5-B04 — Ctrl+clique nas âncoras da Apresentação não abre nova aba**
- Caso R42. Passos: na `/`, Ctrl+clique em "Como funciona", "Dúvidas" ou "Ver como funciona". Esperado: o navegador abre `/#como` numa nova aba (são `<a href>` reais; WCAG 2.1.1 e bom senso). Obtido: o clique é interceptado (`defaultPrevented=true`) e nenhuma aba abre; o botão do meio funciona; Ctrl+clique em "Abrir o Rende" e no link do rodapé funciona. Teste: `Ctrl+clique em âncora da Apresentação não é interceptado` em `e2e/apresentacao.spec.ts`.

**QA-W5-B05 — `?periodo=` junto com `?de=&ate=` lê o período descartado antes de cair nos 12 meses**
- Caso R04. Passos: abrir `/cdi-e-inflacao?periodo=este-ano&de=2026-03-02&ate=2026-09-30`. Esperado: valer só o período final (a regra "12 meses vence" aceita) sem ler o descartado. Obtido: 4 leituras do período `de/ate`, `replaceState` para os 12 meses e mais 4 leituras (8 no total). Teste: `URL com período e datas lê só o período que vale` em `e2e/api/cdi-e-inflacao.spec.ts`.

**QA-W5-B06 — Mensagem de 400 longa e sem espaço gera rolagem horizontal**
- Caso R16 (FORÇADO: o 400 devolve 500 caracteres sem espaço). Esperado: o texto quebra (WCAG 1.4.10). Obtido: `scrollWidth` 5374 contra 360. Com espaços, HTML, quebras de linha, emoji ou GUID não estoura. Teste: `mensagem de 400 longa sem espaços não gera rolagem horizontal a 360 px`.

**QA-W5-B07 — Mensagem de 400 só com espaços gera um aviso vazio**
- Caso R16 (FORÇADO: `message: "   "`). Esperado: o texto genérico "Ocorreu um erro inesperado. Tente de novo." (o que `null` e `''` já recebem). Obtido: o `role=alert` aparece sem nenhum texto. Teste: `mensagem de 400 só com espaços usa o texto genérico`.

**QA-W5-B08 — Fonte a 200%: no layout em linhas, a área das barras some**
- Caso R22 (REAL). Passos: fonte a 200%, `/cdi-e-inflacao` em 360, 390 ou 320 px, 12 a 13 meses. Obtido: a largura do SVG das barras fica em 41 px (CDI) e 26 px (IPCA) a 360 px, 72/56 a 390 e ~1/0 a 320 (com 3 meses, 4 px); as barras ficam quase invisíveis, os rótulos continuam legíveis. Esperado: a barra ocupa uma largura útil (WCAG 1.4.4 mantém o conteúdo utilizável). Teste: `gráfico mensal em linhas a 360 px e fonte a 200% mantém largura útil nas barras` em `e2e/api/rolagem-horizontal-w5.spec.ts`.

**QA-W5-B09 — `aria-current="page"` fica na aba em páginas "não encontrada"**
- Caso R53. Passos: abrir `/cdi-e-inflacao/x` (ou `/investimentos/x/y`). Obtido: a aba "CDI e inflação" (ou "Meus investimentos") continua com `aria-current="page"`, embora a página seja "Página não encontrada". Esperado: nenhuma aba atual (WCAG 4.1.2). Teste: `página não encontrada não marca nenhuma aba como atual` em `src/app/core/layout/shell/shell.spec.ts`.

**QA-W5-B10 — (ferramenta) `scripts/serve-static.mjs` cai com um pedido a `//`**
- Caso R53. Passos: `curl http://127.0.0.1:4340//` com o servidor estático de pé. Obtido: `TypeError: Invalid URL` (`new URL('//', 'http://localhost')`, linha 108) sem captura e o processo encerra. Não afeta o app em produção. Esperado: responder 400 ou 404 sem cair. Teste: `servidor estático responde a // sem encerrar` (se o script tiver teste).

## 4. Riscos e observados

Riscos (o Matheus decide):
- QA-W5-K01 Com os dois indicadores fora do ar, o DOM recebe o alerta só do CDI (2287,6 ms) e 5,7 ms depois o alerta combinado (2293,3 ms): um leitor de tela real pode ler duas vezes. Sem NVDA para confirmar (R17).
- QA-W5-K02 Nenhuma verificação com leitor de tela real em nenhum caso (sem NVDA; árvore de acessibilidade e axe no lugar).
- QA-W5-K03 As âncoras da Apresentação não mudam a URL nem o histórico: Voltar depois de "Como funciona" sai do app; F5 no meio da página não restaura a rolagem (R41 e R42).
- QA-W5-K04 Esc não fecha o formulário "Escolher datas" (R08, R26).
- QA-W5-K05 O valor digitado e não aplicado persiste ao fechar e reabrir o formulário de datas; "Ver o período" deixa o formulário aberto (R08, pendência já conhecida).
- QA-W5-K06 A Sobre diz "Importação diária" (ESPECIFICACAO, linha 26), mas a API importa a cada 6 horas (RN-12) (R49).
- QA-W5-K07 O nome completo do Matheus na Sobre só tem fonte no slug do GitHub, não nos docs (R49).
- QA-W5-K08 O CDI do Compose do Matheus termina em 17/12/2026 e o da stack e2e em 21/12/2026; a frase de corte e os números dependem da importação (R02, R05, R13).
- QA-W5-K09 `Depósito no vencimento`: sem gráfico e sem explicação (por desenho). Quem cadastra o depósito na data do vencimento não vê por que o gráfico não existe (R30).
- QA-W5-K10 `Vence 2052`: o 400 do calendário é determinístico e o cartão oferece "Tentar de novo", que sempre falha (R33; texto cru L-07 aceito).
- QA-W5-K11 Foco por teclado nas âncoras: a seção recebe foco sem anel (`outline: none`) (R41).
- QA-W5-K12 Alvos de 39 px nas pílulas a 200% e barra de abas fixa que ocupa ~16% da altura a 360x800 com fonte a 200% (R27).

Observados e aceitos pelo roteiro (não reabertos): frase neutra de corte do CDI; "Sem barras para este período." no 400; mensagens cruas do 400 (L-07); `Failed to load resource … 400` no console dos estados vazio e 400; "hoje" com a data da API; "704 testes" na Sobre; formulário de datas aberto depois de "Ver o período"; sem dica ao passar o mouse; app só escuro. Outros: IPCA de um só mês "Em novembro de 2026."; a tabela de "Ver em tabela" continua aberta ao trocar o período; Home e End sem efeito nos rádios; opacidade 0,98 a 85% na 1280x400; a Sobre com cabeçalho do app.

## 5. Não executado

| Caso | Motivo |
| --- | --- |
| R03, R06, R07, R09, R10, R11, R14, R18, R19, R20, R21, R24, R25, R32, R35, R36, R37, R38, R39, R40, R44, R45, R46, R47, R50, R51, R52, R54, R55, R56, R57, R58 | Fora da versão enxuta (decisão do Matheus) |
| Lighthouse (R26, R59) | O navegador do `chrome-devtools` não aceita a guarda F26; axe usado no lugar |
| Leitor de tela real | Sem NVDA (decisão 9); árvore de acessibilidade e axe |
| Firefox e Edge | Fora da versão enxuta (R56) |
| Teclado virtual e seletor de data de um celular real | Não executável nesta máquina |
| R43: fonte a 200%, Ctrl+F, redimensionar com a página rolada | Parte do R43-1 não coberta (nota do próprio caso) |
| Storybook (6120) | Só serve a R52, fora da enxuta; não subiu |

## 6. Dados criados

- Compose do Matheus (L): **nenhum.** `Assets` 101 e `Positions` 355 no início e no fim; só `GET`; `git -C ../renda-fixa-api status --short` vazio.
- Stack e2e (E), toda destruída no fim com `down -v`: 26 investimentos `QA-W5 …` e 174 depósitos (script de semeadura só contra 127.0.0.1:18080, nenhuma recusa da API): CDB 3 depósitos, Prefixado, CDB IPCA+, Tesouro IPCA+, CDB vencido, Tesouro vencido, Vence ontem, Vence hoje, Vence amanhã, Depósito no vencimento, Um depósito recente, Dep. mesmo dia, Dep. virada, Depósitos 06, 07, 30 e 100, Sete dígitos, Dez dígitos, Centavo, Taxa mínima, Vence 2050, Vence 2052, Sem depósito, um nome de 120 caracteres (`QA-W5 ` + 113 `x`) e um nome hostil (`<img…>`, aspas, emoji, hebraico).

## 7. Estado final

- Servidores estáticos das portas 4340 (PID 29464) e 4350 (PID 32592) encerrados pelo PID; o PID 32096 já tinha caído. Portas 4340, 4350, 6120 e 18080 livres. Nenhum `ng serve` meu.
- `docker compose -f e2e/compose.yml -p rende-e2e down -v --remove-orphans`: contêineres, rede e volumes da `rende-e2e` removidos.
- Compose da API intacto: `fixedincome-api` e `fixedincome-db` de pé, volume `renda-fixa-api_fixedincome-db-data` existe, `/health` 200; `docker compose` nunca rodou em `../renda-fixa-api`. Contagem final `Assets` 101 e `Positions` 355.
- `git status --short` do front: as 98 linhas do início, iguais, mais este `docs/QA-W5.md`. `.playwright-mcp/` já existia (arquivos de 15 a 17/12, não são meus) e foi mantido. O perfil de fonte 200% da pasta de rascunho foi apagado.
- Scripts e capturas (`qa-w5-*.png`) ficaram na pasta de rascunho `C:\Users\matheuss\AppData\Local\Temp\claude\s\954723024284\scratchpad\qa5\`.

## 8. Veredito

**COM BUGS BLOQUEANTES.** O QA-W5-B01 (Alta) impede o estado 400 de caber na tela em larguras comuns de tablet e em qualquer largura com fonte a 200%. A QA-W5-B02 sobe para Alta se a regra literal do roteiro valer. Os demais achados são Médios e Baixos, sem perda de dado.
