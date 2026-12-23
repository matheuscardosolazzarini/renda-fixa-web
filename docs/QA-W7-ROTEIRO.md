# Roteiro de QA exploratório — W7 Adoção da F16 da API

Status: **escrito em 22/12/2026, ainda não executado.** Segue com o recomendado da seção 6, sem espera (spec da W7, aprovada
pelo Matheus em 22/12/2026).

Fontes: `SPEC-W7-EXECUCAO.md` (decisões 1 e 4, P3 e P4), `QA-W7.md` (QA-W7-01 a 03, já corrigidos, todos nos testes),
`ESPECIFICACAO.md` (UI-05, UI-11, CA-05, CA-09, CA-14, CA-20), `DESIGN.md` (seção 8), `ROADMAP.md` (pendências aceitas) e, para
os textos esperados, a RN-21 da `ESPECIFICACAO.md` da API em `d29710b`. Formato do `QA-W5-ROTEIRO.md`.

## 1. Objetivo e limites

O que a W7 mudou para quem usa: o erro 400 da API vai para os campos de `fields` (antes, pelo começo da mensagem), as
mensagens são outras (RN-21) e o cartão "No vencimento" tem dois textos próprios. O roteiro procura **erro no campo errado**,
**erro que some** (nem campo nem topo), **erro velho que fica depois de corrigido**, **mensagem que pede o que a tela não
oferece**, **texto do cartão que afirma o que não é verdade** e perda do que foi digitado.

Caixa-preta: `src/` só depois de um bug reproduzido. Quem executa não corrige.

**Pendências aceitas (anotar `OBSERVADO`, não é bug):**

- Dica "Entre <emissão> e <vencimento>" que contradiz a recusa de datas antes de 2020 no depósito (ROADMAP, W7).
- Enter no próprio campo recusado pode não ser ouvido pelo leitor de tela (ROADMAP, W7).
- "Escolha outra data." ao lado do botão "Escolher outra data", e "Tente de novo mais tarde." sem calendário ou importação
  (revisão da spec, L-07).
- Frase do front e frase da API diferentes para a mesma data fora da vigência (R-04, fechado no que importa).
- Valores a partir de 2^53 perdem dígitos (QA-W4-05); sem aviso ao sair de formulário preenchido (R-02); sem idempotência
  (R-03); filtro perdido no Voltar e F5 (R-07); formulário de datas aberto depois de "Ver o período".
- Nome com 61 emojis recusado com "até 120 caracteres" (RB3 da F16); mensagens de vigência e calendário que se contradizem
  em investimento anterior a 2020 (RA5).
- Linha `400 (Bad Request)` no console quando a API responde 400. Qualquer outro erro ou aviso é achado.

**Fora do alcance:** 409 real (exige corrida entre escritas; textos cobertos desde a W4); 500 real; leitor de tela (não há
NVDA; vale a árvore de acessibilidade); Firefox e Edge (jornadas no `e2e:api`); servidor falso do SGS e scripts (não mudam o
que a pessoa usa; T-323 a T-327); gráficos e Apresentação além da regressão (a W7 não mudou).

## 2. Preparação

### 2.1 Ambiente e proteções

| Id | O quê | Uso |
| --- | --- | --- |
| **S** | stack `rende-w7`, app em `http://127.0.0.1:18091` (imagem `rende-web:w7`, API `d29710b`, Banco Central real) | tudo |
| **I** | `page.route` sobre S, só atraso, queda ou resposta que a API real não produz | marcado "I" |
| **T** | `page.route` que **altera o corpo** do pedido e deixa a API real responder | marcado "T" |

- Só a 18091 recebe pedidos. **Nunca** a stack `rende` (8090), a `renda-fixa-api` (8080) nem o `freellmapi`. Instalar em todo
  contexto uma guarda que aborta outra origem. Em handler de página, terminar com `route.fallback()`.
- Docker: só `docker compose -p rende-w7`, com o `-p` sempre explícito.
- **Limite de 30 escritas por minuto** (400 também conta, a conferir no R30). Espaçar a semeadura e os reenvios; um 429 fora
  do R30 é esperar um minuto, não é achado.
- A stack já tinha, em 22/12/2026, "CDB vence em 2030" e "CDB vence em 2052". Não alterar nem excluir: criar os próprios.
  O de 2052 faz o consolidado responder 400 em datas depois de 2050, o que é esperado.
- Capturas e scripts no `scratchpad`.

### 2.2 Linha de base

Antes do R01: `git status --short` e commit; `GET /health`; `GET /api/Indexes/Cdi/monthly` e `Ipca/monthly` com meses
recentes; data de hoje anotada ("HOJE"); `docker image inspect rende-web:w7` criada **depois** da última mudança em `src/`
(senão, dúvida D1).

### 2.3 Dados (prefixo `QA-W7`, emissor "QA-W7 Banco")

Semear por `POST` na 18091. CDB 100% do CDI e um depósito de 1.000,00 em 10/03/2025, salvo onde a tabela diz outra coisa.

| Id | Nome | O que muda | Para |
| --- | --- | --- | --- |
| A | QA-W7 Base | 02/01/2025 a 02/01/2035 | edição, depósito, exclusão |
| B | QA-W7 Sem depósito | igual, sem depósito (criar um por uso: B1 a B4) | duas abas |
| C | QA-W7 Vence 2050 | vencimento 31/12/2050 | cartão |
| D | QA-W7 Vence 2051 | vencimento 01/01/2051 | cartão |
| E | QA-W7 Vencido | 02/01/2024 a 01/06/2026, depósito em 01/02/2024 | cartão |
| F | QA-W7 Tesouro 2055 | Tesouro, IPCA 6, até 15/05/2055 | cartão |
| G | QA-W7 Tesouro 2040 | Tesouro, IPCA 6, até 15/05/2040 | cartão |
| H | QA-W7 Sem depósito 2052 | vence 02/01/2052, sem depósito | cartão |
| J | QA-W7 Antigo | 02/01/2018 a 02/01/2019, sem depósito | cartão |
| K | nome de 120 caracteres sem espaço, começando por `QA-W7<img src=x>` | vence 02/01/2052 | mensagens longas |

## 3. Cenários

Em todo erro de campo, observar: borda, `aria-invalid="true"`, mensagem ligada ao campo (`aria-describedby`), foco no
primeiro da ordem da tela, **sem** aviso no topo, tudo o que foi digitado preservado, botão liberado.

### Prioridade 1 — erros da API nos campos

| Id | Passos | Observar | Esperado (fonte) |
| --- | --- | --- | --- |
| R01 | Cadastro: Cdi 500,01; taxa fixa 101; inflação 101; depois 500, 100 e 100 | campo da taxa | "A taxa pode ser no máximo 500% do CDI." / "100% ao ano." / "100% ao ano acima da inflação (IPCA)."; os limites exatos salvam (CA-09, UI-11) |
| R02 | Cadastro: trocar o indexador com o erro do R01 na tela | erro e rótulo da taxa | nenhum erro com o limite do indexador antigo preso no campo depois de editar ou reenviar (UI-11) |
| R03 | Cadastro: taxa com 7 casas; depois 30 dígitos | campo | "A taxa pode ter no máximo 6 casas decimais." e "Confira a taxa: o valor enviado não é válido.", ou validação local antes do envio (D-08, CA-09) |
| R04 | Nome com `U+202E`; com tabulação colada; só `U+200B`; 121 caracteres. Repetir no emissor | campo certo | "O nome tem um caractere que não pode ser usado. Digite de novo." (e a do banco ou emissor); "Informe um nome com até 120 caracteres." ou bloqueio local (CA-09) |
| R05 | Nome e emissor ruins e taxa 600 juntos; corrigir um por vez, reenviando | ordem e limpeza | cada envio marca só o que a API apontou, o foco vai nele, o erro anterior some; no fim salva **um** investimento (UI-11) |
| R06 | O mesmo erro 5 vezes seguidas, alternando Enter num outro campo, Enter no campo recusado e botão; duplo Enter com resposta atrasada (I) | pedidos, foco | um `POST` por envio, sem duplicata; a mensagem continua uma só; botão em `loading` durante o envio (UI-11, DESIGN §8) |
| R07 | Datas: vencimento igual à emissão; anterior; ano com 6 dígitos em uma e nas duas; emissão 01/01/1900 | onde aparece | os dois primeiros são locais, sem chamada (CA-08); ano absurdo: validação local ou "Confira a data de ...: o valor enviado não é válido." no campo |
| R08 | T: trocar `assetType` e depois `indexType` por lixo; `issueDate` e `maturityDate` iguais | grupos de opção | a mensagem da API no grupo certo, com `aria-invalid` e foco; no vencimento, "O vencimento precisa ser depois da emissão." (UI-11) |
| R09 | I: 400 com `fields` vazio; com campo que a tela não mostra; `fields` ausente | topo | aviso no topo com `role="alert"` e foco, nenhum campo marcado (UI-11, DESIGN §8). Depois corrigir e reenviar: o aviso some |
| R10 | Edição de A: taxa 600, nome com `U+202E` | campos, F5 | mensagens da RN-21 nos campos; F5 traz o salvo, nada mudou (CA-09) |
| R11 | Edição de A (com depósito): mudar só o vencimento; só a emissão; as duas | quais campos | só o que mudou é marcado, os dois quando mudou os dois, com "Este investimento tem depósitos, então a emissão e o vencimento não podem mudar." (UI-11, decisão 4) |
| R12 | No R11 com as duas marcadas: editar o vencimento; repetir editando a emissão. Depois voltar as datas e salvar | limpeza | editar a emissão limpa as duas; editar o vencimento não limpa a emissão (spec, P3); com as datas de volta, salva "Alterações salvas." |
| R13 | Duas abas, B1: aba 1 abre a edição; aba 2 muda as duas datas e registra depósito; aba 1 muda só o nome e salva | topo | a mensagem da RN-06 no aviso do topo, nenhum campo marcado (decisão 4); nada gravado; F5 e salvar de novo funciona |
| R14 | Edição de A: mudar o vencimento, desfazer digitando o original, salvar | resultado | salva sem erro (RN-06 só quando a data muda) |
| R15 | Depósito em A: antes da emissão e depois do vencimento | campo da data | a regra local, sem chamada, com a data e o que fazer (CA-20, D-08) |
| R16 | Duas abas, B2: aba 1 abre `/depositos/novo` com B2; aba 2 encurta as datas; aba 1 envia data que valia antes | campo e dica | "A data do depósito precisa estar entre a emissão (...) e o vencimento (...) do investimento." no campo da data (CA-20). Dica antiga: `OBSERVADO` |
| R17 | Depósito: valor `10000000000000000,00`, depois 30 dígitos; data 01/01/2019 em investimento emitido em 2018; data 02/01/2051 em investimento que vence em 2055 | campo de cada um | "O valor do depósito precisa ser menor que R$ 10.000.000.000.000.000." (ou validação local); "A data do depósito precisa estar entre 01/01/2020 e 31/12/2050." no campo da data. **Não** enviar valor grande que a API aceite |
| R18 | Depósito: com erro na data, trocar o investimento; T: `investedAmount` negativo e `applicationDate` inválida juntos | limpeza, dois campos | trocar o investimento limpa o erro; com dois campos, ambos marcados com a mensagem e foco no primeiro (UI-11, T-332) |
| R19 | Duas abas, B3: excluir na aba 2; na aba 1 salvar a edição, excluir, e registrar depósito nele | texto | "Este investimento não existe mais. Ele pode ter sido excluído em outra aba." (na edição, com "Ver Meus investimentos"); nunca mensagem em campo (DESIGN §8) |

### Prioridade 1 — cartão "No vencimento"

| Id | Passos | Observar | Esperado (fonte) |
| --- | --- | --- | --- |
| R20 | Detalhe de C e de D | cartão, gráfico | C: valor da API com "cerca de" e gráfico. D: "Este investimento vence depois do período que conseguimos calcular.", tom de informação, sem `role="alert"`, sem botão, sem gráfico; o valor de hoje fica (CA-14, decisão 1) |
| R21 | Detalhe de F, G, H, J e E | cartão | F como D. G: valor, asterisco e nota. H e J (sem depósito): nada que mande escolher data; J **nunca** diz "vence depois". E: valor no vencimento, sem "Tentar de novo" (CA-14, CA-17) |
| R22 | D e G: trocar a data várias vezes; `?data=2051-01-02` em D e em G; "Ver os valores mais recentes"; F5; Voltar; ir de D para C pela lista | cartão e conteúdo | o cartão não herda o texto do investimento anterior nem pisca "falhou"; com data fora do período, a mensagem da API no lugar do conteúdo, com "Tentar de novo" e "Escolher outra data" (CA-05, UI-05) |
| R23 | I: derrubar só a leitura do vencimento de G (queda, 500, 404, 400 sem `fields`, 400 com outro campo); "Tentar de novo" 5 vezes por Enter; depois liberar | texto, foco, pedidos | "Não conseguimos calcular o valor no vencimento." com `role="alert"`, "Tentar de novo" e foco no título; nunca a mensagem da API; repete só o vencimento; ao liberar, o valor aparece (CA-14, T-333) |

### Prioridade 2 — falha parcial, exclusão e leituras

| Id | Passos | Observar | Esperado (fonte) |
| --- | --- | --- | --- |
| R24 | Cadastro emitido em 2018, depósito em 02/01/2019 (400 real); depois "Registrar o depósito" e reenviar; F5 e Voltar | título, aviso, URL | "Investimento salvo"; "O investimento foi salvo, mas o depósito não. A data do depósito precisa estar entre 01/01/2020 e 31/12/2050. Registre o depósito de novo."; depósito pré-preenchido, mesmo erro no campo; um investimento só (DESIGN §8, CA-07) |
| R25 | I: falha parcial com 409, 429, 500, 404 e sem resposta no depósito | textos | os do DESIGN §8, sem "O que você digitou continua aqui"; sem resposta, ação principal "Ver o investimento" |
| R26 | Excluir A pelo teclado, confirmar, repetir; Esc; excluir B4 | mensagem, foco | A: "Este investimento tem depósitos e não pode ser excluído." abaixo do botão, continua na lista (CA-11); B4: "O investimento <nome> foi excluído." |
| R27 | `/inicio?data=2051-01-02` e `/investimentos?data=2051-01-02`; "Tentar de novo"; "Escolher outra data"; escolher hoje | mensagem, foco | "Não foi possível calcular o investimento "<nome>". Só calculamos datas entre 01/01/2020 e 31/12/2050. Escolha outra data.", sem GUID nem ISO; foco no campo de data; recupera (CA-05, UI-05). Com o nome de K como o citado, em 390 px: quebra, sem rolagem horizontal, `<img>` como texto |
| R28 | `/inicio?data=2019-06-01`; `/investimentos/A?data=2024-01-02` | estado | vazio com data (CA-02), não erro nem "primeira visita" |
| R29 | CDI e inflação: `?de=2019-06-01&ate=2019-12-31`; 2050 a 2051; `de` igual a `ate`; mais de 120 meses; datas futuras; um período só com um indicador | cada cartão | mensagem da RN-21 em português, meses por extenso ou `dd/mm/aaaa`, com "Escolher outras datas" e "Ver os últimos 12 meses", ou o estado vazio (CA-23, DESIGN §8). Ambas as saídas funcionam |

### Prioridade 3 — limite, transversais e regressão

| Id | Passos | Observar | Esperado (fonte) |
| --- | --- | --- | --- |
| R30 | **Por último nas escritas.** Passar de 30 envios em um minuto pelo cadastro (taxa 600), pela exclusão e no depósito de um cadastro (29 escritas antes do envio, para o depósito ser a 31ª) | textos, digitado | os 429 do DESIGN §8 (topo, sem contagem; falha parcial: "Muitas alterações em pouco tempo. Aguarde alguns instantes."); depois de um minuto, reenvio funciona (UI-11) |
| R31 | Formulários e Detalhe já abertos; `docker compose -p rende-w7 stop api`: salvar edição, excluir, registrar, abrir um Detalhe; `start api` e repetir | textos | o de cada operação, sem dizer que está salvo (DESIGN §8, UI-11); recupera sem F5 pelo "Tentar de novo" |
| R32 | R01, R11, R15 e R24 só pelo teclado | ordem de Tab, anel de foco | tudo alcançável, foco visível, nunca no `<body>` (CA-24) |
| R33 | 390 px (e 360) e depois fonte em 200%: erros de campo, aviso do topo, falha parcial, cartão nos dois textos, R29 | quebra de linha | sem rolagem horizontal nem corte, botões alcançáveis (RNF-03, RNF-04) |
| R34 | F5 e Voltar com erro na tela (cadastro, edição, depósito, falha parcial) | o que volta | formulário limpo ou com o salvo, sem erro fantasma nem envio repetido |
| R35 | J-01, J-02 e J-03 curtas, à mão, com o Banco Central real; comparar Início, Detalhe de A e CDI com o `GET` da API | números, console | jornadas completas, valores iguais aos da API, "cerca de" onde a API marca (CA-01, CA-14, CA-21) |

## 4. Relatório

Acrescentar em `docs/QA-W7.md` uma seção de execução (ambiente, uma linha por cenário com `OK`, `BUG`, `RISCO`, `OBSERVADO` ou
`NÃO EXECUTADO`, dados criados e veredito), sem apagar os bugs já registrados. Cada bug novo a partir de **QA-W7-08**: passos,
esperado com fonte, obtido e o nome do teste que provaria a correção.

## 5. Severidade

**Alta:** erro que some (nem campo nem topo), gravação indevida ou duplicada, perda do digitado, tela presa. **Média:** campo
errado, erro que não limpa, texto falso ou que pede o que a tela não tem, foco perdido, layout cortado. **Baixa:** texto
redundante ou desalinhamento sem perda de informação.

## 6. Dúvidas, com a recomendação (segue com ela)

| Id | Dúvida | Recomendação |
| --- | --- | --- |
| D1 | A imagem `rende-web:w7` pode ser anterior às mudanças que ainda estão sendo feitas em `src/` | Reconstruir antes de executar (`docker build -t rende-web:w7 .` e `up -d web` com `-p rende-w7`, `RENDE_WEB_IMAGE` e `RENDE_WEB_PORT=18091`), sem tocar no banco |
| D2 | Pode parar a API da stack no R31? | Sim, só `stop api` e `start api` com `-p rende-w7`, sem outro agente usando a stack |
| D3 | Alterar o corpo do pedido (T) para campos que a tela não deixa errar | Sim: a resposta é da API real e a gravação é recusada. Bug só se o que a pessoa vê estiver errado |
| D4 | O 429 real (nunca testado, R-08 da W4) vale o tempo? | Sim, no fim das escritas (R30) |
| D5 | Onde registrar, já que `QA-W7.md` tem os bugs da fase | Acrescentar nele (seção 4). Quem corrige é o `implementador`, não o QA |
| D6 | Derrubar a stack no fim? | Não: deixar até a reverificação das correções; quem fecha a fase usa `down -v` só em `-p rende-w7` |
