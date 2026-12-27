import { expect, type Locator, type Page } from '@playwright/test';
import { test } from '../support/session';
import { brDate } from '../support/api';
import { expectNoViolations } from '../support/axe';
import {
  getAccumulated,
  monthLong,
  percentTwo,
  readAccumulated,
  readMonthly,
  todayInSaoPaulo,
  yearBefore,
  yearOf,
  type IndexType,
} from '../support/indices';
import { expectPeriod } from '../support/indicadores';
import { collectConsoleProblems, isBrowserLogOf400 } from '../support/navegacao';
import { APP_URL } from '../support/servers';

// CDI e inflação contra a API de verdade (W5, P10). As cotações vêm do servidor falso do SGS (L-06), mas nenhuma resposta
// da API é inventada: os períodos abaixo são escolhidos de modo que a própria API produza o corte (CA-22), o período sem
// cotação (CA-23) e o 400, e cada teste confere antes, com a API, que o período é mesmo o que ele diz ser. Os períodos
// futuros partem de hoje, para o teste valer em qualquer data.

test.use({ viewport: { width: 1280, height: 900 } });

const CARD = { Cdi: 'O CDI rendeu', Ipca: 'A inflação foi de' } as const;

function cardOf(page: Page, kind: IndexType): Locator {
  return page.getByRole('group', { name: CARD[kind] });
}

/** `aaaa-mm` do mês seguinte ao da data; em dezembro, janeiro do ano que vem. Só texto. */
function nextMonth(date: string): string {
  const month = Number(date.slice(5, 7));
  return month === 12 ? `${String(yearOf(date) + 1)}-01` : `${date.slice(0, 4)}-${String(month + 1).padStart(2, '0')}`;
}

test.describe('T-305 CA-22: período que passa da última cotação', () => {
  test('a tela diz que o CDI e a inflação foram cortados, com o `ate` pedido e o mês mais recente da API', async ({
    page,
    request,
  }) => {
    // Arrange: do começo do ano passado até o fim do ano que vem, bem depois da última cotação
    const problems = collectConsoleProblems(page);
    const year = yearOf(todayInSaoPaulo());
    const from = `${String(year - 1)}-01-01`;
    const to = `${String(year + 1)}-12-31`;
    const cdi = await getAccumulated(request, 'Cdi', from, to);
    const ipca = await getAccumulated(request, 'Ipca', from, to);
    expect(cdi.effectiveTo < cdi.to, 'a API cortou o CDI').toBe(true);
    expect(ipca.effectiveTo < ipca.to, 'a API cortou o IPCA').toBe(true);

    // Act
    await page.goto(`${APP_URL}/cdi-e-inflacao?de=${from}&ate=${to}`);

    // Assert: CDI, com o `to` pedido (a API não diz qual foi a última cotação, então a tela também não diz)
    const cdiCard = cardOf(page, 'Cdi');
    await expect(cdiCard).toContainText(`De ${brDate(cdi.from)} a ${brDate(cdi.effectiveTo)}.`);
    await expect(cdiCard).toContainText(`O Banco Central ainda não publicou o CDI de todos os dias até ${brDate(to)}.`);
    // Assert: inflação, com o mês de `effectiveTo`
    await expect(cardOf(page, 'Ipca')).toContainText(
      `A inflação mais recente divulgada pelo IBGE é a de ${monthLong(ipca.effectiveTo)}.`,
    );
    // Assert: o acumulado continua valendo (a tela não esconde o número por causa do corte)
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expectNoViolations(page);
    expect(problems).toEqual([]);
  });

  test('um período inteiro no passado não mostra frase de corte (UI-09)', async ({ page, request }) => {
    // Arrange
    const from = '2026-01-05';
    const to = '2026-06-30';
    const cdi = await getAccumulated(request, 'Cdi', from, to);
    const ipca = await getAccumulated(request, 'Ipca', from, to);
    expect(cdi.effectiveTo >= cdi.to, 'a API não cortou o CDI').toBe(true);
    expect(ipca.effectiveTo >= ipca.to, 'a API não cortou o IPCA').toBe(true);

    // Act
    await page.goto(`${APP_URL}/cdi-e-inflacao?de=${from}&ate=${to}`);

    // Assert
    await expect(cardOf(page, 'Cdi')).toContainText(`De ${brDate(cdi.from)} a ${brDate(cdi.effectiveTo)}.`);
    await expect(cardOf(page, 'Ipca')).toContainText(`De janeiro de 2026 a ${monthLong(ipca.effectiveTo)}.`);
    await expect(
      page.getByText(/O Banco Central ainda não publicou o CDI|A inflação mais recente divulgada/),
    ).toHaveCount(0);
  });
});

test.describe('T-306 CA-23: período só depois da última cotação', () => {
  /** De março a junho do ano que vem: sem nenhuma cotação, de CDI nem de IPCA. */
  function nextYearPeriod(): { from: string; to: string } {
    const year = yearOf(todayInSaoPaulo()) + 1;
    return { from: `${String(year)}-03-02`, to: `${String(year)}-06-30` };
  }

  test('a tela mostra o estado vazio dos dois indicadores, sem gráfico quebrado nem erro', async ({
    page,
    request,
  }) => {
    // Arrange: a API responde 400 em `/accumulated` e 200 sem meses em `/monthly`
    const problems = collectConsoleProblems(page);
    const { from, to } = nextYearPeriod();
    const apiMessages: string[] = [];
    for (const kind of ['Cdi', 'Ipca'] as const) {
      const accumulated = await readAccumulated(request, kind, from, to);
      const monthly = await readMonthly(request, kind, from, to);
      expect(accumulated.status, `${kind} /accumulated ${from} a ${to}`).toBe(400);
      expect(accumulated.message, `${kind} /accumulated ${from} a ${to} sem mensagem`).toBeTruthy();
      apiMessages.push(String(accumulated.message));
      expect(monthly.status, `${kind} /monthly ${from} a ${to}`).toBe(200);
      expect(monthly.data?.months, `${kind} /monthly ${from} a ${to}`).toEqual([]);
    }

    // Act
    await page.goto(`${APP_URL}/cdi-e-inflacao?de=${from}&ate=${to}`);

    // Assert: os dois cartões, cada um com a sua frase
    await expect(cardOf(page, 'Cdi')).toContainText(
      'Não há CDI publicado neste período. O CDI só existe em dias úteis e sai no dia útil seguinte.',
    );
    await expect(cardOf(page, 'Ipca')).toContainText(
      'A inflação deste período ainda não saiu. O IBGE divulga a de cada mês no mês seguinte.',
    );
    await expect(page.getByRole('button', { name: 'Ver os últimos 12 meses' })).toHaveCount(2);
    // Assert: no lugar dos gráficos, só a frase; nenhum SVG, tabela, "Ver em tabela" nem o 400 da API na tela
    await expect(page.getByText('Sem barras para este período.')).toHaveCount(2);
    await expect(page.getByRole('img', { name: /Gráfico de barras/ })).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByText('Ver em tabela')).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    for (const message of apiMessages) {
      await expect(page.getByText(message)).toHaveCount(0);
    }
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
    await expectNoViolations(page);
    // O `/accumulated` sem cotação responde 400 de verdade (a tela decide pelo `/monthly` vazio e ignora essa resposta): o
    // navegador registra só "Failed to load resource" por ela. Qualquer outro problema reprova.
    expect(problems.filter((problem) => !isBrowserLogOf400(problem))).toEqual([]);
  });

  test('"Ver os últimos 12 meses" volta ao padrão, com os valores da API e o foco nos atalhos', async ({
    page,
    request,
  }) => {
    // Arrange
    const { from, to } = nextYearPeriod();
    const today = todayInSaoPaulo();
    await page.goto(`${APP_URL}/cdi-e-inflacao?de=${from}&ate=${to}`);
    await expect(page.getByText('Sem barras para este período.')).toHaveCount(2);

    // Act
    await page.getByRole('button', { name: 'Ver os últimos 12 meses' }).first().click();

    // Assert
    await expect(page).toHaveURL(`${APP_URL}/cdi-e-inflacao`);
    await expect(page.getByRole('radio', { name: '12 meses' })).toBeChecked();
    await expect(page.getByRole('radio', { name: '12 meses' })).toBeFocused();
    const cdi = await getAccumulated(request, 'Cdi', yearBefore(today), today);
    await expect(cardOf(page, 'Cdi')).toContainText(percentTwo(cdi.accumulatedPercentage));
    await expect(page.getByText('Sem barras para este período.')).toHaveCount(0);
    await expect(page.getByRole('img', { name: /Gráfico de barras/ })).toHaveCount(2);
  });

  test('só a inflação sem dados: o mês corrente tem CDI e ainda não tem IPCA, e um indicador não afeta o outro', async ({
    page,
    request,
  }) => {
    // Arrange: do dia 1 do mês corrente ao dia 28 do mês seguinte, para o período passar sempre da última cotação do CDI (o
    // IBGE divulga cada mês no mês seguinte, então nenhum dos dois meses tem IPCA)
    const today = todayInSaoPaulo();
    const from = `${today.slice(0, 8)}01`;
    const to = `${nextMonth(today)}-28`;
    const cdi = await readMonthly(request, 'Cdi', from, to);
    test.skip(
      cdi.data === null || cdi.data.months.length === 0,
      'o CDI do mês corrente ainda não tem cotação (primeiro dia útil do mês)',
    );
    const ipca = await readMonthly(request, 'Ipca', from, to);
    expect(ipca.data?.months, `Ipca /monthly ${from} a ${to}`).toEqual([]);

    // Act
    await page.goto(`${APP_URL}/cdi-e-inflacao?de=${from}&ate=${to}`);

    // Assert
    await expect(cardOf(page, 'Cdi')).toContainText('%');
    await expect(cardOf(page, 'Cdi')).toContainText('O Banco Central ainda não publicou o CDI de todos os dias até');
    await expect(cardOf(page, 'Ipca')).toContainText('A inflação deste período ainda não saiu.');
    await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toHaveCount(1);
    await expect(page.getByText('Sem barras para este período.')).toHaveCount(1);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});

test.describe('T-336 "Este ano" em janeiro, antes de o ano ter cotação', () => {
  test('mostra o estado vazio dos dois indicadores, sem alerta', async ({ page, request }) => {
    // Arrange: o relógio do navegador em 15 de janeiro do ano que vem; a API continua no dia de hoje
    const problems = collectConsoleProblems(page);
    const year = yearOf(todayInSaoPaulo()) + 1;
    const from = `${String(year)}-01-01`;
    const to = `${String(year)}-01-15`;
    await page.clock.setFixedTime(`${to}T12:00:00-03:00`);
    const requested = page.waitForRequest(/\/api\/Indexes\/Cdi\/monthly\?/);

    // Act
    await page.goto(`${APP_URL}/cdi-e-inflacao?periodo=este-ano`);

    // Assert: a tela pediu o ano que o relógio do navegador diz
    const query = new URL((await requested).url()).searchParams;
    expect({ from: query.get('from'), to: query.get('to') }).toEqual({ from, to });
    await expect(page.getByRole('radio', { name: 'Este ano' })).toBeChecked();
    const empty = await expectPeriod(page, request, from, to, true, { allowEmpty: true });
    expect(empty, 'indicadores sem cotação').toBe(2);
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(problems.filter((problem) => !isBrowserLogOf400(problem))).toEqual([]);
  });
});

test.describe('o 400 da API aparece na tela, com saída para outro período (UI-04)', () => {
  test('um período antes do início das cotações mostra a mensagem da API, "Escolher outras datas" e "Ver os últimos 12 meses"', async ({
    page,
    request,
  }) => {
    // Arrange: 2019 está antes de tudo que a API importou
    const from = '2019-06-01';
    const to = '2019-12-31';
    const cdi = await readMonthly(request, 'Cdi', from, to);
    const ipca = await readMonthly(request, 'Ipca', from, to);
    expect([cdi.status, ipca.status]).toEqual([400, 400]);
    const problems = collectConsoleProblems(page);

    // Act
    await page.goto(`${APP_URL}/cdi-e-inflacao?de=${from}&ate=${to}`);

    // Assert: a mensagem de cada indicador é a da API; repetir não resolve, então não há "Tentar de novo"
    await expect(cardOf(page, 'Cdi').getByRole('alert')).toContainText(String(cdi.message));
    await expect(cardOf(page, 'Ipca').getByRole('alert')).toContainText(String(ipca.message));
    await expect(page.getByRole('button', { name: 'Escolher outras datas' })).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Ver os últimos 12 meses' })).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
    // Nos gráficos o 400 diz o mesmo que o vazio: o período é que não vale, não houve falha de carga (decisão de 17/12/2026)
    await expect(page.getByText('Sem barras para este período.')).toHaveCount(2);
    await expect(page.getByText('Não conseguimos carregar o gráfico.')).toHaveCount(0);
    await expectNoViolations(page);

    // Act: "Escolher outras datas" abre o formulário com o foco no "De"
    await page.getByRole('button', { name: 'Escolher outras datas' }).first().click();

    // Assert
    await expect(page.getByLabel('De', { exact: true })).toBeFocused();
    await expect(page.getByLabel('De', { exact: true })).toHaveValue(from);
    expect(problems.filter((problem) => !isBrowserLogOf400(problem))).toEqual([]);
  });
});

test.describe('URL com parâmetros estranhos', () => {
  test('QA-W5-B05 ?periodo junto com ?de e ?ate lê só os 12 meses que valem: 4 leituras, nenhuma do período descartado', async ({
    page,
  }) => {
    // Arrange
    const to = todayInSaoPaulo();
    const from = yearBefore(to);
    const reads: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.pathname.startsWith('/api/Indexes/')) {
        reads.push(`${url.pathname}?from=${url.searchParams.get('from') ?? ''}&to=${url.searchParams.get('to') ?? ''}`);
      }
    });

    // Act
    await page.goto(`${APP_URL}/cdi-e-inflacao?periodo=este-ano&de=2026-03-02&ate=2026-09-30`);
    await expect(page.getByRole('img', { name: /^Gráfico de barras do CDI/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('img', { name: /^Gráfico de barras da inflação/ })).toBeVisible({ timeout: 15_000 });

    // Assert
    await expect.poll(() => new URL(page.url()).search).toBe('');
    expect(reads.sort()).toEqual(
      (['Cdi', 'Ipca'] as const)
        .flatMap((type) =>
          (['monthly', 'accumulated'] as const).map((route) => `/api/Indexes/${type}/${route}?from=${from}&to=${to}`),
        )
        .sort(),
    );
  });

  for (const path of ['/cdi-e-inflacao', '/inicio']) {
    test(`QA-W5-B03 ${path}?y=% abre a tela pedida, com o console limpo`, async ({ page }) => {
      // Arrange
      const problems = collectConsoleProblems(page);

      // Act
      await page.goto(`${APP_URL}${path}?y=%`);

      // Assert
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        path === '/inicio' ? 'Início' : 'CDI e inflação',
      );
      expect(new URL(page.url()).pathname).toBe(path);
      expect(problems.filter((problem) => !isBrowserLogOf400(problem))).toEqual([]);
    });
  }
});
