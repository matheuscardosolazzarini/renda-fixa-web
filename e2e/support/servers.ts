// Portas e endereços dos dois servidores estáticos que o Playwright sobe (playwright.config.ts).
export const STORYBOOK_PORT = 6107;
export const APP_PORT = 4207;

export const STORYBOOK_URL = `http://127.0.0.1:${String(STORYBOOK_PORT)}`;
export const APP_URL = `http://127.0.0.1:${String(APP_PORT)}`;
