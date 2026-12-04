import { defineConfig, devices } from '@playwright/test';
import { API_ORIGIN, APP_PORT, STORYBOOK_PORT } from './e2e/support/servers';

// Os projetos com API dependem uns dos outros (P11): `api-pronta` espera a importação do Banco Central, `api-vazia` roda
// enquanto o banco ainda está vazio, `api-dados` cadastra os dados `E2E-` e só então rodam os testes com dados. Quem pede
// `--project=chromium-api` ou `--project=firefox` recebe a cadeia inteira; `--project=chromium` não precisa da stack.
// Subir e derrubar a stack é do `npm run e2e:api` (scripts/e2e-api.mjs).
const WITHOUT_API_STACK = [
  '**/api/**',
  '**/api-pronta/**',
  '**/api-vazia/**',
  '**/api-dados/**',
  '**/jornadas/**',
  '**/rnf-05/**',
];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    // Não precisa da stack: Storybook, shell, movimento, fontes, teclado dos componentes, R1 e R2 e o servidor estático.
    // Os specs `tabela-fonte-grande` usam o fixture `e2e/support/fonte-do-navegador.ts` com o canal `chromium` (Chromium
    // completo, que lê a fonte do perfil): exige `npx playwright install chromium` sem `--only-shell`.
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: WITHOUT_API_STACK },
    // T-124 e T-125 (a tabela em cartão) e as cores forçadas (QA-W3-05) também no Firefox (RNF-02).
    // Sem a stack: lidos no Storybook. O `tabela-fonte-grande` usa o mesmo fixture (`fonte-do-navegador.ts`), que sobe o
    // Firefox com a fonte nas preferências.
    {
      name: 'firefox-componentes',
      use: { ...devices['Desktop Firefox'] },
      testMatch: [
        '**/componentes/tabela.spec.ts',
        '**/componentes/tabela-fonte-grande.spec.ts',
        '**/componentes/cores-forcadas.spec.ts',
      ],
    },
    { name: 'api-pronta', use: { ...devices['Desktop Chrome'] }, testMatch: '**/api-pronta/**/*.spec.ts' },
    {
      name: 'api-vazia',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/api-vazia/**/*.spec.ts',
      dependencies: ['api-pronta'],
      fullyParallel: false,
    },
    {
      name: 'api-dados',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/api-dados/**/*.spec.ts',
      dependencies: ['api-vazia'],
      fullyParallel: false,
    },
    // O `api/tabela-fonte-grande.spec.ts` usa o fixture `e2e/support/fonte-do-navegador.ts` com o canal `chromium` (Chromium
    // completo; exige `npx playwright install chromium` sem `--only-shell`).
    {
      name: 'chromium-api',
      use: { ...devices['Desktop Chrome'] },
      testMatch: ['**/api/**/*.spec.ts', '**/jornadas/**/*.spec.ts'],
      dependencies: ['api-dados'],
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testMatch: '**/jornadas/**/*.spec.ts',
      dependencies: ['api-dados'],
    },
    // Fora do CI: mede a Início com 50 depósitos, numa stack própria (`npm run e2e:rnf05`).
    {
      name: 'rnf-05',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/rnf-05/**/*.spec.ts',
      dependencies: ['api-pronta'],
      fullyParallel: false,
    },
  ],
  webServer: [
    {
      command: `node scripts/serve-static.mjs storybook-static ${String(STORYBOOK_PORT)}`,
      url: `http://127.0.0.1:${String(STORYBOOK_PORT)}/iframe.html`,
      reuseExistingServer: !process.env['CI'],
    },
    {
      command: `node scripts/serve-static.mjs dist/renda-fixa-web/browser ${String(APP_PORT)} --spa --proxy ${API_ORIGIN}`,
      url: `http://127.0.0.1:${String(APP_PORT)}/`,
      reuseExistingServer: !process.env['CI'],
    },
  ],
});
