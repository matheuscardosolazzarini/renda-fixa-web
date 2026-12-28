import { expect, type Locator, type Page } from '@playwright/test';

// "Esconder valores" (W9, UI-19) visto de fora: o que a API mandou não pode estar em lugar nenhum da página, e o resto da
// página continua igual.

export const HIDDEN_KEY = 'rende-esconder-valores';

/** A linha da decisão 8, que diz como mostrar os valores. */
export function hiddenNote(page: Page): Locator {
  return page.getByRole('main').getByText('Valores escondidos. Para mostrar, abra Conta e desligue Esconder valores.');
}

/** O navegador já chega com a escolha guardada, antes de o app abrir. */
export async function startHidden(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    localStorage.setItem(key, '1');
  }, HIDDEN_KEY);
}

const DECIMAL_COMMA = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** `1234.56`, `1234,56` e `1.234,56`. Abaixo de mil, a forma com ponto se confunde com uma posição do desenho e fica de fora. */
function writtenForms(amount: number): string[] {
  const plain = Math.abs(amount).toFixed(2);
  const forms = [plain.replace('.', ','), DECIMAL_COMMA.format(Math.abs(amount))];
  return Math.abs(amount) >= 1000 ? [plain, String(Math.abs(amount)), ...forms] : forms;
}

/** Os campos em reais dos DTOs: os que terminam em `Amount` e os que terminam em `Yield`. As alíquotas terminam em `Rate`. */
function amountsIn(body: unknown): number[] {
  if (Array.isArray(body)) return body.flatMap(amountsIn);
  if (typeof body !== 'object' || body === null) return [];
  return Object.entries(body).flatMap(([key, value]) =>
    typeof value === 'number' ? (/(Amount|Yield)$/.test(key) && value !== 0 ? [value] : []) : amountsIn(value),
  );
}

/** Guarda, em todas as formas de escrita, cada valor em reais que a API mandar a esta página a partir de agora. */
export function collectAmounts(page: Page): () => Promise<string[]> {
  const bodies: Promise<unknown>[] = [];
  page.on('response', (response) => {
    const { pathname } = new URL(response.url());
    if (!pathname.startsWith('/api/') || pathname.startsWith('/api/auth/') || !response.ok()) return;
    bodies.push(response.json().catch(() => null));
  });
  return async () => [...new Set((await Promise.all(bodies)).flatMap(amountsIn).flatMap(writtenForms))];
}

export interface Outline {
  /** O texto que se vê, com cada valor à mostra trocado por "••••" e sem a linha da decisão 8. */
  seen: string;
  /** A árvore de acessibilidade, com cada valor à mostra trocado por "valor escondido". */
  heard: string;
  /** Quantas marcas há nos desenhos (barras, linhas e pontos). */
  marks: number;
}

const MONEY = /R\$\s*[\d.]+,\s*\d{2}/g;
const NOTE = /(- paragraph: )?Valores escondidos\. Para mostrar, abra Conta e desligue Esconder valores\./g;
const squeeze = (text: string): string => text.replace(/\s+/g, '');

/** A tela sem os valores: tem de ser a mesma com eles à mostra ou escondidos. */
export async function outlineOf(page: Page): Promise<Outline> {
  const main = page.getByRole('main');
  await main.locator('details').evaluateAll((all) => {
    for (const details of all) (details as HTMLDetailsElement).open = true;
  });
  const { text, marks } = await main.evaluate((element) => {
    const copy = element.cloneNode(true) as HTMLElement;
    for (const spoken of copy.querySelectorAll('.cdk-visually-hidden')) spoken.remove();
    return {
      text: copy.textContent,
      marks: element.querySelectorAll('svg :is(rect, line, path, circle, polyline, polygon, text)').length,
    };
  });
  const heard = await main.ariaSnapshot();
  return {
    seen: squeeze(text.replace(NOTE, '').replace(MONEY, '••••')),
    heard: squeeze(heard.replace(NOTE, '').replace(MONEY, 'valor escondido')).replace(
      'Osvaloresestãoescondidos,tambémemVeremtabela,logoabaixo.',
      'OsvaloresestãoemVeremtabela,logoabaixo.',
    ),
    marks,
  };
}

/**
 * Os identificadores sorteados ou gerados que o HTML leva: o nonce da CSP, os GUIDs e o número do estilo de cada componente
 * do Angular. Um valor redondo, como 6677, pode coincidir com um pedaço deles sem estar na página.
 */
const GENERATED_IDS = /\b(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|ng-c\d+)\b/g;

/** O documento, a árvore de acessibilidade e o título não têm "R$" nem nenhum dos valores. */
export async function expectNoAmounts(page: Page, amounts: readonly string[], where: string): Promise<void> {
  expect(amounts.length, `a API mandou valores em ${where}`).toBeGreaterThan(0);
  const html = await page.evaluate(() => [document.title, document.documentElement.outerHTML].join('\n'));
  const tree = await page.locator('body').ariaSnapshot();
  // O número à mostra pode estar partido por um `<wbr>`.
  const content = `${html}\n${tree}`.replace(/<wbr[^>]*>/g, '').replace(GENERATED_IDS, '');
  expect(
    ['R$', ...amounts].filter((amount) => content.includes(amount)),
    `valor em ${where}`,
  ).toEqual([]);
}

/**
 * Um observador posto antes do app, em cada documento que a aba abrir: guarda todo "R$" que aparecer em texto ou atributo,
 * mesmo que suma no quadro seguinte.
 */
export async function watchMoneyFromTheStart(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen = new Set<string>();
    const look = (): void => {
      // O número à mostra pode estar partido por um `<wbr>`.
      const html = `${document.title}\n${document.documentElement.outerHTML}`.replace(/<wbr[^>]*>/g, '');
      for (const found of html.matchAll(/R\$[^<]{0,30}/g)) seen.add(found[0]);
    };
    new MutationObserver(look).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
    Object.assign(window, { rendeMoney: seen });
  });
  return () => page.evaluate(() => [...(window as unknown as { rendeMoney: Set<string> }).rendeMoney]);
}
