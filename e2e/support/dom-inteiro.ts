import { expect, type Page } from '@playwright/test';

// A prova de que o dado de uma conta não aparece na outra (W8, UI-16) olha o documento inteiro, e não um texto: o título
// da aba, todo o HTML (conteúdo, rótulos, regiões de leitor de tela, diálogos e o contêiner do CDK) e o que está nos
// campos, que o HTML não mostra.

async function wholeDocument(page: Page): Promise<string> {
  return page.evaluate(() => {
    const typed = [...document.querySelectorAll('input, textarea, select')].map(
      (element) => (element as HTMLInputElement).value,
    );
    return [document.title, document.documentElement.outerHTML, ...typed].join('\n').replaceAll('\u00a0', ' ');
  });
}

/** O dado está no documento: a prova de que a conferência de ausência tem o que achar. */
export async function expectShows(page: Page, ...values: string[]): Promise<void> {
  await expect
    .poll(async () => {
      const content = await wholeDocument(page);
      return values.filter((value) => !content.includes(value));
    }, 'o que devia estar na tela e não está')
    .toEqual([]);
}

/** Nada disto está em lugar nenhum do documento. Chamar só depois de a tela assentar. */
export async function expectNothingOf(page: Page, secrets: readonly string[], where: string): Promise<void> {
  const content = await wholeDocument(page);
  expect(
    secrets.filter((secret) => content.includes(secret)),
    `dado de outra conta em ${where}`,
  ).toEqual([]);
}

/**
 * Passa a vigiar o documento: qualquer mudança que traga um dos dados fica registrada, mesmo que suma no quadro seguinte.
 * Devolve quem lê o que apareceu. Vale até a página ser recarregada.
 */
export async function watchFor(page: Page, secrets: readonly string[]): Promise<() => Promise<string[]>> {
  await page.evaluate((watched) => {
    const seen = new Set<string>();
    const look = (): void => {
      const content = `${document.title}\n${document.documentElement.textContent}`.replaceAll('\u00a0', ' ');
      for (const secret of watched) if (content.includes(secret)) seen.add(secret);
    };
    new MutationObserver(look).observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
    look();
    Object.assign(window, { rendeSeen: seen });
  }, secrets);
  return () => page.evaluate(() => [...(window as unknown as { rendeSeen: Set<string> }).rendeSeen]);
}
