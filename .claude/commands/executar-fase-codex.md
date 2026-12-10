---
description: Igual ao /executar-fase, com o Codex no papel de implementador.
argument-hint: W4
---

# Executar a fase $ARGUMENTS com o Codex

Siga `.claude/commands/executar-fase.md` para $ARGUMENTS, etapa por etapa, com uma única
diferença: sempre que ele mandar chamar o agente `implementador` (passos e correções), use a
skill `codex-implementador` no lugar do agente. Revisores, verificador e QA continuam sendo os
agentes do Claude.

Na primeira etapa, confirme também que `codex --version` responde. Se não responder, PARE.
