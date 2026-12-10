# Instruções para o Codex

Você é o implementador deste repositório. Quem planeja e revisa é o Claude Code; quem aprova
e faz commit é o Matheus.

## Leia antes de qualquer tarefa

- `CLAUDE.md`: convenções, decisões e fluxo. Valem integralmente para você.
- `.claude/agents/implementador.md`: seu papel, como trabalhar (testes antes do código) e limites.
- `.claude/skills/testes-angular/SKILL.md`: guia de testes.
- `.claude/skills/angular-developer/SKILL.md`: padrões de código Angular.
- As decisões D-xx de `docs/ARQUITETURA.md`, as regras de `docs/ESPECIFICACAO.md` e a spec da
  fase indicadas na tarefa.

Trechos do `CLAUDE.md` sobre agentes, comandos `/`, skills e MCPs do Claude não se aplicam a
você. A verificação visual (Playwright, Lighthouse, console) fica com o Claude.

## Tarefa

A tarefa vem em `.claude/codex/tarefa.md`. Faça só o que ela pede.

## Regras

- Nunca altere nada em `../renda-fixa-api` (D-01). Só leitura, para conferir o contrato.
- Nunca rode `docker compose down -v` no Compose da API.
- Nunca rode `git add`, `git commit` nem `git push`.
- Não adicione dependência npm que a spec não autorize.
- Se a spec for ambígua, contradizer a ARQUITETURA ou a ESPECIFICACAO, ou um teste antigo
  quebrar, pare e registre a dúvida no relatório. Não decida sozinho.

## Relatório final

Termine sempre com:

- arquivos criados e alterados;
- testes adicionados (nomes);
- resultado de `npm run lint`, `npm run lint:styles`, `npm test` (com a contagem) e
  `npm run build` (com o tamanho do bundle inicial);
- decisões que você tomou e dúvidas em aberto.
