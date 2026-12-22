import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { brDate } from '../support/api';
import { expectNoViolations } from '../support/axe';
import {
  getAccumulated,
  getMonthly,
  monthLong,
  monthShort,
  percentTwo,
  startOfYear,
  todayInSaoPaulo,
  yearBefore,
  type IndexType,
} from '../support/indices';
import { collectConsoleProblems, tabTo } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// J-03, "acompanhar o CDI e a inflação" (W5, P10, T-304): da Início à tela de CDI e inflação, ver os dois acumulados de
// "12 meses", as barras e a tabela, trocar para "Este ano" e para um período escolhido, e conferir a URL e o F5.
//
// No Chromium a jornada é feita só pelo teclado (CA-24); no Firefox, com o mouse (RNF-02). Todo número esperado vem da API,
// pedida aqui (`/accumulated` e `/monthly`) no mesmo período que a tela usa; nenhum percentual é escrito à mão (D-13).

test.use({ viewport: { width: 1280, height: 900 } });

/** Um período passado e inteiro, com cotação de CDI e de IPCA (o fixo da W3 é de setembro de 2026). */
const CHOSEN = { from: '2026-01-05', to: '2026-06-30' } as const;

interface Names {
  kind: IndexType;
  /** O rótulo do cartão. */
  card: string;
  /** Como o `aria-label` do gráfico e o "Ver em tabela" chamam o indicador. */
  chartOf: string;
  summaryOf: string;
  /** O `<caption>` da tabela. */
  table: string;
}

const CDI: Names = { kind: 'Cdi', card: 'O CDI rendeu', chartOf: 'do CDI', summaryOf: 'o CDI', table: 'CDI mês a mês' };
const INFLATION: Names = {
  kind: 'Ipca',
  card: 'A inflação foi de',
  chartOf: 'da inflação',
  summaryOf: 'a inflação',
  table: 'Inflação mês a mês',
};

/** A tabela "Ver em tabela" do gráfico: abre o `<details>` se estiver fechado (pelo teclado ou pelo mouse). */
async function openTable(page: Page, names: Names, byKeyboard: boolean): Promise<void> {
  const table = page.getByRole('table', { name: names.table });
  if (await table.isVisible()) {
    return;
  }
  const summary = page.locator('summary').filter({ hasText: `Ver em tabela ${names.summaryOf} mês a mês` });
  if (byKeyboard) {
    await tabTo(page, summary, 120);
    await page.keyboard.press('Enter');
  } else {
    await summary.click();
  }
  await expect(table).toBeVisible();
}

/** A tela mostra, para o indicador, os mesmos valores que a API devolveu no período (CA-21 e CA-25). */
async function expectIndicator(
  page: Page,
  request: APIRequestContext,
  names: Names,
  from: string,
  to: string,
): Promise<void> {
  const accumulated = await getAccumulated(request, names.kind, from, to);
  const monthly = await getMonthly(request, names.kind, from, to);
  expect(monthly.months.length, `${names.kind} ${from} a ${to} sem meses`).toBeGreaterThan(0);

  // O cartão: o acumulado da API e o período que a API usou (CDI: de `from` a `effectiveTo`; inflação: meses por extenso).
  const card = page.getByRole('group', { name: names.card });
  await expect(card).toContainText(percentTwo(accumulated.accumulatedPercentage));
  if (names.kind === 'Cdi') {
    await expect(card).toContainText(`De ${brDate(accumulated.from)} a ${brDate(accumulated.effectiveTo)}.`);
  } else {
    await expect(card).toContainText(
      `De ${monthLong(monthly.months[0].month)} a ${monthLong(accumulated.effectiveTo)}.`,
    );
  }
  // O corte (CA-22): a frase só existe quando a API usou menos do que foi pedido (UI-09).
  const cut = card.getByText(/O Banco Central ainda não publicou o CDI|A inflação mais recente divulgada/);
  await expect(cut).toHaveCount(accumulated.effectiveTo < accumulated.to ? 1 : 0);

  // As barras: uma por mês da API, com o nome do primeiro e do último no rótulo de acessibilidade.
  const first = monthLong(monthly.months[0].month);
  const last = monthLong(monthly.months[monthly.months.length - 1].month);
  const chart = page.getByRole('img', {
    name: new RegExp(`^Gráfico de barras ${names.chartOf} mês a mês, de ${first} a ${last}\\.`),
  });
  await expect(chart).toHaveCount(1);
  await expect(chart.locator('rect')).toHaveCount(monthly.months.length);

  // A tabela: um mês por linha, com o valor da API.
  const rows = page.getByRole('table', { name: names.table }).locator('tbody tr');
  await expect(rows).toHaveCount(monthly.months.length);
  for (const [index, month] of monthly.months.entries()) {
    const cells = rows.nth(index).getByRole('cell');
    await expect(cells.nth(0), `mês ${String(index)} de ${names.kind}`).toContainText(monthShort(month.month));
    await expect(cells.nth(1), `valor do mês ${month.month} de ${names.kind}`).toHaveText(
      percentTwo(month.variationPercentage),
    );
    if (month.isPartial && month.from > month.month) {
      await expect(cells.nth(0)).toContainText(`a partir de ${brDate(month.from)}`);
    }
  }
}

async function expectPeriod(
  page: Page,
  request: APIRequestContext,
  from: string,
  to: string,
  byKeyboard: boolean,
): Promise<void> {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  for (const names of [CDI, INFLATION]) {
    await openTable(page, names, byKeyboard);
    await expectIndicator(page, request, names, from, to);
  }
}

test('J-03 acompanhar o CDI e a inflação: 12 meses, este ano, um período escolhido, a URL e o F5', async ({
  page,
  request,
}, testInfo) => {
  // A jornada tem muitos passos e confere cada um contra a API; no Firefox, com a stack sob carga, passa dos 30 s padrão.
  test.slow(testInfo.project.name === 'firefox', 'Firefox sob carga: a jornada confere cada passo contra a API');

  // Arrange
  const byKeyboard = testInfo.project.name !== 'firefox';
  const problems = collectConsoleProblems(page);
  const today = todayInSaoPaulo();
  const twelveMonths = { from: yearBefore(today), to: today };
  const thisYear = { from: startOfYear(today), to: today };

  const activate = async (target: ReturnType<Page['getByRole']>): Promise<void> => {
    if (byKeyboard) {
      await tabTo(page, target);
      await page.keyboard.press('Enter');
    } else {
      await target.click();
    }
  };

  // Act: da Início para a tela, pelo menu
  await page.goto(`${APP_URL}/inicio`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Início');
  const requested = page.waitForRequest(/\/api\/Indexes\/Cdi\/accumulated\?/);
  await activate(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'CDI e inflação' }));

  // Assert: "12 meses" é o padrão, sem nada na URL, e a tela pediu à API de hoje menos um ano até hoje
  await expect(page).toHaveURL(`${APP_URL}/cdi-e-inflacao`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('CDI e inflação');
  if (byKeyboard) {
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  }
  const query = new URL((await requested).url()).searchParams;
  expect({ from: query.get('from'), to: query.get('to') }).toEqual(twelveMonths);
  await expect(page.getByRole('radio', { name: '12 meses' })).toBeChecked();
  await expectPeriod(page, request, twelveMonths.from, twelveMonths.to, byKeyboard);
  await expectNoViolations(page);

  // Act: "Este ano". Pelo teclado, a seta troca o atalho dentro do grupo; com o mouse, clica no rótulo.
  if (byKeyboard) {
    await tabTo(page, page.getByRole('radio', { name: '12 meses' }));
    await page.keyboard.press('ArrowRight');
  } else {
    await page.getByText('Este ano', { exact: true }).click();
  }

  // Assert: a URL guarda o atalho (e não as datas) e os valores são os do ano até hoje
  await expect(page).toHaveURL(`${APP_URL}/cdi-e-inflacao?periodo=este-ano`);
  await expect(page.getByRole('radio', { name: 'Este ano' })).toBeChecked();
  await expectPeriod(page, request, thisYear.from, thisYear.to, byKeyboard);

  // Act: "Escolher datas", com as datas pedidas à tela
  await activate(page.getByRole('button', { name: 'Escolher datas' }));
  await expect(page.getByRole('button', { name: 'Escolher datas' })).toHaveAttribute('aria-expanded', 'true');
  const fromField = page.getByLabel('De', { exact: true });
  const toField = page.getByLabel('Até', { exact: true });
  await expect(fromField).toHaveValue(thisYear.from);
  await expect(toField).toHaveValue(thisYear.to);
  if (byKeyboard) {
    await tabTo(page, fromField);
    await fromField.fill(CHOSEN.from);
    await tabTo(page, toField);
    await toField.fill(CHOSEN.to);
    await page.keyboard.press('Enter');
  } else {
    await fromField.fill(CHOSEN.from);
    await toField.fill(CHOSEN.to);
    await page.getByRole('button', { name: 'Ver o período' }).click();
  }

  // Assert: a URL traz as duas datas, nenhum atalho fica ligado e os valores são os do período escolhido
  const chosenUrl = `${APP_URL}/cdi-e-inflacao?de=${CHOSEN.from}&ate=${CHOSEN.to}`;
  await expect(page).toHaveURL(chosenUrl);
  await expect(page.getByRole('radio', { name: '12 meses' })).not.toBeChecked();
  await expect(page.getByRole('radio', { name: 'Este ano' })).not.toBeChecked();
  await expectPeriod(page, request, CHOSEN.from, CHOSEN.to, byKeyboard);

  // Act: F5
  await page.reload();

  // Assert: a mesma visão
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('CDI e inflação');
  await expect(page).toHaveURL(chosenUrl);
  await expect(page.getByLabel('De', { exact: true })).toHaveCount(0);
  await expectPeriod(page, request, CHOSEN.from, CHOSEN.to, byKeyboard);

  // Act: Voltar até "Este ano" e F5
  await page.goBack();
  await expect(page).toHaveURL(`${APP_URL}/cdi-e-inflacao?periodo=este-ano`);
  await page.reload();

  // Assert
  await expect(page.getByRole('radio', { name: 'Este ano' })).toBeChecked();
  await expectPeriod(page, request, thisYear.from, thisYear.to, byKeyboard);
  await expectNoViolations(page);
  expect(problems).toEqual([]);
});
