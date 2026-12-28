import { expect, type Page } from '@playwright/test';

/**
 * A transição de tela da navegação terminou. Com movimento permitido, o título novo já está no DOM antes disso. Enquanto
 * ela prepara, a página não desenha quadro nenhum, e as animações ligadas à rolagem ainda não valem; enquanto ela anda, a
 * camada dela cobre a página e recebe os cliques. Chame com o título novo já visível: antes disso ela pode não ter começado.
 */
export async function screenTransitionEnded(page: Page): Promise<void> {
  await expect(page.locator('html:active-view-transition')).toHaveCount(0);
}
