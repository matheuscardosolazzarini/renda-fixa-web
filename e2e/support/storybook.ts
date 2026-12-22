import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { STORYBOOK_URL } from './servers';

export interface StoryEntry {
  readonly id: string;
  readonly title: string;
  readonly name: string;
  readonly importPath: string;
}

interface IndexEntry extends StoryEntry {
  readonly type: string;
}

interface StorybookIndex {
  readonly entries: Record<string, IndexEntry>;
}

/** Eventos do canal do preview que contam como falha (a história não renderizou ou o `play` quebrou). */
const FAILURE_EVENTS = ['playFunctionThrewException', 'storyThrewException', 'storyErrored', 'storyMissing'] as const;

interface PreviewEvent {
  readonly name: string;
  readonly detail: string;
}

declare global {
  interface Window {
    __rfPreviewEvents?: PreviewEvent[];
  }
}

/** As histórias do build, lidas do `index.json`. As páginas de documentação (`type: 'docs'`) ficam de fora. */
export function readStories(): readonly StoryEntry[] {
  const file = join(process.cwd(), 'storybook-static', 'index.json');
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    throw new Error(`Sem ${file}. Rode npm run build-storybook antes dos testes (ou use npm run e2e:full).`);
  }
  const index = JSON.parse(text) as StorybookIndex;
  return Object.values(index.entries)
    .filter((entry) => entry.type === 'story')
    .map(({ id, title, name, importPath }) => ({ id, title, name, importPath }));
}

/** A história isolada, sem a interface do Storybook. O `id` leva acentos (`componentes-botão--primario`). */
export function storyUrl(id: string): string {
  return `${STORYBOOK_URL}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`;
}

/**
 * Roda no navegador antes da página: assim que o preview cria o canal (uma atribuição a
 * `__STORYBOOK_ADDONS_CHANNEL__`), escuta os eventos e os guarda em `window.__rfPreviewEvents`.
 */
function watchPreviewChannel(eventNames: string[]): void {
  interface Channel {
    on(name: string, listener: (...args: unknown[]) => void): void;
  }
  const events: PreviewEvent[] = [];
  window.__rfPreviewEvents = events;
  let channel: Channel | undefined;
  Object.defineProperty(window, '__STORYBOOK_ADDONS_CHANNEL__', {
    configurable: true,
    get: () => channel,
    set: (value: Channel) => {
      if (value === channel) {
        return;
      }
      channel = value;
      for (const name of eventNames) {
        value.on(name, (...args: unknown[]) => {
          const detail = args
            .map((arg) => {
              if (typeof arg === 'object' && arg !== null && 'message' in arg) {
                return String(arg.message);
              }
              return typeof arg === 'string' ? arg : JSON.stringify(arg);
            })
            .join(' ');
          events.push({ name, detail });
        });
      }
    },
  });
}

export interface StoryProbe {
  /** Erros de console e exceções da página, desde a abertura. */
  readonly consoleErrors: string[];
}

/**
 * Abre a história e espera o fim do render, inclusive do `play`: o evento `storyRendered` só chega depois dele. Falha
 * com a mensagem do evento se vier `playFunctionThrewException`, `storyThrewException` ou outro da lista.
 */
export async function openStory(page: Page, id: string): Promise<StoryProbe> {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    consoleErrors.push(error.message);
  });

  const terminal = ['storyRendered', ...FAILURE_EVENTS];
  await page.addInitScript(watchPreviewChannel, ['storyRendered', ...FAILURE_EVENTS]);
  await page.goto(storyUrl(id));
  await page.waitForFunction(
    (names) => window.__rfPreviewEvents?.some((event) => names.includes(event.name)) ?? false,
    terminal,
  );

  const events = await page.evaluate(() => window.__rfPreviewEvents ?? []);
  const failure = events.find((event) => (FAILURE_EVENTS as readonly string[]).includes(event.name));
  if (failure) {
    throw new Error(`${failure.name} em "${id}": ${failure.detail}`);
  }
  return { consoleErrors };
}

/**
 * Espera as fontes carregarem e dá dois quadros ao navegador para estilos e animações começarem, depois da carga. As
 * fontes primeiro: a largura dos rótulos (e o leiaute que sai dela) só vale com a fonte final.
 */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve();
        });
      });
    });
  });
}

/** O que `document.getAnimations()` devolve, uma linha por animação: `tipo nome estado`. */
export async function listAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document.getAnimations().map((animation) => {
      if (animation instanceof CSSAnimation) {
        return `animação ${animation.animationName} ${animation.playState}`;
      }
      if (animation instanceof CSSTransition) {
        return `transição ${animation.transitionProperty} ${animation.playState}`;
      }
      return `animação ${animation.id} ${animation.playState}`;
    }),
  );
}

/**
 * Troca os `args` da história aberta, como o painel Controls faz (o canal do preview recebe `updateStoryArgs`).
 * Quem chama espera o efeito no DOM; a troca não devolve nada.
 */
export async function setStoryArgs(page: Page, storyId: string, updatedArgs: Record<string, unknown>): Promise<void> {
  await page.evaluate(
    ({ id, args }) => {
      const { __STORYBOOK_ADDONS_CHANNEL__: channel } = window as unknown as {
        __STORYBOOK_ADDONS_CHANNEL__: { emit(name: string, payload: unknown): void };
      };
      channel.emit('updateStoryArgs', { storyId: id, updatedArgs: args });
    },
    { id: storyId, args: updatedArgs },
  );
}
