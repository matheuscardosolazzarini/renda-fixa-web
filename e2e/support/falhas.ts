import type { Page, Route } from '@playwright/test';

// Como o ponta a ponta perde a sessão (W8, decisão 24): nenhuma resposta 401 é inventada. O pedido da carteira sai com um
// token inválido, e a API recusa de verdade; sem o cookie de renovação, o login também.

const REFRESH_COOKIE = '__Secure-rende-refresh';

function withInvalidToken(route: Route): Promise<void> {
  return route.continue({ headers: { ...route.request().headers(), authorization: 'Bearer token-invalido' } });
}

/** Só o primeiro pedido que casar é alterado; os outros métodos e as repetições seguem como vieram. */
async function onFirst(
  page: Page,
  url: string,
  method: string,
  change: (route: Route) => Promise<void>,
): Promise<void> {
  let done = false;
  await page.route(url, async (route) => {
    if (done || route.request().method() !== method) return route.fallback();
    done = true;
    return change(route);
  });
}

/** A API recusa o token deste pedido; com o cookie, o app renova e repete. */
export async function refuseTokenOnce(page: Page, url: string, method = 'GET'): Promise<void> {
  await onFirst(page, url, method, withInvalidToken);
}

/** A API recusa o token deste pedido, e não há mais o que renovar: a sessão se perde. */
export async function loseSessionOnNext(page: Page, url: string, method: string): Promise<void> {
  await onFirst(page, url, method, async (route) => {
    await page.context().clearCookies({ name: REFRESH_COOKIE });
    await withInvalidToken(route);
  });
}
