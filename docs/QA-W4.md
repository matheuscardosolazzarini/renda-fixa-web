# QA exploratório da W4 (versão enxuta)

Veredito: **COM BUGS BLOQUEANTES** (1 Alta, 3 Médias, 4 Baixas, 10 Riscos).

Roteiro: `docs/QA-W4-ROTEIRO.md` (42 cenários). Matheus aprovou a versão enxuta: só os 20 cenários da seção 7 do
roteiro (S1, S3, S9, S11, S12, S13, S14, S15, S16, S19, S20, S22, S23, S24, S27, S28, S31, S32, S34, S42). Os outros 22
estão em "Não executado". Nenhum código foi alterado; o único arquivo do repositório criado ou alterado foi este.

## 1. Ambiente

| Item | Valor |
| --- | --- |
| Data | 2026-12-10 (relógio da máquina; "hoje" do app = 2026-12-10 nos testes sem relógio falso) |
| Commit | `0a6572c` (branch `w4-titulos-e-aportes`), com a W4 ainda não commitada: 113 linhas em `git status --short` no início e no fim (54 não rastreadas, entre elas `docs/QA-W4-ROTEIRO.md`) |
| Build | `npm run build` antes de tudo: sucesso, sem aviso, terminou em 2026-12-10T05:00:49Z. Servido de `dist/renda-fixa-web/browser` |
| App | `node scripts/serve-static.mjs dist/renda-fixa-web/browser 4208 --spa --proxy http://127.0.0.1:18080` (PID 18484, encerrado no fim) |
| API | stack `rende-e2e` (`e2e/compose.yml`), porta 18080, imagem `ghcr.io/matheuscardosolazzarini/renda-fixa-api:f79aaa58c3c2e2dd00a2cc90b4810627b2d18d36`, limite de 1000 escritas por minuto, importação do BCB ligada (CDI até 2026-12-10, IPCA disponível) |
| API principal (8080) | Ocupada por outro serviço (`/health` responde 404). Não foi usada. Um único `curl` de verificação antes de abrir qualquer página (404) e um `fetch` deliberado em S1, abortado pela guarda. `docker compose` em `../renda-fixa-api` nunca rodou; `fixedincome-api`, `fixedincome-db` e o volume `renda-fixa-api_fixedincome-db-data` seguem de pé |
| Navegador | Chromium 159.0.8154.6 (Playwright 1.65.1), Node v26.13.1, headless. S34 com perfil persistente e `default_font_size: 32` (fonte a 200%, confirmado `getComputedStyle(documentElement).fontSize === '32px'`), `headless: false` |
| Ferramentas | Scripts Playwright em Node na pasta de rascunho (nada no repositório). Guarda F20 em todo contexto: aborta a porta 8080 e origens externas e registra as escritas. Não rodei `npm run e2e:api` nem `npm run test:e2e` |
| Estados forçados | `page.route` (envelope `{statusCode, success, message, data}`); `route.continue({postData})` para alterar o corpo; atrasos com `sleep` + `continue`; relógio e fuso falsos |
| Pilha D (429 real) | Não subida. O 429 ficou FORÇADO em todos os casos |

Modo de cada caso: REAL (resposta da API de verdade), REAL com corpo alterado, ou FORÇADO (resposta simulada no
navegador).

## 2. Resultado por cenário

| Cenário | Resultado |
| --- | --- |
| S1 Estado inicial e guarda | OK |
| S3 Filtros da lista | OK, com observação |
| S9 Validação do cadastro | OK |
| S11 Valor monetário | OK + QA-W4-05 (Baixa) |
| S12 Datas e vigência | OK |
| S13 Cadastro feliz | OK + RISCO (sem aviso de descarte) |
| S14 Duplo envio | OK |
| S15 Falhas do cadastro | OK |
| S16 Falha parcial | OK + QA-W4-03 (Média) + RISCO |
| S19 Edição | OK + QA-W4-08 (Baixa) |
| S20 Exclusão | OK + QA-W4-04 (Média) |
| S22 Registrar depósito | OK |
| S23 Parâmetros de URL | OK, com observações |
| S24 Falhas do depósito | OK (409 e 429 FORÇADOS) |
| S27 API fora do ar | OK |
| S28 Voltar, recarregar, histórico | OK + QA-W4-02 (Média) |
| S31 Teclado | OK + QA-W4-02 |
| S32 Leitor de tela | OK com RISCO (sem NVDA) |
| S34 Fonte a 200% e 360 px | QA-W4-01 (Alta), QA-W4-06 e QA-W4-07 (Baixas) |
| S42 Encerramento | OK |

### S1 Estado inicial e guarda: OK (REAL)
- A guarda abortou a 8080 e `example.com` (os 2 erros no console foram esses `fetch` deliberados).
- `/api/Assets` pela 4208 devolve lista vazia (o proxy aponta para a stack).
- `/investimentos` vazio: "Comece pelo seu primeiro investimento" com 1 botão. `/depositos` vazio: "Cadastre um investimento antes de registrar um depósito." com "Cadastrar investimento".
- `lang="pt-BR"`; viewport sem `user-scalable`; `localStorage` e `sessionStorage` vazios mesmo com formulário meio preenchido; console limpo.

### S3 Filtros da lista: OK (REAL; resultado vazio FORÇADO)
- Filtrar não faz nenhuma requisição nova. A união dos filtros funciona. Anúncio educado e uma vez só: "Mostrando 3 de 49 investimentos", "Mostrando 4 de 49…", depois do "Limpar filtros" "Mostrando todos os 52 investimentos".
- Zero resultado (FORÇADO, Ipca removido da lista): "Nenhum investimento com esse filtro." mais o botão "Limpar filtros"; o foco vai para a primeira pílula e os dois filtros se desligam.
- Pílulas alternam com Espaço e Enter. Ordem alfabética (pt-BR). O link "Registrar depósito" da linha sem depósito vai para `/depositos/novo?investimento=<id>`.
- OBSERVADO: o filtro persiste ao trocar a data, mas se perde no Voltar depois de abrir um investimento e no F5 (não está na URL; a spec não diz nada).
- A aba Depósitos do shell não carrega `?data=` (as abas Início e Meus investimentos carregam).

### S9 Validação do cadastro: OK (REAL)
- Tudo vazio: erros em nome, emissor, tipo ("Escolha uma opção." no fieldset, `aria-invalid` nos rádios), taxa ("Digite a taxa, como 110 ou 6,5."), datas ("Preencha a data."), valor ("Digite o valor, como 1.234,56."). Foco no primeiro campo, 0 escritas, `novalidate`.
- Nome: só espaços "Preencha este campo."; 120 caracteres passa; 121 "Use até 120 caracteres."; 60 emojis passa e 61 recusa (conta UTF-16, igual à API).
- Taxa: "0", "0,0", "0,000000" "A taxa precisa ser maior que zero."; "", "abc", "1.5", "1,5,5", ",5", "5,", "1e2", "-3", "+3", "6,1234567" erro de formato; "6,123456" passa; "110%" e "110 %" passam e vão como "110".
- Vencimento menor ou igual à emissão: "O vencimento precisa ser depois da emissão (02/01/2025)."; mudar a emissão limpa o erro. Valor zero, vazio, "10,555", "1.23,00" recusados. Data do depósito fora da vigência: a frase da RN-05 com o nome digitado (ou "do investimento" sem nome).
- Trocar o indexador mantém o erro da taxa enquanto ela continuar 0 (revalida; não é bug). Desmarcar a caixa do depósito tira os erros do depósito da árvore; remarcar mantém o valor digitado.

### S11 Valor monetário: OK + QA-W4-05 (REAL)
- Aceitos e enviados como string: "1.234,56" vira "1234.56", "1234,56", "1234", "1.234" vira "1234", "0,5" vira "0.5", " 10,00 ", "R$ 8.000,00", "R$8.000,00", "9999999999999999,99" vira "9999999999999999.99" (exato).
- Recusados pelo front: "r$ 8.000,00", "8.000,00 R$", "1234.56", "1,234", "1,234.56", "10,555", "1.23,00", "1.234.56", "0", "0,001", "-5", "+5", "1e3", "abc", "5 5", "1 000,00" (espaço e NBSP), dígitos de largura total e árabes, "0x10", vazio.
- "10000000000000000": o front envia, a API devolve 400 "InvestedAmount deve ser menor que 10000000000000000." e a mensagem aparece no campo valor. 200 dígitos: 400 "O valor do campo 'investedAmount' é inválido." no campo.
- Bug QA-W4-05: depósito de `9999999999999999.99` volta como JSON cru e a lista de Depósitos mostra "R$ 10.000.000.000.000.000,00".

### S12 Datas e vigência: OK (REAL; relógio e fuso FORÇADOS)
- Cadastro com depósito na emissão e no vencimento (limites) passa, 2 POSTs. Registro em `QA-Vigência` aceita 2025-01-02 e 2030-01-02 e recusa 2025-01-01 e 2030-01-03 com as frases "anterior"/"posterior"; título vencido recusa com "posterior ao vencimento". Dica "Entre 02/01/2025 e 02/01/2030." aparece. Depósitos futuros (2026-12-11, 2027-06-01) aceitos.
- Calendário (REAL): `QA-Calendário` com depósito em 2050-12-31 aceito; 2051-06-01 recebe 400 da API "Data de aporte 2051-06-01 fora do período coberto pelo calendário (2020-01-01 a 2050-12-31)." no campo data. `QA-Cal 2019`: 2020-01-01 passa; 2019-12-31 recebe o 400 do calendário no campo.
- Datas extremas: "275760-09-13" e "0001-01-01" tratadas com a frase da RN-05; "0000-01-01" e "2026-02-29" viram "Preencha a data.".
- Fuso (Tóquio, Kiritimati, Pago_Pago, São Paulo; locale en-US; relógio falso): data digitada, enviada e exibida são a mesma; `lang` segue pt-BR; "1,234.56" continua recusado com locale en-US.

### S13 Cadastro feliz: OK (REAL)
- Com depósito: 1 POST /api/Assets e depois 1 POST /api/Positions (taxa e valor como string). Vai ao Detalhe com "Investimento cadastrado com o primeiro depósito." (educado, anunciado uma vez), foco no h1. F5 e Voltar/Avançar: o aviso não volta. Depois do Voltar o formulário de cadastro está vazio.
- Sem depósito: 1 POST, "Investimento cadastrado.". O contador da lista subiu sem recarregar a página; o Início mostra o novo.
- RISCO (R-02): Cancelar com formulário preenchido volta sem nenhum aviso (0 escritas, nenhum diálogo). O caso "Voltar com formulário preenchido" não foi concluído (erro do meu script).

### S14 Duplo envio: OK (REAL)
- Clique duplo, triplo, Enter x3 em nome/taxa/vencimento, Enter mais clique, Enter segurado: sempre exatamente 1 POST /api/Assets (resposta atrasada em 3 s).
- Carregando: `aria-disabled="true"`, texto "Cadastrar investimento Carregando", foco fica no botão, campos continuam editáveis, o nome enviado é o digitado antes do envio. Com atraso no segundo POST e cliques a cada 100 ms: 1 título e 1 depósito. Registro com clique duplo: 1 depósito. Console limpo.

### S15 Falhas do cadastro: OK (REAL, REAL com corpo alterado e FORÇADO)
- Textos todos conforme a tabela da spec; 0 `POST /api/Positions` quando o primeiro POST falha; campos mantidos; `role="alert"` e foco no aviso; 0 títulos criados em todos os casos. Nenhum texto diz "salvo" ou "continuam salvos".
- 400 RN-19 REAL (600% do CDI): "Rate deve ser no máximo 500 para títulos indexados a Cdi." no campo taxa, com foco nele; trocar o indexador limpa o erro.
- 400 sem campo (FORÇADO): aviso no topo; o segundo envio igual reanuncia.
- 400 de model binding (REAL com corpo alterado): "O valor do campo 'rate' é inválido." no campo taxa.
- 400 de MaturityDate (FORÇADO) no campo vencimento.
- 404, 409, 429, 500 (envelope e HTML), abort, 503 sem envelope (FORÇADOS): textos da spec.

### S16 Falha parcial: OK com achados (REAL, REAL com corpo alterado e FORÇADO)
- 7 casos: 400 RN-05 (REAL com corpo alterado), 400 calendário (REAL), 409, 429, 500, 404, abort (FORÇADOS). Em todos: h1 "Investimento salvo" com foco, formulário some, um único `role="alert"`, título criado e 0 depósitos.
- Texto do 400: "O investimento foi salvo, mas o depósito não. ApplicationDate deve estar entre a emissão e o vencimento do título. Registre o depósito de novo." (OBSERVADO, L-07 ampliada). 409: "…Outra alteração neste investimento chegou ao mesmo tempo. Registre o depósito de novo." 429: "…Aguarde alguns instantes…". 404: "O investimento foi salvo, mas foi excluído antes do registro do depósito." só com o link "Meus investimentos". Sem resposta: "O investimento foi salvo. Não tivemos resposta sobre o depósito: confira no investimento…" com as ações "Ver o investimento" e "Registrar o depósito" nessa ordem.
- O link "Registrar o depósito" vai a `/depositos/novo?investimento=<id>&valor=8.000,00&dataDoDeposito=…` e chega preenchido.
- QA-W4-03 (Média): F5 na tela de falha parcial vai a `/investimentos/novo` com formulário VAZIO e h1 "Cadastrar investimento"; Voltar do "Registrar o depósito" também cai no cadastro vazio. A pessoa pode cadastrar o título de novo e duplicá-lo.
- RISCO (R-04): a mesma causa tem dois textos (o da API, em inglês, na falha parcial; a frase em português do front no registro).
- Falha parcial REAL em S27 (`stop api` durante o segundo POST): "Não tivemos resposta sobre o depósito…", com o título existindo e 0 depósitos.

### S19 Edição: OK + QA-W4-08 (REAL e FORÇADO)
- Taxa carrega sem arredondar (6,123456 / 0,000001 / 12,5 / 100). PUT sem mudança envia `"6.123456"`.
- Só o nome mudou: PUT, "Alterações salvas." (anunciado, não volta no F5). Voltar depois de salvar mostra o nome salvo.
- RN-06 REAL (vencimento ou emissão com depósito): "Não é possível alterar IssueDate ou MaturityDate de um título com aportes." no campo **vencimento**, mesmo quando só a emissão mudou (QA-W4-08).
- RN-19 com 600: erro no campo taxa. Nome com 121 caracteres ou vazio e vencimento menor ou igual à emissão: erros sem PUT.
- 404 REAL (título apagado por `curl`): "Este investimento não existe mais…" com o link "Ver Meus investimentos"; o formulário e os links "←/Cancelar" para o id morto continuam na tela.
- 409, 429, 500, abort, 400 sem campo (FORÇADOS): textos corretos, campos mantidos, um único PUT no clique duplo.

### S20 Exclusão: OK + QA-W4-04 (REAL e FORÇADO)
- Não há botão "Excluir investimento" na lista nem no Detalhe. Diálogo: `role="alertdialog"`, `aria-modal="true"`, título "Excluir <nome>?", mensagem completa, botões Cancelar / Excluir investimento, fundo `aria-hidden`.
- Foco inicial em "Cancelar"; Tab e Shift+Tab ficam dentro; Esc, clique fora, Enter e Espaço em Cancelar fecham com 0 requisições; o foco volta ao botão "Excluir investimento"; clique duplo abre um só diálogo; F5 e Voltar com diálogo aberto não deixam sobreposição.
- Exclusão REAL (`QA-Excluir 1`): botão `aria-disabled`, diálogo fecha, DELETE 1x, vai a `/investimentos` com "O investimento QA-Excluir 1 foi excluído." (educado, uma vez), foco no h1, a linha some, o aviso não volta no F5.
- Recusa REAL (`QA-CDB 100% CDI`, tem depósito): 400 "Título possui aportes e não pode ser removido." (OBSERVADO, L-07) em `role="alert"` logo abaixo do botão, foco no botão, o título continua existindo.
- Clique duplo na confirmação: 1 DELETE. 404 REAL: "Este investimento não existe mais…" e a página fica na edição. 409 ("Ele não foi excluído: tente de novo."), 429, 500 e abort ("Não tivemos resposta ao excluir. Confira em Meus investimentos se ele ainda aparece.") FORÇADOS: textos certos e foco no botão.
- Nome hostil (`<img onerror>`, aspas, `{{1+1}}`, emoji, hebraico): 0 diálogos de XSS, 0 `img`, título do diálogo com o texto literal, sem rolagem horizontal em 390 e 360.
- QA-W4-04: nome de 120 caracteres sem espaço no diálogo de exclusão em 390 e 360 px.

### S22 Registrar depósito: OK (REAL, REAL por duas abas e FORÇADO)
- `<select>` em ordem alfabética pt-BR com a opção vazia "Escolha um investimento". Painel sem escolha mostra só a frase "não pode ser apagado"; com escolha mostra nome, descrição, Emissão, Vencimento e a dica "Entre 03/03/2025 e 03/03/2030.".
- Validações vazias; trocar o investimento revalida a data. Sucesso: 1 POST, vai ao Detalhe com "Depósito registrado." (educado), não volta no F5, e o depósito aparece em Depósitos. Digitar "QA-Taxa m" e ArrowDown no select funcionam.
- RN-05 REAL por duas abas (PUT no vencimento na "aba 2"): "ApplicationDate deve estar entre a emissão e o vencimento do título." no campo data, campos mantidos (a dica fica desatualizada).
- 404 REAL ("Este investimento não existe mais…") no aviso do topo; o select continua mostrando o título.
- 409, 429, 500 (envelope e HTML), abort e 400 sem campo (FORÇADOS): textos certos, campos mantidos.

### S23 Parâmetros de URL: OK, com observações (REAL)
- `?investimento=` válido seleciona e mostra "← <nome>". `abc`, vazio, GUID inexistente e GUID de título apagado são ignorados. OBSERVADO: GUID em maiúsculas é ignorado. Com o parâmetro duplicado vale o primeiro.
- `?valor` válido preenche ("8.000,00", "8000,00", "1.234,56"); `abc`, `1234.56`, `-5`, `1e3`, vazio, espaço, `<script>` e `<img onerror>` são ignorados (0 XSS). Valor de 5000 dígitos preenche o campo (o parser aceita; a API recusaria no envio).
- `?dataDoDeposito` válido preenche; inválidos (2026-02-30, 2026-13-01, 20261103, 2026-11-3, abc, 0000-00-00, 99999-01-01, ISO com hora) são ignorados.
- 2019-01-01 com investimento: preenchido sem erro antes de enviar. `?data=` não é usado pelo formulário.
- Hrefs das abas: Início e Meus investimentos mantêm `?data=`; Depósitos não. "←" e "Cancelar" vão ao mesmo lugar. Detalhe "Registrar depósito" vai a `?investimento=<id>`; Início vai a `/depositos/novo`. F5 mantém os campos.

### S24 Falhas do depósito: OK (REAL e FORÇADO)
Coberto junto com S22, S11 e S12. Os 400 (RN-05 por duas abas, calendário, InvestedAmount) aparecem no campo certo; 404 REAL; 409, 429, 500, abort e 400 sem campo FORÇADOS com os textos corretos e campos mantidos. O 409 não foi obtido pela interface (ver S26 abaixo), por isso é FORÇADO.

### S27 API fora do ar: OK (REAL com `stop api`/`start api` na `rende-e2e`)
- Com a API parada, o servidor do app devolve 502 em texto simples ("Não foi possível falar com a API em http://127.0.0.1:18080").
- Cadastro (1 POST, sem nova tentativa), editar, registrar e excluir: o texto "Não tivemos resposta…" da operação; nenhum diz "continuam salvos".
- Leitura da lista: alerta "Não conseguimos carregar seus investimentos. Seus dados continuam salvos." com "Tentar de novo", em cerca de 2,5 s. Depois do `start api`, "Tentar de novo" carrega a lista (45 linhas). Reenviar o cadastro que falhou cria só 1 título.
- Falha parcial REAL (parar a API durante o segundo POST, com atraso de 6 s): h1 "Investimento salvo", "Não tivemos resposta sobre o depósito…", ações "Ver o investimento / Registrar o depósito"; título existia, 0 depósitos.
- Limite: a contagem de novas tentativas de escrita só foi feita no cadastro.

### S28 Voltar, recarregar, histórico: OK + QA-W4-02 (REAL)
- Cadeia Início, Meus investimentos, Cadastrar, Detalhe (com aviso), Editar, Detalhe, Registrar, Detalhe, Depósitos, depois Voltar x8 e Avançar x3: h1 e `aria-current` certos; a confirmação nunca volta no Voltar; formulários vazios ou com o dado salvo carregado (nenhum formulário reenviável com o dado enviado). `history.length` 7.
- F5 durante um envio (POST atrasado 2,5 s): formulário vazio e 0 títulos criados (requisição cancelada). F5 no meio do preenchimento: vazio, sem rascunho no storage. F5 durante o carregamento da lista: OK.
- QA-W4-02: em `/investimentos/:id/editar` o foco vai ao h1 e depois cai para `<body>`.

### S31 Teclado: OK + QA-W4-02 (REAL)
- Ordem de Tab correta em cadastro, edição, registro e lista, anéis visíveis (cada campo de data tem 4 paradas, os segmentos nativos). Pílulas alternam com Espaço e Enter.
- Cadastro só por teclado: setas nos grupos de rádio (Tipo e Como ele rende), caixa alterna com Espaço (Enter não), Enter no botão envia 2 POSTs e o h1 recebe foco com o aviso. Select fechado com Enter não envia. O link "Pular para o conteúdo" leva o foco ao `main`.
- Na edição o foco cai para BODY (QA-W4-02).

### S32 Leitor de tela: OK, com RISCO (REAL; sem leitor real)
- Anúncios de filtro educados; o último estado vence em alternâncias rápidas.
- Com 409 no cadastro: um único elemento com `role="alert"` e `tabindex="-1"` que também recebe foco; inserção do alerta em ~1349 ms e foco no mesmo elemento em ~1348 ms, mesmo texto. RISCO R-05: leitura dupla provável (foco mais alerta). Não há NVDA nesta máquina (decisão 9); a medição acima é o que dá para registrar.
- Confirmação após sucesso anunciada uma vez (região viva em 1507 ms, depois do foco no h1 em 1400 ms). Com envio vazio não há mensagem viva: o foco vai ao primeiro campo e os erros são lidos por `aria-describedby`/`aria-invalid` (os fieldsets Tipo e Como ele rende carregam o describedby).
- Carregando: o nome do botão vira "Cadastrar investimento Carregando" com `aria-disabled="true"`, sem anúncio vivo no clique (RISCO R-06).

### S34 Fonte a 200% em 360 px (Chromium com perfil de fonte real de 32 px): COM BUGS
- 1280 px: tudo OK, sem estouro, diálogo cabe, botões alcançáveis.
- 360 px (largura útil 345): QA-W4-01 (Alta), QA-W4-06 (Baixa), QA-W4-07 (Baixa). O diálogo de exclusão cabe (26..714 de 740) com os dois botões alcançáveis e Tab visível; edição, registro e falha parcial cabem.
- Em 100% de fonte, a largura do campo da taxa é 199/101/199 px a 360 px e 159/61/159 a 320 px, sem estouro.

### S42 Encerramento: OK
Console e rede conferidos ao final (só erros das tentativas deliberadas). Servidor da 4208 encerrado pelo PID 18484; stack derrubada (seção 5).

## 3. Bugs

### Alta (bloqueante)

**QA-W4-01 — Fonte a 200%: no "Inflação mais uma taxa" o campo da taxa some e o sufixo estoura a tela**
- Cenário S34. Chromium com `default_font_size: 32`. Frequência: sempre. Modo: REAL.
- Passos: com fonte a 200%, abrir `/investimentos/novo` em 360 px (e também em 390 px); escolher "Inflação mais uma taxa" (IPCA mais taxa).
- Esperado: campo da taxa utilizável e sem rolagem horizontal (WCAG 1.4.4 e 1.4.10; DESIGN.md, estados e largura; CA de fonte grande herdado da W3).
- Obtido: o `<input>` da taxa colapsa para largura 0 e o sufixo "% ao ano" estoura a tela (`scrollWidth` 373 contra 345 a 360 px). A 390 px o campo também fica com largura 0 (sem estouro); a 640 px já tem 219 px. CDI e Pré-fixado ficam bem (127 px a 360 px). Provavelmente o mesmo na edição de um título Ipca (não testado).
- Captura: `scratchpad/qa4/f200-360-cad-ipca.png`.
- Teste que provaria a correção: e2e `cadastro com Inflação mais uma taxa em fonte a 200% e 360 px mantém o campo da taxa com largura útil e sem rolagem horizontal`.

### Média

**QA-W4-02 — Tela de edição: o foco cai para `<body>` depois que o formulário carrega**
- Cenários S28 e S31. Frequência: sempre. Modo: REAL.
- Passos: abrir `/investimentos/:id/editar` (por link ou F5), com a leitura demorando (reproduzido com 1,5 s de atraso).
- Esperado: o foco fica no h1 (as demais rotas mantêm; WCAG 2.4.3, regra de foco na troca de rota do DESIGN.md).
- Obtido: foco vai ao h1 em ~873–895 ms e depois cai para `<body>` (próximo Tab vai a "Pular para o conteúdo"), quando o formulário aparece.
- Teste: `na edição o foco permanece no h1 depois que o investimento carrega`.

**QA-W4-03 — F5 ou Voltar na tela "Investimento salvo" mostra o cadastro vazio e deixa duplicar o título**
- Cenário S16. Frequência: sempre. Modo: REAL (falha parcial por 400 de corpo alterado e por parada da API).
- Passos: cadastrar com depósito e provocar falha no segundo POST; na tela "Investimento salvo" apertar F5 (ou seguir "Registrar o depósito" e apertar Voltar).
- Esperado: não perder a informação de que o título já existe (decisão 11: Média). Pelo menos não oferecer um formulário vazio como se nada tivesse sido salvo.
- Obtido: `/investimentos/novo` com h1 "Cadastrar investimento" e formulário vazio; reenviar cria um segundo título.
- Teste: `recarregar a falha parcial não oferece um cadastro vazio do mesmo investimento` (ou levar a pessoa ao Detalhe do título salvo).

**QA-W4-04 — Diálogo de exclusão: nome longo sem espaço estica os botões e esconde os rótulos em 390 e 360 px**
- Cenário S20 (borda: nome com 120 caracteres sem espaço, que a API aceita). Frequência: sempre. Modo: REAL.
- Passos: criar título com nome de 120 `x`; abrir a edição a 360 px; clicar em "Excluir investimento".
- Esperado: o título do diálogo quebra a palavra e o diálogo e os botões cabem na largura (como em nomes com espaço, que passaram).
- Obtido: o diálogo mede 313 px, mas o conteúdo mede 1457 px e os dois botões ficam com ~1432 px de largura (x de 41 a 1473). O rótulo fica fora da tela: o botão "Excluir investimento", a ação destrutiva, aparece como uma barra sem texto. Cancelar e Esc seguem funcionando. A página em si não estoura.
- Captura: `scratchpad/qa4/longo-dialogo-360.png`.
- Teste: `diálogo de exclusão com nome sem espaço quebra o texto e mantém os botões dentro da tela a 360 px`.

### Baixa

**QA-W4-05 — Valores a partir de 2^53 são lidos como `number` e exibidos errado**
- Cenário S11. Modo: REAL. Passos: registrar depósito de `9999999999999999,99` e abrir Depósitos. Obtido: a API devolve `9999999999999999.99` e a lista mostra "R$ 10.000.000.000.000.000,00", um valor que a própria API recusa. Esperado: o valor exibido igual ao salvo (D-07, nenhuma conversão que perca dígitos). Teste: `exibe o valor do depósito sem perder dígitos acima de 2^53`.

**QA-W4-06 — Valores longos estouram a largura em 360 px com fonte a 200%**
- Cenário S34. Em Depósitos, "R$ 9.999.999.999,99" (10 dígitos) estoura (`scrollWidth` 379 contra 345). Em Meus investimentos, valores de 17 dígitos (R$ 10.000.010.001.255.528,00) estouram (541). Valores de 7 dígitos cabem. Esperado: sem rolagem horizontal (WCAG 1.4.10). Teste: `lista de depósitos com valor de 10 dígitos não gera rolagem horizontal a 360 px e fonte a 200%`.

**QA-W4-07 — O h1 "Cadastrar investimento" quebra no meio da palavra a 200% em 360 px**
- Cenário S34. Obtido: "Cadastra/r investim/ento". Esperado: quebrar entre palavras (reduzir o tamanho do título, ou `overflow-wrap` só como último recurso). Teste: captura `cadastro a 360 px e fonte a 200% não quebra palavras no h1`.

**QA-W4-08 — Erro da RN-06 aparece no campo do vencimento mesmo quando só a emissão mudou**
- Cenário S19. Modo: REAL. Passos: em título com depósito, mudar só a emissão e salvar. Obtido: "Não é possível alterar IssueDate ou MaturityDate de um título com aportes." sob o campo vencimento (e com os nomes em inglês, OBSERVADO). Esperado: erro no campo alterado (ou aviso geral, pois a regra cobre os dois). Teste: `erro de emissão alterada com depósitos aparece no campo da emissão`.

## 4. Riscos e observados

Riscos (não são bugs com correção certa; Matheus decide):
- R-01 Nenhum 409 saiu pela interface. O 409 foi REAL só direto na API (script de concorrência: 20 rodadas de 80 chamadas em paralelo, `{"200":20,"201":1,"409":39}` na primeira), mas 40 registros de depósito e 30 salvamentos de edição em paralelo pela UI não geraram nenhum. Os textos do 409 estão FORÇADOS.
- R-02 Cancelar, Voltar ou sair com formulário preenchido não avisa que vai descartar (S13).
- R-03 Sem idempotência: quando o app diz "não tivemos resposta" e o servidor gravou, reenviar duplica (derivado de S15 e S24, não executado até o fim).
- R-04 A mesma causa tem dois textos (API em inglês na falha parcial; frase em português no registro) (S16).
- R-05 Leitura dupla provável do alerta com foco: inserção e foco com 1 ms de diferença no mesmo elemento. Sem leitor de tela real (S32, decisão 9).
- R-06 Botão "Carregando" sem anúncio no clique (S32).
- R-07 Filtro de pílulas se perde no Voltar e no F5 (S3).
- R-08 O 429 real e o `Retry-After` não foram verificados: a pilha D não foi subida (decisão sobre S29).
- R-09 GUID em maiúsculas em `?investimento=` é ignorado (S23).
- R-10 `?valor` aceita 5000 dígitos (a API recusa depois, com mensagem no campo) (S23).

Observados e aceitos: nomes de campo em inglês nos 400 (L-07 ampliada), "ApplicationDate" na falha parcial, "Título possui aportes e não pode ser removido." em português cru da API.

## 5. Não executado

Todos "fora da versão enxuta" (decisão do Matheus), salvo onde indicado:

| Cenário | Observação |
| --- | --- |
| S2, S4, S5, S6, S7, S8 | Fora da versão enxuta |
| S10 | Fora; coberto em parte por S9, S15 e S19 |
| S17, S18 | Fora; S18 visto em parte dentro de S19 |
| S21 | Fora |
| S25 | Fora; visto em parte em S23 |
| S26 | Fora; o script de concorrência foi usado só para tentar o 409 (R-01) |
| S29 | Fora; pilha D não subida, 429 real e `Retry-After` não verificados |
| S30, S33, S35, S36, S37, S38 | Fora |
| S39 | Fora; visto em parte em S12 |
| S40, S41 | Fora |
| Firefox | Fora por decisão (7) |
| Leitor de tela real | Não há NVDA (decisão 9) |

## 6. Dados criados

Todos na stack `rende-e2e` (destruída no fim, com `down -v`). Nomes com prefixo `QA-`: `QA-Vigência` (depósitos grandes, 9999999999999999.99 e 9999999999.99), `QA-Calendário`, `QA-Cal 2019`, `QA-CDB 100% CDI`, `QA-CDB vencido`, `QA-Taxa m…`, `QA-Excluir 1` a `QA-Excluir 4`, `QA-Concorrência` (mais de 50 depósitos), mais 18 títulos-base do semeador e dezenas de títulos de teste de formulário. Sem o prefixo `QA-`, só na stack descartável: um título com nome de 120 `x` e um de 60 emojis (S9). Nenhum dado na API principal.

## 7. Estado final

- Servidor estático da 4208 encerrado pelo PID 18484 (porta livre).
- `docker compose -f e2e/compose.yml -p rende-e2e down -v --remove-orphans`: contêineres, rede e volumes da `rende-e2e` removidos.
- API principal intacta: `fixedincome-api` e `fixedincome-db` seguem de pé e o volume `renda-fixa-api_fixedincome-db-data` existe. `git -C ../renda-fixa-api status --short` vazio.
- `git status --short` do front: 114 linhas (as 113 do início mais este `docs/QA-W4.md`). `.playwright-mcp/` já existia (logs de 2026-12-01 e 2026-12-09, não são meus). Scripts, capturas e logs ficaram na pasta de rascunho `C:\Users\matheuss\AppData\Local\Temp\claude\s\061592363691\scratchpad\qa4\`.

## 8. Veredito

**COM BUGS BLOQUEANTES.** O bloqueante é o QA-W4-01: com fonte a 200% em 360 ou 390 px, o cadastro de "Inflação mais uma taxa" deixa o campo da taxa com largura 0. Os Médios QA-W4-02, QA-W4-03 e QA-W4-04 devem ser corrigidos na mesma rodada. Fora isso, os fluxos de cadastro, edição, exclusão e depósito, o duplo envio, as falhas e a API fora do ar se comportaram como a spec manda.
