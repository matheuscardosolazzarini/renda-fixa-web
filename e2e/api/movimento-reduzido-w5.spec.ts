import { expect, type Page } from '@playwright/test';
import { test } from '../support/session';
import { CDB_NAME, FIXED_DATE } from '../support/e2e-data';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';
import { listAnimations, settle } from '../support/storybook';

// CA-26 (T-277 e T-302), a metade que lê a API: as barras mensais da tela de CDI e inflação e a linha do gráfico de projeção
// do Detalhe, com os dados `E2E-` da API. Com `prefers-reduced-motion: reduce` (o padrão do Playwright aqui) nada anima,
// nem depois de passar o mouse e pressionar; com `no-preference` a animação existe, o que prova que o teste enxerga. O
// restante (Apresentação e as barras nas histórias) está em `e2e/movimento-reduzido.spec.ts`, sem a stack.

test.use({ viewport: { width: 1280, height: 900 } });

async function openCdiPage(page: Page): Promise<void> {
  await page.goto(`${APP_URL}/cdi-e-inflacao`);
  await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('img', { name: /^Gráfico de barras da inflação/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await settle(page);
}

async function openDetail(page: Page, request: Parameters<typeof findAsset>[0]): Promise<void> {
  const asset = await findAsset(request, CDB_NAME);
  await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
  await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await settle(page);
}

test.describe('com movimento reduzido', () => {
  test('T-277 as barras mensais da tela de CDI e inflação não animam, nem trocando o período ou abrindo a tabela', async ({
    page,
  }) => {
    // Arrange
    await openCdiPage(page);

    // Act
    const loaded = await listAnimations(page);
    await page.getByText('Este ano', { exact: true }).click();
    await expect(page).toHaveURL(/periodo=este-ano/);
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await settle(page);
    const afterChange = await listAnimations(page);
    // Nos primeiros dias de janeiro "Este ano" não tem barras nem "Ver em tabela": a tabela é aberta em "12 meses".
    await page.getByText('12 meses', { exact: true }).click();
    await expect(page).toHaveURL(`${APP_URL}/cdi-e-inflacao`);
    await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await settle(page);
    const afterReturn = await listAnimations(page);
    await page.locator('rf-monthly-bars summary').first().click();
    await page.getByRole('button', { name: 'Escolher datas' }).hover();
    await page.mouse.down();
    const afterPress = await listAnimations(page);
    await page.mouse.up();

    // Assert
    expect(loaded).toEqual([]);
    expect(afterChange).toEqual([]);
    expect(afterReturn).toEqual([]);
    expect(afterPress).toEqual([]);
  });

  test('T-277 a linha do gráfico de projeção do Detalhe não se desenha: nenhuma animação, antes e depois de abrir a tabela', async ({
    page,
    request,
  }) => {
    // Arrange
    await openDetail(page, request);

    // Act
    const loaded = await listAnimations(page);
    await page.locator('rf-detail-projection-chart summary').click();
    await settle(page);
    const afterTable = await listAnimations(page);

    // Assert
    expect(loaded).toEqual([]);
    expect(afterTable).toEqual([]);
  });
});

test.describe('contraprova: sem movimento reduzido há animação', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('T-277 as barras mensais crescem da base: uma animação por barra', async ({ page }) => {
    // Arrange e Act
    await page.goto(`${APP_URL}/cdi-e-inflacao`);
    await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });

    // Assert
    const bars = await page.locator('.rf-monthly-bars__bar').count();
    await expect
      .poll(async () => (await listAnimations(page)).filter((line) => /^animação rf-grow-[xy] /.test(line)).length)
      .toBeGreaterThanOrEqual(bars);
    expect(bars).toBeGreaterThan(0);
  });

  test('T-277 a linha do gráfico de projeção do Detalhe se desenha da esquerda para a direita (rf-reveal-x)', async ({
    page,
    request,
  }) => {
    // Arrange
    const asset = await findAsset(request, CDB_NAME);

    // Act
    await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
    await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({ timeout: 15_000 });

    // Assert
    await expect
      .poll(async () => (await listAnimations(page)).some((line) => line.startsWith('animação rf-reveal-x ')))
      .toBe(true);
  });
});
