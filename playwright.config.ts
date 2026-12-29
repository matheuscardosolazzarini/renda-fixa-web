import { defineConfig, devices } from '@playwright/test';
import { API_ORIGIN, APP_PORT, EXTERNAL_APP_URL, STORYBOOK_PORT } from './e2e/support/servers';

// Os projetos com API dependem uns dos outros (P11): `api-pronta` espera a importação das cotações (do servidor falso do
// SGS), `api-vazia` roda enquanto o banco ainda está vazio, `j01` grava o primeiro investimento, `api-dados` cadastra os dados `E2E-`, e então
// rodam as leituras no `chromium-api` e no `firefox`; por fim, `escritas` roda as gravações reais. Quem pede
// `--project=chromium-api`, `--project=firefox` ou `--project=escritas` recebe a cadeia necessária; `--project=chromium`
// não precisa da stack. Desde a W8 vêm depois os de conta (`conta` e `conta-firefox`) e, por último e sozinho,
// `conta-login-parado`, que para o contêiner do login. No CI, os de conta rodam em outra máquina, com outra stack
// (`ACCOUNTS_ALONE`). Subir e derrubar a stack é do `npm run e2e:api` (scripts/e2e-api.mjs).
const WITHOUT_API_STACK = [
  '**/api/**',
  '**/api-pronta/**',
  '**/api-vazia/**',
  '**/api-dados/**',
  '**/jornadas/**',
  '**/rnf-05/**',
  '**/escritas/**',
  '**/conta/**',
  '**/conta-login-parado/**',
  '**/imagem/**',
  '**/imagem-sem-api/**',
  '**/imagem-limite/**',
];

// Cada teste de conta entra de verdade, com o custo do hash da senha, e abre duas ou três abas ou contextos. Numa máquina
// cheia, os 30 s do teste e os 5 s da asserção acabavam antes da resposta. Nenhum deles mede tempo.
const ACCOUNT_TIMEOUTS = { timeout: 90_000, expect: { timeout: 15_000 } };

// A parte `contas` do CI (`npm run e2e:api -- --parte=contas`) tem uma stack só dela. Os projetos de conta vêm depois de
// `escritas` só pela ordem, para não dividir a máquina: cada teste cria a própria conta. Da stack, eles só precisam das
// cotações e das contas A e B. O `globalSetup` faz o mesmo que os testes do `api-pronta`, que rodam na outra parte: assim
// nenhum teste se repete.
const ACCOUNTS_ALONE = process.env['RENDE_E2E_PART'] === 'contas';
const BEFORE_ACCOUNTS = ACCOUNTS_ALONE ? [] : ['escritas'];

export default defineConfig({
  testDir: 'e2e',
  ...(ACCOUNTS_ALONE ? { globalSetup: './e2e/support/preparo-das-contas.ts' } : {}),
  fullyParallel: true,
  // Dois no CI, qualquer que seja a máquina: com ela cheia, os testes ficam instáveis. O ganho vem de mais máquinas (D-16).
  ...(process.env['CI'] ? { workers: 2 } : {}),
  forbidOnly: Boolean(process.env['CI']),
  retries: 0,
  // O primeiro tira senha, token e cookie dos erros antes de os outros os escreverem.
  reporter: [['./scripts/redacting-reporter.mjs'], ['list'], ['html', { open: 'never' }]],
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
    // A troca de fontes entrou em 28/12/2026: o Firefox carrega as reservas por outro caminho (T-483). Esta usa o app.
    // Sem a stack: os outros são lidos no Storybook. O `tabela-fonte-grande` usa o mesmo fixture (`fonte-do-navegador.ts`), que sobe o
    // Firefox com a fonte nas preferências.
    {
      name: 'firefox-componentes',
      use: { ...devices['Desktop Firefox'] },
      testMatch: [
        '**/componentes/tabela.spec.ts',
        '**/componentes/tabela-fonte-grande.spec.ts',
        '**/componentes/cores-forcadas.spec.ts',
        '**/componentes/grafico-mensal.spec.ts',
        '**/troca-de-fontes-em-todo-navegador.spec.ts',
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
      name: 'j01',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/jornadas/do-zero-ao-primeiro-investimento.spec.ts',
      dependencies: ['api-vazia'],
      fullyParallel: false,
    },
    {
      name: 'api-dados',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/api-dados/**/*.spec.ts',
      dependencies: ['j01'],
      fullyParallel: false,
    },
    // O `api/tabela-fonte-grande.spec.ts` usa o fixture `e2e/support/fonte-do-navegador.ts` com o canal `chromium` (Chromium
    // completo; exige `npx playwright install chromium` sem `--only-shell`).
    {
      name: 'chromium-api',
      use: { ...devices['Desktop Chrome'] },
      testMatch: ['**/api/**/*.spec.ts', '**/jornadas/**/*.spec.ts'],
      testIgnore: [
        '**/jornadas/do-zero-ao-primeiro-investimento.spec.ts',
        '**/jornadas/cadastrar-e-registrar.spec.ts',
        '**/escritas/**',
      ],
      dependencies: ['api-dados'],
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testMatch: [
        '**/jornadas/entender-um-investimento.spec.ts',
        '**/jornadas/acompanhar-cdi-e-inflacao.spec.ts',
        '**/jornadas/cadastrar-e-registrar.spec.ts',
      ],
      dependencies: ['api-dados'],
    },
    {
      name: 'escritas',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/escritas/**/*.spec.ts',
      dependencies: ['chromium-api', 'firefox'],
      fullyParallel: false,
    },
    // Contas (W8): cada teste entra por conta própria e cria o que precisa além das contas A e B.
    {
      name: 'conta',
      ...ACCOUNT_TIMEOUTS,
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/conta/**/*.spec.ts',
      dependencies: BEFORE_ACCOUNTS,
    },
    // O cookie `Secure` em `http` e o ciclo da conta (RNF-07) e a Content-Security-Policy (T-423) também no Firefox.
    {
      name: 'conta-firefox',
      ...ACCOUNT_TIMEOUTS,
      use: { ...devices['Desktop Firefox'] },
      testMatch: ['**/conta/entrar-e-sair.spec.ts', '**/conta/csp.spec.ts'],
      dependencies: BEFORE_ACCOUNTS,
    },
    // Para o contêiner do login da stack, e por isso roda sozinho, depois de todos.
    {
      name: 'conta-login-parado',
      ...ACCOUNT_TIMEOUTS,
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/conta-login-parado/**/*.spec.ts',
      dependencies: ['conta', 'conta-firefox'],
      fullyParallel: false,
    },
    // Fora do CI: mede a Início com 50 depósitos, numa stack própria (`npm run e2e:rnf05`).
    {
      name: 'rnf-05',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/rnf-05/**/*.spec.ts',
      dependencies: ['api-pronta'],
      fullyParallel: false,
    },
    // Só com a imagem no ar (W6, `npm run smoke`, que define `RENDE_APP_URL`): o que o Nginx entrega e repassa, e a
    // mesma imagem com a API parada.
    { name: 'imagem', use: { ...devices['Desktop Chrome'] }, testMatch: '**/imagem/**/*.spec.ts' },
    { name: 'imagem-sem-api', use: { ...devices['Desktop Chrome'] }, testMatch: '**/imagem-sem-api/**/*.spec.ts' },
    // O limite de login pelo Nginx (W8, T-427). Só no smoke, por último, com o login recriado nos limites padrão.
    { name: 'imagem-limite', use: { ...devices['Desktop Chrome'] }, testMatch: '**/imagem-limite/**/*.spec.ts' },
  ],
  webServer: EXTERNAL_APP_URL
    ? []
    : [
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
