import { expect, type Page } from '@playwright/test';
import { test } from './support/sessao-simulada';
import { APP_URL } from './support/servers';
import { settle } from './support/storybook';

// R2: na troca de rota o foco vai ao <h1> da tela nova (WCAG 2.4.3 e 3.2.3, ordem de foco e navegação consistente).
// Aqui ficam os testes que não dependem da API. O T-85 (Início com dados) e o T-88 (Detalhe com a resposta atrasada) estão em
// `e2e/api/foco-na-troca-de-rota.spec.ts`, contra a API de verdade.

function heading(page: Page): ReturnType<Page['locator']> {
  return page.locator('main h1');
}

function mainNavigation(page: Page): ReturnType<Page['getByRole']> {
  return page.getByRole('navigation', { name: 'Principal' });
}

async function openHome(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${APP_URL}/inicio`);
  await expect(heading(page)).toHaveText('Início');
}

test.describe('R2: foco no <h1> na troca de rota', () => {
  test('T-86 Voltar do navegador leva o foco ao <h1> da página anterior', async ({ page }) => {
    // Arrange
    await openHome(page);
    await mainNavigation(page).getByRole('link', { name: 'Meus investimentos' }).click();
    await expect(heading(page)).toHaveText('Meus investimentos');
    await expect(heading(page)).toBeFocused();

    // Act
    await page.goBack();

    // Assert
    await expect(page).toHaveURL(/\/inicio$/);
    await expect(heading(page)).toHaveText('Início');
    await expect(heading(page)).toBeFocused();
  });

  test('no carregamento inicial o foco não vai ao <h1>', async ({ page }) => {
    // Arrange e Act
    await openHome(page);
    await settle(page);
    await settle(page);

    // Assert
    await expect(heading(page)).not.toBeFocused();
    await expect(heading(page)).not.toHaveAttribute('tabindex', /.*/);
  });

  test('não usa anel de foco no <h1> quando a troca veio do mouse (sem :focus-visible)', async ({ page }) => {
    // Arrange
    await openHome(page);

    // Act
    await mainNavigation(page).getByRole('link', { name: 'Meus investimentos' }).click();
    await expect(heading(page)).toBeFocused();

    // Assert
    const matchesFocusVisible = await heading(page).evaluate((element) => element.matches(':focus-visible'));
    expect(matchesFocusVisible).toBe(false);
  });
});

test.describe('R2: com a View Transition rodando (T-87)', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('T-87 com reducedMotion "no-preference" o foco chega ao <h1> novo depois da transição', async ({ page }) => {
    // Arrange: conta as View Transitions que o navegador de fato começa, para provar que o movimento estava ligado
    await page.addInitScript(() => {
      const counter = window as unknown as { __viewTransitions: number };
      counter.__viewTransitions = 0;
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (...args: Parameters<typeof start>) => {
        counter.__viewTransitions += 1;
        return start(...args);
      };
    });
    await openHome(page);

    // Act
    await mainNavigation(page).getByRole('link', { name: 'Meus investimentos' }).click();

    // Assert
    await expect(page).toHaveURL(/\/investimentos$/);
    await expect(heading(page)).toHaveText('Meus investimentos');
    await expect(heading(page)).toBeFocused();
    const transitions = await page.evaluate(
      () => (window as unknown as { __viewTransitions: number }).__viewTransitions,
    );
    expect(transitions, 'a troca de rota usou uma View Transition').toBeGreaterThanOrEqual(1);
  });
});
