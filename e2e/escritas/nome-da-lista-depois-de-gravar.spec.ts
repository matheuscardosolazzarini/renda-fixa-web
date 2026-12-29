import { expect, type Page } from '@playwright/test';
import { createAsset } from '../support/api';
import { pageHeading } from '../support/conta-ui';
import { NEW_ASSET, uniqueName } from '../support/fluxos-de-escrita';
import { APP_URL } from '../support/servers';
import { test } from '../support/session';

// Projeto: escritas. T-492 e T-493 (SPEC-ACERTOS-FRONT.md, item 3): o Detalhe abre com o nome que a lista carregou, e uma
// escrita o apaga. A API é a de verdade; só a leitura do investimento é segurada, para o nome antigo ter tempo de aparecer.

/** Da lista ao formulário de edição, passando pelo Detalhe. */
async function openTheEdit(page: Page, name: string): Promise<void> {
  await page.goto(`${APP_URL}/investimentos`);
  await page.locator('main').getByRole('link', { name }).first().click();
  await expect(pageHeading(page)).toHaveText(name);
  await page.locator('main').getByRole('link', { name: 'Editar', exact: true }).click();
  await expect(page.getByLabel('Como você quer chamar este investimento')).toHaveValue(name);
}

/**
 * Guarda todo título que a tela e a aba mostrarem daqui em diante, mesmo por um instante. Só eles: o nome antigo aparece,
 * com razão, no link de volta da edição e na confirmação da exclusão.
 */
async function recordTitles(page: Page): Promise<() => Promise<string>> {
  await page.evaluate(() => {
    const titles = new Set<string>();
    const look = (): void => {
      titles.add(document.title);
      for (const heading of document.querySelectorAll('h1')) titles.add(heading.textContent);
    };
    new MutationObserver(look).observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    Object.assign(window, { rendeTitles: titles });
  });
  return () => page.evaluate(() => [...(window as unknown as { rendeTitles: Set<string> }).rendeTitles].join('\n'));
}

/** Segura a leitura do investimento (`GET /api/Assets/{id}`) daqui em diante; a função devolvida a solta. */
async function holdTheReading(page: Page, id: string): Promise<{ asked: Promise<unknown>; release: () => void }> {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/Assets/${id}`, async (route) => {
    if (route.request().method() === 'GET') await gate;
    await route.fallback();
  });
  const asked = page.waitForRequest((sent) => sent.method() === 'GET' && sent.url().endsWith(`/api/Assets/${id}`));
  return { asked, release };
}

test('T-492 depois de editar, o nome antigo não aparece nem enquanto a API não responde', async ({ page, request }) => {
  // Arrange
  const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('antigo') });
  const newName = uniqueName('novo');
  await openTheEdit(page, asset.name);
  await page.getByLabel('Como você quer chamar este investimento').fill(newName);
  const { asked, release } = await holdTheReading(page, asset.id);
  const titles = await recordTitles(page);

  // Act
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await asked;

  // Assert
  await expect(pageHeading(page)).toHaveText('Investimento');
  await expect(page.locator('main').getByText('Alterações salvas.', { exact: true })).toBeVisible();
  release();
  await expect(pageHeading(page)).toHaveText(newName);
  await expect(page).toHaveTitle(`${newName} — Rende`);
  expect(await titles()).toContain(newName);
  expect(await titles()).not.toContain(asset.name);
});

test('T-493 "Voltar" ao que foi excluído não mostra o nome dele', async ({ page, request }) => {
  // Arrange
  const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('excluído') });
  await openTheEdit(page, asset.name);
  await page.getByRole('button', { name: 'Excluir investimento' }).click();
  const listed = page.waitForResponse((response) => response.url().endsWith('/api/Assets'));
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir investimento' }).click();
  await listed;
  await expect(
    page.locator('main').getByText(`O investimento ${asset.name} foi excluído.`, { exact: true }),
  ).toBeVisible();
  const { asked, release } = await holdTheReading(page, asset.id);
  const titles = await recordTitles(page);

  // Act
  await page.goBack();
  await asked;

  // Assert
  await expect(pageHeading(page)).toHaveText('Investimento');
  release();
  await expect(pageHeading(page)).toHaveText('Investimento não encontrado');
  expect(await titles()).toContain('Investimento não encontrado');
  expect(await titles()).not.toContain(asset.name);
});
