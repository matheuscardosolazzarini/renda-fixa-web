import { expect, type Page, type Route } from '@playwright/test';
import { test } from '../support/session';
import { CDB_NAME } from '../support/e2e-data';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';
import { isAuthRequest } from '../support/sessao-simulada';

// R2 contra a API de verdade: na troca de rota o foco vai ao <h1> da tela nova (WCAG 2.4.3 e 3.2.3). Os testes que não
// dependem da API estão em `e2e/foco-na-troca-de-rota.spec.ts`.

test.use({ viewport: { width: 1280, height: 720 } });

function heading(page: Page): ReturnType<Page['locator']> {
  return page.locator('main h1');
}

test('T-85 navegar pela barra com o teclado e apertar Enter leva o foco ao <h1>; o Tab seguinte vai para o primeiro focável do conteúdo', async ({
  page,
}) => {
  // Arrange: a Início é a primeira página com conteúdo focável (o seletor de data), que só aparece com a carteira carregada
  await page.goto(`${APP_URL}/investimentos`);
  await expect(heading(page)).toHaveText('Meus investimentos');
  const link = page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Início' });
  await link.focus();

  // Act
  await page.keyboard.press('Enter');

  // Assert
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(heading(page)).toHaveText('Início');
  await expect(heading(page)).toBeFocused();
  const dateField = page.getByLabel('Ver os valores em outra data');
  await expect(dateField).toBeVisible();
  await expect(heading(page)).toBeFocused();

  // Act
  await page.keyboard.press('Tab');

  // Assert: o primeiro focável do conteúdo é o campo de data, nunca o cabeçalho
  await expect(dateField).toBeFocused();
  await expect(page.locator('header').locator(':focus')).toHaveCount(0);
});

test.describe('R2: o <h1> não depende da resposta da API (T-88)', () => {
  test('T-88 com a API atrasada, o foco chega ao <h1> do Detalhe real e continua nele, agora com o nome do investimento, quando a resposta chega', async ({
    page,
    request,
  }) => {
    // Arrange: toda chamada à API fica retida até o teste liberar; liberada, segue para a API de verdade (nada é inventado)
    const asset = await findAsset(request, CDB_NAME);
    const held: Route[] = [];
    let released = false;
    await page.route('**/api/**', async (route) => {
      if (isAuthRequest(route)) return route.fallback();
      if (released) {
        await route.continue();
        return;
      }
      held.push(route);
    });
    await page.goto(`${APP_URL}/inicio`);
    await expect(heading(page)).toHaveText('Início');

    // Act: o Detalhe é aberto pelo histórico, como o Voltar faria
    await page.evaluate((id) => {
      history.pushState({}, '', `/investimentos/${id}`);
      dispatchEvent(new PopStateEvent('popstate', { state: history.state as unknown }));
    }, asset.id);

    // Assert: o foco chega antes de qualquer resposta, no <h1> genérico do carregamento
    await expect(page).toHaveURL(new RegExp(`/investimentos/${asset.id}$`));
    await expect(heading(page)).toHaveText('Investimento');
    await expect(heading(page)).toBeFocused();
    await expect.poll(() => held.length, 'o Detalhe pediu o investimento à API, que ficou retido').toBeGreaterThan(0);
    const focusedBefore = await heading(page).elementHandle();

    // Act: as respostas chegam
    released = true;
    for (const route of held.splice(0)) {
      // Um pedido da Início, deixada para trás, pode já ter sido cancelado pelo navegador.
      await route.continue().catch(() => undefined);
    }

    // Assert: o mesmo elemento segue focado, e agora diz o nome do investimento
    await expect(heading(page)).toHaveText(CDB_NAME);
    await expect(heading(page)).toBeFocused();
    const sameElement = await page.evaluate((element) => element === document.activeElement, focusedBefore);
    expect(sameElement).toBe(true);
  });
});
