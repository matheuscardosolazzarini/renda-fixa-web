import { defineConfig, devices } from '@playwright/test';
import { APP_PORT, STORYBOOK_PORT } from './e2e/support/servers';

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
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `node scripts/serve-static.mjs storybook-static ${String(STORYBOOK_PORT)}`,
      url: `http://127.0.0.1:${String(STORYBOOK_PORT)}/iframe.html`,
      reuseExistingServer: !process.env['CI'],
    },
    {
      command: `node scripts/serve-static.mjs dist/renda-fixa-web/browser ${String(APP_PORT)} --spa`,
      url: `http://127.0.0.1:${String(APP_PORT)}/`,
      reuseExistingServer: !process.env['CI'],
    },
  ],
});
