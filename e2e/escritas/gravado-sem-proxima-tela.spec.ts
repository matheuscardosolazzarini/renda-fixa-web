import { expect, type Page, type Response } from '@playwright/test';
import { createAsset, type Asset } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { pageHeading } from '../support/conta-ui';
import {
  assetsNamed,
  depositsOf,
  fillDeposit,
  FLOWS,
  NEW_ASSET,
  sendDeposit,
  uniqueName,
} from '../support/fluxos-de-escrita';
import {
  countDocuments,
  failedPageProbe,
  failPageProbe,
  investmentData,
  investmentsChunk,
  missChunkOnce,
  recordWrites,
  refusedPageProbe,
  refuseTheNavigation,
} from '../support/proxima-tela';
import { test } from '../support/session';

// Projeto: escritas. T-475 a T-478: a API grava de verdade e a tela seguinte não abre. A pessoa nunca lê que falhou, e o
// que ela enviou fica gravado uma vez só. Cada teste usa um investimento só dele, então a ordem entre eles não importa.

const DEPOSIT_SAVED = 'O depósito foi registrado, mas não conseguimos abrir a próxima tela.';
/** O documento da vez pediu a tela e ficou sem ela. */
function missedChunk(page: Page, chunk: string, inTurn: () => boolean): Promise<Response> {
  return page.waitForResponse((response) => response.url().endsWith(chunk) && inTurn());
}

/** Só o título, o aviso e o link: nada que envie de novo. */
async function expectSavedNotice(page: Page, title: string, message: string): Promise<void> {
  await expect(pageHeading(page)).toHaveText(title);
  await expect(page.locator('main').getByText(message, { exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('main').getByRole('button')).toHaveCount(0);
  await expect(page.locator('main form')).toHaveCount(0);
}

test.describe('o registro de depósito, sem o pedaço da tela do investimento', () => {
  let asset: Asset;
  let chunk: string;

  test.beforeEach(async ({ request }) => {
    [asset, chunk] = await Promise.all([
      createAsset(request, { ...NEW_ASSET, name: uniqueName('depósito') }),
      investmentsChunk(request),
    ]);
  });

  test('T-475 carrega o investimento por inteiro, uma vez, com a confirmação e um depósito só', async ({
    page,
    request,
  }) => {
    // Arrange
    const documents = countDocuments(page);
    const writes = recordWrites(page);
    await missChunkOnce(page, chunk);
    await fillDeposit(page, asset);
    const arrived = investmentData(page);

    // Act
    await sendDeposit(page);
    await arrived;

    // Assert
    await expect(pageHeading(page)).toHaveText(asset.name);
    await expect(page.locator('main').getByText('Depósito registrado.', { exact: true })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(`/investimentos/${asset.id}`);
    expect(documents()).toBe(2);
    expect(writes).toEqual(['POST Positions']);
    expect(await depositsOf(request, asset)).toBe(1);
  });

  test('T-476 se o pedaço continua faltando, para no aviso depois de uma recarga, e o link abre quando ele volta', async ({
    page,
    request,
  }) => {
    // Arrange
    const documents = countDocuments(page);
    const writes = recordWrites(page);
    await page.route(`**/${chunk}`, (route) => route.fulfill({ status: 404, body: 'Not found' }));
    await fillDeposit(page, asset);
    const missedAgain = missedChunk(page, chunk, () => documents() === 2);

    // Act
    await sendDeposit(page);
    await missedAgain;

    // Assert: uma recarga, e mais nenhuma
    await expectSavedNotice(page, 'Depósito registrado', DEPOSIT_SAVED);
    expect(documents()).toBe(2);

    // Act
    await page.unroute(`**/${chunk}`);
    const arrived = investmentData(page);
    await page.locator('main').getByRole('link', { name: 'Abrir o investimento' }).click();
    await arrived;

    // Assert
    await expect(pageHeading(page)).toHaveText(asset.name);
    await expect(page.locator('main').getByText('Depósito registrado.', { exact: true })).toBeVisible();
    expect(writes).toEqual(['POST Positions']);
    expect(await depositsOf(request, asset)).toBe(1);
  });

  test('T-476 com o pedaço ainda faltando, F5 mostra o mesmo aviso, sem reabrir o formulário', async ({
    page,
    request,
  }) => {
    // Arrange
    const documents = countDocuments(page);
    const writes = recordWrites(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route(`**/${chunk}`, (route) => route.fulfill({ status: 404, body: 'Not found' }));
    await fillDeposit(page, asset);
    const missedAgain = missedChunk(page, chunk, () => documents() === 2);
    await sendDeposit(page);
    await missedAgain;
    await expectSavedNotice(page, 'Depósito registrado', DEPOSIT_SAVED);
    const missedOnReload = missedChunk(page, chunk, () => documents() === 3);

    // Act
    await page.reload();
    await missedOnReload;

    // Assert
    await expectSavedNotice(page, 'Depósito registrado', DEPOSIT_SAVED);
    await expectNoViolations(page);
    expect(documents()).toBe(3);
    expect(writes).toEqual(['POST Positions']);
    expect(await depositsOf(request, asset)).toBe(1);
  });

  test('T-477 sem rede, diz que registrou sem sair da página, e o link abre quando ela volta', async ({
    page,
    context,
    request,
  }) => {
    // Arrange: a rede cai quando o app vai buscar a tela seguinte, já com o depósito gravado
    const documents = countDocuments(page);
    const writes = recordWrites(page);
    await page.route(`**/${chunk}`, async (route) => {
      if (documents() > 1) return route.fallback();
      await context.setOffline(true);
      return route.abort();
    });
    await fillDeposit(page, asset);
    const failed = failedPageProbe(page);

    // Act
    await sendDeposit(page);
    await failed;

    // Assert
    await expectSavedNotice(page, 'Depósito registrado', DEPOSIT_SAVED);
    await expect(pageHeading(page)).toBeFocused();
    expect(documents()).toBe(1);
    expect(new URL(page.url()).pathname).toBe(`/investimentos/${asset.id}`);
    await expectNoViolations(page);

    // Act
    await context.setOffline(false);
    const arrived = investmentData(page);
    await page.locator('main').getByRole('link', { name: 'Abrir o investimento' }).click();
    await arrived;

    // Assert
    await expect(pageHeading(page)).toHaveText(asset.name);
    await expect(page.locator('main').getByText('Depósito registrado.', { exact: true })).toBeVisible();
    expect(writes).toEqual(['POST Positions']);
    expect(await depositsOf(request, asset)).toBe(1);
  });
});

for (const { name: flow, prepare, send, arrived, writes: expectedWrites, deposits, arrival, notice } of FLOWS) {
  test(`T-478 ${flow}: a tela seguinte que não abre é carregada por inteiro, uma vez, com a confirmação`, async ({
    page,
    request,
  }) => {
    // Arrange
    const documents = countDocuments(page);
    const writes = recordWrites(page);
    await refuseTheNavigation(page);
    const name = await prepare(page, request);
    const data = arrived(page);

    // Act
    await send(page);
    await data;

    // Assert
    const { title, confirmation } = arrival(name);
    await expect(pageHeading(page)).toHaveText(title);
    await expect(page.locator('main').getByText(confirmation, { exact: true })).toBeVisible();
    expect(documents()).toBe(2);
    expect(writes).toEqual(expectedWrites);
    const saved = await assetsNamed(request, name);
    expect(await Promise.all(saved.map((asset) => depositsOf(request, asset)))).toEqual(deposits);
  });

  test(`T-478 ${flow}: se nem assim abre, diz que gravou, e o link leva à tela`, async ({ page, request }) => {
    // Arrange
    const documents = countDocuments(page);
    const writes = recordWrites(page);
    await refuseTheNavigation(page);
    await failPageProbe(page);
    const name = await prepare(page, request);
    const failed = refusedPageProbe(page);

    // Act
    await send(page);
    await failed;

    // Assert
    const { title, confirmation } = arrival(name);
    await expectSavedNotice(page, notice.title, notice.message);
    expect(documents()).toBe(1);

    // Act
    const data = arrived(page);
    await page
      .locator('main')
      .getByRole('link', { name: /^Abrir / })
      .click();
    await data;

    // Assert
    await expect(pageHeading(page)).toHaveText(title);
    await expect(page.locator('main').getByText(confirmation, { exact: true })).toBeVisible();
    expect(documents()).toBe(2);
    expect(writes).toEqual(expectedWrites);
    const saved = await assetsNamed(request, name);
    expect(await Promise.all(saved.map((asset) => depositsOf(request, asset)))).toEqual(deposits);
  });
}
