import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { openStory, readStories } from './support/storybook';

const stories = readStories();
const COMPONENTS_DIRECTORY = join(process.cwd(), 'src', 'app', 'shared', 'ui');

test.describe('histórias do Storybook', () => {
  test('T-61 cada componente de shared/ui tem pelo menos uma história', () => {
    // Arrange
    const components = readdirSync(COMPONENTS_DIRECTORY, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name.startsWith('rf-'))
      .map((entry) => entry.name);

    // Act
    const withoutStory = components.filter(
      (component) => !stories.some((story) => story.importPath.includes(`/shared/ui/${component}/`)),
    );

    // Assert
    // W4 acrescenta rf-checkbox e rf-confirm-dialog ao design system; W5, o rf-monthly-bars (14º, P4);
    // W9, o rf-money (15º, P4).
    expect(components).toHaveLength(15);
    expect(withoutStory).toEqual([]);
  });

  test('T-61 o índice tem as histórias, não só páginas de documentação', () => {
    // Arrange e Act e Assert
    expect(stories.length).toBeGreaterThanOrEqual(8);
    expect(stories.every((story) => story.id.includes('--'))).toBe(true);
  });

  for (const story of stories) {
    test(`T-61 "${story.title} / ${story.name}" abre sem erro no console e o play termina sem exceção`, async ({
      page,
    }) => {
      // Arrange e Act: openStory espera o storyRendered (depois do play) e falha com as exceções do preview
      const probe = await openStory(page, story.id);

      // Assert
      await expect(page.locator('#storybook-root > *').first()).toBeAttached();
      expect(probe.consoleErrors).toEqual([]);
    });
  }
});
