// Portas e endereços dos servidores que o Playwright usa (playwright.config.ts).
export const STORYBOOK_PORT = 6107;
// Os projetos sem a stack servem o app com o `serve-static.mjs`, que repassa `/api` e `/health` para a porta 18080: eles
// não precisam da API. Os com API usam o `web` da stack do ponta a ponta, por `RENDE_APP_URL` (W8).
export const APP_PORT = 4208;
export const API_PORT = 18080;

export const STORYBOOK_URL = `http://127.0.0.1:${String(STORYBOOK_PORT)}`;
/** Um app que já está no ar, como a stack do `npm run e2e:api` e a do `npm run smoke`. Com ela, o Playwright não sobe nada. */
export const EXTERNAL_APP_URL = process.env['RENDE_APP_URL'];
export const APP_URL = EXTERNAL_APP_URL ?? `http://127.0.0.1:${String(APP_PORT)}`;
export const API_ORIGIN = `http://127.0.0.1:${String(API_PORT)}`;
