import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { createAsset, type Asset } from '../support/api';
import { createEmptyAccount } from '../support/carteira';
import { pageHeading } from '../support/conta-ui';
import {
  assetsNamed,
  depositsOf,
  fillDeposit,
  fillDepositHere,
  fillInvestmentHere,
  FLOWS,
  NEW_ASSET,
  sendDeposit,
  sendInvestment,
  uniqueName,
} from '../support/fluxos-de-escrita';
import {
  countDocuments,
  holdChunkOnce,
  holdScreenChange,
  investmentData,
  investmentsChunk,
  recordWrites,
} from '../support/proxima-tela';
import { APP_URL } from '../support/servers';
import { signIn, test } from '../support/session';

// Projeto: escritas. T-484 a T-489 (SPEC-ACERTOS-FRONT.md, item 1): depois de a API confirmar, o endereço já é o da tela de
// destino. F5 leva a ela, com a confirmação, e "Voltar" não reabre o formulário vazio. A API é a de verdade.

const DEPOSIT_CONFIRMATION = 'Depósito registrado.';

const confirmationOn = (page: Page, text: string): Locator => page.locator('main').getByText(text, { exact: true });
const mainMenu = (page: Page, name: string): Locator =>
  page.getByRole('banner').getByRole('link', { name, exact: true });
const pathOf = (page: Page): string => new URL(page.url()).pathname;

/** F5, até os dados da tela nova chegarem: o documento inteiro de novo não cabe no prazo de uma asserção. */
async function reloadUntil(page: Page, data: Promise<Response>): Promise<void> {
  await page.reload();
  await data;
}

async function openFromTheList(page: Page, asset: Asset): Promise<void> {
  await page.goto(`${APP_URL}/investimentos`);
  await page.locator('main').getByRole('link', { name: asset.name }).first().click();
  await expect(pageHeading(page)).toHaveText(asset.name);
}

test.describe('com o pedaço da tela seguinte a caminho', () => {
  let asset: Asset;
  let chunk: string;

  test.beforeEach(async ({ request }) => {
    [asset, chunk] = await Promise.all([
      createAsset(request, { ...NEW_ASSET, name: uniqueName('espera') }),
      investmentsChunk(request),
    ]);
  });

  /** Envia o depósito e para na espera: a API já confirmou, e o pedaço foi pedido e não chega. */
  async function sendAndWait(page: Page): Promise<() => void> {
    const release = await holdChunkOnce(page, chunk);
    await fillDeposit(page, asset);
    const asked = page.waitForRequest((sent) => sent.url().endsWith(chunk));
    await sendDeposit(page);
    await asked;
    return release;
  }

  test('T-484 F5 abre o investimento com a confirmação, e o depósito é um só', async ({ page, request }) => {
    // Arrange
    const documents = countDocuments(page);
    const writes = recordWrites(page);
    await sendAndWait(page);

    // Act
    await reloadUntil(page, investmentData(page));

    // Assert
    await expect(pageHeading(page)).toHaveText(asset.name);
    await expect(confirmationOn(page, DEPOSIT_CONFIRMATION)).toBeVisible();
    expect(pathOf(page)).toBe(`/investimentos/${asset.id}`);
    expect(documents()).toBe(2);
    expect(writes).toEqual(['POST Positions']);
    expect(await depositsOf(request, asset)).toBe(1);

    // Act / Assert: a confirmação é dita uma vez
    await reloadUntil(page, investmentData(page));
    await expect(pageHeading(page)).toHaveText(asset.name);
    await expect(confirmationOn(page, DEPOSIT_CONFIRMATION)).toHaveCount(0);
  });

  test('T-487 outro link durante a espera abre e fica, e "Voltar" leva ao investimento com a confirmação', async ({
    page,
    request,
  }) => {
    // Arrange
    const writes = recordWrites(page);
    const release = await sendAndWait(page);

    // Act
    await mainMenu(page, 'CDI e inflação').click();
    await expect(pageHeading(page)).toHaveText('CDI e inflação');
    const arrived = page.waitForResponse((response) => response.url().endsWith(chunk));
    release();
    await arrived;

    // Assert
    await expect(pageHeading(page)).toHaveText('CDI e inflação');
    expect(pathOf(page)).toBe('/cdi-e-inflacao');

    // Act / Assert
    const data = investmentData(page);
    await page.goBack();
    await data;
    await expect(pageHeading(page)).toHaveText(asset.name);
    await expect(confirmationOn(page, DEPOSIT_CONFIRMATION)).toBeVisible();
    expect(writes).toEqual(['POST Positions']);
    expect(await depositsOf(request, asset)).toBe(1);
  });

  test('T-489 F5 já dentro de outra conta não mostra a confirmação nem o investimento', async ({ page }) => {
    // Arrange
    await sendAndWait(page);
    const other = await createEmptyAccount('t489');
    await page.context().clearCookies();
    await signIn(page, other);

    // Act
    await reloadUntil(page, investmentData(page));

    // Assert
    await expect(pageHeading(page)).toHaveText('Investimento não encontrado');
    await expect(confirmationOn(page, DEPOSIT_CONFIRMATION)).toHaveCount(0);
    await expect(page.getByText(asset.name)).toHaveCount(0);
  });
});

for (const { name: flow, prepare, send, arrived, writes: expectedWrites, deposits, arrival } of FLOWS) {
  test(`T-485 ${flow}: F5 antes de a tela trocar abre o destino com a confirmação, sem segundo envio`, async ({
    page,
    request,
  }) => {
    // Arrange
    const writes = recordWrites(page);
    const name = await prepare(page, request);
    const { held } = await holdScreenChange(page);
    await send(page);
    await held;

    // Act
    await reloadUntil(page, arrived(page));

    // Assert
    const { title, confirmation } = arrival(name);
    await expect(pageHeading(page)).toHaveText(title);
    await expect(confirmationOn(page, confirmation)).toBeVisible();
    expect(writes).toEqual(expectedWrites);
    const saved = await assetsNamed(request, name);
    expect(await Promise.all(saved.map((asset) => depositsOf(request, asset)))).toEqual(deposits);
  });
}

test.describe('T-486 "Voltar" depois de gravar', () => {
  test('o depósito aberto pela Início volta à Início', async ({ page, request }) => {
    // Arrange
    const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('voltar') });
    await page.goto(`${APP_URL}/inicio`);
    await page.locator('main').getByRole('link', { name: 'Registrar depósito', exact: true }).first().click();
    await fillDepositHere(page, asset.id);
    await sendDeposit(page);
    await expect(pageHeading(page)).toHaveText(asset.name);
    await expect(confirmationOn(page, DEPOSIT_CONFIRMATION)).toBeVisible();

    // Act
    await page.goBack();

    // Assert
    await expect(pageHeading(page)).toBeVisible();
    await expect.poll(() => pathOf(page)).toBe('/inicio');
  });

  test('o cadastro aberto pela lista volta à lista', async ({ page }) => {
    // Arrange
    await page.goto(`${APP_URL}/investimentos`);
    await page.locator('main').getByRole('link', { name: 'Cadastrar investimento', exact: true }).first().click();
    const name = await fillInvestmentHere(page, false);
    await sendInvestment(page);
    await expect(pageHeading(page)).toHaveText(name);

    // Act
    await page.goBack();

    // Assert
    await expect(pageHeading(page)).toHaveText('Meus investimentos');
  });

  for (const { via, send, confirmation } of [
    {
      via: 'Registrar depósito',
      send: async (page: Page) => {
        await fillDepositHere(page);
        await sendDeposit(page);
      },
      confirmation: DEPOSIT_CONFIRMATION,
    },
    {
      via: 'Editar',
      send: (page: Page) => page.getByRole('button', { name: 'Salvar alterações' }).click(),
      confirmation: 'Alterações salvas.',
    },
  ]) {
    test(`do Detalhe por "${via}", mostra a confirmação e volta à lista, sem repetir o Detalhe`, async ({
      page,
      request,
    }) => {
      // Arrange
      const documents = countDocuments(page);
      const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('voltar') });
      await openFromTheList(page, asset);
      await page.locator('main').getByRole('link', { name: via, exact: true }).first().click();
      await expect(pageHeading(page)).not.toHaveText(asset.name);

      // Act
      await send(page);

      // Assert
      await expect(pageHeading(page)).toHaveText(asset.name);
      await expect(confirmationOn(page, confirmation)).toBeVisible();
      expect(pathOf(page)).toBe(`/investimentos/${asset.id}`);
      await page.goBack();
      await expect(pageHeading(page)).toHaveText('Meus investimentos');

      // "Avançar" é o Detalhe, e não o formulário; a confirmação não volta
      await page.goForward();
      await expect(pageHeading(page)).toHaveText(asset.name);
      await expect(confirmationOn(page, confirmation)).toHaveCount(0);
      expect(documents()).toBe(1);
    });
  }

  test('depois de excluir, volta ao que não existe mais, e não ao formulário', async ({ page, request }) => {
    // Arrange
    const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('voltar') });
    await openFromTheList(page, asset);
    await page.locator('main').getByRole('link', { name: 'Editar', exact: true }).click();
    await page.getByRole('button', { name: 'Excluir investimento' }).click();
    const listed = page.waitForResponse((response) => response.url().endsWith('/api/Assets'));
    await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir investimento' }).click();
    await listed;
    await expect(confirmationOn(page, `O investimento ${asset.name} foi excluído.`)).toBeVisible();

    // Act
    await page.goBack();

    // Assert
    await expect(pageHeading(page)).toHaveText('Investimento não encontrado');
    expect(pathOf(page)).toBe(`/investimentos/${asset.id}`);
  });
});

test('T-488 quem saiu da tela durante o envio não é levado de volta', async ({ page, request }) => {
  // Arrange: a resposta do depósito fica segurada, já gravado
  const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('saiu') });
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/Positions', async (route) => {
    const response = await route.fetch();
    await gate;
    await route.fulfill({ response });
  });
  await openFromTheList(page, asset);
  await page.locator('main').getByRole('link', { name: 'Registrar depósito', exact: true }).first().click();
  await fillDepositHere(page);
  const sent = page.waitForRequest((item) => item.method() === 'POST' && item.url().endsWith('/api/Positions'));
  const answered = page.waitForResponse((item) => item.url().endsWith('/api/Positions'));
  await sendDeposit(page);
  await sent;
  await mainMenu(page, 'CDI e inflação').click();
  await expect(pageHeading(page)).toHaveText('CDI e inflação');

  // Act: a resposta chega, e a pessoa segue para a tela que quiser
  release();
  await (await answered).finished();
  await mainMenu(page, 'Meus investimentos').click();
  await expect(pageHeading(page)).toHaveText('Meus investimentos');

  // Assert: atrás dela está a tela em que a pessoa estava. Se o app a tivesse levado ao investimento, seria ele
  await page.goBack();
  await expect(pageHeading(page)).toHaveText('CDI e inflação');
  expect(pathOf(page)).toBe('/cdi-e-inflacao');
  expect(await depositsOf(request, asset)).toBe(1);
});
