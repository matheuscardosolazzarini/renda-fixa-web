# QA — W7 Adoção da F16 da API

O roteiro está em `docs/QA-W7-ROTEIRO.md`. Os bugs achados na fase, na implementação ou no QA, são corrigidos sem parar
(decisão do Matheus em 22/12/2026) e registrados aqui: o que era, a causa, a correção e o teste que cobre.

## Bugs corrigidos na fase

### QA-W7-01 — testes com a fonte em 200% falham ao fechar o navegador

- **Onde:** só nos testes (`e2e/support/fonte-do-navegador.ts`). O app não tinha defeito.
- **O que era:** duas rodadas do `e2e:api` falharam depois de a tela já ter sido conferida, com "Tearing down "bigFontPage"
  exceeded the test timeout of 30000ms" (T-308) e, já com um prazo próprio de 60 s, "Fixture "bigFontPage" timeout of
  60000ms exceeded during teardown" (QA-W3-04). Outras rodadas, com o mesmo código, passaram.
- **Causa:** cada teste com a fonte em 200% abre e fecha um Chromium inteiro só dele, e o Chromium às vezes demora a sair. No
  rastro, o único passo sem fim é "Close context", ainda aberto 58 s depois. Reproduzido fora da suíte: com um navegador por
  vez, fechar leva até 2,5 s; com quatro ao mesmo tempo e cerca de 1 GB de memória livre, de 1 a 34 s. Desligar a placa de
  vídeo ou o rastro não muda. Por que o Chromium demora a sair, não descobri.
- **Correção:** o fixture tem um prazo próprio de 120 s para abrir e fechar o navegador. O prazo do teste continua em 30 s, e
  nenhuma conferência mudou. Se o Chromium nunca sair, o teste ainda falha.
- **Prova:** com o prazo do teste em 300 ms, a versão antiga falha ao abrir o navegador e a nova passa.

### QA-W7-02 — jornadas falham por tempo com a máquina carregada

- **Onde:** só nos testes (`e2e/jornadas`). O app não tinha defeito.
- **O que era:** a J-03 no Chromium, e a J-02 e a do depósito no Firefox, passaram dos 30 s em quatro rodadas.
- **Causa:** as jornadas são longas e não tinham folga: a J-03 no Chromium leva de 21 a 34 s, e as duas do Firefox, de 15 a
  36 s. Com pouca memória livre, todos os testes dobraram de tempo, inclusive os que a fase não tocou. Em duas dessas
  rodadas o Windows também suspendeu no meio, o que derrubou outros testes.
- **Correção:** `test.slow` (90 s) na J-03, em todos os navegadores, e nas outras duas quando é o Firefox. O prazo global e as
  conferências não mudaram, e continua sem repetição automática.
- **Prova:** `e2e:api` inteiro verde (162 de 162) e, com o prazo novo, as jornadas de novo (16 de 16).

### QA-W7-03 — quatro testes falhariam pelo calendário

- **Onde:** só nos testes. A tela já mostrava o estado certo (CA-23).
- **O que era:** o T-306 "só a inflação sem dados" falharia do dia 28 ao fim de todo mês, já a partir de 28/12/2026. A J-03, de
  01/01/2027 até sair o IPCA de janeiro. A rolagem e o movimento reduzido da W5, de 1 a 4 de janeiro.
- **Causa:** os testes supunham que "Este ano" sempre tem cotação e que o CDI do dia 28 do mês corrente ainda não saiu.
- **Correção:** o T-306 pede até o dia 28 do mês seguinte. Os outros três aceitam o estado vazio e, quando não há cotação,
  conferem a frase dele (decisão 2 da spec).
- **Teste:** T-336, novo, com o relógio do navegador em 15 de janeiro do ano que vem.

### QA-W7-04 — "Tentar de novo" sem retorno no Detalhe e no Editar

- **Onde:** cartão "No vencimento", e o erro da tela inteira do Detalhe e do Editar. Já existia antes da W7. Achado pelo
  `revisor-ux`.
- **O que era:** depois do clique, o aviso e o botão continuavam iguais enquanto a leitura corria. Se ela falhasse de novo,
  nada mudava na tela, e o leitor de tela não tinha o que anunciar.
- **Causa:** o `httpResource` mantém o erro da leitura anterior enquanto relê, e essas telas só olhavam o erro. Início, Meus
  investimentos, Depósitos e CDI e inflação já olhavam antes se havia leitura em andamento.
- **Correção:** enquanto relê, a tela mostra o esqueleto de "carregando", e o alerta nasce de novo se falhar.
  Consequência no Detalhe: se uma das duas leituras falha com a outra a caminho, o erro só aparece quando as duas terminam,
  como em Meus investimentos.
- **Teste:** T-333 "Tentar de novo" ampliado, e testes novos no Detalhe e no Editar.

### QA-W7-05 — o foco chegava ao campo recusado antes do erro

- **Onde:** cadastro, edição e registro de depósito. Já existia antes da W7. Achado pelo `revisor-ux`.
- **O que era:** ao receber o foco, o campo ainda não tinha `aria-invalid` nem a mensagem ligada a ele. O leitor de tela podia
  ler só o rótulo. Não confirmado com leitor de tela real.
- **Causa:** o foco era dado antes de a tela ser atualizada com o erro.
- **Correção:** `focusAfterRender` (`core/layout/focus-after-render.ts`) espera a atualização e não tira o foco de quem já foi
  para outro elemento.
- **Teste:** no momento do foco, o campo já está marcado e descrito, no erro da API e no da validação local.

### QA-W7-06 — o aviso do topo da tentativa anterior ficava na tela

- **Onde:** cadastro, edição e registro de depósito. Já existia antes da W7. Achado pelo `revisor-ux`.
- **O que era:** depois de um erro no aviso do topo, um novo envio que parava na validação do formulário mostrava o erro do
  campo e também o aviso antigo.
- **Causa:** o aviso só era limpo quando o envio passava da validação.
- **Correção:** toda tentativa de envio começa sem o aviso anterior.
- **Teste:** "o envio que para na validação local limpa o aviso do topo da tentativa anterior", nas três telas.

### QA-W7-07 — a J-03 passava com qualquer período vazio

- **Onde:** só nos testes. Veio da correção do QA-W7-03, nesta fase. Achado pelo `revisor-arquitetura`.
- **O que era:** se a API deixasse de devolver os meses de "12 meses", a jornada continuaria verde, conferindo a frase do
  estado vazio.
- **Causa:** o apoio aceitava o vazio em todo período, e só "Este ano" pode ficar vazio pelo calendário.
- **Correção:** `expectPeriod` recusa o vazio, salvo onde o teste diz que ele é possível.
- **Prova:** com uma API falsa que devolve zero meses, o apoio recusa.

## Execução do roteiro

Executado em 23/12/2026, das 00h17 às 00h50 (hora local), no commit `c806b41` mais as mudanças não commitadas da W7.
Stack `rende-w7` (imagem `rende-web:w7` reconstruída, dúvida D1; API `d29710b`; Banco Central real) em
`http://127.0.0.1:18091`, um Chromium pelo Playwright, com guarda que aborta qualquer outra origem. Linha de base:
`/health` 200, CDI até 22/12/2026 e IPCA até novembro de 2026. As dúvidas D1 a D6 seguiram o recomendado.

**Veredito: SEM BUGS BLOQUEANTES.** 34 PASSOU, 1 FALHOU (R19, com QA-W7-08 e QA-W7-09), 0 NÃO EXECUTADO. Os dois bugs
novos são anteriores à W7.

**Depois da execução (23/12/2026):** QA-W7-08 e QA-W7-09 corrigidos e reverificados no navegador, com a imagem
reconstruída e a API real. Com isso, o R19 passa. A tabela abaixo guarda o resultado da execução original.

As correções QA-W7-04 (o "Tentar de novo" mostra o esqueleto e o alerta volta, no cartão, no Detalhe e no Editar),
QA-W7-05 (no momento do foco o campo já tem `aria-invalid` e a mensagem, no cadastro, na edição e no depósito, com erro
da API e local) e QA-W7-06 (o envio barrado na validação local limpa o aviso do topo, nas três telas) valem no
navegador.

Marcas: **T** = corpo do pedido alterado, resposta da API real; **I** = resposta interceptada.

| Id  | Resultado | O que se viu |
| --- | --------- | ------------ |
| R01 | PASSOU | 500,01, 101 e 101 recusados no campo da taxa com as três frases; 500, 100 e 100 salvam |
| R02 | PASSOU | trocar o indexador limpa o erro; o reenvio mostra o limite do indexador atual |
| R03 | PASSOU | 7 casas, negativo e zero param na validação local; 30 dígitos: "Confira a taxa: o valor enviado não é válido." |
| R04 | PASSOU | `U+202E`, tabulação e `U+200B` recusados no campo certo; 121 caracteres e só espaços, bloqueio local; 61 emojis: OBSERVADO |
| R05 | PASSOU | a API aponta um campo por vez (nome, emissor, taxa); o anterior some; um investimento só |
| R06 | PASSOU | um `POST` por envio, mensagem única; no envio atrasado (I), duplo Enter, Enter no nome e clique não duplicam |
| R07 | PASSOU | datas iguais e invertidas são locais; ano com 6 dígitos vai ao campo certo; emissão em 1900 salva |
| R08 | PASSOU | T: erro no grupo certo, com foco e `aria-invalid` nas opções e a mensagem no `fieldset`; datas iguais no vencimento |
| R09 | PASSOU | I: `fields` vazio, ausente, desconhecido, misto e mensagem vazia vão ao topo com foco; some no reenvio |
| R10 | PASSOU | mensagens da RN-21 nos campos; F5 traz o salvo |
| R11 | PASSOU | só a data mudada é marcada; as duas quando as duas mudam |
| R12 | PASSOU | editar a emissão limpa as duas; editar o vencimento não limpa a emissão; com as datas originais salva |
| R13 | PASSOU | RN-06 no topo, sem campo marcado, nada gravado; depois do F5 salva |
| R14 | PASSOU | mudar e desfazer salva sem erro |
| R15 | PASSOU | regra local, sem chamada, com a data e o que fazer |
| R16 | PASSOU | frase da API com as datas novas no campo; dica antiga: OBSERVADO |
| R17 | PASSOU | 10^16 e 30 dígitos no campo do valor; 01/01/2019 e 02/01/2051 no campo da data |
| R18 | PASSOU | trocar o investimento limpa o erro do campo da data. A API real só aponta um campo por vez (T), então os dois campos marcados foram conferidos com I. O aviso do topo não some na troca: QA-W7-08 |
| R19 | FALHOU | mensagens certas e nunca em campo; o aviso do topo sobrevive à troca do investimento (QA-W7-08) e a exclusão em 404 vem sem "Ver Meus investimentos" (QA-W7-09) |
| R20 | PASSOU | C com valor e gráfico. D (vencimento 01/01/2051) **também** tem valor: a API calcula esse dia, então o esperado do roteiro estava errado |
| R21 | PASSOU | F com o texto de período, sem alerta, botão ou gráfico; G com valor, asterisco e nota; H e J sem cartão; E sem "Tentar de novo" |
| R22 | PASSOU | o cartão não herda texto nem pisca "falhou". D e G respondem 200 nessas datas; a mensagem da API no lugar do conteúdo foi conferida em F |
| R23 | PASSOU | I: queda, 500, 404 e três 400; texto próprio, foco no título, só o vencimento é relido; ao liberar, o valor aparece |
| R24 | PASSOU | textos do DESIGN §8, depósito preenchido, mesmo erro no campo, um investimento; F5 e Voltar não reenviam |
| R25 | PASSOU | I: 409, 429, 500, 404, sem resposta, 502 e 400 sem mensagem |
| R26 | PASSOU | pelo teclado; Esc devolve o foco; A recusado abaixo do botão; B4 excluído com a confirmação |
| R27 | PASSOU | mensagem sem GUID nem ISO, foco no campo de data, recupera; nome de 120 caracteres em 390 px quebra e `<img>` é texto |
| R28 | PASSOU | vazio com a data |
| R29 | PASSOU | antes de 2020, 2050 a 2051, futuro e um indicador só; as duas saídas funcionam. `de` igual a `ate` e mais de 10 anos são recusados no formulário e, na URL, voltam aos 12 meses |
| R30 | PASSOU | 429 real na 31ª escrita (400 conta); textos do cadastro, da exclusão, do depósito e da falha parcial; reenvio depois de 1 min |
| R31 | PASSOU | com a API parada, o texto de cada operação, sem dizer que salvou; nada gravado; recupera sem F5 |
| R32 | PASSOU | R01, R11, R15 e R24 só pelo teclado, foco visível, nunca no `<body>` |
| R33 | PASSOU | 390 e 360, com 100% e 200% de fonte: sem rolagem horizontal nem campo focado sob a barra. Quebra no meio de palavra: ver riscos |
| R34 | PASSOU | F5 e Voltar trazem limpo ou o salvo, sem erro fantasma nem reenvio |
| R35 | PASSOU | J-01 a J-03 curtas; Detalhe, Início, CDI (14,01%) e IPCA (4,82%) iguais ao `GET`; no console, só as linhas de rede dos erros provocados |

### Bugs novos, corrigidos depois da execução

#### QA-W7-08 — o aviso "Este investimento não existe mais" fica depois de escolher outro investimento

- **Severidade:** Média (roteiro, seção 5: erro que não limpa e texto falso). Cenário raro: exige duas abas.
- **Passos:** 1. Abrir "Registrar depósito" já com o investimento X (`/depositos/novo?investimento=<id de X>`). 2. Em
  outra aba, excluir X (Editar, "Excluir investimento", confirmar). 3. Na primeira aba, preencher 1000,00 e 10/03/2025
  e enviar. 4. No campo "Investimento", escolher outro (QA-W7 Base).
- **Aparece:** o aviso "Este investimento não existe mais. Ele pode ter sido excluído em outra aba." continua no topo,
  com "QA-W7 Base" escolhido e o painel "Investimento escolhido" mostrando QA-W7 Base. X continua na lista, e o
  "← X" e o "Cancelar" apontam para o investimento excluído.
- **Esperado:** ao trocar o investimento, o aviso sobre o anterior some, como já somem os erros dos campos (roteiro,
  R18 e objetivo "erro velho que fica depois de corrigido"; DESIGN §8: o texto fala do investimento escolhido). A UI-11
  só trata da tentativa de envio.
- **Frequência:** 3 de 3 (duas com exclusão pela tela e uma no R19).
- **Antes da W7:** sim. Em `HEAD`, o `(change)` do campo também não limpa o `errorMessage`.
- **Causa provável:** `src/app/features/depositos/pages/deposit-create-page.html:45` limpa só os erros dos campos; o
  `errorMessage` só é zerado em `deposit-create-page.ts:171`, no envio. A lista também não é relida no 404 (`catch` de
  `onSubmit`).
- **Teste que provaria a correção:** em `deposit-create-page.spec.ts`, "trocar o investimento limpa o aviso do topo da
  tentativa anterior".
- **Captura:** `docs/capturas/qa-w7-08-aviso-antigo-no-deposito.png`.
- **Correção:** a troca do investimento limpa também o aviso do topo (`deposit-create-page.html`). A lista não é relida no
  404, de propósito: isso trocaria o formulário pelo esqueleto e apagaria o que a pessoa digitou (UI-11). O investimento
  excluído segue na lista, e o "←" e o "Cancelar" seguem apontando para ele: aceito no `ROADMAP.md`.
- **Teste:** "QA-W7-08 trocar o investimento limpa o aviso do topo da tentativa anterior", que falhava antes da correção.
- **Reverificado:** com X excluído, mudar o valor mantém o aviso; trocar para "QA-W7 Base" tira o aviso, o valor e a data
  ficam e nenhuma leitura nova é feita. Capturas `w7-qa08-corrigido-{1280,390}.png`.

#### QA-W7-09 — a exclusão de um investimento que não existe mais não oferece "Ver Meus investimentos"

- **Severidade:** Baixa. A navegação principal continua levando à lista.
- **Passos:** 1. Abrir "Editar" do investimento X. 2. Em outra aba, excluir X. 3. Na primeira, "Excluir investimento"
  e confirmar.
- **Aparece:** abaixo do botão, "Este investimento não existe mais. Ele pode ter sido excluído em outra aba.", sem
  link. O "← X" e o "Cancelar" levam a "Investimento não encontrado".
- **Esperado:** o aviso com o link "Ver Meus investimentos", como o do "Salvar alterações" na mesma tela (DESIGN §8,
  "Na edição, o aviso traz o link"; roteiro, R19).
- **Frequência:** 4 de 4.
- **Antes da W7:** sim. O aviso da exclusão em `HEAD` também não tem o link.
- **Causa provável:** `src/app/features/investimentos/pages/investment-edit-page.html:51-53` não tem a ação, e
  `investment-edit-page.ts:192` não guarda o status do erro da exclusão (o do envio guarda, linha 160).
- **Teste que provaria a correção:** em `investment-edit-page.spec.ts`, "a exclusão em 404 oferece o link Ver Meus
  investimentos".
- **Captura:** `docs/capturas/qa-w7-09-excluir-404-sem-link.png`.
- **Correção:** a página guarda o status do erro da exclusão e, só no 404, mostra o link, como no aviso do "Salvar
  alterações" (`investment-edit-page.{ts,html}`).
- **Teste:** "QA-W7-09 a exclusão em 404 oferece o link Ver Meus investimentos, e só ela", que falhava antes da correção e
  confere que o 409 vem sem link.
- **Reverificado:** o link aparece no aviso, funciona pelo teclado e leva à lista, já sem o investimento. Capturas
  `w7-qa09-corrigido-{1280,390}.png`.

### Riscos e observações (não registrados como bug)

- Em 360 px com a fonte em 200%, palavras quebram no meio: "conseguimo s" no texto novo do cartão "No vencimento", e
  "Investi mentos", "Depósit os" e "inflaçã o" na barra de baixo. Nada é cortado.
- Vencimento em 01/01/2051: a API calcula (aceita datas até 02/01/2051, pelo menos) e a mensagem dela diz "até
  31/12/2050". É do contrato, não do front.
- R13: a pessoa mudou só o nome e lê que as datas não podem mudar; o aviso se repete até o F5, e nada diz para
  recarregar (decisão 4).
- Taxa com 7 casas: "Digite a taxa, como 110 ou 6,5." não diz que o limite é de 6 casas; a frase da API que diz isso
  não chega a aparecer.
- Falha parcial com 500: "Ocorreu um erro inesperado. Tente de novo. Registre o depósito de novo." repete "de novo"
  (texto previsto no DESIGN §8).
- Na tela "Investimento salvo", o título da aba continua "Cadastrar investimento — Rende" (anterior à W7).
- No Detalhe com uma data futura depois do vencimento, o cabeçalho diz "venceu em" (anterior à W7).
- OBSERVADO, das pendências aceitas: dica de datas antiga ou que contradiz o 2020 (R16, R17), 61 emojis (R04) e a
  linha do 400 no console.
- Não coberto, como no roteiro: leitor de tela, 409 e 500 reais, Firefox e Edge.

### Dados criados

Só na stack `rende-w7`: os investimentos `QA-W7` (A a K, menos B3 e B4, excluídos, e os dos cenários R01, R05, R07,
R09, R24, R25, R30, R31, R32 e J01) com seus depósitos, além de depósitos extras em A. Os `QA-W7 excluído em outra aba`
e `QA-W7 R31 excluir` foram excluídos. Ficaram 34 investimentos (dois eram anteriores) e 18 depósitos. A API foi parada
e religada uma vez (R31), e a stack ficou no ar.
