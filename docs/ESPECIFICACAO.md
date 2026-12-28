# Especificação — renda-fixa-web

Status: **v2, rascunho para aprovação do Matheus (27/11/2026)**. A v1 foi aprovada em 16/11/2026; a v2 troca o público
técnico pelo leigo, renomeia as telas e consome os campos novos das fases F12 e F13 da API.

O que traz a marca W8 (login) foi aprovado pelo Matheus em 25/12/2026, com a `SPEC-W8-EXECUCAO.md`.

## Problema

A renda-fixa-api já consolida títulos de várias corretoras e calcula quanto fica para o investidor depois do Imposto de
Renda e do IOF, mas só é usável pelo Swagger. O front dá a essa API uma interface para quem investe, não para quem
trabalha no mercado: a pessoa quer saber quanto o dinheiro rendeu e quanto recebe se resgatar hoje.

As decisões técnicas estão em `ARQUITETURA.md` (D-xx). O visual, a linguagem e os estados estão em `DESIGN.md`. Esta
especificação descreve o que o front faz.

## Público e linguagem

- O app fala com "você", sem jargão. Os termos da API viram os do glossário do `DESIGN.md` (seção 7.1): título vira
  investimento, aporte vira depósito, valor líquido vira "se você resgatar hoje, recebe".
- O lado técnico fica só na página "Sobre o projeto". As outras telas nunca mostram stack, endpoint ou nome de regra.

## Escopo

### Dentro

- Apresentação do app
- Início: quanto você recebe hoje, quanto rendeu e a lista de investimentos, numa data de referência
- Cadastro, edição e exclusão de investimentos, com o primeiro depósito no cadastro
- Registro e lista de depósitos
- Detalhe de um investimento: hoje, no vencimento, depósito por depósito e quando o imposto cai
- CDI e inflação num período
- Sobre o projeto
- Entrar, criar conta e sair. Cada conta vê só a própria carteira (W8)

### Fora

- Login com Google, recuperação e troca de senha, confirmação de e-mail, exclusão de conta e lista de sessões abertas (W8)
- Resgate, edição e exclusão de depósito (a API não tem)
- Liquidez e carência ("quando posso sacar"): a API não tem esse dado
- Qualquer cálculo financeiro no front (D-07)
- Importação manual de cotações (o job da API faz sozinho)
- Modo claro (o app sai só no escuro, D-10)
- Mobile nativo. O layout é responsivo, do celular ao desktop.

## Telas

As rotas são as da D-09. As referências visuais são os artboards do canvas "Rende — telas do app".

### Apresentação — `/`

Sem chamada à API. Explica em linguagem simples o que o app faz (juntar os investimentos e mostrar quanto fica depois do
imposto) e leva a Criar conta ou à Início (W8, decisão 9 da spec). As seções aparecem conforme a rolagem (`DESIGN.md`, seção 9).

### Início — `/inicio`

Fonte: `GET /api/portfolio/summary?referenceDate=`, numa chamada só.

- Número dominante: "se você resgatar hoje, recebe" (`totalNetAmount`), com quanto você colocou, quanto rendeu já sem
  o imposto (`totalNetYield`, RN-15), Imposto de Renda e IOF.
- Barra de composição: colocou, rendeu, imposto e IOF (`DESIGN.md`, seção 10.1).
- Lista de investimentos com os totais por título (`byAsset`, RN-18): nome, tipo e como rende, quanto recebe hoje e
  quanto ficou para você. Cada um leva ao Detalhe.
- Data usada no cálculo sempre visível ("valores de 27/11/2026"), com seletor de data (D-09).
- "Cerca de" e aviso quando o consolidado for estimado (`isEstimated`) ou projetado (`isProjected`).
- Primeira visita (`positions` vazio): convite para cadastrar o primeiro investimento, sem totais.

### Meus investimentos — `/investimentos`

Fonte: `GET /api/portfolio/summary?referenceDate=` (`byAsset`) e `GET /api/assets`.

- Tabela (cards no celular) com investimento, tipo e como rende, vencimento, quanto você colocou e quanto recebe hoje.
- Filtros por tipo, feitos sobre os dados já carregados: "Sem Imposto de Renda" (LCI e LCA) e "Protege da inflação"
  (IPCA+). Filtrar não é cálculo de dinheiro.
- Investimento cadastrado e ainda sem depósito aparece com "nenhum depósito ainda" e o atalho para registrar.

### Cadastrar investimento — `/investimentos/novo` e `/investimentos/:id/editar`

Fonte: `POST /api/assets`, depois `POST /api/positions`; na edição, `GET` e `PUT /api/assets/{id}`.

- Campos: como você quer chamar este investimento, onde está (emissor), tipo (CDB, LCI, LCA, Tesouro), como ele rende
  (taxa fixa, uma porcentagem do CDI, inflação mais uma taxa), a taxa, emissão e vencimento. No cadastro, o valor e a
  data do primeiro depósito, que é opcional: a caixa "Registrar também o primeiro depósito" vem marcada, e desmarcada
  cadastra só o investimento (decisão do Matheus de 08/12/2026).
- O rótulo da taxa muda com o indexador: "% ao ano", "% do CDI" ou "inflação + % ao ano".
- Na edição, tipo e indexador aparecem e não mudam (`UpdateAssetRequest`).
- Cadastro e primeiro depósito são duas chamadas. Se a segunda falhar, o investimento fica salvo e a tela diz isso, com
  atalho para a tela de depósito já preenchida (`DESIGN.md`, seção 8).
- Exclusão com confirmação, na tela de edição, depois do formulário (decisão do Matheus de 08/12/2026): a lista e o
  Detalhe não têm botão de excluir. A API recusa investimento com depósitos; a mensagem dela aparece.

### Detalhe do investimento — `/investimentos/:id`

Fonte: `GET /api/assets/{id}/projection?referenceDate=` (RN-14), também na data de cada ponto do gráfico de projeção
(até 16 pontos, decisão 1 da spec da W5, de 15/12/2026), e `GET /api/assets/{id}`.

- Número dominante: "se você resgatar hoje, recebe", com colocou, rendeu, Imposto de Renda e IOF.
- "Se você esperar até o vencimento, recebe cerca de": a mesma chamada com a data de vencimento, marcada como projetada
  (`isProjected`, RN-12). O aviso diz que supõe o CDI de hoje até o vencimento.
- Seus depósitos: um por linha, com data, valor, alíquota de IR, quanto rendeu e quanto recebe hoje.
  - "o imposto cai para X% em dd/mm/aaaa" só quando `nextTaxRate` e `nextTaxRateDate` vierem preenchidos (RN-16). Nulo
    não tem texto.
  - "o IOF deixa de ser cobrado em dd/mm/aaaa" só quando `iofFreeDate` vier preenchido (RN-17). Sem dica para LCI.
- Régua da tabela regressiva de IR do depósito mais antigo, com "você está aqui".
- Tesouro antes do vencimento: asterisco e nota de que o valor é pela taxa contratada.
- Atalhos para editar e para registrar depósito neste investimento.

### Depósitos — `/depositos` e `/depositos/novo`

Fonte: `GET/POST /api/positions` e `GET /api/assets`.

- Lista com investimento, valor e data, do mais recente para o mais antigo, cruzando com `/api/assets` (L-02).
- Registro: investimento (`<select>` nativo, com a lista em ordem alfabética; decisão do Matheus de 08/12/2026, que troca
  a busca por nome), valor e data. Vindo do Detalhe, o investimento já vem escolhido. A RN-05 (depósito fora da vigência
  do investimento) aparece no campo da data, com a data e o que fazer; o front confere antes de chamar a API, e o 400 da
  API aparece no mesmo lugar.

### CDI e inflação — `/cdi-e-inflacao`

Fonte: `GET /api/indexes/{indexType}/accumulated?from=&to=` (RN-13) e `GET /api/indexes/{indexType}/monthly?from=&to=`
(RN-20, F15, de 15/12/2026). A chamada `GET /api/indexes/{indexType}?from=&to=` sai da tela.

- Os dois acumulados do período como elementos dominantes: "o CDI rendeu" e "a inflação foi de". Se `effectiveTo` vier
  antes do fim pedido, a tela diz até que data o número vale: no CDI, "O Banco Central ainda não publicou o CDI de todos
  os dias até dd/mm/aaaa." (com o fim pedido); na inflação, "A inflação mais recente divulgada pelo IBGE é a de <mês>."
  (alterado em 17/12/2026, decisão do Matheus na etapa 4: a frase do CDI deixou de dizer "Você pediu até…", porque nos
  atalhos quem escolheu a data foi o app).
- Os cartões dizem o período que a API usou, nunca o pedido, e não dizem "Nos últimos 12 meses" (decisão 4 da spec da
  W5, de 15/12/2026, porque o IPCA conta meses de competência inteiros e, conforme o dia do mês, "12 meses" cobre 11 ou
  12 meses publicados). CDI: "De dd/mm/aaaa a dd/mm/aaaa.", com `from` e `effectiveTo`. Inflação: "De <mês> a <mês>.",
  com o mês do primeiro item do `/monthly` e o mês de `effectiveTo`. A pílula continua "12 meses".
- Barras mensais com tabela equivalente (D-11). Os valores de cada mês vêm prontos da API (lacuna L-05).
- Atalhos de período: "12 meses" (padrão) e "Este ano"; "Escolher datas" leva ao período personalizado. O período fica
  na URL (decisão 3 da spec da W5, de 15/12/2026): sem query é "12 meses", `?periodo=este-ano` é "Este ano" e
  `?de=&ate=` é o período escolhido. `?periodo` junto com `?de`/`?ate` é ambíguo e vale "12 meses", mesmo com os três
  válidos (21/12/2026, QA-W5-B05). Com o período escolhido à mão, a tela diz ao lado de "Escolher datas" qual período
  vale ("Você escolheu de dd/mm/aaaa a dd/mm/aaaa."), para os estados vazio e de erro não esconderem a escolha
  (17/12/2026, revisão de UX da etapa 4). A linha só aparece com período escolhido à mão e mostra as datas pedidas,
  não as que a API usou, que ficam no cartão; por isso o "Você escolheu" e não o "De … a …" do cartão.
- Explicação curta do que é CDI e IPCA, em `<details>`.

### Sobre o projeto — `/sobre-o-projeto`

Sem chamada à API. Stack, decisões, qualidade e o caminho até aqui, para quem avalia o portfólio. Os números (testes,
mutation score do Domain, testes e componentes) vêm de um JSON gerado no build (decisão 7 da spec da W5, de 15/12/2026),
e a tela diz "Números das fases concluídas até dd/mm/aaaa.", com a data da geração. "Fases concluídas" é a frase da
tela, não parte dos números: o ROADMAP da API só marca o status das fases da v2, e o número sairia enganoso.

### Entrar — `/entrar` (W8)

Fonte: `POST /api/auth/login`. Desenho, medidas e textos de cada estado estão na `SPEC-W8-EXECUCAO.md` e no `DESIGN.md` (seção 8).

- E-mail e senha, com "Mostrar senha", e o link para criar conta. A tela avisa que não há recuperação de senha.
- Depois de entrar, a pessoa volta para onde estava (`?voltar=`, UI-14) ou vai à Início.
- Quem já está dentro vai direto para o app.

### Criar conta — `/criar-conta` (W8)

Fonte: `POST /api/auth/register`, que já deixa a pessoa dentro.

- Os mesmos dois campos. A senha tem de 15 a 128 caracteres; o front confere o tamanho e o serviço de login, o resto (igual ao
  e-mail, senha comum).
- E-mail já cadastrado aparece no campo, com o caminho para entrar.

### Conta e sair (W8)

Fonte: `POST /api/auth/logout`. O botão "Conta", no cabeçalho, com a inicial do e-mail e uma seta, abre um painel com "Você entrou como", o
e-mail, o interruptor "Esconder valores" e "Sair". Existe em todas as telas menos a Apresentação, Entrar e Criar conta.

**Esconder valores (W9).** Troca os valores em reais da carteira por "••••" na Início, em Meus investimentos, em Depósitos e no Detalhe.
Só o número some: percentuais, taxas, datas, contagens, sinais, "cerca de", barras e linhas continuam, assim como o que a pessoa digita e os
exemplos da Apresentação. Vale na hora, sem novo pedido à API. Esconder vale em todas as abas, ao recarregar e depois de sair; mostrar vale só
na aba em que a pessoa clicou, e as outras seguem escondidas até recarregar. As quatro telas dizem como mostrar os valores. Serve para abrir
o app perto de outras pessoas. Não protege de quem está com o navegador na mão: para isso, é preciso sair.

### Quais telas pedem conta (W8)

Início, Meus investimentos, Depósitos e tudo o que fica abaixo deles. São públicas a Apresentação, a Sobre o projeto, a CDI e
inflação, Entrar, Criar conta e a página não encontrada (decisão 1 da spec).

## Jornadas

As três jornadas são a base dos testes de ponta a ponta (D-13). Cada uma roda contra a stack real do Compose.

**J-01 — Do zero ao primeiro investimento.** Sem investimentos, a pessoa abre `/inicio`, vê o convite, cadastra um CDB
com o primeiro depósito e volta à Início, que mostra quanto recebe hoje e a data usada.

**J-02 — Entender um investimento.** Da Início, a pessoa abre um investimento, vê quanto recebe hoje e no vencimento,
os depósitos com a data em que o imposto cai, muda a data de referência no próprio Detalhe, pelo seletor de data da
Início, e vê os valores mudarem. A URL guarda a data, e recarregar a página mostra a mesma visão.

**J-03 — Acompanhar o CDI e a inflação.** A pessoa abre `/cdi-e-inflacao`, vê os dois acumulados de 12 meses, as barras
mensais e a tabela equivalente, e troca o período.

Desde a W8, J-01 começa criando a conta, e J-02 começa entrando. J-03 continua sem conta.

**J-04 — Duas pessoas no mesmo navegador (W8).** A pessoa A entra, cadastra um investimento e sai. A pessoa B cria conta no mesmo
navegador, vê o convite do primeiro investimento, e nada de A aparece, nem pelo "Voltar", nem pelo endereço do investimento, nem em
outra aba.

## Critérios de aceite por tela

Cada critério vira pelo menos um teste. Formato: dado, quando, então.

### Início

- **CA-01.** Dado o consolidado com posições, quando a tela carrega, então mostra quanto recebe hoje, quanto colocou,
  quanto rendeu sem o imposto, Imposto de Renda, IOF, um item por elemento de `byAsset` e a data usada.
- **CA-02.** Dado `positions` vazio e nenhuma data escolhida (primeira visita), então mostra o convite para o primeiro
  investimento e nenhum total. Com data escolhida na URL, o estado é outro: "vazio com data", com o seletor e a frase
  de que nenhum investimento tinha depósito até aquela data. `positions` vazio com data não é primeira visita.
- **CA-03.** Dado `isEstimated` ou `isProjected` verdadeiro, então os valores vêm com "cerca de" e o aviso do caso.
- **CA-04.** Dado o usuário escolhendo outra data, então a URL ganha `?data=aaaa-mm-dd` e o consolidado é pedido com essa
  `referenceDate`.
- **CA-05.** Dado um 400 da API, então a tela mostra a mensagem no lugar do conteúdo e "Tentar de novo" (UI-04, UI-05). A
  exceção é o cartão "No vencimento" do Detalhe, que tem textos próprios (CA-14, W7).

### Investimentos

- **CA-06.** Dado o formulário de cadastro válido, quando o usuário salva, então a API recebe o investimento e depois o
  primeiro depósito, e a tela leva ao Detalhe.
- **CA-07.** Dado o cadastro salvo e o depósito recusado, então a tela diz que o investimento foi salvo e o depósito não,
  com atalho para registrar o depósito já preenchido.
- **CA-08.** Dado vencimento anterior à emissão ou taxa menor ou igual a zero, então o formulário aponta o campo antes de
  chamar a API.
- **CA-09.** Dado um 400 da API no cadastro ou na edição, então a mensagem dela aparece no formulário.
- **CA-10.** Dado o formulário de edição, então tipo e indexador aparecem e não podem ser alterados.
- **CA-11.** Dado o usuário excluindo um investimento com depósitos, quando confirma, então a mensagem da API aparece e o
  investimento continua na lista.
- **CA-12.** Dado o indexador escolhido, então o rótulo da taxa muda: "% ao ano", "% do CDI" ou "inflação + % ao ano".
- **CA-13.** Dado um filtro escolhido, então a lista mostra só os investimentos daquele tipo, sem nova chamada à API.
- **CA-54.** Dado um cadastro, uma edição, uma exclusão ou um depósito que a API gravou, quando a tela seguinte não abre, então o endereço
  dela é carregado por inteiro, uma vez, com a confirmação de sempre. Se nem assim abrir, a tela diz o que foi gravado e traz o link do
  destino, sem formulário. Em nenhum caso aparece erro de escrita nem sai um segundo envio (UI-21, 27/12/2026).

### Detalhe

- **CA-14.** Dado o investimento carregado, então a tela mostra os valores da API para hoje e para o vencimento. O
  vencimento leva "cerca de" e o aviso de projeção só quando a projeção vier com `isProjected` ou `isEstimated` (UI-09),
  e nenhum valor é calculado no front (UI-01). Se só a leitura do vencimento falhar, o resto da tela fica, e o cartão diz
  (22/12/2026, W7): "Este investimento vence depois do período que conseguimos calcular.", sem botão, quando a API responde
  400 com `referenceDate` em `fields`; "Não conseguimos calcular o valor no vencimento.", com "Tentar de novo", em qualquer
  outro erro.
- **CA-15.** Dado um depósito com `nextTaxRate` preenchido, então ele mostra "o imposto cai para X% em dd/mm/aaaa"; com
  o campo nulo, nenhum texto sobre a próxima faixa.
- **CA-16.** Dado um depósito com `iofFreeDate` preenchido, então ele mostra a linha do IOF e a data em que deixa de ser
  cobrado; com o campo nulo, nenhuma dica de IOF.
- **CA-17.** Dado um Tesouro antes do vencimento, então o valor de hoje tem asterisco e a nota da taxa contratada.

### Depósitos

- **CA-18.** Dado a lista de depósitos, então cada linha mostra o nome do investimento, o valor e a data, do mais
  recente para o mais antigo.
- **CA-19.** Dado o registro aberto a partir de um investimento, então o investimento já vem escolhido.
- **CA-20.** Dado um depósito com data anterior à emissão, então a mensagem da RN-05 aparece no formulário.

### CDI e inflação

- **CA-21.** Dado o período escolhido, então os acumulados, as barras e a tabela mostram os mesmos valores, com datas em
  `dd/mm/aaaa` e números em pt-BR.
- **CA-22.** Dado `effectiveTo` anterior ao fim pedido, então a tela diz até que data o acumulado vale. No CDI a frase é
  "O Banco Central ainda não publicou o CDI de todos os dias até dd/mm/aaaa." (alterado em 17/12/2026, decisão do
  Matheus na etapa 4).
- **CA-23.** Dado um período sem cotações, então a tela mostra o estado vazio, sem gráfico quebrado.

### Conta (W8)

- **CA-27.** Dado um e-mail novo e uma senha aceita, quando a pessoa cria a conta, então entra direto e vê a Início vazia, mesmo que tenha
  vindo de outro endereço.
- **CA-28.** Dado e-mail e senha certos, quando entra, então vai para o endereço de volta ou para a Início.
- **CA-29.** Dado e-mail ou senha errados, então a mensagem do serviço aparece no topo, sem marcar nenhum campo, e nada do que foi
  digitado se perde.
- **CA-30.** Dado um erro do serviço com `fields`, então ele aparece no campo certo, com o foco. Um e-mail já cadastrado traz o
  link para entrar.
- **CA-31.** Dada uma tela protegida aberta sem sessão, então a tela de entrada aparece e, depois dela, a tela pedida, com a mesma
  consulta.
- **CA-32.** Dado um endereço de volta que não é um caminho do app, então a pessoa vai à Início.
- **CA-33.** Dada uma sessão válida, quando a página abre ou recarrega, então a tela de entrada não aparece em nenhum momento.
- **CA-34.** Dado o serviço de login fora do ar ao abrir, então a tela diz que não deu para conferir a entrada, mantém o endereço e
  oferece tentar de novo, sem mandar a pessoa entrar.
- **CA-35.** Dado o serviço de login fora do ar durante o uso, então o pedido mostra o erro e a pessoa continua dentro.
- **CA-36.** Dado o token de acesso vencido, então o pedido, inclusive uma escrita, é concluído sem a pessoa perceber.
- **CA-37.** Dado "Sair" confirmado pelo serviço, então todas as abas saem e nada da carteira continua na tela.
- **CA-38.** Dada uma saída recusada (429) ou sem resposta, então a pessoa continua dentro e a tela diz isso.
- **CA-39.** Dada a troca de conta, então nenhum dado, confirmação ou resposta atrasada da anterior aparece, em nenhuma aba.
- **CA-40.** Dado um formulário preenchido quando a sessão termina, então a pessoa é avisada e, entrando com a mesma conta em até 30
  minutos, o encontra como deixou. Se foi descartado pelo prazo, ou porque outra aba saiu ou trocou de conta, a tela diz. Se havia um envio sem
  resposta, a tela pede para conferir antes de salvar de novo, com um link que abre a lista certa em outra aba, e o formulário
  continua como estava. Se o cadastro parou depois de salvar o investimento, a tela de entrada diz que ele foi salvo e o que
  houve com o depósito, também no prazo vencido e na saída. Quem entra com outra conta na mesma aba não fica sabendo do
  formulário. (Link e aviso do investimento salvo: decisões do Matheus de 26/12/2026.)
- **CA-41.** Dadas as duas telas de conta, então o formulário tem os atributos padrão que um gerenciador de senhas procura, colar
  funciona e "Mostrar senha" mostra o que foi digitado. Oferecer guardar e preencher é do navegador e fica fora do critério.
  (Alterado em 26/12/2026, decisão do Matheus.)

### Menu "Conta" e esconder valores (W9)

- **CA-42.** Dada a pessoa dentro, então o botão do cabeçalho mostra a inicial do e-mail, "Conta" e a seta, com o nome acessível
  "Conta", e a seta aponta para cima com o painel aberto.
- **CA-43.** Dado o painel aberto, então mostra "Você entrou como", o e-mail inteiro e "Sair", sem cortar nem rolar de lado, em 320 px e
  com a fonte em 200%.
- **CA-44.** Dado "Sair" com o mouse por cima ou com o foco do teclado, então o fundo fica coral e o texto escuro, com contraste de pelo
  menos 4,5:1. No toque, nenhum hover fica preso.
- **CA-45.** Dado movimento reduzido, então nada se move aos poucos: a cor, a seta e o interruptor trocam na hora, e nada cresce, anda nem
  afunda.
- **CA-46.** Dado o painel novo, então abrir, fechar, foco, carregamento e aviso de saída não confirmada funcionam como na W8.
- **CA-47.** Dado "Esconder valores" ligado numa aba, então nenhum valor em reais da carteira aparece nas quatro telas com dinheiro, em nenhuma aba aberta, sem novo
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

### Em todas as telas

- **CA-24.** A tela é navegável só pelo teclado, com foco visível, e o `axe` não aponta violação (D-11).
- **CA-25.** Valores monetários, percentuais e datas seguem a formatação pt-BR da D-07.
- **CA-26.** Com `prefers-reduced-motion`, nenhuma animação roda e os números aparecem já no valor final.

## Requisitos não funcionais

| Código | Requisito |
|---|---|
| RNF-01 | Bundle inicial abaixo de 250 KB comprimido (orçamento do build, D-14). Cada feature carregada sob demanda. |
| RNF-02 | Navegadores: as duas últimas versões do Chrome, do Edge e do Firefox. |
| RNF-03 | Layout funcional de 360 px a 1440 px de largura, sem rolagem horizontal. Até 640 px, navegação embaixo. |
| RNF-04 | Acessibilidade WCAG 2.2 AA (D-11). |
| RNF-05 | Com a API local, a Início aparece em menos de 2 segundos numa carteira de até 50 posições. Desde a W8, contando a retomada da sessão. |
| RNF-06 | `Content-Security-Policy` sem `unsafe-inline` nem `unsafe-eval` em toda resposta, e nenhuma tela a viola (D-15, W8). |
| RNF-07 | O login funciona em `http://localhost` e `http://127.0.0.1`, ou em HTTPS. Outro nome em `http` não é contexto seguro, e o navegador recusa o cookie (W8). |

## Regras de interface

| Código | Regra |
|---|---|
| UI-01 | Valores financeiros e percentuais vêm prontos da API e são só formatados (D-07). Só geometria, nunca texto: a largura dos segmentos da barra de composição e a interpolação do número que sobe (os quadros intermediários são `aria-hidden`, e o último mostra o valor da API). De 15/12/2026, pela decisão 9 da spec da W5, também geometria: a altura das barras mensais (o valor sobre o maior absoluto da lista) e a posição dos pontos da projeção do Detalhe (dias civis entre datas e o valor entre o menor e o maior). De 26/12/2026 (W9), com "Esconder valores" ligado, a geometria que nasce de dinheiro vai ao DOM com uma casa decimal. |
| UI-02 | Datas `DateOnly` ficam string e são exibidas como `dd/mm/aaaa`, sem conversão de fuso (D-07). |
| UI-03 | Enums aparecem na linguagem do glossário: `Cdb` "CDB", `Lci` "LCI", `Lca` "LCA", `TreasuryBond` "Tesouro"; `PreFixed` "taxa fixa", `Cdi` "uma porcentagem do CDI", `Ipca` "inflação mais uma taxa". |
| UI-04 | Toda leitura tem estado de carregamento, de vazio e de erro (`DESIGN.md`, seção 8). O erro diz o que aconteceu e permite tentar de novo. |
| UI-05 | Sem cotação para a data pedida, a API responde 400 com a primeira data sem cotação. A tela mostra a mensagem e sugere outra data: além de "Tentar de novo", o aviso de erro de leitura (status 400) oferece "Escolher outra data", que leva o foco ao campo de data (o "Ver os valores mais recentes" continua no seletor, quando a URL tem data). O cartão "No vencimento" não segue esta regra: ele não tem campo de data, então não mostra a mensagem da API nem sugere outra data (CA-14, W7). |
| UI-06 | Ações que apagam dados pedem confirmação. |
| UI-07 | Depois de criar ou editar, a tela confirma a ação e os dados afetados são recarregados (D-04). |
| UI-08 | A data de referência escolhida vale para Início, Investimentos e Detalhe e fica na URL (D-09). |
| UI-09 | Campo nulo da API não vira texto inventado. "Cai para", "deixa de ser cobrado" e "cerca de" só aparecem quando o campo correspondente vem preenchido ou verdadeiro. |
| UI-10 | Valor de dinheiro digitado aceita "1.234,56" e "1234,56" e vai à API como string decimal com ponto, sem passar por `number`. |
| UI-11 | Escritas (decisões do Matheus de 08/12/2026, F14 da API). Enquanto a requisição está em andamento, o botão de envio fica bloqueado e um segundo envio não sai. Nenhum erro apaga o que foi digitado. 409 (duas escritas disputando o mesmo investimento, em `POST /api/positions`, `PUT` e `DELETE /api/assets/{id}`): mensagem pedindo para tentar de novo. 429 (limite de escritas, com `Retry-After`): mensagem pedindo para aguardar alguns instantes, sem contagem. 400: a mensagem da API aparece em cada campo de `fields`, com o foco no primeiro; se `fields` vier vazio ou trouxer um campo que a tela não mostra, vai para o aviso do topo (F16 da API, 22/12/2026, W7). No cadastro com o primeiro depósito, o depósito recusado com 400 sem campo mostra só o motivo e leva ao investimento salvo, sem oferecer o registro de novo (L-08, decisão do Matheus de 23/12/2026). Na edição, o erro da RN-06 vai só para a data que a pessoa mudou, ou para as duas se mudou as duas; se não mudou nenhuma, vai para o topo. Toda tentativa de envio começa sem o aviso do topo da anterior. Sem resposta numa escrita: mensagem da própria operação, que não diz que os dados estão salvos. |
| UI-12 | O token de acesso só existe na memória da aba e só vai às rotas da API que o pedem (D-18, W8). |
| UI-13 | A tela de entrada só aparece quando se sabe que a pessoa está fora. Enquanto se confere, aparece um esqueleto neutro; se não der para saber, um aviso com "Tentar de novo" (W8). |
| UI-14 | O endereço de volta aceita só um caminho conhecido do app, na mesma origem. Qualquer outro vira a Início (D-18, W8). |
| UI-15 | Só a resposta 401 da renovação encerra a sessão. Queda de rede, 409, 429, 5xx e o 503 da API não mostram a pessoa como fora. Se outra aba entrou com outra conta, ou se a página voltou do histórico, o conteúdo fica escondido até a sessão ser conferida (W8). |
| UI-16 | Sair, trocar de conta ou perder a sessão tira da tela e da memória, em todas as abas, tudo o que é da conta anterior. A única exceção é o formulário interrompido: só o que a pessoa digitou, na memória da aba, devolvido à mesma conta e descartado em 30 minutos, na saída, ao recarregar ou se entrar outra conta (decisão 3 da spec, W8). |
| UI-17 | Os campos de conta têm os atributos padrão que um gerenciador de senhas procura, aceitam colar e não cortam o que foi digitado. A senha pode ser mostrada a pedido (W8). |
| UI-18 | Erro de login não diz se o e-mail existe: aparece no topo, com a mensagem do serviço, sem marcar campo. No cadastro, o serviço diz que o e-mail já tem conta, risco aceito por ele (W8). |
| UI-19 | Todo valor em reais da carteira passa por `rf-money`, `rf-amount` ou `rf-composition-bar`. Com "Esconder valores" ligado, ele não existe no DOM, e o leitor de tela ouve "valor escondido" (W9). |
| UI-20 | Em `localStorage`, `sessionStorage` e `IndexedDB`, o app só grava a preferência "Esconder valores": uma chave com valor fixo, sem dado da conta nem da carteira (W9). |
| UI-21 | Depois de a API confirmar uma escrita, nada mais é erro de escrita, e a tela não a envia de novo. Se a tela seguinte não abre, o app carrega o endereço dela por inteiro, uma vez. Sem resposta do servidor, ou se ela também não abrir no documento novo, aparece "Gravou, mas a tela seguinte não abriu" (`DESIGN.md`, seção 8), só para a conta que gravou. A entrada do formulário no histórico passa a ser a do destino: nem F5 nem "Voltar" o reabrem. Quem já saiu da tela durante o envio continua onde está (27/12/2026). |

## Contrato consumido

Snapshot em `openapi/renda-fixa-api.json` (D-05), no contrato da F17 desde 23/12/2026. Pontos que importam ao front:

- Envelope `ApiResponse<T>`: `statusCode`, `success`, `message`, `data`, `fields` (D-06).
- Enums serializados como texto (`JsonStringEnumConverter`).
- `DateOnly` no formato `yyyy-MM-dd`.
- Decimais chegam como número JSON, e o zero pode vir como `0` ou `0.00`. O front só formata (UI-01).
- F12: `GET /api/indexes/{indexType}/accumulated` (RN-13, com `effectiveTo`), `GET /api/assets/{id}/projection`
  (RN-14) e `isProjected` (RN-12).
- F13: `netYield` e `totalNetYield` (RN-15), `nextTaxRate` e `nextTaxRateDate` (RN-16), `iofFreeDate` (RN-17) e
  `byAsset` no consolidado (RN-18). `nextTaxRate` nulo tem quatro motivos (isento, já em 15%, faixa depois do
  vencimento, título vencido), e a tela não tenta dizer qual (UI-09).
- W3, como a API entrega na prática:
  - `isEstimated` existe só por posição, em `positions`. O consolidado tem `isProjected` na raiz. A projeção por título
    não tem nenhum dos dois na raiz: a tela detecta pelos itens (comentário do DTO).
  - `positions` vazio com data escolhida não é primeira visita (CA-02): a carteira estava vazia naquela data (RN-14).
- F14 (merge `f79aaa5`, 08/12/2026), consumida na W4:
  - 409 em `POST /api/positions`, `PUT /api/assets/{id}` e `DELETE /api/assets/{id}` quando duas escritas disputam o
    mesmo título (RN-06 sob concorrência). Repetir resolve.
  - 429 em toda escrita acima do limite por IP (padrão 30 por minuto, `RateLimiting:WritesPerMinute`), com
    `Retry-After`. O ponta a ponta do front sobe a API com 1000 (`e2e/compose.yml`).
  - RN-19: teto da taxa por indexador (`PreFixed` e `Ipca` até 100, `Cdi` até 500), 400 no cadastro e na edição.
  - Tratamento na tela: UI-11.
- F15 (PR #24, de 15/12/2026), consumida na W5: `GET /api/indexes/{indexType}/monthly?from=&to=` (RN-20), com `months`
  (a variação de cada mês). Os dois indicadores pedem o `/monthly` e o `/accumulated` do mesmo período, e o período sem
  cotações mostra o estado vazio (CA-23).
- F16 (PR #25, imagem `d29710b`, de 22/12/2026), consumida na W7 (RN-21):
  - Mensagens de 4xx reescritas para a pessoa, em português, sem id, nome de campo nem data ISO.
  - `fields` no envelope: os nomes dos campos do pedido que causaram o erro, como no JSON; vazio no sucesso e no erro sem
    campo. O 404 do `POST /api/positions` também traz `assetId`, mas o front só usa `fields` no 400.
  - `Sgs:BaseUrl`: o endereço do SGS. Só as stacks de teste o mudam (L-06, D-13).
- F17 (PR #28, imagem `36a1f78`, de 23/12/2026):
  - 429 em toda leitura acima do limite por IP (padrão 1200 por minuto e 8 ao mesmo tempo, com fila de 128), com texto
    próprio e `Retry-After`. As telas mostram a mensagem da API ou o texto próprio do cartão; o do gráfico do Detalhe diz para
    esperar um minuto.
  - RN-22: a carteira aceita até 1000 depósitos. O que passaria do teto recebe 400 sem campo (L-08).
  - `AllowedHosts`: a API só responde a `localhost`, `127.0.0.1`, `[::1]` e `api`, o nome usado pelo Nginx (D-15).
- F18 (imagem `6236c39`, de 24/12/2026), consumida na W8:
  - As dez operações de `/api/assets`, `/api/positions` e `/api/portfolio` pedem `Authorization: Bearer`. Cotações e `/health`
    continuam públicos.
  - 401 sem token ou com token recusado; 503 com `Retry-After` quando a API não consegue ler as chaves do login. Nos dois casos
    nada foi gravado. Tratamento em UI-15 e D-18.
  - Investimento de outra conta responde o mesmo 404 de um que não existe. O teto de 1000 depósitos (RN-22) é por conta.
  - A migração recusa um banco com investimentos ou depósitos (README, "Atualizar de uma versão sem login").
- renda-fixa-auth (imagem `3764ab4`), consumido na W8, com o snapshot em `openapi/renda-fixa-auth.json`:
  - `POST /api/auth/register`, `login`, `refresh` e `logout`, no mesmo envelope. As três primeiras devolvem `accessToken`,
    `expiresAt` e `user` (`id`, `email`), e o cookie de renovação, que o script não lê.
  - A renovação troca o cookie a cada uso. O antigo recebe 409 por até 10 s; depois disso, 401 e a sessão é revogada.
  - Limites por IP e por minuto: 10 entradas, 5 cadastros (o recusado também conta) e 120 pedidos no total. Cinco senhas erradas
    bloqueiam a conta por 5 minutos.
- Os decimais das requisições (`rate`, `investedAmount`) vão como string JSON (UI-10). A API aceita: usa os padrões Web
  do ASP.NET Core, que leem número de string (conferido em 08/12/2026). O `schema.ts` os tipa como `number`; o tipo do
  corpo na feature troca só esses campos.
- `GET /health` responde texto `Healthy`, fora do envelope.

## Lacunas da API

Mudanças na API seguem o fluxo da própria API (spec, testes, PR), nunca a partir deste repositório (D-01).

| # | Lacuna | Decisão |
|---|---|---|
| L-01 | O resumo da carteira não trazia os valores por posição | **Resolvida na API** (PR #18) |
| L-02 | Posição (`GET /api/positions`) não traz dados do título | **Aceita.** Na lista de depósitos, o front cruza `/api/positions` com `/api/assets` |
| L-03 | Projeção e resumo não diziam a data usada quando ela é omitida | **Resolvida na API** (PR #18) |
| L-04 | O Swagger só existe em `Development` | **Aceita** (D-05): o snapshot sai da imagem do SHA dos Composes, num contêiner avulso em `Development` (desde a W7; antes, da API do Compose) |
| L-05 | As barras mensais do CDI precisam da variação de cada mês, e somar ou compor as taxas diárias no front seria cálculo (D-07) | **Resolvida na API** (F15, PR #24, `GET /api/indexes/{indexType}/monthly`, RN-20; decisão de 15/12/2026). A tela usa o `/monthly`; nenhuma composição de taxa no front. Antes da F15, cada barra usava uma chamada ao acumulado do mês |
| L-06 | A API busca as cotações no SGS do Banco Central por um endereço fixo no código (`SgsIndexRateProvider`). O ponta a ponta do front depende do site real para ter dados | **Aceita na W3** (decisão de 30/11/2026): o teste espera a importação por até 3 minutos e falha dizendo o motivo. Plano B, se o CI ficar instável: a API passa a ler a URL do SGS da configuração (fluxo da API) e o ponta a ponta sobe um servidor falso com respostas gravadas. A primeira release da `main` (22/12/2026) falhou porque a importação não veio, e por um tempo os scripts reiniciaram a API até ela vir. **Resolvida na W7 (22/12/2026):** a F16 da API lê o endereço de `Sgs:BaseUrl`, e o `e2e:api`, o smoke e o job semanal importam de um servidor falso do SGS (`e2e/sgs`, `e2e/compose.sgs.yml`), com o Banco Central bloqueado. O reinício saiu. Quem usa o app continua com o Banco Central real |
| L-07 | O 400 de cotação ausente traz, na `message`, o id da posição e a chave de configuração da API. Exemplo real: "Posição d281717c-e602-4bc8-a5c0-236080a8a156 (título 'QA-F12A CDI110 alterado'): Cotação de CDI ausente para 2026-11-27. A importação de cotações pode estar desligada (IndexRatesImport:Enabled) ou ainda não ter rodado." É texto técnico para uma pessoa leiga | **Aceita na W3** (aberta em 01/12/2026; decisão do Matheus em 01/12/2026, rodada 3). O texto técnico da API (ID da posição, a chave `IndexRatesImport:Enabled` e a data em ISO) aparece como está na tela. O front mostra a `message` como a D-06 manda e, pela UI-05, oferece "Escolher outra data", botão que fica como está. Quem corrige é a API, pelo fluxo dela (D-01): uma mensagem sem GUID nem chave de configuração (por exemplo, "Ainda não temos a cotação do CDI para 27/11/2026. Escolha outra data."). Nada a fazer no front **Ampliada em 03/12/2026 (QA exploratório da W3, R-03; decisão do Matheus):** o mesmo vale para as outras mensagens de 400 que o front mostra como estão (D-06): (a) as de identificador em inglês, como "O valor do campo 'referenceDate' é inválido." (data de formato certo e dia que não existe, caso que o front agora filtra antes, ver `parseReferenceDate`) e "O valor do campo 'id' é inválido." (id que não é GUID, que o front agora trata como "não encontrado" sem chamar a API); (b) as que citam o id da posição e datas ISO; (c) a de data fora do calendário, "Data 2051-06-01 fora do período coberto pelo calendário (2020-01-01 a 2050-12-31).", que cita a data de vencimento de **outro** investimento da carteira (no consolidado, uma data pedida como `2099-12-31` faz a API reclamar do vencimento de um investimento, não da data pedida). Quem corrige é a API (D-01): mensagens em português, sem identificador de campo, sem GUID e dizendo a data pedida. Nada a fazer no front além do que já filtra. **Ampliada em 08/12/2026 (spec da W4; confirmada pelo Matheus em 08/12/2026, na aprovação da spec; correção na API registrada nas pendências herdadas da W4 do `ROADMAP.md`):** as mensagens de 400 das escritas também citam o campo em inglês ("Rate deve ser no máximo 500 para títulos indexados a Cdi.", "MaturityDate deve ser posterior a IssueDate.", "ApplicationDate deve estar entre a emissão e o vencimento do título.", "Não é possível alterar IssueDate ou MaturityDate de um título com aportes.") ou usam os termos do mercado ("Título possui aportes e não pode ser removido."). O front as mostra como estão, no campo quando dá para saber qual (UI-11), e valida antes o que a D-08 permite (taxa positiva, vencimento depois da emissão, depósito dentro da vigência). **Resolvida na API e adotada na W7 (22/12/2026):** a F16 (RN-21) reescreve as mensagens para a pessoa e acrescenta `fields` ao envelope, de onde o front tira o campo do erro (UI-11). Resto aceito: sem o calendário de feriados ou antes da primeira importação, a mensagem termina em "Tente de novo mais tarde.", ao lado de botões que não combinam com ela |
| L-08 | O envelope não tem um código de erro. A carteira cheia (RN-22) chega como 400 com `fields` vazio, igual a um corpo ilegível, e só o texto da `message` diz qual é o caso, o que o front não pode usar (D-06) | **Aberta** (23/12/2026). Saída no front, decisão do Matheus: no cadastro com o primeiro depósito, todo 400 sem campo mostra só o motivo e leva ao investimento salvo, porque nada do que a pessoa digitou resolve. Na API, pelo fluxo dela: um código estável no envelope |
| L-09 | O auth não tem recuperação de senha. Quem esquece perde a carteira | **Aceita** (W8, fora do escopo da fase): as duas telas avisam, e o README também |
| L-10 | Não há como saber, sem tentar, se o cadastro está aberto nem se a conta de demonstração existe | **Aceita** (W8): o 403 do cadastro aparece como aviso, e a conta de demonstração fica só no README (decisão 2 da spec) |

Observações da API que o front trata:

- Se uma única posição não puder ser calculada (data depois da última cotação de CDI ou fora do calendário), o
  consolidado inteiro responde 400. A tela mostra a mensagem e sugere outra data (UI-05).
- O OpenAPI marca todos os campos como opcionais. O desembrulho do envelope (D-06) confere os campos obrigatórios em vez
  de espalhar `!` pelo código.
