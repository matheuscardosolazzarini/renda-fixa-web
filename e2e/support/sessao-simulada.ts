import { test as base, type BrowserContext, type Route } from '@playwright/test';

// Os projetos sem a stack não têm o login (W8): sem resposta à renovação, as telas da carteira parariam em "Não deu para
// abrir agora". Aqui a renovação responde uma conta de mentira, na rota do contexto. Um `page.route` que pegue `**/api/**`
// tem prioridade sobre ela e precisa devolver o que for de `/api/auth/` com `route.fallback()` (`isAuthRequest`).

const REFRESH_PATTERN = '**/api/auth/refresh';

const ACCOUNT = { id: '7c1f0e52-3a4b-4e0d-9b8a-2d5c6f1a9e01', email: 'pessoa@example.com' };

export function isAuthRequest(route: Route): boolean {
  return new URL(route.request().url()).pathname.startsWith('/api/auth/');
}

/** A aba está dentro de uma conta. */
export async function simulateSignedIn(context: BrowserContext): Promise<void> {
  await context.route(REFRESH_PATTERN, (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 200,
        success: true,
        message: null,
        data: { accessToken: 'token-de-mentira', expiresAt: '2099-01-01T00:00:00+00:00', user: ACCOUNT },
      }),
    }),
  );
}

/** A aba está fora: a renovação responde 401. */
export async function simulateSignedOut(context: BrowserContext): Promise<void> {
  await context.route(REFRESH_PATTERN, (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ statusCode: 401, success: false, message: 'Sessão inválida.', data: null }),
    }),
  );
}

/** O `test` do Playwright com a sessão simulada ligada em todo teste. */
export const test = base.extend<{ simulatedSession: undefined }>({
  simulatedSession: [
    async ({ context }, use) => {
      await simulateSignedIn(context);
      await use(undefined);
    },
    { auto: true },
  ],
});
