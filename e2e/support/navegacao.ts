import { expect, type APIRequestContext, type ConsoleMessage, type Locator, type Page } from '@playwright/test';
import { getAssets, type Asset } from './api';

/** O investimento `E2E-` pelo nome, como a API o devolveu (com o `id` que a stack gerou). */
export async function findAsset(request: APIRequestContext, name: string): Promise<Asset> {
  const asset = (await getAssets(request)).find((item) => item.name === name);
  if (asset === undefined) {
    throw new Error(`O investimento "${name}" não existe na stack: o projeto api-dados rodou?`);
  }
  return asset;
}

/** Só o 401 da retomada de quem está fora, que o app não evita: ele não lê o cookie (critérios da W8). */
function isSignedOutRefusal(message: ConsoleMessage): boolean {
  const { url } = message.location();
  return message.text().includes('status of 401') && url !== '' && new URL(url).pathname === '/api/auth/refresh';
}

/**
 * Um erro de console ou da página, para os testes que exigem console limpo. Com `startsSignedOut`, o teste abre uma tela
 * sem sessão, e o 401 da retomada fica de fora.
 */
export function collectConsoleProblems(page: Page, { startsSignedOut = false } = {}): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (startsSignedOut && isSignedOutRefusal(message)) return;
    if (message.type() === 'error' || message.type() === 'warning') {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    problems.push(error.message);
  });
  return problems;
}

/** A linha que o navegador escreve no console quando a API responde 400 (um pedido que o teste sabe que falha). */
export function isBrowserLogOf400(problem: string): boolean {
  return problem.startsWith('Failed to load resource') && problem.includes('status of 400');
}

/**
 * Leva o foco ao elemento só com a tecla Tab, como quem usa o teclado: aperta Tab, a partir de onde o foco está, até ele chegar nele. Falha se não
 * chegar em `limit` toques, o que também prova que o elemento está na ordem de foco.
 */
export async function tabTo(page: Page, target: Locator, limit = 60): Promise<void> {
  for (let pressed = 0; pressed < limit; pressed += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((element) => element === document.activeElement)) {
      return;
    }
  }
  await expect(target, `o foco não chegou ao elemento em ${String(limit)} toques de Tab`).toBeFocused();
}
