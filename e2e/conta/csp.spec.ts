import type { Page } from '@playwright/test';
import { cspNonce } from '../support/cabecalhos';
import { createEmptyAccount, seedWallet } from '../support/carteira';
import { accountButton, pageHeading, passwordField, settled, trackApiRequests } from '../support/conta-ui';
import { expect, flushCsp, test } from '../support/csp';
import { APP_URL } from '../support/servers';
import { signIn } from '../support/session';

// Projetos `conta` e `conta-firefox` (W8, P8; D-15): a Content-Security-Policy no navegador, contra o Nginx da stack.
// O `test` reprova em qualquer violação; quem espera uma a tira da lista com `take()`.

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
const PUBLIC_PATHS = ['/', '/sobre-o-projeto', '/cdi-e-inflacao', '/nao-existe'];

function accountPaths(assetId: string): string[] {
  return [
    ...PUBLIC_PATHS,
    '/inicio',
    '/investimentos',
    '/investimentos/novo',
    `/investimentos/${assetId}`,
    `/investimentos/${assetId}/editar`,
    '/depositos',
    '/depositos/novo',
    `/depositos/novo?investimento=${assetId}`,
    // Quem já está dentro vai para o app.
    '/entrar',
    '/criar-conta',
  ];
}

/** Abre cada endereço do zero e confere que a política veio e que nada a violou. */
async function visitAll(page: Page, paths: string[], violations: { take(): unknown[] }): Promise<void> {
  const pending = trackApiRequests(page);
  for (const path of paths) {
    const response = await page.goto(`${APP_URL}${path}`);
    expect(await response?.headerValue('content-security-policy'), path).toContain(
      "require-trusted-types-for 'script'",
    );
    await settled(page, pending);
    expect(violations.take(), path).toEqual([]);
  }
}

test.describe('com o movimento ligado, que usa as transições de tela', () => {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 900 } });

  test('T-423 todas as rotas, sem conta, sem violação, com os erros dos formulários à vista', async ({
    page,
    cspViolations,
  }) => {
    test.setTimeout(90_000);

    // Act e Assert: cada endereço, inclusive o protegido, que leva à entrada
    await visitAll(page, [...PUBLIC_PATHS, '/inicio'], cspViolations);
    // Os formulários são preenchidos na mesma abertura que os confere: abrir de novo só gastava o prazo do teste.
    for (const path of ['/entrar', '/criar-conta']) {
      await visitAll(page, [path], cspViolations);
      await page.getByLabel('E-mail').fill('pessoa@example.com');
      await page.getByRole('button', { name: /^(Entrar|Criar conta)$/ }).click();
      await expect(page.getByText('Digite a sua senha.')).toBeVisible();
      await page.getByRole('button', { name: 'Mostrar senha' }).click();
      await expect(passwordField(page)).toHaveAttribute('type', 'text');
      expect(cspViolations.take(), path).toEqual([]);
    }
  });

  test('T-423 todas as rotas, com a conta vazia, sem violação', async ({ page, cspViolations }) => {
    // Arrange
    test.setTimeout(120_000);
    await signIn(page, await createEmptyAccount('t423-vazia'));

    // Act e Assert
    await visitAll(page, accountPaths(UNKNOWN_ID), cspViolations);
  });

  test('T-423 todas as rotas, com dados, sem violação: navegação, painel "Conta", diálogo e gráficos', async ({
    page,
    cspViolations,
  }) => {
    // Arrange
    test.setTimeout(150_000);
    const wallet = await seedWallet('t423');
    await signIn(page, wallet.account);

    // Act e Assert: cada endereço do zero
    await visitAll(page, accountPaths(wallet.asset.id), cspViolations);

    // As telas por dentro do app, que baixam o código de cada uma sob demanda
    const pending = trackApiRequests(page);
    await page.goto(`${APP_URL}/inicio`);
    await settled(page, pending);
    for (const tab of [/^Meus investimentos$/, /^Depósitos$/, /CDI/, /^Início$/]) {
      await page.getByRole('banner').getByRole('link', { name: tab }).click();
      await settled(page, pending);
      expect(cspViolations.take(), String(tab)).toEqual([]);
    }

    // O painel "Conta"
    await accountButton(page).click();
    await expect(page.getByRole('banner').getByText(wallet.account.email, { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');

    // O gráfico do Detalhe e, na edição, o diálogo de exclusão
    await page.getByRole('link', { name: wallet.asset.name, exact: true }).click();
    await expect(pageHeading(page)).toHaveText(wallet.asset.name);
    await settled(page, pending);
    await page.locator('rf-detail-projection-chart svg').first().hover();
    expect(cspViolations.take(), 'detalhe').toEqual([]);
    await page.getByRole('link', { name: 'Editar', exact: true }).click();
    await settled(page, pending);
    await page.getByRole('button', { name: 'Excluir investimento' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    expect(cspViolations.take(), 'diálogo').toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    // As barras mensais, com as cotações
    await page.goto(`${APP_URL}/cdi-e-inflacao`);
    await expect(page.locator('rf-monthly-bars svg').first()).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('rf-monthly-bars svg').first()).toBeVisible();
    await settled(page, pending);
    expect(cspViolations.take(), 'barras mensais').toEqual([]);
  });
});

/** Um atributo `style` posto na página: a política recusa, e é a violação mais simples de provocar. */
async function provoke(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.body.setAttribute('style', 'outline: 0');
  });
}

test('T-423 o fixture pega a violação da página, de outra aba e de um contexto criado à mão', async ({
  browser,
  context,
  page,
  cspViolations,
}) => {
  // Arrange
  const byHand = await browser.newContext();
  const pages = [page, await context.newPage(), await byHand.newPage()];
  for (const each of pages) {
    await each.goto(`${APP_URL}/sobre-o-projeto`);
    await expect(pageHeading(each)).toBeVisible();
  }

  // Act
  for (const each of pages) await provoke(each);

  // Assert
  await expect.poll(() => cspViolations.list().length).toBe(3);
  expect(() => {
    cspViolations.assertNone();
  }).toThrow(/style-src-attr/);
  expect(cspViolations.take().map(({ directive }) => directive)).toEqual(Array(3).fill('style-src-attr'));
  await byHand.close();
});

// A prova de que a reprovação está ligada ao fim do teste: este é esperado falhar, e "passar" reprova a suíte.
test.fail('T-423 uma violação que o teste não declara o reprova', async ({ page, cspViolations }) => {
  await page.goto(`${APP_URL}/sobre-o-projeto`);
  await expect(pageHeading(page)).toBeVisible();
  await provoke(page);
  await expect.poll(() => cspViolations.list().length).toBe(1);
});

test('T-424 um <script> e um <style> sem nonce, escritos no HTML, são bloqueados', async ({ page, cspViolations }) => {
  // Arrange: a resposta de verdade do Nginx, com um trecho injetado. O par com o nonce certo prova que o trecho rodaria.
  await page.route('**/sobre-o-projeto', async (route) => {
    const response = await route.fetch();
    const nonce = cspNonce(response.headers());
    const injected = [
      '<script>window.rfSemNonce = true;</script>',
      `<script nonce="${nonce}">window.rfComNonce = true;</script>`,
      '<style>html { --rf-sem-nonce: 1; }</style>',
      `<style nonce="${nonce}">html { --rf-com-nonce: 1; }</style>`,
    ].join('');
    const headers = response.headers();
    delete headers['content-encoding'];
    delete headers['content-length'];
    await route.fulfill({ response, headers, body: (await response.text()).replace('</body>', `${injected}</body>`) });
  });

  // Act
  await page.goto(`${APP_URL}/sobre-o-projeto`);
  await expect(pageHeading(page)).toBeVisible();

  // Assert
  const applied = await page.evaluate(() => {
    const scripts = window as unknown as { rfSemNonce?: boolean; rfComNonce?: boolean };
    const style = getComputedStyle(document.documentElement);
    return {
      scriptSemNonce: scripts.rfSemNonce === true,
      scriptComNonce: scripts.rfComNonce === true,
      styleSemNonce: style.getPropertyValue('--rf-sem-nonce') === '1',
      styleComNonce: style.getPropertyValue('--rf-com-nonce') === '1',
    };
  });
  expect(applied).toEqual({ scriptSemNonce: false, scriptComNonce: true, styleSemNonce: false, styleComNonce: true });
  await expect.poll(() => cspViolations.list().length).toBe(2);
  expect(
    cspViolations
      .take()
      .map(({ directive }) => directive)
      .sort(),
  ).toEqual(['script-src-elem', 'style-src-elem']);
});

// Onde o navegador tem Trusted Types, texto solto não chega a um destino que o interpretaria, e só o Angular cria
// política. Onde não tem, a diretiva não vale nada.
test('T-424 texto solto em innerHTML e uma política nova são recusados onde há Trusted Types', async ({
  page,
  cspViolations,
}) => {
  // Arrange
  await page.goto(`${APP_URL}/sobre-o-projeto`);
  await expect(pageHeading(page)).toBeVisible();

  // Act
  const result = await page.evaluate(() => {
    const trusted = (window as unknown as { trustedTypes?: { createPolicy(name: string, rules: object): unknown } })
      .trustedTypes;
    const attempt = (action: () => void): boolean => {
      try {
        action();
        return false;
      } catch {
        return true;
      }
    };
    return {
      supported: trusted !== undefined,
      htmlRefused: attempt(() => {
        document.createElement('div').innerHTML = '<b>injetado</b>';
      }),
      policyRefused: attempt(() => {
        trusted?.createPolicy('outra', {});
      }),
    };
  });

  // Assert
  expect(result.htmlRefused).toBe(result.supported);
  expect(result.policyRefused).toBe(result.supported);
  const expected = result.supported ? ['require-trusted-types-for', 'trusted-types'] : [];
  await expect.poll(() => cspViolations.list().length).toBe(expected.length);
  expect(
    cspViolations
      .take()
      .map(({ directive }) => directive)
      .sort(),
  ).toEqual(expected);
});

test('T-426 com o JavaScript parado, o formulário de entrada não envia nada', async ({
  browserName,
  context,
  page,
  cspViolations,
}) => {
  // Arrange
  await page.goto(`${APP_URL}/entrar`);
  await expect(pageHeading(page)).toHaveText('Entre na sua conta');
  await page.getByLabel('E-mail').fill('pessoa@example.com');
  await passwordField(page).fill('uma senha que nao pode sair daqui');
  const sent: string[] = [];
  context.on('request', (request) => sent.push(`${request.method()} ${request.url()}`));

  // Act: sem script, o Enter envia o formulário pelo navegador. Só o Chromium deixa parar o JavaScript de uma página
  // que já está aberta.
  if (browserName === 'chromium') {
    await passwordField(page).focus();
    const devtools = await context.newCDPSession(page);
    await devtools.send('Emulation.setScriptExecutionDisabled', { value: true });
    await page.keyboard.press('Enter');
    await devtools.send('Emulation.setScriptExecutionDisabled', { value: false });
    await devtools.detach();
    // Dá a vez ao envio do Enter antes do segundo. A recusa dele pode não ser entregue, porque a página estava sem script,
    // ou chegar só depois daqui.
    await flushCsp(context);
  }
  // O mesmo envio pedido ao navegador sem passar pelo app, para a recusa aparecer na lista. O e-mail é outro para ela não se
  // confundir com a do Enter. Agendado, porque no Firefox o envio recusado derruba o `evaluate` que o fez.
  await page.evaluate(() => {
    setTimeout(() => {
      const email = document.querySelector<HTMLInputElement>('input[type="email"]');
      if (email) email.value = 'script@example.com';
      document.querySelector('form')?.submit();
    });
  });

  // Assert: a recusa do `form.submit()`. O Chromium diz o endereço com a consulta; o Firefox não, mas nele só há este
  // envio.
  const fromScript = browserName === 'chromium' ? 'email=script%40example.com' : `${APP_URL}/entrar`;
  await expect.poll(() => cspViolations.list().filter(({ blocked }) => blocked.includes(fromScript)).length).toBe(1);
  // Lido pela própria página: depois de um envio recusado, o Playwright do Chromium ainda espera a navegação, e o
  // `page.url()` fica vazio.
  const left = await page.evaluate(() => ({
    address: location.href,
    password: document.querySelector<HTMLInputElement>('input[name="password"]')?.value,
  }));
  expect(left).toEqual({ address: `${APP_URL}/entrar`, password: 'uma senha que nao pode sair daqui' });
  // Com a página fechada nenhum aviso chega mais: a lista está completa, com a recusa do Enter ou sem ela.
  await page.close();
  const refused = cspViolations.take();
  expect(refused.filter(({ directive }) => directive !== 'form-action')).toEqual([]);
  expect(refused.length).toBeLessThanOrEqual(browserName === 'chromium' ? 2 : 1);
  expect(sent).toEqual([]);
});
