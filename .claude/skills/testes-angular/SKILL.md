---
name: testes-angular
description: Convenções de testes do renda-fixa-web (Vitest e Playwright). Use ao escrever ou revisar qualquer teste do front.
---

# Testes no renda-fixa-web

## Unitários (Vitest)

- Um arquivo `*.spec.ts` ao lado do arquivo testado.
- `describe` com o nome da unidade; `it` com o comportamento em português: `it('mostra a mensagem da API quando o
  resumo responde 400', ...)`.
- Arrange, Act e Assert separados por linha em branco, com os comentários `// Arrange`, `// Act`, `// Assert`.
- HTTP com `provideHttpClient()` e `provideHttpClientTesting()`; `HttpTestingController` para responder e para
  conferir que não sobrou requisição (`verify()`).
- Respostas de exemplo com o formato real da API, envelope incluído, montadas por funções em `testing/` da feature.
  Valores tirados da ESPECIFICACAO ou dos exemplos da API, nunca da saída do código.
- Dublês de serviço escritos à mão. `vi.fn()` só para conferir que um callback ou `output()` foi chamado.
- Componentes: `TestBed` com o componente standalone; interação pelo DOM (texto, papel acessível), não por métodos
  internos.
- Datas sempre como string ISO. Nada de `new Date()` em teste de regra de data (D-07).

## Ponta a ponta (Playwright)

- Um arquivo por jornada (J-01 a J-03) e por tela, em `e2e/`.
- Jornadas e telas contra a stack real do `e2e/compose.yml`.
- `@axe-core/playwright` em cada tela visitada; violação reprova.
- Dados criados com prefixo `E2E-` e únicos por execução. **Exceção (W3, P11):** os testes com a API usam `E2E-` com nome
  **fixo** (`e2e/support/e2e-data.ts`), porque a stack nasce vazia a cada execução (`e2e/compose.yml`, sem volume, `down -v`
  no fim) e o projeto `api-dados` recusa um banco que já tenha investimentos. A unicidade vem da stack descartável, não do
  nome. Nunca aponte esses testes para a API do Compose da renda-fixa-api.
- **Contas (W8):** cada teste entra por conta própria, com `e2e/support/session.ts`. Não compartilhe `storageState`: o token de
  renovação muda a cada uso, e o segundo teste derrubaria a sessão do primeiro. Senha, token e cookie nunca vão para o log.
- API simulada: nos projetos com a stack, `route.fulfill` só para erros que a API não produz sob demanda (409, 429, 500).
  Testes só de interface, fora da stack, podem simular respostas. `route.abort()` (erro de conexão, T-166) e
  `route.continue()` (atraso, T-88, ou pedido real alterado, T-240) continuam aceitos. Valores extremos que a API não dá
  são provados nas histórias do Storybook.
- **Sessão nos projetos sem a stack (W8):** sem login, as telas da carteira não abrem. Importe o `test` de
  `e2e/support/sessao-simulada.ts`, que responde a renovação com uma conta de mentira. Um `page.route` que pegue `**/api/**`
  passa o que for de `/api/auth/` adiante com `route.fallback()`.
- **CSP (W8):** contra o Nginx (`e2e:api` e smoke), importe o `test` de `e2e/support/csp.ts`, ou o de `session.ts`, que o
  estende. Ele reprova o teste em que uma página registre `securitypolicyviolation`. Não use `bypassCSP`, e não use
  `addStyleTag`, que a política bloqueia.
- Seletores por papel e nome acessível (`getByRole`, `getByLabel`), não por classe CSS.
