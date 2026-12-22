// Portas e endereços dos servidores que o Playwright usa (playwright.config.ts).
export const STORYBOOK_PORT = 6107;
// O app é servido com `--proxy` para a API do ponta a ponta (`e2e/compose.yml`, porta 18080): `/api` e `/health` vão
// para ela (D-15). Quem não precisa da API simplesmente não a chama.
export const APP_PORT = 4208;
export const API_PORT = 18080;

export const STORYBOOK_URL = `http://127.0.0.1:${String(STORYBOOK_PORT)}`;
/** Um app que já está no ar, como a imagem do `npm run smoke`. Com ela, o Playwright não sobe os servidores locais. */
export const EXTERNAL_APP_URL = process.env['RENDE_APP_URL'];
export const APP_URL = EXTERNAL_APP_URL ?? `http://127.0.0.1:${String(APP_PORT)}`;
export const API_ORIGIN = `http://127.0.0.1:${String(API_PORT)}`;
