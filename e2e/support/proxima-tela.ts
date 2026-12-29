import {
  expect,
  type APIRequestContext,
  type ConsoleMessage,
  type Page,
  type Request,
  type Response,
} from '@playwright/test';
import { APP_URL } from './servers';

// Como o ponta a ponta impede a tela seguinte de abrir depois de a API gravar, e o que ele espera acontecer. Entre o clique e
// a tela final o app grava, falha, confere o servidor e carrega tudo de novo: numa máquina lenta isso não cabe no prazo de
// uma asserção só. Os testes esperam o evento de cada etapa, armado antes do clique, e só depois conferem a tela.
// `page.route` desliga o cache do navegador, e cada documento baixaria tudo de novo: só onde não há outro jeito.

/** Um texto que só o pedaço das telas de `/investimentos` tem. */
const ONLY_IN_THE_INVESTMENTS_CHUNK = 'rf-investment-detail-page';

/**
 * O arquivo das telas de `/investimentos` neste build: um dos pedaços que o `main` carrega sob demanda. Quem está em
 * `/depositos/novo` ainda não o tem.
 */
export function investmentsChunk(request: APIRequestContext): Promise<string> {
  chunk ??= findInvestmentsChunk(request);
  return chunk;
}

/** O build não muda durante a execução: cada processo procura uma vez. */
let chunk: Promise<string> | undefined;

async function findInvestmentsChunk(request: APIRequestContext): Promise<string> {
  const read = async (path: string): Promise<string> => (await request.get(`${APP_URL}/${path}`)).text();
  const main = /main-[\w-]+\.js/.exec(await read(''))?.[0] ?? '';
  const names = [...new Set((await read(main)).match(/chunk-[\w-]+\.js/g))];
  const contents = await Promise.all(names.map(read));
  const found = names.filter((_, index) => contents[index].includes(ONLY_IN_THE_INVESTMENTS_CHUNK));
  expect(found, 'as telas de investimentos saem num pedaço só').toHaveLength(1);
  return found[0];
}

/** Quantos documentos a aba já carregou. */
export function countDocuments(page: Page): () => number {
  let documents = 0;
  page.on('request', (request) => {
    if (request.resourceType() === 'document') documents++;
  });
  return () => documents;
}

/** As escritas da carteira que a aba enviou, na ordem: `POST Positions`. */
export function recordWrites(page: Page): string[] {
  const writes: string[] = [];
  page.on('request', (request) => {
    const resource = /\/api\/(Assets|Positions)\b/.exec(request.url())?.[1];
    if (resource !== undefined && request.method() !== 'GET') writes.push(`${request.method()} ${resource}`);
  });
  return writes;
}

/**
 * O navegador recusa a troca de endereço da navegação do app, como o Safari ao passar do limite dele: ela falha depois de
 * a API gravar. É como falham as telas que já estão no navegador, sem pedaço a buscar. Só a do roteador para a tela
 * seguinte (tem o número da navegação e a confirmação): as outras trocas passam, e o documento novo não é afetado.
 */
export async function refuseTheNavigation(page: Page): Promise<void> {
  await page.addInitScript(() => {
    for (const method of ['pushState', 'replaceState'] as const) {
      const original = history[method].bind(history);
      history[method] = (state: Record<string, unknown> | null, unused, url) => {
        if (state !== null && 'navigationId' in state && 'confirmation' in state && !('rfReloaded' in state)) {
          throw new DOMException('Endereços demais no histórico.', 'SecurityError');
        }
        original(state, unused, url);
      };
    }
  });
}

/**
 * Segura o pedaço da tela seguinte só no documento já aberto: o que a pessoa carregar depois o recebe. A função devolvida o
 * solta.
 */
export async function holdChunkOnce(page: Page, chunk: string): Promise<() => void> {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    `**/${chunk}`,
    async (route) => {
      await gate;
      await route.continue().catch(() => undefined);
    },
    { times: 1 },
  );
  return release;
}

const TRANSITION_HELD = 'rf-e2e: a troca de tela está segurada';

/**
 * A troca de tela começa e não termina, só neste documento: a espera das telas que não têm pedaço a buscar. É o último
 * passo do roteador antes de trocar o endereço.
 */
export async function holdScreenChange(page: Page): Promise<{ held: Promise<ConsoleMessage> }> {
  await page.evaluate((message) => {
    const never = new Promise<undefined>(() => undefined);
    document.startViewTransition = () => {
      console.info(message);
      return { ready: never, finished: never, updateCallbackDone: never, skipTransition: () => undefined } as never;
    };
  }, TRANSITION_HELD);
  return { held: page.waitForEvent('console', (message) => message.text() === TRANSITION_HELD) };
}

/** O pedaço não está no servidor quando o documento já aberto o pede. O documento novo o acha. */
export async function missChunkOnce(page: Page, chunk: string): Promise<void> {
  await page.route(`**/${chunk}`, (route) => route.fulfill({ status: 404, body: 'Not found' }), { times: 1 });
}

const PROBE_FAILED = 'rf-e2e: o servidor não respondeu à conferência';

/** O servidor não responde quando o app confere se dá para carregar a tela seguinte por inteiro. */
export async function failPageProbe(page: Page): Promise<void> {
  await page.addInitScript((message) => {
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (init?.method !== 'HEAD') return original(input, init);
      console.info(message);
      return Promise.reject(new TypeError('Failed to fetch'));
    };
  }, PROBE_FAILED);
}

/** O app conferiu o servidor, como `failPageProbe` combinou. */
export function refusedPageProbe(page: Page): Promise<ConsoleMessage> {
  return page.waitForEvent('console', (message) => message.text() === PROBE_FAILED);
}

/** Os dados da tela do investimento chegaram: ela abriu, e vai mostrar o nome. */
export function investmentData(page: Page): Promise<Response> {
  return page.waitForResponse(
    (response) => response.request().method() === 'GET' && /\/api\/Assets\/[\w-]+$/.test(response.url()),
  );
}

/** A lista de Meus investimentos chegou. */
export function investmentsListData(page: Page): Promise<Response> {
  return page.waitForResponse(
    (response) => response.request().method() === 'GET' && response.url().endsWith('/api/Assets'),
  );
}

/** O app conferiu o servidor e ficou sem resposta. */
export function failedPageProbe(page: Page): Promise<Request> {
  return page.waitForEvent('requestfailed', (request) => request.method() === 'HEAD');
}
