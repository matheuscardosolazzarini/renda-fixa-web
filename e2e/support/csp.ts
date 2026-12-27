import { test as base, type BrowserContext, type Page } from '@playwright/test';

// A Content-Security-Policy dos testes contra o Nginx (W8, P8): o `test` daqui reprova qualquer teste em que uma página
// registre `securitypolicyviolation`, em qualquer contexto do navegador do teste, inclusive os criados à mão e as abas de
// `context.newPage()`. Quem espera uma violação a tira da lista com `take()` e diz qual era.

export interface CspViolation {
  /** A diretiva que recusou, como `style-src-attr`. */
  directive: string;
  blocked: string;
  /** Onde a página estava. */
  page: string;
  /** Arquivo e linha de quem tentou, quando o navegador diz. */
  source: string;
  sample: string;
}

export class CspViolations {
  private items: CspViolation[] = [];

  add(violation: CspViolation): void {
    this.items.push(violation);
  }

  list(): readonly CspViolation[] {
    return this.items;
  }

  /** Devolve o que foi registrado e esquece: é como o teste declara o que esperava. */
  take(): CspViolation[] {
    const taken = this.items;
    this.items = [];
    return taken;
  }

  assertNone(): void {
    if (this.items.length === 0) return;
    const lines = this.items.map(
      ({ directive, blocked, page, source, sample }) =>
        `  ${directive}: ${blocked || '(embutido)'} em ${page} ${source} ${sample}`,
    );
    throw new Error(`A página violou a Content-Security-Policy:\n${lines.join('\n')}`);
  }
}

const BINDING = 'rfReportCspViolation';
/** A lista do teste em andamento. Cada processo do Playwright roda um teste por vez. */
let current: CspViolations | undefined;

/**
 * Passa a registrar as violações das páginas do contexto, as abertas e as que vierem. O `test` daqui já faz isso com o
 * que sai de `browser.newContext`; só quem abre outro navegador ou um contexto persistente chama à mão.
 */
export async function watchCsp(context: BrowserContext): Promise<void> {
  await context.exposeBinding(BINDING, (_source, violation: CspViolation) => {
    current?.add(violation);
  });
  // Roda antes de qualquer script da página, e por isso pega o que o HTML trouxer já na leitura.
  await context.addInitScript((binding) => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as Record<string, (violation: CspViolation) => Promise<void>>)[binding];
      void report({
        directive: event.effectiveDirective,
        blocked: event.blockedURI,
        page: location.pathname,
        source: event.sourceFile === '' ? '' : `${event.sourceFile}:${String(event.lineNumber)}`,
        sample: event.sample,
      });
    });
  }, BINDING);
}

/** Uma aba travada não segura o fim do teste. */
const FLUSH_TIMEOUT_MS = 2000;

/** O evento é disparado numa tarefa à parte: uma volta do relógio em cada aba entrega o que faltava. */
export async function flushCsp(context: BrowserContext): Promise<void> {
  const tick = (page: Page): Promise<unknown> =>
    Promise.race([
      page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 0))).catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, FLUSH_TIMEOUT_MS)),
    ]);
  await Promise.all(context.pages().map(tick));
}

export const test = base.extend<{ cspViolations: CspViolations }>({
  // Só abre o navegador quem o usa: um teste só de HTTP não paga por isto.
  browser: [
    async ({ browser }, use) => {
      const newContext = browser.newContext.bind(browser);
      browser.newContext = async (options) => {
        const context = await newContext(options);
        await watchCsp(context);
        return context;
      };
      await use(browser);
      browser.newContext = newContext;
    },
    { scope: 'worker' },
  ],
  context: async ({ context }, use) => {
    await use(context);
    await flushCsp(context);
  },
  cspViolations: [
    async ({}, use) => {
      const violations = new CspViolations();
      current = violations;
      await use(violations);
      current = undefined;
      // Depois de o contexto entregar o que faltava: o que o teste não tirou da lista o reprova.
      violations.assertNone();
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
