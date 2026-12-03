import { expect, test, type Locator, type Page } from '@playwright/test';
import { openStory } from '../support/storybook';

const REDUCED = 'componentes-valor--movimento-reduzido';
const RISING = 'componentes-valor--sobe-ate-o-valor';
const WITH_NOTE = 'componentes-valor--com-nota';

declare global {
  interface Window {
    __amountSeen?: string[];
  }
}

/** O texto do bloco visual, com o espaço sem quebra do formatador trocado por espaço comum. */
async function drawn(visual: Locator): Promise<string> {
  return ((await visual.textContent()) ?? '').replaceAll(' ', ' ').trim();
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

test.describe('com movimento reduzido (CA-26, T-112)', () => {
  test.use({ reducedMotion: 'reduce' });

  test('T-112 o número final aparece no primeiro quadro depois da história, sem contagem', async ({ page }) => {
    // Arrange e Act
    await openStory(page, REDUCED);

    // Assert
    expect(await drawn(page.locator('rf-amount .rf-amount__visual'))).toBe('R$ 51.913,12');
    await expect(page.locator('rf-amount .cdk-visually-hidden')).toHaveText(/R\$\s51\.913,12/);
  });

  test('T-112 em nenhum quadro desde a abertura o bloco visual mostra outro valor', async ({ page }) => {
    // Arrange
    await recordDrawnTexts(page);

    // Act
    await openStory(page, REDUCED);
    await page.waitForTimeout(1200);

    // Assert
    expect(await recorded(page)).toEqual(['R$ 51.913,12']);
  });
});

test.describe('contraprova: sem movimento reduzido o número sobe', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('o número começa em zero, chega a R$ 51.913,12 e o leitor de tela lê só o valor final', async ({ page }) => {
    // Arrange
    await recordDrawnTexts(page);

    // Act
    await openStory(page, RISING);
    const visual = page.locator('rf-amount .rf-amount__visual');
    await expect(visual).toHaveText(/R\$\s51\.913,12/);

    // Assert
    const seen = await recorded(page);
    expect(seen[0]).toBe('R$ 0,00');
    expect(seen.at(-1)).toBe('R$ 51.913,12');
    await expect(visual).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('rf-amount .cdk-visually-hidden')).toHaveText(/R\$\s51\.913,12/);
  });
});

test('o asterisco da nota fica no bloco escondido e o leitor de tela ouve "(veja a nota)"', async ({ page }) => {
  // Arrange e Act
  await openStory(page, WITH_NOTE);

  // Assert
  await expect(page.locator('rf-amount .rf-amount__visual .rf-amount__note')).toHaveText('*');
  await expect(page.locator('rf-amount .rf-amount__visual')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('rf-amount .cdk-visually-hidden')).toHaveText(/R\$\s8\.412,07 \(veja a nota\)/);
});
