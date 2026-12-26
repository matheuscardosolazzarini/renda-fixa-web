import { expect } from '@playwright/test';
import { createAsset, createPosition, getSummary, money } from '../support/api';
import { APP_URL } from '../support/servers';
import { ACCOUNT_A, signInContext, test } from '../support/session';

// T-168, RNF-05: "com a API local, a Início aparece em menos de 2 segundos numa carteira de até 50 posições".
//
// Fora do CI (a máquina do CI não é a do usuário): roda numa stack própria, com `npm run e2e:rnf05`, que sobe e derruba o
// `e2e/compose.yml` com `down -v`. Cadastra 50 depósitos em 5 investimentos e mede, cinco vezes, em contextos novos (sem
// cache do navegador), da navegação até o número dominante estar desenhado com o valor que a API devolveu. A mediana
// vai para a `VALIDACAO-W3.md`. Desde a W8 o tempo conta a retomada da sessão: cada contexto já tem o cookie, e a página
// renova antes de ler a carteira.

const LIMIT_MS = 2000;
const MEASUREMENTS = 5;

interface Seed {
  name: string;
  assetType: 'Cdb' | 'Lci' | 'Lca' | 'TreasuryBond';
  indexType: 'Cdi' | 'Ipca' | 'PreFixed';
  rate: number;
}

const SEEDS: readonly Seed[] = [
  { name: 'E2E-RNF05 CDB 100% CDI', assetType: 'Cdb', indexType: 'Cdi', rate: 100 },
  { name: 'E2E-RNF05 LCI 92% CDI', assetType: 'Lci', indexType: 'Cdi', rate: 92 },
  { name: 'E2E-RNF05 LCA 95% CDI', assetType: 'Lca', indexType: 'Cdi', rate: 95 },
  { name: 'E2E-RNF05 CDB prefixado 12%', assetType: 'Cdb', indexType: 'PreFixed', rate: 12 },
  { name: 'E2E-RNF05 Tesouro IPCA+ 6%', assetType: 'TreasuryBond', indexType: 'Ipca', rate: 6 },
];
const DEPOSITS_PER_ASSET = 10;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

declare global {
  interface Window {
    __dominantShownAt?: number;
  }
}

test('T-168 e T-430 a Início com 50 depósitos mostra o número dominante em menos de 2 s (mediana de 5)', async ({
  browser,
  request,
}, testInfo) => {
  // Arrange: 5 investimentos, 10 depósitos cada
  test.setTimeout(180_000);
  for (const [assetIndex, seed] of SEEDS.entries()) {
    const asset = await createAsset(request, {
      ...seed,
      issuer: 'Banco E2E',
      issueDate: '2025-01-02',
      maturityDate: '2035-01-02',
    });
    for (let deposit = 0; deposit < DEPOSITS_PER_ASSET; deposit += 1) {
      await createPosition(request, {
        assetId: asset.id,
        investedAmount: 100 * (assetIndex + 1) + deposit,
        applicationDate: `2025-${pad((deposit % 12) + 1)}-${pad(2 + ((assetIndex * 3 + deposit) % 26))}`,
      });
    }
  }
  const summary = await getSummary(request, null);
  expect(summary.positionCount).toBe(SEEDS.length * DEPOSITS_PER_ASSET);
  const expected = money(summary.totalNetAmount);

  // Act
  const samples: number[] = [];
  for (let attempt = 0; attempt < MEASUREMENTS; attempt += 1) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
      // Sem a contagem de 0 até o valor (CA-26): o que se mede é o tempo até o dado chegar à tela, não o da animação.
      reducedMotion: 'reduce',
    });
    // A entrada fica fora da medida: é o cookie de quem já entrou antes.
    await signInContext(context, ACCOUNT_A);
    const page = await context.newPage();
    let renewals = 0;
    page.on('response', (response) => {
      if (new URL(response.url()).pathname === '/api/auth/refresh' && response.status() === 200) renewals += 1;
    });
    await page.addInitScript((text: string) => {
      const watch = (): void => {
        const shown = document.querySelector('rf-home-summary rf-amount .rf-amount__visual')?.textContent;
        // O Tesouro antes do vencimento põe um asterisco depois do valor (CA-17): vale o texto que contém o valor da API (hoje ainda sem CDI publicado, a API projeta e a tela escreve "cerca de" antes).
        if (shown?.replaceAll(' ', ' ').includes(text) === true) {
          window.__dominantShownAt = performance.now();
          return;
        }
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    }, expected);
    try {
      await page.goto(`${APP_URL}/inicio`, { waitUntil: 'commit' });
      await page.waitForFunction(() => window.__dominantShownAt !== undefined, undefined, { timeout: 15_000 });
      samples.push(await page.evaluate(() => window.__dominantShownAt ?? Number.NaN));
      expect(renewals, 'a medida inclui a retomada da sessão').toBe(1);
    } finally {
      await context.close();
    }
  }

  // Assert
  const sorted = [...samples].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? Number.NaN;
  const report = `RNF-05: mediana ${median.toFixed(0)} ms em ${String(MEASUREMENTS)} medições (${samples
    .map((sample) => sample.toFixed(0))
    .join(', ')} ms), ${String(summary.positionCount)} depósitos, limite ${String(LIMIT_MS)} ms`;
  console.log(report);
  testInfo.annotations.push({ type: 'RNF-05', description: report });
  await testInfo.attach('rnf-05', { body: report, contentType: 'text/plain' });
  expect(median, report).toBeLessThan(LIMIT_MS);
});
