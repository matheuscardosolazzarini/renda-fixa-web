import { expect as baseExpect, type Page } from '@playwright/test';

// Com a máquina cheia, abrir o app ou soltar as fontes passa dos 5 s da asserção. Nada aqui mede tempo: o que conta é o que
// mudou de lugar. São os mesmos prazos dos testes de conta (playwright.config.ts).
export const expect = baseExpect.configure({ timeout: 15_000 });
export const TEST_TIMEOUT_MS = 90_000;

/** Segura as fontes do app até a função devolvida ser chamada. Nada mais espera. */
export async function holdFonts(page: Page): Promise<() => void> {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.woff2', async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}

/** As famílias com alguma face neste estado: as do app ou, com `prefix`, as que começam por ele. */
export const familiesIn = (page: Page, status: FontFaceLoadStatus, prefix?: string): Promise<string[]> =>
  page.evaluate(
    ({ wanted, start }) => {
      const app = ['Inter', 'JetBrains Mono', 'Space Grotesk'];
      const names = [...document.fonts]
        .filter((face) => face.status === wanted)
        .map((face) => face.family.replaceAll('"', ''));
      return [...new Set(names)].filter((name) => (start ? name.startsWith(start) : app.includes(name))).sort();
    },
    { wanted: status, start: prefix },
  );
