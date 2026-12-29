import { expect, type Page } from '@playwright/test';
import { MOCK_ASSET_ID, mockWallet } from './support/carteira-simulada';
import { layoutShift, MAX_CLS, watchLayoutShift } from './support/deslocamento';
import { APP_URL } from './support/servers';
import { test } from './support/sessao-simulada';

// T-491 (SPEC-ACERTOS-FRONT.md, item 3): a chegada dos dados do Detalhe não empurra o que vem abaixo. Vindo de uma lista, o
// título e a descrição já aparecem com o que ela carregou; os botões e os valores esperam a API. Respostas simuladas.

const DETAIL_PATH = `/investimentos/${MOCK_ASSET_ID}`;
const WIDTHS = [360, 390, 1280] as const;
const NAMES = {
  curto: 'CDB Inter',
  'de duas linhas no celular': 'Tesouro IPCA+ 2035 com juros',
  longo: 'Certificado de Depósito Bancário do Banco Mercantil do Brasil, liquidez no vencimento',
} as const;

/** Segura só as leituras do Detalhe: o investimento e as projeções. A função devolvida as solta. */
async function holdTheDetail(page: Page): Promise<() => void> {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/Assets/${MOCK_ASSET_ID}**`, async (route) => {
    await gate;
    await route.fallback();
  });
  return release;
}

/** Onde começa o que vem abaixo do cabeçalho. */
async function dateTop(page: Page): Promise<number> {
  return (await page.locator('.rf-detail__date').boundingBox())?.y ?? Number.NaN;
}

/** Com o Detalhe na tela, ainda sem os dados: solta a API e confere que nada saiu do lugar. */
async function expectNoJump(page: Page, release: () => void): Promise<void> {
  await expect(page.locator('.rf-detail__values[aria-busy="true"]')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const [shiftBefore, topBefore] = [await layoutShift(page), await dateTop(page)];
  release();
  await expect(page.locator('.rf-detail__values[aria-busy="false"]')).toBeVisible();
  await expect(page.locator('main').getByRole('link', { name: 'Editar', exact: true })).toBeVisible();
  expect(Math.abs((await dateTop(page)) - topBefore), 'o seletor de data mudou de lugar').toBeLessThan(0.5);
  expect((await layoutShift(page)) - shiftBefore, 'CLS da chegada dos dados').toBeLessThan(MAX_CLS);
}

for (const width of WIDTHS) {
  test.describe(`T-491 o Detalhe em ${String(width)} px`, () => {
    test.use({ viewport: { width, height: 844 } });

    for (const [size, name] of Object.entries(NAMES)) {
      test(`vindo da lista, com nome ${size}`, async ({ page }) => {
        // Arrange
        await page.addInitScript(watchLayoutShift);
        await mockWallet(page, 0, undefined, name);
        const release = await holdTheDetail(page);
        await page.goto(`${APP_URL}/investimentos`);

        // Act: o clique é do script, porque o navegador não conta o deslocamento logo depois de um toque de verdade
        await page.locator('main').getByRole('link', { name, exact: true }).dispatchEvent('click');

        // Assert
        await expectNoJump(page, release);
      });
    }

    test('por link direto, com nome curto', async ({ page }) => {
      // Arrange
      await page.addInitScript(watchLayoutShift);
      await mockWallet(page, 0, undefined, NAMES.curto);
      const release = await holdTheDetail(page);

      // Act
      await page.goto(`${APP_URL}${DETAIL_PATH}`);

      // Assert
      await expectNoJump(page, release);
    });
  });
}

for (const path of ['/inicio', '/investimentos', '/depositos']) {
  test(`T-491 de ${path}, o Detalhe abre com o título certo, e o nome fica só em memória`, async ({ page }) => {
    // Arrange
    const name = NAMES.longo;
    await mockWallet(page, 0, undefined, name);
    await holdTheDetail(page);
    await page.goto(`${APP_URL}${path}`);

    // Act
    await page.locator(`main a[href="${DETAIL_PATH}"]`).first().click();

    // Assert: com a API ainda sem responder
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page).toHaveTitle(`${name} — Rende`);
    await expect(page.locator('.rf-detail__meta')).toHaveText(/^\s*CDB · 100% do CDI · vence em 03\/02\/2035\s*$/);
    await expect(page.locator('main').getByRole('link', { name: 'Editar', exact: true })).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('R$');
    const kept = await page.evaluate(() =>
      [location.href, history.state, Object.entries(localStorage), Object.entries(sessionStorage)].map((item) =>
        JSON.stringify(item),
      ),
    );
    expect(kept.join('\n')).not.toContain('Certificado');
  });
}
