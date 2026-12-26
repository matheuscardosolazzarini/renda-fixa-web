import { expect, type Page } from '@playwright/test';
import { CDB_NAME, FIXED_DATE, TESOURO_NAME } from '../support/e2e-data';
import { fontSize } from '../support/fonte';
import { apiTest as test } from '../support/fonte-do-navegador';
import { todayInSaoPaulo, yearOf } from '../support/indices';
import { findAsset } from '../support/navegacao';
import { expectNoHorizontalScrollAt, expectNoHorizontalScrollAtAllWidths, WIDTHS } from '../support/rolagem';
import { APP_URL } from '../support/servers';

// T-308, metade com a API: a tela de CDI e inflação (com dados e com as tabelas abertas, e sem cotação no período) e o
// Detalhe com o gráfico de projeção (CDB e Tesouro, com a tabela aberta) não rolam na horizontal de 360 a 1440 px, com a
// fonte padrão e com a fonte do navegador em 200% (preferência real, `bigFontPage`). Os dados são os `E2E-` da API.

const FIRST = WIDTHS[0];
const LAST = WIDTHS[WIDTHS.length - 1];

interface Screen {
  name: string;
  /** O caminho; recebe os dados que só a API conhece (o `id` do investimento). */
  open: (page: Page, request: Parameters<typeof findAsset>[0]) => Promise<void>;
}

const SCREENS: readonly Screen[] = [
  {
    name: 'CDI e inflação com dados e as duas tabelas abertas',
    open: async (page) => {
      await page.goto(`${APP_URL}/cdi-e-inflacao`);
      await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('img', { name: /^Gráfico de barras da inflação/ })).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      for (const summary of await page.locator('rf-monthly-bars summary').all()) {
        await summary.click();
      }
      await expect(page.getByRole('table')).toHaveCount(2);
    },
  },
  {
    name: 'CDI e inflação de "Este ano"',
    open: async (page) => {
      await page.goto(`${APP_URL}/cdi-e-inflacao?periodo=este-ano`);
      // Nos primeiros dias de janeiro o ano ainda não tem CDI: a seção mostra a frase do vazio.
      const section = page.getByRole('region', { name: 'CDI mês a mês' });
      const chart = section.getByRole('img', { name: /^Gráfico de barras do CDI/ });
      await expect(chart.or(section.getByText('Sem barras para este período.'))).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    },
  },
  {
    name: 'CDI e inflação de dez anos (as colunas sem rótulo de valor)',
    open: async (page) => {
      await page.goto(`${APP_URL}/cdi-e-inflacao?de=2020-01-02&ate=2029-12-31`);
      await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    },
  },
  {
    name: 'CDI e inflação sem cotação no período',
    open: async (page) => {
      const year = yearOf(todayInSaoPaulo()) + 1;
      await page.goto(`${APP_URL}/cdi-e-inflacao?de=${String(year)}-03-02&ate=${String(year)}-06-30`);
      await expect(page.getByText('Sem barras para este período.')).toHaveCount(2);
    },
  },
  {
    // QA-W5-B01: os dois botões do aviso de 400 ("Escolher outras datas" e "Ver os últimos 12 meses") quebram de linha em
    // vez de sair do cartão. 2019 está antes de tudo que a API importou: o 400 é o da própria API.
    name: 'CDI e inflação com o 400 do calendário nos dois indicadores',
    open: async (page) => {
      await page.goto(`${APP_URL}/cdi-e-inflacao?de=2019-06-01&ate=2019-12-31`);
      await expect(page.getByRole('alert')).toHaveCount(2);
      await expect(page.getByRole('button', { name: 'Escolher outras datas' })).toHaveCount(2);
      await expect(page.getByRole('button', { name: 'Ver os últimos 12 meses' })).toHaveCount(2);
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    },
  },
  {
    name: 'CDI e inflação com "Escolher datas" aberto',
    open: async (page) => {
      await page.goto(`${APP_URL}/cdi-e-inflacao`);
      await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });
      await page.getByRole('button', { name: 'Escolher datas' }).click();
      await expect(page.getByLabel('De', { exact: true })).toBeVisible();
    },
  },
  {
    name: 'Detalhe do CDB com o gráfico de projeção e a tabela aberta',
    open: async (page, request) => {
      const asset = await findAsset(request, CDB_NAME);
      await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
      await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({
        timeout: 15_000,
      });
      await page.locator('rf-detail-projection-chart summary').click();
      await expect(page.getByRole('table', { name: 'Quanto você receberia ao longo do tempo' })).toBeVisible();
    },
  },
  {
    name: 'Detalhe do Tesouro IPCA+ com o gráfico de projeção',
    open: async (page, request) => {
      const asset = await findAsset(request, TESOURO_NAME);
      await page.goto(`${APP_URL}/investimentos/${asset.id}?data=${FIXED_DATE}`);
      await expect(page.getByRole('img', { name: /^Gráfico de quanto você receberia/ })).toBeVisible({
        timeout: 15_000,
      });
    },
  },
];

for (const screen of SCREENS) {
  test.describe(`T-308 ${screen.name}`, () => {
    test(`de ${String(FIRST)} a ${String(LAST)} px, com a fonte padrão, não rola na horizontal`, async ({
      page,
      request,
    }) => {
      // Arrange
      await page.setViewportSize({ width: FIRST, height: 900 });

      // Act
      await screen.open(page, request);

      // Assert
      await expectNoHorizontalScrollAtAllWidths(page, `${screen.name}, fonte padrão`);
    });

    test(`de ${String(FIRST)} a ${String(LAST)} px, com a fonte do navegador em 200%, não rola na horizontal`, async ({
      bigFontPage: page,
      request,
    }) => {
      // Arrange
      await page.setViewportSize({ width: FIRST, height: 900 });

      // Act
      await screen.open(page, request);

      // Assert
      expect(await fontSize(page, 'html')).toBe('32px');
      await expectNoHorizontalScrollAtAllWidths(page, `${screen.name}, fonte em 200%`);
    });
  });
}

// QA-W5-B08: com a fonte em 200% e a página em 360, 390 ou 320 px o gráfico mensal ficava em linhas e a barra sobrava com 41 px
// (CDI) e 26 px (IPCA), e quase 0 a 320 px. Agora, sem largura útil ao lado do mês e do valor, o mês e o valor vão numa linha e a
// barra, na largura toda, na de baixo.
const MIN_USEFUL_BAR_PX = 120;

for (const width of [320, 360, 390]) {
  test(`QA-W5-B08 a ${String(width)} px com a fonte em 200% a barra do gráfico mensal tem largura útil`, async ({
    bigFontPage: page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 });

    // Act
    await page.goto(`${APP_URL}/cdi-e-inflacao`);
    await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('img', { name: /^Gráfico de barras da inflação/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

    // Assert
    expect(await fontSize(page, 'html')).toBe('32px');
    for (const chart of await page.locator('rf-monthly-bars svg[role="img"]').all()) {
      await expect
        .poll(async () => (await chart.boundingBox())?.width ?? 0, {
          message: `largura da barra a ${String(width)} px`,
        })
        .toBeGreaterThanOrEqual(MIN_USEFUL_BAR_PX);
    }
    await expectNoHorizontalScrollAt(page, width, `gráfico mensal, ${String(width)} px, fonte em 200%`);
  });
}
