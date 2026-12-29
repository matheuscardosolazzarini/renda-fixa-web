import { expect, type Page } from '@playwright/test';
import { test } from './support/sessao-simulada';
import { APP_URL, STORYBOOK_URL } from './support/servers';
import { openStory, storyUrl } from './support/storybook';

/** A página Cores usa as três famílias: Space Grotesk nos títulos, Inter no texto e JetBrains Mono nos nomes. */
const THREE_FAMILIES_STORY = 'fundamentos-cores--paleta';

const FAMILIES = ['500 20px "Space Grotesk"', '400 15px Inter', '400 13px "JetBrains Mono"'];

interface RequestRecord {
  readonly url: string;
  readonly type: string;
}

function recordRequests(page: Page): RequestRecord[] {
  const requests: RequestRecord[] = [];
  page.on('request', (request) => {
    requests.push({ url: request.url(), type: request.resourceType() });
  });
  return requests;
}

/** Famílias do app com pelo menos uma face carregada agora. As reservas (`local()`, sem requisição) ficam de fora. */
async function loadedFamilies(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const loaded = new Set<string>();
    document.fonts.forEach((face) => {
      if (face.status === 'loaded') {
        loaded.add(face.family.replaceAll('"', ''));
      }
    });
    return [...loaded].filter((family) => !family.startsWith('Reserva ')).sort();
  });
}

async function loadFamilies(page: Page): Promise<string[]> {
  await page.evaluate((fonts) => Promise.all(fonts.map((font) => document.fonts.load(font))), FAMILIES);
  return loadedFamilies(page);
}

function expectLocalWoff2Fonts(requests: readonly RequestRecord[], origin: string): void {
  const foreign = requests.filter(
    (request) => !request.url.startsWith(`${origin}/`) && !request.url.startsWith('data:'),
  );
  expect(foreign.map((request) => request.url)).toEqual([]);

  const fonts = requests.filter((request) => request.type === 'font');
  expect(fonts.length).toBeGreaterThanOrEqual(3);
  for (const font of fonts) {
    expect(new URL(font.url).pathname, font.url).toMatch(/\.woff2$/);
  }
  const files = fonts.map((font) => new URL(font.url).pathname);
  for (const family of ['space-grotesk', 'inter', 'jetbrains-mono']) {
    expect(
      files.some((file) => file.includes(family)),
      `fonte ${family} em ${JSON.stringify(files)}`,
    ).toBe(true);
  }
}

test.describe('fontes locais (D-10)', () => {
  test('T-63 na história com as três famílias, todas as requisições são da mesma origem e as fontes são .woff2 locais', async ({
    page,
  }) => {
    // Arrange
    const requests = recordRequests(page);

    // Act
    await openStory(page, THREE_FAMILIES_STORY);
    await page.waitForLoadState('networkidle');
    const usedByThePage = await loadedFamilies(page);
    const loaded = await loadFamilies(page);

    // Assert
    expect(usedByThePage, 'a história precisa usar as três famílias por conta própria').toEqual([
      'Inter',
      'JetBrains Mono',
      'Space Grotesk',
    ]);
    expect(loaded).toEqual(['Inter', 'JetBrains Mono', 'Space Grotesk']);
    expect(requests.some((request) => request.url === storyUrl(THREE_FAMILIES_STORY))).toBe(true);
    expectLocalWoff2Fonts(requests, STORYBOOK_URL);
  });

  test('T-63 no app, depois de document.fonts.load das três, todas as requisições são da mesma origem e as fontes são .woff2 locais', async ({
    page,
  }) => {
    // Arrange
    const requests = recordRequests(page);

    // Act
    await page.goto(`${APP_URL}/inicio`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const loaded = await loadFamilies(page);
    await page.waitForLoadState('networkidle');

    // Assert
    expect(loaded).toEqual(['Inter', 'JetBrains Mono', 'Space Grotesk']);
    expectLocalWoff2Fonts(requests, APP_URL);
  });
});
