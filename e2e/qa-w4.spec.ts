import { expect, type Page } from '@playwright/test';
import { test } from './support/fonte-do-navegador';
import { overflow } from './support/fonte';
import { APP_URL } from './support/servers';
import { isAuthRequest } from './support/sessao-simulada';
import { openStory, settle } from './support/storybook';

// Correções do QA exploratório da W4 (docs/QA-W4.md, seção 3), medidas no navegador. Sem API: as respostas são
// simuladas com `page.route`. A fonte do navegador em 200% é a preferência real do perfil (fixture `bigFontPage`).

const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const MIN_RATE_INPUT_PX = 96;

function envelope(data: unknown): string {
  return JSON.stringify({ statusCode: 200, success: true, message: null, data });
}

function asset(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: ASSET_ID,
    name: 'Reserva',
    issuer: 'Banco XYZ',
    assetType: 'Cdb',
    indexType: 'Ipca',
    rate: 6.5,
    issueDate: '2026-01-01',
    maturityDate: '2027-01-01',
    ...overrides,
  };
}

/** Responde `/api` com o que o teste pede; o que ele não pede volta `null` (200). */
async function mockApi(page: Page, answer: (pathname: string) => unknown, delayMs = 0): Promise<void> {
  await page.route('**/api/**', async (route) => {
    if (isAuthRequest(route)) return route.fallback();
    const { pathname } = new URL(route.request().url());
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    await route.fulfill({ contentType: 'application/json', body: envelope(answer(pathname)) });
  });
}

/** Navegação do lado do cliente (como um link): o Router ouve `popstate`, e o foco da troca de rota roda. */
async function clientNavigate(page: Page, path: string): Promise<void> {
  await page.evaluate((url) => {
    window.history.pushState({}, '', url);
    window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  }, path);
}

interface FieldLayout {
  readonly inputWidth: number;
  /** Quanto cada parte do campo passa da moldura, em px (positivo é estouro). */
  readonly spill: number[];
  readonly page: { scrollWidth: number; clientWidth: number };
}

async function measureRateField(page: Page): Promise<FieldLayout> {
  await settle(page);
  return page.evaluate(() => {
    const input = document.querySelector<HTMLElement>('input[data-field="rate"]');
    const frame = input?.closest('.rf-field__frame');
    if (!input || !frame) throw new Error('Campo da taxa não encontrado.');
    const box = frame.getBoundingClientRect();
    return {
      inputWidth: input.getBoundingClientRect().width,
      spill: Array.from(frame.children).map((part) => part.getBoundingClientRect().right - box.right),
      page: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth },
    };
  });
}

function expectUsableField(layout: FieldLayout): void {
  expect(layout.inputWidth, 'largura do <input> da taxa').toBeGreaterThanOrEqual(MIN_RATE_INPUT_PX);
  for (const spill of layout.spill) {
    expect(spill, 'parte do campo além da moldura').toBeLessThanOrEqual(0.5);
  }
  expect(layout.page.scrollWidth, 'rolagem horizontal da página').toBeLessThanOrEqual(layout.page.clientWidth);
}

test.describe('QA-W4-01: a taxa com prefixo e sufixo, com a fonte do navegador em 200%', () => {
  for (const width of [360, 390]) {
    test(`cadastro com Inflação mais uma taxa em ${String(width)} px mantém o campo da taxa com largura útil e sem rolagem horizontal`, async ({
      bigFontPage: page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 });
      await mockApi(page, () => null);
      await page.goto(`${APP_URL}/investimentos/novo`);

      // Act
      await page.locator('rf-choice label', { hasText: 'Inflação mais uma taxa' }).click();
      const layout = await measureRateField(page);

      // Assert
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
      expectUsableField(layout);
    });

    test(`edição de um título Ipca em ${String(width)} px mantém o campo da taxa com largura útil e sem rolagem horizontal`, async ({
      bigFontPage: page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 });
      await mockApi(page, (pathname) => (pathname.endsWith(ASSET_ID) ? asset() : null));

      // Act
      await page.goto(`${APP_URL}/investimentos/${ASSET_ID}/editar`);
      await expect(page.locator('input[data-field="rate"]')).toHaveCount(1);
      const layout = await measureRateField(page);

      // Assert
      expectUsableField(layout);
    });
  }
});

test.describe('QA-W4-02: o foco fica no <h1> depois que a tela carrega', () => {
  test('na edição o foco permanece no h1 depois que o investimento carrega', async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 });
    await mockApi(page, (pathname) => (pathname.endsWith(ASSET_ID) ? asset() : null), 600);
    await page.goto(`${APP_URL}/inicio`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Act
    await clientNavigate(page, `/investimentos/${ASSET_ID}/editar`);
    await expect(page.getByRole('heading', { level: 1, name: 'Editar investimento' })).toBeVisible();
    await expect(page.locator('input[data-field="rate"]')).toBeVisible();
    await settle(page);

    // Assert
    await expect(page.locator('main h1')).toHaveText('Editar investimento');
    await expect(page.locator('main h1')).toBeFocused();
  });

  for (const [name, path] of [
    ['Cadastrar investimento', '/investimentos/novo'],
    ['Registrar depósito', '/depositos/novo'],
    ['Meus investimentos', '/investimentos'],
    ['Depósitos', '/depositos'],
  ] as const) {
    test(`em ${name} o foco continua no h1 depois que a leitura termina`, async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 800 });
      await mockApi(page, () => [], 600);
      await page.goto(`${APP_URL}/inicio`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      // Act
      await clientNavigate(page, path);
      await expect(page.getByRole('heading', { level: 1, name })).toBeFocused();
      await page.waitForTimeout(900);
      await settle(page);

      // Assert
      await expect(page.locator('main h1')).toBeFocused();
    });
  }
});

test.describe('QA-W4-03: F5 e Voltar na falha parcial não trazem o cadastro vazio', () => {
  test('recarregar a falha parcial abre o Detalhe do título salvo e Voltar vai à lista, sem cadastrar de novo', async ({
    page,
  }) => {
    // Arrange: o título é salvo e o depósito é recusado (400)
    const saved = asset({
      name: 'QA F5',
      indexType: 'Cdi',
      rate: 100,
      issueDate: '2025-01-02',
      maturityDate: '2035-01-02',
    });
    let assetPosts = 0;
    await page.route('**/api/**', async (route) => {
      if (isAuthRequest(route)) return route.fallback();
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (request.method() === 'POST' && pathname === '/api/Assets') {
        assetPosts += 1;
        return route.fulfill({ status: 201, contentType: 'application/json', body: envelope(saved) });
      }
      if (request.method() === 'POST' && pathname === '/api/Positions') {
        return route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ statusCode: 400, success: false, message: 'Data fora da vigência.', data: null }),
        });
      }
      const data = pathname === `/api/Assets/${ASSET_ID}` ? saved : pathname === '/api/Assets' ? [saved] : null;
      return route.fulfill({ contentType: 'application/json', body: envelope(data) });
    });
    await page.goto(`${APP_URL}/investimentos`);
    await page.goto(`${APP_URL}/investimentos/novo`);
    await page.getByLabel('Como você quer chamar este investimento').fill('QA F5');
    await page.getByText('CDB', { exact: true }).click();
    await page.getByLabel('Banco ou emissor').fill('Banco XYZ');
    await page.getByText('Uma porcentagem do CDI', { exact: true }).click();
    await page.getByLabel('Quanto do CDI, em % do CDI').fill('100');
    await page.getByLabel('Data da emissão').fill('2025-01-02');
    await page.getByLabel('Data do vencimento').fill('2035-01-02');
    await page.getByLabel('Valor, em reais').fill('10,00');
    await page.getByLabel('Data do depósito').fill('2026-11-03');
    await page.getByRole('button', { name: 'Cadastrar investimento' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Investimento salvo');

    // Act
    await page.reload();

    // Assert: F5 abre o Detalhe do título salvo, não o cadastro vazio
    await expect(page).toHaveURL(`${APP_URL}/investimentos/${ASSET_ID}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastrar investimento' })).toHaveCount(0);

    // Act
    await page.goBack();

    // Assert: Voltar vai à lista, e o título foi cadastrado uma vez só
    await expect(page).toHaveURL(`${APP_URL}/investimentos`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meus investimentos');
    expect(assetPosts).toBe(1);
  });
});

test.describe('QA-W4-04: diálogo de exclusão com nome longo e sem espaço', () => {
  for (const width of [390, 360]) {
    test(`diálogo de exclusão com nome sem espaço quebra o texto e mantém os botões dentro da tela a ${String(width)} px`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 800 });
      await openStory(page, 'componentes-diálogo-de-confirmação--nome-longo');

      // Act
      await page.getByRole('button', { name: 'Abrir confirmação' }).click();
      const dialog = page.getByRole('alertdialog');
      await expect(dialog).toBeVisible();
      await settle(page);

      // Assert
      const layout = await dialog.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const content = element.querySelector('.rf-confirm-dialog__content');
        return {
          dialog: { left: box.left, right: box.right },
          contentScroll: content?.scrollWidth ?? -1,
          contentClient: content?.clientWidth ?? -1,
          buttons: Array.from(element.querySelectorAll('button')).map((button) => {
            const rect = button.getBoundingClientRect();
            return { text: button.textContent.trim(), left: rect.left, right: rect.right, scroll: button.scrollWidth };
          }),
          viewport: window.innerWidth,
        };
      });
      expect(layout.contentScroll, 'o conteúdo do diálogo passa da própria largura').toBeLessThanOrEqual(
        layout.contentClient,
      );
      expect(layout.dialog.right).toBeLessThanOrEqual(layout.viewport);
      expect(layout.buttons.map((button) => button.text)).toEqual(['Cancelar', 'Excluir investimento']);
      for (const button of layout.buttons) {
        expect(button.left, `${button.text} começa antes do diálogo`).toBeGreaterThanOrEqual(layout.dialog.left - 0.5);
        expect(button.right, `${button.text} passa do diálogo`).toBeLessThanOrEqual(layout.dialog.right + 0.5);
        expect(button.right, `${button.text} passa da tela`).toBeLessThanOrEqual(layout.viewport);
      }
    });
  }

  test('com a fonte em 200% e 360 x 740 px, o diálogo rola e o botão de excluir fica alcançável', async ({
    bigFontPage: page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 360, height: 740 });
    await openStory(page, 'componentes-diálogo-de-confirmação--nome-longo');
    await page.getByRole('button', { name: 'Abrir confirmação' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await settle(page);

    // Act
    const confirm = dialog.getByRole('button', { name: 'Excluir investimento' });
    await confirm.scrollIntoViewIfNeeded();
    const box = await confirm.boundingBox();
    const dialogBox = await dialog.boundingBox();

    // Assert
    expect(dialogBox?.height ?? Infinity, 'o diálogo passa da altura da tela').toBeLessThanOrEqual(740);
    expect(box, 'botão de excluir').not.toBeNull();
    expect(box?.y ?? -1, 'o botão de excluir começa acima da tela').toBeGreaterThanOrEqual(0);
    expect((box?.y ?? Infinity) + (box?.height ?? 0), 'o botão de excluir termina abaixo da tela').toBeLessThanOrEqual(
      740,
    );
  });
});

test.describe('QA-W4-06: valores longos a 360 px com a fonte em 200%', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('lista de depósitos com valor de 10 dígitos não gera rolagem horizontal a 360 px e fonte a 200%', async ({
    bigFontPage: page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 360, height: 800 });
    await mockApi(page, (pathname) =>
      /\/positions$/i.test(pathname)
        ? [
            {
              id: '10000000-0000-4000-8000-000000000001',
              assetId: ASSET_ID,
              investedAmount: 9999999999.99,
              applicationDate: '2026-06-01',
            },
          ]
        : /\/assets$/i.test(pathname)
          ? [asset({ indexType: 'Cdi' })]
          : null,
    );

    // Act
    await page.goto(`${APP_URL}/depositos`);
    await expect(page.locator('rf-table')).toBeVisible();
    await settle(page);

    // Assert
    const { scrollWidth, clientWidth } = await overflow(page);
    expect(scrollWidth, 'rolagem horizontal em Depósitos').toBeLessThanOrEqual(clientWidth);
    const value = await page.locator('td[data-label="Valor"] .rf-table__value').textContent();
    expect(value?.replace(/\s/g, ' ')).toBe('R$ 9.999.999.999,99');
  });

  test('lista de investimentos com valor de 16 dígitos não gera rolagem horizontal a 360 px e fonte a 200%', async ({
    bigFontPage: page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 360, height: 800 });
    const invested = 1234567890123456;
    const position = {
      positionId: '10000000-0000-4000-8000-000000000001',
      assetId: ASSET_ID,
      investedAmount: invested,
      grossAmount: invested,
      grossYield: 0,
      taxRate: 0,
      taxAmount: 0,
      netAmount: invested,
      elapsedDays: 1,
      businessDays: 1,
      iofRate: 0,
      iofAmount: 0,
      isEstimated: false,
      referenceDate: '2026-11-30',
      applicationDate: '2026-06-01',
      isProjected: false,
      netYield: 0,
      nextTaxRate: 0,
      nextTaxRateDate: '2026-12-01',
      iofFreeDate: null,
    };
    await mockApi(page, (pathname) =>
      /portfolio\/summary$/i.test(pathname)
        ? {
            totalInvestedAmount: invested,
            totalGrossAmount: invested,
            totalGrossYield: 0,
            totalTaxAmount: 0,
            totalIofAmount: 0,
            totalNetAmount: invested,
            totalNetYield: 0,
            positionCount: 1,
            byAssetType: [
              { assetType: 'Cdb', positionCount: 1, totalInvestedAmount: invested, totalNetAmount: invested },
            ],
            referenceDate: '2026-11-30',
            isProjected: false,
            positions: [{ asset: asset({ indexType: 'Cdi' }), projection: position }],
            byAsset: [
              {
                assetId: ASSET_ID,
                positionCount: 1,
                totalInvestedAmount: invested,
                totalGrossAmount: invested,
                totalGrossYield: 0,
                totalTaxAmount: 0,
                totalIofAmount: 0,
                totalNetAmount: invested,
                totalNetYield: 0,
              },
            ],
          }
        : /\/assets$/i.test(pathname)
          ? [asset({ indexType: 'Cdi' })]
          : null,
    );

    // Act
    await page.goto(`${APP_URL}/investimentos`);
    await expect(page.locator('rf-table')).toBeVisible();
    await settle(page);

    // Assert
    const { scrollWidth, clientWidth } = await overflow(page);
    expect(scrollWidth, 'rolagem horizontal em Meus investimentos').toBeLessThanOrEqual(clientWidth);
    const values = await page.locator('td .rf-table__value').allTextContents();
    expect(values.map((value) => value.replace(/\s/g, ' ').trim())).toContain('R$ 1.234.567.890.123.456,00');
  });
});

test.describe('QA-W4-07: o título da tela não quebra palavra a 360 px com a fonte em 200%', () => {
  for (const [name, path] of [
    ['Cadastrar investimento', '/investimentos/novo'],
    ['Meus investimentos', '/investimentos'],
    ['Registrar depósito', '/depositos/novo'],
  ] as const) {
    test(`o h1 "${name}" quebra só entre palavras`, async ({ bigFontPage: page }) => {
      // Arrange
      await page.setViewportSize({ width: 360, height: 800 });
      await mockApi(page, () => []);

      // Act
      await page.goto(`${APP_URL}${path}`);
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      await settle(page);

      // Assert: cada palavra do título ocupa uma linha só
      const brokenWords = await page.locator('main h1').evaluate((heading) => {
        const node = heading.firstChild;
        if (node?.nodeType !== Node.TEXT_NODE) throw new Error('O título deveria ser um texto simples.');
        const text = node.textContent ?? '';
        const broken: string[] = [];
        for (const match of text.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const lines = new Set(Array.from(range.getClientRects()).map((rect) => Math.round(rect.top)));
          if (lines.size > 1) broken.push(match[0]);
        }
        return broken;
      });
      expect(brokenWords, 'palavras do título partidas em duas linhas').toEqual([]);
    });
  }
});
