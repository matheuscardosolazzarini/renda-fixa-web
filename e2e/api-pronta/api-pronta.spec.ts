import { createSharedAccounts, expectApiUp, expectRatesImported, WAIT_MS } from '../support/stack-pronta';
import { test } from '../support/csp';

// Projeto `api-pronta` (P11): a stack (a do `e2e/compose.yml` ou, no smoke, a do `docker-compose.yml`, as duas com o
// `e2e/compose.sgs.yml`) só serve para os testes depois que a API responde e terminou de importar o CDI e o IPCA do período
// do servidor falso do SGS. Sem isso, os testes seguintes falhariam com um erro de cálculo que não é deles; aqui a falha
// diz o que faltou. As esperas ficam em `support/stack-pronta.ts`, que a parte `contas` também usa.

// As contas só podem ser criadas depois que a stack responde.
test.describe.configure({ mode: 'serial' });

test('a API responde em /health pelo servidor do app e importou o CDI e o IPCA do período', async ({ request }) => {
  // Arrange
  // Duas esperas em sequência (/health e a importação), com folga para os pedidos.
  test.setTimeout(2 * WAIT_MS + 30_000);

  // Act e Assert
  await expectApiUp(request);
  await expectRatesImported(request);
});

test('cria as contas A e B, que os testes seguintes usam para entrar (W8)', async ({ request }) => {
  // Act e Assert: o 201 é conferido por `register`.
  await createSharedAccounts(request);
});
