import { expect, type Page } from '@playwright/test';
import { test } from '../support/session';
import { getSummary, money } from '../support/api';
import { FIXED_DATE } from '../support/e2e-data';
import { APP_URL } from '../support/servers';

// O número que sobe na Início (CA-26, T-112), contra a API de verdade: o último quadro é o valor que a API devolveu.
// A carteira E2E tem um Tesouro antes do vencimento, então o número leva o asterisco da nota (CA-17).
const NOTE_MARK = '*';

declare global {
  interface Window {
    __amountSeen?: string[];
  }
}

/** Anota, a cada quadro desde a abertura da página, cada texto distinto que o bloco visual do valor mostrou. */
async function recordDrawnTexts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    window.__amountSeen = seen;
    const sample = (): void => {
      const text = document.querySelector('rf-amount .rf-amount__visual')?.textContent.replaceAll(' ', ' ').trim();
      if (text && seen.at(-1) !== text) {
        seen.push(text);
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
}

async function recorded(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__amountSeen ?? []);
}

test.describe('Início com movimento reduzido (CA-26, T-112)', () => {
  test.use({ reducedMotion: 'reduce' });

  test('T-112 o número final aparece no primeiro quadro depois dos dados, sem contagem', async ({ page, request }) => {
    // Arrange
    const { totalNetAmount } = await getSummary(request, FIXED_DATE);
    await recordDrawnTexts(page);

    // Act
    await page.goto(`${APP_URL}/inicio?data=${FIXED_DATE}`);
    await expect(page.locator('rf-amount .rf-amount__visual').first()).toBeVisible();
    await page.waitForTimeout(1200);

    // Assert: nenhum valor intermediário desde o primeiro quadro do número
    expect(await recorded(page)).toEqual([`${money(totalNetAmount)}${NOTE_MARK}`]);
    await expect(page.locator('rf-amount').first().locator('.cdk-visually-hidden').first()).toHaveText(
      `${money(totalNetAmount)} (veja a nota)`,
    );
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test.describe('Início sem movimento reduzido: contraprova do T-112', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('o número sobe de zero até o valor da API e o leitor de tela lê só o valor final', async ({ page, request }) => {
    // Arrange
    const { totalNetAmount } = await getSummary(request, FIXED_DATE);
    await recordDrawnTexts(page);

    // Act
    await page.goto(`${APP_URL}/inicio?data=${FIXED_DATE}`);
    const visual = page.locator('rf-amount .rf-amount__visual').first();
    await expect(visual).toHaveText(`${money(totalNetAmount)}${NOTE_MARK}`);

    // Assert
    const seen = await recorded(page);
    expect(seen[0]).toBe(`${money(0)}${NOTE_MARK}`);
    expect(seen.at(-1)).toBe(`${money(totalNetAmount)}${NOTE_MARK}`);
    await expect(visual).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('rf-amount').first().locator('.cdk-visually-hidden').first()).toHaveText(
      `${money(totalNetAmount)} (veja a nota)`,
    );
  });
});
