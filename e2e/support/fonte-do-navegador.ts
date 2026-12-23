import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test as base, type Page } from '@playwright/test';

// R1 e QA-W3-04: o tamanho de fonte que a pessoa escolhe nas configurações do navegador (não o zoom, não um `<style>`
// posto na página). 32 px é 200% dos 16 px padrão. Cada teste ganha um navegador próprio com essa preferência:
// - Chromium: `webkit.webprefs.default_font_size` no perfil. O headless antigo (`chromium-headless-shell`) ignora o perfil;
//   por isso o canal `chromium`, que é o Chromium completo no modo headless novo.
// - Firefox: `font.size.variable.x-western`, sem tamanho mínimo.
// O `trace: 'retain-on-failure'` do projeto vale também aqui: o Playwright liga o rastro em todo contexto criado pelo
// fixture `playwright`, mesmo fora do controle do fixture `context`.
export const BROWSER_FONT_PX = 32;

// O Chromium às vezes demora a sair depois do teste: com vários abertos e pouca memória, fechar levou de 1 a mais de 58 s, com
// a tela já conferida (QA-W7-01). O fixture tem o seu próprio prazo para abrir e fechar, fora dos 30 s do teste.
const BROWSER_TIMEOUT_MS = 120_000;

interface FontFixtures {
  /** Uma página num navegador com a fonte padrão em 200% (32 px). O tamanho da janela é do teste. */
  bigFontPage: Page;
}

export const test = base.extend<FontFixtures>({
  bigFontPage: [
    async ({ playwright, browserName, headless, locale, timezoneId, colorScheme, reducedMotion }, use) => {
      const contextOptions = { locale, timezoneId, colorScheme, reducedMotion };

      if (browserName === 'firefox') {
        const browser = await playwright.firefox.launch({
          headless,
          firefoxUserPrefs: { 'font.size.variable.x-western': BROWSER_FONT_PX, 'font.minimum-size.x-western': 0 },
        });
        try {
          const context = await browser.newContext(contextOptions);
          await use(await context.newPage());
        } finally {
          await browser.close();
        }
        return;
      }

      const profile = mkdtempSync(join(tmpdir(), 'rende-fonte-'));
      mkdirSync(join(profile, 'Default'));
      writeFileSync(
        join(profile, 'Default', 'Preferences'),
        JSON.stringify({ webkit: { webprefs: { default_font_size: BROWSER_FONT_PX } } }),
      );
      const context = await playwright.chromium.launchPersistentContext(profile, {
        headless,
        channel: 'chromium',
        ...contextOptions,
      });
      try {
        await use(context.pages()[0] ?? (await context.newPage()));
      } finally {
        await context.close();
        rmSync(profile, { recursive: true, force: true });
      }
    },
    { timeout: BROWSER_TIMEOUT_MS },
  ],
});
