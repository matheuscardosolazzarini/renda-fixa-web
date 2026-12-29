import { expect, type Locator, type Page } from '@playwright/test';
import { mockWallet } from './support/carteira-simulada';
import { APP_URL } from './support/servers';
import { simulateSignedOut, test } from './support/sessao-simulada';

// T-490 (resto do QA-W2-05; DESIGN.md, seção 9): no toque o navegador guarda o `:hover` depois de o dedo sair, e por isso
// nenhum estado depende dele. Com mouse, o hover é o de sempre. No molde do T-440, com o app e a carteira simulada.

interface Target {
  readonly name: string;
  readonly path: string;
  readonly find: (page: Page) => Locator;
  /** O que o mouse em cima muda, em tokens. */
  readonly hover: Readonly<Record<string, string>>;
  readonly signedOut?: true;
}

const main = (page: Page): Locator => page.locator('main');

const targets: readonly Target[] = [
  {
    name: 'a aba da navegação',
    path: '/investimentos',
    find: (page) => page.locator('.rf-nav__link:not(.rf-nav__link--active)').first(),
    hover: { color: 'var(--color-text)' },
  },
  {
    name: 'o link da navegação pública',
    path: '/',
    find: (page) => page.locator('.rf-public-nav__link').first(),
    hover: { color: 'var(--color-text)', 'text-decoration-line': 'underline' },
    signedOut: true,
  },
  {
    name: 'o link do rodapé',
    path: '/investimentos',
    find: (page) => page.locator('.rf-shell__footer-link').first(),
    hover: { color: 'var(--color-text)', 'text-decoration-line': 'underline' },
  },
  {
    name: 'o cartão do investimento',
    path: '/inicio',
    find: (page) => main(page).locator('rf-investment-card').first(),
    hover: { 'border-top-color': 'var(--color-border-strong)', 'background-color': 'var(--color-surface-hover)' },
  },
  {
    name: 'o botão do campo de senha',
    path: '/entrar',
    find: (page) => page.locator('.rf-field__action'),
    hover: { color: 'var(--color-accent-hover)' },
    signedOut: true,
  },
];

/** Como estão agora as propriedades que o hover muda. */
const lookOf = (locator: Locator, { hover }: Target): Promise<Record<string, string>> =>
  locator.evaluate((element, properties) => {
    const style = getComputedStyle(element);
    return Object.fromEntries(properties.map((name) => [name, style.getPropertyValue(name)]));
  }, Object.keys(hover));

/** O valor calculado de cada token, lido num elemento solto no fim da página. */
const resolved = (page: Page, values: Readonly<Record<string, string>>): Promise<Record<string, string>> =>
  page.evaluate((wanted) => {
    const probe = document.body.appendChild(document.createElement('span'));
    for (const [name, value] of Object.entries(wanted)) probe.style.setProperty(name, value);
    const style = getComputedStyle(probe);
    const found = Object.fromEntries(Object.keys(wanted).map((name) => [name, style.getPropertyValue(name)]));
    probe.remove();
    return found;
  }, values);

async function open(page: Page, { path, find, signedOut }: Target): Promise<Locator> {
  if (signedOut) await simulateSignedOut(page.context());
  await mockWallet(page);
  await page.goto(`${APP_URL}${path}`);
  const target = find(page);
  await expect(target).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await target.scrollIntoViewIfNeeded();
  return target;
}

test.describe('hover (T-490)', () => {
  for (const target of targets) {
    test(`T-490 com mouse, ${target.name} muda ao passar por cima e volta ao sair`, async ({ page }) => {
      // Arrange
      const element = await open(page, target);
      const atRest = await lookOf(element, target);
      const expected = await resolved(page, target.hover);
      expect(expected, 'o hover muda alguma coisa').not.toEqual(atRest);

      // Act / Assert
      await element.hover();
      await expect.poll(() => lookOf(element, target)).toEqual(expected);
      await page.mouse.move(0, 0);
      await expect.poll(() => lookOf(element, target)).toEqual(atRest);
    });
  }

  test.describe('no toque', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

    for (const target of targets) {
      test(`T-490 depois do toque, ${target.name} volta às cores de repouso`, async ({ page }) => {
        // Arrange: o toque não abre nada, para o elemento continuar na tela
        const element = await open(page, target);
        expect(await page.evaluate(() => matchMedia('(hover: hover)').matches), 'um aparelho sem hover').toBe(false);
        await page.evaluate(() => {
          const stop = (event: Event): void => {
            event.preventDefault();
            event.stopImmediatePropagation();
          };
          document.addEventListener('click', stop, { capture: true });
        });
        const atRest = await lookOf(element, target);

        // Act
        await element.tap();

        // Assert: o Chromium segura o :active por um instante; o :hover fica
        await expect.poll(() => element.evaluate((node) => node.matches(':hover:not(:active)'))).toBe(true);
        expect(await lookOf(element, target)).toEqual(atRest);
      });
    }
  });
});
