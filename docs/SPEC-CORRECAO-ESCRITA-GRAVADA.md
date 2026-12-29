# Correção: gravou, mas a tela diz que falhou

Aberta em 27/12/2026, a partir da pendência achada na W9 (`ROADMAP.md`). É uma correção, não uma fase: sem parada para aprovação.

## O problema

O `router.navigate` das três telas de escrita ficava dentro do `try` do envio. Se a API gravava e a tela seguinte não abria, o `catch`
mostrava um erro de escrita e liberava o formulário. A pessoa tentava de novo e gravava duas vezes.

Reproduzido no navegador, contra a API de verdade, antes da correção:

| Fluxo | Como a tela seguinte falhou | Resultado |
|---|---|---|
| Registro de depósito | o pedaço de `investimentos` responde 404 depois do 201 | "Ocorreu um erro inesperado. Tente de novo."; com o segundo envio, 2 `POST` e **2 depósitos** |
| Cadastro sem depósito | o navegador recusa o `history.pushState` depois do 201 | o mesmo aviso; **2 investimentos** |
| Cadastro sem depósito | todo pedaço novo responde 404 depois do 201 | não falha: o Detalhe abre |

Dois fatos que orientam a correção:

- **Só o registro de depósito troca de pedaço.** As quatro telas de `investimentos` saem num arquivo só, já carregado no cadastro, na
  edição e na exclusão. Nelas a navegação só falha por outro motivo, como o limite de `pushState` do Safari. O tratamento é o mesmo.
- **O navegador não busca de novo, no mesmo documento, um pedaço que falhou.** Repetir a navegação não resolve: só um documento novo.

## O comportamento

1. Depois de a API confirmar, a navegação sai do `try`, e o envio não é mais liberado.
2. Se a tela seguinte não abre, o endereço dela é carregado por inteiro, **uma vez**, com a confirmação no `history.state`.
3. Se nem isso funciona, a tela diz o que foi salvo e traz um link para o destino, no lugar do formulário. Há dois casos:
   - **O servidor não entrega a página** (sem rede, front fora do ar). O app confere antes de recarregar, com um `HEAD` no destino e prazo
     de 10 s. Sem resposta boa, não recarrega, porque o navegador trocaria a tela pela página de erro dele, que não diz que foi salvo.
   - **A página nova chega, mas a tela dela também não abre.** O aviso aparece no documento novo, no lugar do "Não deu para abrir agora".
4. O link carrega o destino por inteiro, com a confirmação. É a pessoa quem repete, nunca o app.
5. Assim que a navegação falha, antes mesmo da conferência, a entrada do histórico do formulário passa a ser a do destino: nem F5 nem
   "Voltar" o reabrem (como na QA-W4-03).
6. O aviso é da conta que gravou. No documento novo, ele só aparece depois de a sessão ser conferida, e some quando ela acaba; a aba vai para
   a entrada, como sempre. O título da aba acompanha o aviso.

| Fluxo | `<h1>` | Aviso | Link |
|---|---|---|---|
| Registro de depósito | Depósito registrado | O depósito foi registrado, mas não conseguimos abrir a próxima tela. | Abrir o investimento |
| Cadastro, com ou sem depósito, e edição | Investimento salvo | O investimento foi salvo, mas não conseguimos abrir a próxima tela. | Abrir o investimento |
| Exclusão | Investimento excluído | O investimento foi excluído, mas não conseguimos abrir a próxima tela. | Abrir Meus investimentos |

Os títulos são desta spec: "Investimento salvo" já existia na falha parcial, e os outros dois seguem o mesmo padrão.

**Não mudam:** erro da API, envio sem resposta, falha parcial, sessão perdida, troca de conta, rascunho do depósito e quem sai da tela com o
envio em andamento (este mudou depois: ver "Limites conhecidos"). Neste último, se a navegação falha com a pessoa já em outra tela, nada acontece: recarregar apagaria o que ela faz lá.

## Como

- **`core/layout/whole-load.ts` (`WholeLoad`):** a carga por inteiro que estava dentro da `SessionDoor`, agora dos dois. Guarda a marca
  `rfReloaded`, que já impedia o laço, e lê o que o documento anterior deixou.
- **`core/layout/after-write.ts` (`AfterWrite`):** um por tela, o caminho único dos cinco fluxos. Navega, confere, carrega por inteiro ou
  diz o que mostrar.
- **`core/layout/saved-notice/` (`rf-saved-notice`):** título, aviso e link. Usado nas três telas e no `rf-session-gate`.
- **`SessionDoor`:** no documento novo que falha, entrega o aviso do que foi salvo, só se a conta for a mesma que gravou.

No `history.state` vão a confirmação e o id da conta, que já iam, e `rfSaved`, com um de três valores fixos. O `rfSaved` sai do histórico
quando a tela abre.

## Revisões

Os revisores de UX e de segurança não acharam bloqueante. Corrigido, cada um com teste:

- a troca do endereço esperava a conferência de até 10 s, e um F5 nesse tempo reabria o formulário vazio;
- no documento novo, "Não deu para abrir agora" aparecia como alerta antes de a sessão responder, e só depois o aviso do que foi salvo;
- na página que volta do histórico (bfcache), o aviso aparecia antes de a conta ser conferida;
- "Sair", ou a sessão perdida, com o aviso no documento novo parava numa tela de erro, em vez de ir para a entrada;
- o título da aba continuava sendo o do formulário;
- a conta podia trocar durante a conferência, e a aba carregava o endereço da conta anterior;
- um link que também não abrisse tirava o aviso do documento novo;
- a tela seguinte que chega, mas falha ao ser criada, ficava sem recarga.

Limites conhecidos:

- **Resolvido em 28/12/2026 (`SPEC-ACERTOS-FRONT.md`, item 1):** enquanto o navegador ainda buscava o pedaço da tela seguinte, o endereço era o do
  formulário, e um F5 o abria vazio. Agora o endereço passa a ser o do destino assim que a API confirma, sem texto novo na interface. Também mudou
  ali: "Voltar" depois de gravar não abre mais o formulário, e quem sai da tela durante o envio não é levado de volta quando ele termina.
- **O link do aviso, clicado ainda sem rede,** leva à página de erro do navegador. O endereço é o do destino: recarregar resolve.

## Testes

Os de ponta a ponta esperam cada etapa pelo evento dela (a resposta do pedaço, da conferência, dos dados), armado antes do clique, porque
gravar, falhar, conferir e carregar tudo de novo não cabe no prazo de uma asserção só numa máquina lenta. O `page.route` desliga o cache do
navegador, então só é usado onde não há outro jeito de tirar o pedaço do ar.

Unidade: T-469 a T-474. Ponta a ponta com a API: T-475 a T-478, em `e2e/escritas/gravado-sem-proxima-tela.spec.ts`.

| Teste | O que prova |
|---|---|
| T-469 | `WholeLoad`: a marca, o que o documento novo lê e o que é esquecido |
| T-470 | `AfterWrite`: navega; carrega por inteiro uma vez; mostra o aviso; não age com a tela destruída |
| T-471 | `rf-saved-notice`: textos, foco, link e clique com tecla modificadora |
| T-472 | a porta: documento novo que falha, outra conta, estado inválido, sem laço |
| T-473 | os cinco fluxos: gravou e não abriu, sem erro de escrita e sem segundo envio |
| T-474 | os cinco fluxos: nem a página inteira abre, o aviso toma o lugar do formulário |
| T-475 | depósito, com o pedaço ausente só no documento aberto: uma recarga, a confirmação, um `POST` e um registro |
| T-476 | depósito, com o pedaço sempre ausente: uma recarga só, o aviso, também depois de F5, e o link abre quando o pedaço volta |
| T-477 | depósito, com o front fora do ar: o aviso sem sair da página, e o link abre quando ele volta |
| T-478 | cadastro com e sem depósito, edição e exclusão: a navegação recusada pelo navegador, com e sem recuperação (desde 28/12/2026, a recusa é da troca de endereço do roteador, que já não cria entrada nova) |
