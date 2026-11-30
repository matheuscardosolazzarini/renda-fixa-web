import { expect, test } from '@playwright/test';
import { openStory, setStoryArgs, settle } from '../support/storybook';

const ID = 'componentes-barra-de-composição--investimento-tipico';

for (const [name, bad] of [
  ['NaN', Number.NaN],
  ['Infinity', Number.POSITIVE_INFINITY],
] as const) {
  test(`amount ${name} não mostra "R$ NaN" nem "∞" e não gera erro de console (QA-W2-03)`, async ({ page }) => {
    // Arrange
    const probe = await openStory(page, ID);

    // Act
    await setStoryArgs(page, ID, {
      total: 100,
      segments: [
        { kind: 'invested', label: 'A', amount: bad },
        { kind: 'net-yield', label: 'B', amount: 30 },
      ],
    });
    await expect(page.locator('svg rect[data-kind]')).toHaveCount(1);
    await settle(page);

    // Assert
    await expect(page.locator('dl')).not.toContainText(/NaN|Infinity|∞/);
    await expect(page.locator('dl')).toContainText('sem valor');
    expect(probe.consoleErrors).toEqual([]);
  });
}

test('total Infinity desenha só o trilho e não gera erro de console (QA-W2-03)', async ({ page }) => {
  // Arrange
  const probe = await openStory(page, ID);

  // Act
  await setStoryArgs(page, ID, { total: Number.POSITIVE_INFINITY });
  await expect(page.locator('svg rect[data-kind]')).toHaveCount(0);
  await settle(page);

  // Assert
  expect(probe.consoleErrors).toEqual([]);
});
