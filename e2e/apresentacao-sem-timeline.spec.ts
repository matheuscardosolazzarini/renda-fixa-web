import { expect, test } from '@playwright/test';
import { openPresentation, translucentTexts } from './support/apresentacao';
import { settle } from './support/storybook';

// T-302: um navegador sem `animation-timeline` (Safari antigo): o conteúdo fica visível, sem esperar a rolagem. Os
// navegadores do Playwright suportam o recurso, então a falta de suporte é simulada: as folhas de estilo e os scripts do
// app (os estilos dos componentes vão dentro deles) chegam do servidor de verdade, só com o nome da propriedade trocado
// por um que o navegador não conhece. Assim o `@supports (animation-timeline: view())` dá falso e a declaração some, como
// num navegador que não a conhece. Não é dado da API: nada do conteúdo muda.
test.use({ reducedMotion: 'no-preference' });

test('T-302 sem suporte a animation-timeline o conteúdo fica visível e parado, sem esperar a rolagem', async ({
  page,
}) => {
  // Arrange
  await page.route(/\.(?:js|css)$/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll('animation-timeline', 'rf-timeline-unsupported');
    await route.fulfill({ response, body });
  });

  // Act
  await openPresentation(page);
  await settle(page);
  const timeline = await page
    .locator('section#duvidas > .rf-presentation__inner')
    .evaluate((element) => getComputedStyle(element).animationTimeline);
  // A barra de composição do cartão cresce por tempo (só transform); nenhuma seção entra por animação.
  const entrances = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSAnimation && animation.animationName === 'rf-enter').length,
  );

  // Assert
  expect(timeline, 'a simulação tem de tirar a linha do tempo da rolagem').toBe('auto');
  expect(entrances).toBe(0);
  expect(await translucentTexts(page)).toEqual([]);
});
