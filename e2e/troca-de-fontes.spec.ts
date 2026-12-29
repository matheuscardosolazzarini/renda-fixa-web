import type { Locator, Page } from '@playwright/test';
import { mockWallet, MOCK_ASSET_ID } from './support/carteira-simulada';
import { layoutShift, MAX_CLS, watchLayoutShift } from './support/deslocamento';
import { test as bigFontTest } from './support/fonte-do-navegador';
import { APP_URL } from './support/servers';
import { simulateSignedOut, test } from './support/sessao-simulada';
import { settle } from './support/storybook';
import { expect, familiesIn, holdFonts, TEST_TIMEOUT_MS } from './support/troca-de-fontes';

// A chegada das fontes não desloca a página (DESIGN.md, seção 5, "Fonte reserva"). O teste segura só os `.woff2`, deixa a
// tela ficar pronta com a reserva e solta as fontes: o que se mexer depois disso é da troca. Antes de medir, ele prova a
// troca pelas fontes que o navegador usou para desenhar o título, lidas pelo protocolo do Chromium.

interface Screen {
  readonly name: string;
  readonly path: string;
  readonly widths: readonly number[];
  /** O que só existe com a tela pronta. */
  readonly ready: (page: Page) => Locator;
  readonly signedOut?: true;
}

const screens: readonly Screen[] = [
  {
    name: 'Apresentação',
    path: '/',
    widths: [360, 390, 1280],
    ready: (page) => page.getByRole('link', { name: 'Começar agora' }).first(),
  },
  { name: 'Início', path: '/inicio', widths: [390, 1280], ready: (page) => page.locator('rf-amount').first() },
  {
    name: 'Meus investimentos',
    path: '/investimentos',
    widths: [390, 1280],
    ready: (page) => page.locator('rf-table'),
  },
  {
    name: 'Detalhe',
    path: `/investimentos/${MOCK_ASSET_ID}`,
    widths: [390, 1280],
    ready: (page) => page.locator('rf-detail-deposits'),
  },
  {
    name: 'Entrar',
    path: '/entrar',
    widths: [390, 1280],
    ready: (page) => page.getByRole('button', { name: 'Entrar' }),
    signedOut: true,
  },
];

/** As fontes com que o navegador desenhou o `<h1>`: a do app vem de arquivo da página; a reserva, da máquina. */
async function drawnFonts(page: Page): Promise<string> {
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { root } = await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'h1' });
  const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
  await session.detach();
  return fonts.map((font) => font.familyName).join(', ');
}

const titleHeight = (page: Page): Promise<number> =>
  page.locator('h1').evaluate((title) => title.getBoundingClientRect().height);

async function expectNoJump(page: Page, screen: Screen): Promise<void> {
  // Arrange: a tela pronta, com a reserva
  if (screen.signedOut) await simulateSignedOut(page.context());
  await mockWallet(page);
  await page.addInitScript(watchLayoutShift);
  const release = await holdFonts(page);
  // `goto` espera o `load`, que espera as fontes: por isso o `commit`.
  await page.goto(`${APP_URL}${screen.path}`, { waitUntil: 'commit' });
  await expect(page.locator('h1')).toBeVisible();
  await expect(screen.ready(page)).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await expect.poll(() => familiesIn(page, 'loading')).toContain('Space Grotesk');
  await twoFrames(page);
  expect(await familiesIn(page, 'loaded'), 'nenhuma fonte do app chegou ainda').toEqual([]);
  const reserve = await drawnFonts(page);
  expect(reserve, 'o título foi desenhado com a reserva').not.toMatch(/Space Grotesk/);
  expect(reserve).not.toBe('');
  const before = { shift: await layoutShift(page), title: await titleHeight(page) };

  // Act
  release();
  await expect.poll(() => familiesIn(page, 'loaded')).toContain('Space Grotesk');
  await settle(page);
  await expect.poll(() => drawnFonts(page), { message: 'o título com a fonte do app' }).toMatch(/^Space Grotesk/);
  await twoFrames(page);

  // Assert
  const shift = await layoutShift(page);
  test.info().annotations.push({
    type: 'deslocamento',
    description: `${reserve}: antes ${before.shift.toFixed(4)}, na troca ${(shift - before.shift).toFixed(4)}`,
  });
  expect.soft(shift - before.shift, 'deslocamento na troca das fontes').toBeLessThan(MAX_CLS);
  expect(await titleHeight(page), 'a altura do título mudou de linhas').toBeCloseTo(before.title, 0);
}

/** Dois quadros desenhados: o navegador já contou os deslocamentos do primeiro. */
const twoFrames = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setTimeout(resolve);
          });
        });
      }),
  );

test.describe('troca de fontes (T-480)', () => {
  test.describe.configure({ timeout: TEST_TIMEOUT_MS });

  for (const screen of screens) {
    for (const width of screen.widths) {
      test(`T-480 ${screen.name} em ${String(width)} px: a chegada das fontes não desloca a página`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: width < 640 ? 844 : 720 });
        await expectNoJump(page, screen);
      });
    }
  }
});

bigFontTest.describe('troca de fontes com a fonte do navegador em 200% (T-481)', () => {
  bigFontTest.describe.configure({ timeout: TEST_TIMEOUT_MS });

  for (const width of [390, 1280]) {
    bigFontTest(
      `T-481 Apresentação em ${String(width)} px: a chegada das fontes não desloca a página`,
      async ({ bigFontPage }) => {
        await bigFontPage.setViewportSize({ width, height: width < 640 ? 844 : 720 });
        await expectNoJump(bigFontPage, screens[0]);
      },
    );
  }
});
