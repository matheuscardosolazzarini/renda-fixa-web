import { expect, type Page } from '@playwright/test';
import { mockWallet } from './support/carteira-simulada';
import { layoutShift, MAX_CLS, watchLayoutShift } from './support/deslocamento';
import { APP_URL } from './support/servers';
import { test } from './support/sessao-simulada';
import { hiddenNote, startHidden } from './support/valores-escondidos';

// CLS no carregamento (DESIGN.md, seção 8: nada pula de lugar). Com a API atrasada em 800 ms, o esqueleto nunca tem a
// altura exata do conteúdo (depende de quantos investimentos há), e o rodapé do shell, visível, descia quando os dados
// chegavam: CLS de 0,19 em Meus investimentos (1350x940) e de 0,089 em Depósitos (390x900). Agora o rodapé fica escondido
// (ocupando o mesmo lugar) enquanto a página está `aria-busy`, e o esqueleto da data tem a altura da linha de verdade.
// Respostas simuladas no navegador (`page.route`): não depende da stack da API.

const API_DELAY_MS = 800;

const footerVisibility = (page: Page): Promise<string> =>
  page.locator('.rf-shell__footer').evaluate((element) => getComputedStyle(element).visibility);

const cases = [
  { path: '/investimentos', name: 'Meus investimentos', viewport: { width: 1350, height: 940 }, ready: 'rf-table' },
  { path: '/depositos', name: 'Depósitos', viewport: { width: 390, height: 900 }, ready: 'rf-table' },
] as const;

// Os dois modos: com movimento permitido o rodapé some e volta com atraso; com movimento reduzido, na hora.
const motions = [
  { reducedMotion: 'reduce', motion: 'movimento reduzido' },
  { reducedMotion: 'no-preference', motion: 'movimento permitido' },
] as const;

// Com "Esconder valores" ligado (T-468), a linha que diz como mostrar os valores tem o lugar guardado no esqueleto.
const choices = [
  { hidden: false, choice: '' },
  { hidden: true, choice: ', com os valores escondidos (T-468)' },
] as const;

const runs = cases.flatMap((item) =>
  motions.flatMap((motion) => choices.map((choice) => ({ ...item, ...motion, ...choice }))),
);

for (const { path, name, viewport, ready, reducedMotion, motion, hidden, choice } of runs) {
  test.describe(`${name} em ${String(viewport.width)}x${String(viewport.height)}, ${motion}${choice}`, () => {
    test.use({ viewport, reducedMotion });

    test('com a API lenta, o CLS fica perto de zero e o rodapé só aparece com a página pronta', async ({ page }) => {
      // Arrange: a API só responde depois de o rodapé ter sido visto escondido, por mais lenta que a máquina esteja
      let release = (): void => undefined;
      await mockWallet(page, API_DELAY_MS, new Promise((resolve) => (release = resolve)));
      await page.addInitScript(watchLayoutShift);
      if (hidden) await startHidden(page);

      // Act
      await page.goto(`${APP_URL}${path}`);
      await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();

      // Assert: o rodapé some enquanto carrega e volta com a página pronta. Espera o estado em vez de ler uma vez: a
      // troca de visibility tem transição, e uma leitura única logo depois do primeiro aria-busy corria contra ela.
      await expect
        .poll(() => footerVisibility(page), { message: 'o rodapé deveria ficar escondido durante o carregamento' })
        .toBe('hidden');
      release();
      await expect(page.locator(ready).first()).toBeVisible();
      await expect
        .poll(() => footerVisibility(page), { message: 'o rodapé deveria voltar com a página pronta' })
        .toBe('visible');
      await expect(hiddenNote(page)).toHaveCount(hidden ? 1 : 0);
      const cls = await layoutShift(page);
      expect(cls, 'CLS do carregamento').toBeLessThan(MAX_CLS);
    });
  });
}

test.describe('Meus investimentos em 1350x940 (esqueleto)', () => {
  test.use({ viewport: { width: 1350, height: 940 } });

  test('o conteúdo não desce quando os dados chegam (a linha da data tem a altura da linha de verdade)', async ({
    page,
  }) => {
    // Arrange
    await mockWallet(page, API_DELAY_MS);
    await page.goto(`${APP_URL}/investimentos`);
    await expect(page.locator('.rf-investments__skeleton')).toBeVisible();
    const content = page.locator('.rf-investments__content');
    const before = (await content.boundingBox())?.y ?? Number.NaN;

    // Act
    await expect(page.locator('rf-table')).toBeVisible();
    const after = (await content.boundingBox())?.y ?? Number.NaN;

    // Assert
    expect(Math.abs(after - before), 'o conteúdo mudou de lugar').toBeLessThan(0.5);
  });
});

// W8: a conferência da sessão também é carregamento. O "Só um momento…" não pode ficar sob `aria-busy`, então quem esconde
// o rodapé ali é o shell; sem isso ele ficava à vista, no meio da tela, até a página chegar.
test('enquanto a sessão é conferida, o rodapé espera invisível, como no carregamento da página', async ({ page }) => {
  // Arrange: a renovação fica sem resposta
  await page.route('**/api/auth/refresh', () => undefined);

  // Act
  await page.goto(`${APP_URL}/depositos`);
  await expect(page.getByText('Só um momento…')).toBeVisible();

  // Assert
  await expect.poll(() => footerVisibility(page), { message: 'o rodapé à vista durante a conferência' }).toBe('hidden');
});
