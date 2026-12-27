import { expect, type Page } from '@playwright/test';
import { test } from './support/sessao-simulada';
import { APP_URL } from './support/servers';

interface TransitionRecord {
  skipped: boolean;
  ready: 'pending' | 'resolved' | 'rejected';
}

declare global {
  interface Window {
    __rfViewTransitions?: TransitionRecord[];
  }
}

/** Roda antes do app: registra cada `document.startViewTransition` e se o `skipTransition` foi chamado nele. */
function recordViewTransitions(): void {
  const records: TransitionRecord[] = [];
  window.__rfViewTransitions = records;
  const original = document.startViewTransition.bind(document);
  document.startViewTransition = (options?: ViewTransitionUpdateCallback | StartViewTransitionOptions) => {
    const transition = original(options);
    const record: TransitionRecord = { skipped: false, ready: 'pending' };
    const skip = transition.skipTransition.bind(transition);
    transition.skipTransition = () => {
      record.skipped = true;
      skip();
    };
    transition.ready.then(
      () => {
        record.ready = 'resolved';
      },
      () => {
        record.ready = 'rejected';
      },
    );
    records.push(record);
    return transition;
  };
}

async function transitionsCount(page: Page): Promise<number> {
  return page.evaluate(() => window.__rfViewTransitions?.length ?? 0);
}

/** Vai de /inicio para /investimentos pelo menu e devolve as transições criadas nessa troca. */
async function navigateToInvestments(page: Page): Promise<TransitionRecord[]> {
  await page.addInitScript(recordViewTransitions);
  await page.goto(`${APP_URL}/inicio`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const before = await transitionsCount(page);

  await page.getByRole('link', { name: 'Meus investimentos' }).click();

  await expect(page).toHaveURL(/\/investimentos$/);
  await expect.poll(() => transitionsCount(page)).toBeGreaterThan(before);
  return page.evaluate((from) => (window.__rfViewTransitions ?? []).slice(from), before);
}

/** Erros de console e de página (promessa rejeitada sem tratamento aparece como "Uncaught (in promise)"). */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  return errors;
}

test.describe('troca de tela com movimento reduzido', () => {
  test('T-62 navegar de /inicio para /investimentos cria a transição e ela é pulada', async ({ page }) => {
    // Arrange e Act
    const created = await navigateToInvestments(page);

    // Assert
    expect(created).toHaveLength(1);
    expect(created[0]?.skipped).toBe(true);
  });

  test('a transição pulada fica pronta em vez de rejeitada, e a troca de rota não registra erro no console', async ({
    page,
  }) => {
    // Arrange
    const errors = collectErrors(page);

    // Act
    await navigateToInvestments(page);

    // Assert: pular antes de a transição estar pronta rejeitaria `ready` ("AbortError: Transition was skipped")
    await expect.poll(() => page.evaluate(() => window.__rfViewTransitions?.at(-1)?.ready)).toBe('resolved');
    expect(errors.filter((text) => /Transition was skipped|AbortError/.test(text))).toEqual([]);
  });
});

test.describe('contraprova: sem movimento reduzido a transição roda (T-67)', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('T-67 navegar de /inicio para /investimentos cria a transição e ela não é pulada', async ({ page }) => {
    // Arrange e Act
    const created = await navigateToInvestments(page);

    // Assert
    expect(created).toHaveLength(1);
    expect(created[0]?.skipped).toBe(false);
    await expect.poll(() => page.evaluate(() => window.__rfViewTransitions?.at(-1)?.ready)).toBe('resolved');
  });
});
