import { expect, type Page } from '@playwright/test';
import { test } from '../support/session';
import { getAssetProjection, money } from '../support/api';
import { CDB_NAME, FIXED_DATE, FUTURE_DATE, TESOURO_NAME } from '../support/e2e-data';
import { overflow, useBrowserFont200 } from '../support/fonte';
import { findAsset } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// Nenhuma quebra no meio de um valor, de uma data ou entre os centavos e o asterisco, com os dados `E2E-` da API, em
// 390, 360 e 320 px, com a fonte do navegador em 200%; e "cerca de" nos valores da tabela de depósitos projetados.
// Nenhum valor de dinheiro é escrito aqui: a API dá os números (D-13).

const NO_BREAK_SPACE = ' ';

/**
 * Cada valor ("+ R$ 103,50", "− R$ 18,11", "R$ 1.000,00") e cada data (dd/mm/aaaa) do texto da tabela de depósitos que
 * ficou partido em duas linhas. Volta a lista do que quebrou, vazia quando nada quebrou.
 */
async function brokenValues(page: Page): Promise<string[]> {
  return page.locator('rf-detail-deposits').evaluate((root, nbsp) => {
    const pattern = new RegExp(`(?:[+−]${nbsp})?R\\$${nbsp}[\\d.]+,\\d{2}|\\d{2}/\\d{2}/\\d{4}`, 'g');
    const broken: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      for (const match of text.matchAll(pattern)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const lines = new Set(Array.from(range.getClientRects()).map((rect) => Math.round(rect.top)));
        if (lines.size > 1) {
          broken.push(match[0]);
        }
      }
    }
    return broken;
  }, NO_BREAK_SPACE);
}

/** O asterisco está na mesma linha do valor que ele marca (não sozinho numa linha abaixo). */
async function noteBesideValue(page: Page, container: string, valueSelector: string): Promise<void> {
  const value = await page.locator(`${container} ${valueSelector}`).first().boundingBox();
  const note = await page
    .locator(`${container} .rf-amount__note, ${container} .rf-detail-deposits__note`)
    .first()
    .boundingBox();
  expect(value, 'o valor não foi desenhado').not.toBeNull();
  expect(note, 'o asterisco não foi desenhado').not.toBeNull();
  if (value && note) {
    expect(
      Math.abs(value.y + value.height / 2 - (note.y + note.height / 2)),
      'o asterisco foi para outra linha, longe do valor',
    ).toBeLessThan(note.height);
  }
}

for (const width of [390, 360, 320]) {
  for (const bigFont of [false, true]) {
    const scenario = `${String(width)} px${bigFont ? ' com a fonte em 200%' : ''}`;

    test.describe(`Detalhe e Início em ${scenario}`, () => {
      test.use({ viewport: { width, height: 800 } });

      test(`a tabela de depósitos do CDB não parte valor nem data e não cria rolagem horizontal, em ${scenario}`, async ({
        page,
        request,
      }) => {
        // Arrange
        const asset = await findAsset(request, CDB_NAME);
        await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
        await expect(page.getByRole('heading', { name: 'Seus depósitos' })).toBeVisible();

        // Act
        if (bigFont) {
          await useBrowserFont200(page);
        }

        // Assert
        const { scrollWidth, clientWidth } = await overflow(page);
        expect(scrollWidth, 'rolagem horizontal no Detalhe').toBeLessThanOrEqual(clientWidth);
        expect(await brokenValues(page), 'valores ou datas partidos em duas linhas').toEqual([]);

        // Assert: a legenda da barra só quebra depois do "R$" (o número em si fica numa linha só)
        const legendBroken = await page.locator('.rf-composition-bar__amount').evaluateAll((amounts) =>
          amounts.flatMap((amount) => {
            const number = amount.lastChild;
            if (number === null) {
              return [];
            }
            const range = document.createRange();
            range.selectNodeContents(number);
            const lines = new Set(Array.from(range.getClientRects()).map((rect) => Math.round(rect.top)));
            return lines.size > 1 ? [number.textContent ?? ''] : [];
          }),
        );
        expect(legendBroken, 'valores da legenda partidos no meio').toEqual([]);

        // Assert: com a fonte grande o rótulo de cada célula vai para cima do valor (uma coluna só), sem sobrepor
        if (bigFont && width <= 390) {
          const columns = await page
            .locator('rf-detail-deposits tbody td')
            .evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell).gridTemplateColumns.split(' ').length));
          expect(columns.length).toBeGreaterThan(0);
          expect(columns, 'as células seguem em duas colunas com a fonte em 200%').toEqual(columns.map(() => 1));
        }
      });

      test(`o asterisco do Tesouro fica junto do valor no Detalhe (hero e tabela) e na Início, em ${scenario}`, async ({
        page,
        request,
      }) => {
        // Arrange
        const asset = await findAsset(request, TESOURO_NAME);
        await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
        await expect(page.getByRole('heading', { name: 'Seus depósitos' })).toBeVisible();

        // Act
        if (bigFont) {
          await useBrowserFont200(page);
        }

        // Assert: o número do Detalhe e o valor de cada depósito (o `nowrap` não se parte)
        await noteBesideValue(page, 'rf-detail-today', '.rf-amount__cents');
        const lines = await page.locator('rf-detail-deposits .rf-detail-deposits__nowrap').evaluateAll((spans) =>
          spans.map((span) => {
            const range = document.createRange();
            range.selectNodeContents(span);
            return new Set(Array.from(range.getClientRects()).map((rect) => Math.round(rect.top / 4))).size;
          }),
        );
        expect(lines.length).toBeGreaterThan(0);
        expect(lines, 'valor e asterisco do depósito em mais de uma linha').toEqual(lines.map(() => 1));
        expect(await brokenValues(page)).toEqual([]);

        // Act e Assert: o cartão do Tesouro na Início
        await page.goto(`${APP_URL}/inicio?data=${FIXED_DATE}`);
        const card = page
          .getByRole('listitem')
          .filter({ has: page.getByRole('link', { name: TESOURO_NAME, exact: true }) });
        await expect(card).toBeVisible();
        if (bigFont) {
          await useBrowserFont200(page);
        }
        await noteBesideValue(page, 'rf-home-summary', '.rf-amount__cents');
        const cardNote = await card.locator('.rf-amount__note').boundingBox();
        const cardCents = await card.locator('.rf-amount__main').first().boundingBox();
        expect(cardNote, 'o asterisco do cartão não foi desenhado').not.toBeNull();
        if (cardNote && cardCents) {
          expect(Math.abs(cardCents.y + cardCents.height / 2 - (cardNote.y + cardNote.height / 2))).toBeLessThan(
            cardNote.height,
          );
        }
        const { scrollWidth, clientWidth } = await overflow(page);
        expect(scrollWidth, 'rolagem horizontal na Início').toBeLessThanOrEqual(clientWidth);
      });
    });
  }
}

test.describe('"cerca de" na tabela de depósitos projetados (1280 px)', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('com uma data futura, Rendeu e o Imposto de Renda levam "cerca de"; no CDB do dia exato não', async ({
    page,
    request,
  }) => {
    // Arrange
    const asset = await findAsset(request, CDB_NAME);
    const projected = await getAssetProjection(request, asset.id, FUTURE_DATE);
    const exact = await getAssetProjection(request, asset.id, FIXED_DATE);
    expect(projected.positions.every((position) => position.isProjected)).toBe(true);
    expect(exact.positions.some((position) => position.isProjected || position.isEstimated)).toBe(false);

    // Act
    await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FUTURE_DATE}`);
    const rows = page.getByRole('table', { name: 'Seus depósitos' }).getByRole('row');
    await expect(rows).toHaveCount(projected.positions.length + 1);

    // Assert: a coluna "Rendeu" começa com "cerca de" e a linha de imposto também, só quando o imposto é maior que zero
    const yieldCells = page.locator('rf-detail-deposits td[data-label="Rendeu"]');
    await expect(yieldCells).toHaveCount(projected.positions.length);
    for (const [index, cell] of (await yieldCells.all()).entries()) {
      await expect(cell).toContainText('cerca de');
      const taxed = projected.positions.some((position) => position.taxAmount > 0);
      if (taxed) {
        expect(await cell.innerText(), `linha ${String(index)}`).toMatch(/cerca de [−+]/);
      }
    }
    const taxedPosition = projected.positions.find((position) => position.taxAmount > 0);
    if (taxedPosition) {
      await expect(page.getByText(`${money(taxedPosition.taxAmount)} de Imposto de Renda`).first()).toContainText(
        'cerca de',
      );
    }

    // Act e Assert: numa data exata nada leva "cerca de" em Rendeu
    await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
    await expect(page.locator('rf-detail-deposits td[data-label="Rendeu"]').first()).toBeVisible();
    await expect(
      page.locator('rf-detail-deposits td[data-label="Rendeu"]').filter({ hasText: 'cerca de' }),
    ).toHaveCount(0);
  });
});
