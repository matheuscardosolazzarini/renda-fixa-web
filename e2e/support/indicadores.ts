import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { brDate } from './api';
import {
  getAccumulated,
  getMonthly,
  monthLong,
  monthShort,
  percentTwo,
  type IndexMonthly,
  type IndexType,
} from './indices';
import { tabTo } from './navegacao';

// O que a tela de CDI e inflação mostra num período, conferido contra a API (J-03 e T-336). Com meses no `/monthly`, o
// cartão, as barras e a tabela têm os valores da API; sem meses, a tela mostra o estado vazio, o que acontece em "Este
// ano" no começo de janeiro. Todo número esperado vem da API (D-13); os textos são escritos aqui, sem importar o app.

interface Names {
  kind: IndexType;
  /** O rótulo do cartão. */
  card: string;
  /** Como o `aria-label` do gráfico e o "Ver em tabela" chamam o indicador. */
  chartOf: string;
  summaryOf: string;
  /** O título da seção do gráfico e o `<caption>` da tabela. */
  table: string;
  /** A frase do cartão sem cotação no período. */
  empty: string;
}

const CDI: Names = {
  kind: 'Cdi',
  card: 'O CDI rendeu',
  chartOf: 'do CDI',
  summaryOf: 'o CDI',
  table: 'CDI mês a mês',
  empty: 'Não há CDI publicado neste período. O CDI só existe em dias úteis e sai no dia útil seguinte.',
};
const INFLATION: Names = {
  kind: 'Ipca',
  card: 'A inflação foi de',
  chartOf: 'da inflação',
  summaryOf: 'a inflação',
  table: 'Inflação mês a mês',
  empty: 'A inflação deste período ainda não saiu. O IBGE divulga a de cada mês no mês seguinte.',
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
  monthly: IndexMonthly,
): Promise<void> {
  const accumulated = await getAccumulated(request, names.kind, from, to);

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

/** Sem cotação no período: a frase no cartão e, no lugar das barras, só o aviso, sem gráfico nem tabela do indicador. */
async function expectEmptyIndicator(page: Page, names: Names): Promise<void> {
  await expect(page.getByRole('group', { name: names.card })).toContainText(names.empty);
  const section = page.getByRole('region', { name: names.table });
  await expect(section).toContainText('Sem barras para este período.');
  await expect(section.getByRole('img')).toHaveCount(0);
  await expect(page.getByRole('table', { name: names.table })).toHaveCount(0);
}

interface PeriodOptions {
  /** Aceita indicador sem cotação. Só "Este ano" pode ficar vazio pelo calendário; nos outros períodos, vazio é falha. */
  allowEmpty?: boolean;
}

/**
 * Confere os dois indicadores no período e devolve quantos ficaram vazios. Vazio só passa com `allowEmpty`. Com `from`
 * igual a `to` (1º de janeiro) a tela não chama a API, e o período conta como vazio.
 */
export async function expectPeriod(
  page: Page,
  request: APIRequestContext,
  from: string,
  to: string,
  byKeyboard: boolean,
  { allowEmpty = false }: PeriodOptions = {},
): Promise<number> {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  let empty = 0;
  for (const names of [CDI, INFLATION]) {
    const monthly = from === to ? null : await getMonthly(request, names.kind, from, to);
    if (monthly === null || monthly.months.length === 0) {
      expect(
        allowEmpty,
        `${names.kind} sem cotação de ${brDate(from)} a ${brDate(to)}: este período precisa ter dado (só "Este ano" pode ficar vazio)`,
      ).toBe(true);
      empty += 1;
      await expectEmptyIndicator(page, names);
    } else {
      await openTable(page, names, byKeyboard);
      await expectIndicator(page, request, names, from, to, monthly);
    }
  }
  return empty;
}
