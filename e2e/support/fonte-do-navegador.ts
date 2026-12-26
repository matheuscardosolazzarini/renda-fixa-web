import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type {
  BrowserContext,
  Page,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
  TestFixture,
} from '@playwright/test';
import { flushCsp, watchCsp } from './csp';
// A sessão simulada vale para a `page` normal do teste; o `bigFontPage` abre o próprio contexto e a liga nele.
import { ACCOUNT_A, signInContext, test as accountTest } from './session';
import { test as base, simulateSignedIn } from './sessao-simulada';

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

/** O fixture `bigFontPage`, com a entrada de conta que a suíte usa: simulada sem a stack, de verdade com ela. */
function bigFontPageFixture(
  enter: (context: BrowserContext) => Promise<void>,
): [
  TestFixture<Page, PlaywrightTestArgs & PlaywrightTestOptions & PlaywrightWorkerArgs & PlaywrightWorkerOptions>,
  { timeout: number },
] {
  return [
    async ({ playwright, browserName, headless, locale, timezoneId, colorScheme, reducedMotion }, use) => {
      const contextOptions = { locale, timezoneId, colorScheme, reducedMotion };

      if (browserName === 'firefox') {
        const browser = await playwright.firefox.launch({
          headless,
          firefoxUserPrefs: { 'font.size.variable.x-western': BROWSER_FONT_PX, 'font.minimum-size.x-western': 0 },
        });
        try {
          // Outro navegador, fora do que o `test` observa sozinho.
          const context = await browser.newContext(contextOptions);
          await watchCsp(context);
          await enter(context);
          await use(await context.newPage());
          await flushCsp(context);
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
        await watchCsp(context);
        await enter(context);
        await use(context.pages()[0] ?? (await context.newPage()));
        await flushCsp(context);
      } finally {
        await context.close();
        rmSync(profile, { recursive: true, force: true });
      }
    },
    { timeout: BROWSER_TIMEOUT_MS },
  ];
}

/** Para os specs sem a stack (Storybook e as telas com a sessão simulada). */
export const test = base.extend<FontFixtures>({
  bigFontPage: bigFontPageFixture(simulateSignedIn),
});

/** Para os specs contra a API de verdade: entra na conta A e o `request` leva o token. */
export const apiTest = accountTest.extend<FontFixtures>({
  bigFontPage: bigFontPageFixture((context) => signInContext(context, ACCOUNT_A)),
});
