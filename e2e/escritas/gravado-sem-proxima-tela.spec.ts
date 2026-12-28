import { expect, type APIRequestContext, type Page, type Response } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { createAsset, getAssetProjection, getAssets, type Asset } from '../support/api';
import { expectNoViolations } from '../support/axe';
import { pageHeading } from '../support/conta-ui';
import { W4_DEPOSIT_DATE } from '../support/e2e-data';
import {
  countDocuments,
  failedPageProbe,
  failPageProbe,
  investmentData,
  investmentsChunk,
  investmentsListData,
  missChunkOnce,
  recordWrites,
  refusedPageProbe,
  refuseNewHistoryEntries,
} from '../support/proxima-tela';
import { APP_URL } from '../support/servers';
import { test } from '../support/session';

// Projeto: escritas. T-475 a T-478: a API grava de verdade e a tela seguinte não abre. A pessoa nunca lê que falhou, e o
// que ela enviou fica gravado uma vez só. Cada teste usa um investimento só dele, então a ordem entre eles não importa.

const DEPOSIT_SAVED = 'O depósito foi registrado, mas não conseguimos abrir a próxima tela.';
const NEW_ASSET = {
  issuer: 'Banco E2E',
  assetType: 'Cdb',
  indexType: 'Cdi',
  rate: 100,
  issueDate: '2025-01-02',
  maturityDate: '2035-01-02',
};

const uniqueName = (label: string): string => `E2E-Gravado ${label} ${randomUUID().slice(0, 8)}`;

async function assetsNamed(request: APIRequestContext, name: string): Promise<Asset[]> {
  return (await getAssets(request)).filter((asset) => asset.name === name);
}

async function depositsOf(request: APIRequestContext, asset: Asset): Promise<number> {
  return (await getAssetProjection(request, asset.id, null)).positionCount;
}

async function fillDeposit(page: Page, asset: Asset): Promise<void> {
  await page.goto(`${APP_URL}/depositos/novo?investimento=${asset.id}`);
  await page.getByLabel('Valor, em reais').fill('10,00');
  await page.getByLabel('Data do depósito').fill(W4_DEPOSIT_DATE);
}

async function sendDeposit(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Registrar depósito' }).click();
}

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

interface Flow {
  name: string;
  /** Deixa a tela pronta para o último clique e devolve o nome do investimento. */
  prepare: (page: Page, request: APIRequestContext) => Promise<string>;
  send: (page: Page) => Promise<void>;
  arrived: (page: Page) => Promise<Response>;
  writes: string[];
  /** Quantos investimentos com esse nome a API tem no fim, e com quantos depósitos cada um. */
  deposits: number[];
  arrival: (name: string) => { title: string; confirmation: string };
  notice: { title: string; message: string };
}

async function fillInvestment(page: Page, withDeposit: boolean): Promise<string> {
  const name = uniqueName('cadastro');
  await page.goto(`${APP_URL}/investimentos/novo`);
  await page.getByLabel('Como você quer chamar este investimento').fill(name);
  await page.getByText('CDB', { exact: true }).click();
  await page.getByLabel('Banco ou emissor').fill('Banco E2E');
  await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
  await page.getByLabel('Quanto do CDI, em % do CDI').fill('100');
  await page.getByLabel('Data da emissão').fill('2025-01-02');
  await page.getByLabel('Data do vencimento').fill('2035-01-02');
  if (withDeposit) {
    await page.getByLabel('Valor, em reais').fill('10,00');
    await page.getByLabel('Data do depósito').fill(W4_DEPOSIT_DATE);
  } else {
    await page.getByRole('checkbox').uncheck();
  }
  return name;
}

const sendInvestment = (page: Page): Promise<void> =>
  page.getByRole('button', { name: 'Cadastrar investimento', exact: true }).click();

const INVESTMENT_SAVED = {
  title: 'Investimento salvo',
  message: 'O investimento foi salvo, mas não conseguimos abrir a próxima tela.',
};

const FLOWS: Flow[] = [
  {
    name: 'cadastro sem depósito',
    prepare: (page) => fillInvestment(page, false),
    send: sendInvestment,
    arrived: investmentData,
    writes: ['POST Assets'],
    deposits: [0],
    arrival: (name) => ({ title: name, confirmation: 'Investimento cadastrado.' }),
    notice: INVESTMENT_SAVED,
  },
  {
    name: 'cadastro com depósito',
    prepare: (page) => fillInvestment(page, true),
    send: sendInvestment,
    arrived: investmentData,
    writes: ['POST Assets', 'POST Positions'],
    deposits: [1],
    arrival: (name) => ({ title: name, confirmation: 'Investimento cadastrado com o primeiro depósito.' }),
    notice: INVESTMENT_SAVED,
  },
  {
    name: 'edição',
    prepare: async (page, request) => {
      const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('edição') });
      const name = `${asset.name} mudado`;
      await page.goto(`${APP_URL}/investimentos/${asset.id}/editar`);
      await page.getByLabel('Como você quer chamar este investimento').fill(name);
      return name;
    },
    send: (page) => page.getByRole('button', { name: 'Salvar alterações' }).click(),
    arrived: investmentData,
    writes: ['PUT Assets'],
    deposits: [0],
    arrival: (name) => ({ title: name, confirmation: 'Alterações salvas.' }),
    notice: INVESTMENT_SAVED,
  },
  {
    name: 'exclusão',
    prepare: async (page, request) => {
      const asset = await createAsset(request, { ...NEW_ASSET, name: uniqueName('exclusão') });
      await page.goto(`${APP_URL}/investimentos/${asset.id}/editar`);
      await page.getByRole('button', { name: 'Excluir investimento' }).click();
      return asset.name;
    },
    send: (page) => page.getByRole('alertdialog').getByRole('button', { name: 'Excluir investimento' }).click(),
    arrived: investmentsListData,
    writes: ['DELETE Assets'],
    deposits: [],
    arrival: (name) => ({ title: 'Meus investimentos', confirmation: `O investimento ${name} foi excluído.` }),
    notice: {
      title: 'Investimento excluído',
      message: 'O investimento foi excluído, mas não conseguimos abrir a próxima tela.',
    },
  },
];

for (const { name: flow, prepare, send, arrived, writes: expectedWrites, deposits, arrival, notice } of FLOWS) {
  test(`T-478 ${flow}: a tela seguinte que não abre é carregada por inteiro, uma vez, com a confirmação`, async ({
    page,
    request,
  }) => {
    // Arrange
    const documents = countDocuments(page);
    const writes = recordWrites(page);
    await refuseNewHistoryEntries(page);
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
    await refuseNewHistoryEntries(page);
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
