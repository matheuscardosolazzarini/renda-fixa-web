import { expect, type Page } from '@playwright/test';
import { expectNoViolations } from '../support/axe';
import { expectPeriod } from '../support/indicadores';
import { startOfYear, todayInSaoPaulo, yearBefore } from '../support/indices';
import { collectConsoleProblems, isBrowserLogOf400, tabTo } from '../support/navegacao';
import { APP_URL } from '../support/servers';
import { test } from '../support/csp';

// J-03, "acompanhar o CDI e a inflação" (W5, P10, T-304): sem conta (W8), de uma tela pública à de CDI e inflação, ver os dois acumulados de
// "12 meses", as barras e a tabela, trocar para "Este ano" e para um período escolhido, e conferir a URL e o F5.
//
// No Chromium a jornada é feita só pelo teclado (CA-24); no Firefox, com o mouse (RNF-02). Todo número esperado vem da API,
// pedida (`/accumulated` e `/monthly`, em `support/indicadores.ts`) no mesmo período que a tela usa; nenhum percentual é
// escrito à mão (D-13). Em "Este ano" sem meses (em janeiro, antes de o IPCA sair), o esperado é o estado vazio;
// "12 meses" e o período escolhido precisam ter cotação.

test.use({ viewport: { width: 1280, height: 900 } });

/** Um período passado e inteiro, com cotação de CDI e de IPCA (o fixo da W3 é de setembro de 2026). */
const CHOSEN = { from: '2026-01-05', to: '2026-06-30' } as const;

test('J-03 acompanhar o CDI e a inflação: 12 meses, este ano, um período escolhido, a URL e o F5', async ({
  page,
  request,
}, testInfo) => {
  // A jornada tem muitos passos e confere cada um contra a API; com a stack sob carga, passa dos 30 s padrão, também no
  // Chromium (QA-W7: de 21 a 34 s nas rodadas do P3, sem passo parado).
  test.slow(true, 'Jornada longa: confere cada passo contra a API');

  // Arrange
  const byKeyboard = testInfo.project.name !== 'firefox';
  const problems = collectConsoleProblems(page, { startsSignedOut: true });
  const today = todayInSaoPaulo();
  const twelveMonths = { from: yearBefore(today), to: today };
  const thisYear = { from: startOfYear(today), to: today };

  // Só "Este ano" aceita período sem cotação. O `/accumulated` de um período vazio responde 400, e o navegador o
  // registra no console: só quando um vazio foi aceito ele é tolerado.
  let emptyReadings = 0;
  const checkPeriod = async (from: string, to: string, options?: { allowEmpty: boolean }): Promise<void> => {
    emptyReadings += await expectPeriod(page, request, from, to, byKeyboard, options);
  };

  const activate = async (target: ReturnType<Page['getByRole']>): Promise<void> => {
    if (byKeyboard) {
      await tabTo(page, target);
      await page.keyboard.press('Enter');
    } else {
      await target.click();
    }
  };

  // Act: de uma tela pública, sem conta, para a tela, pelo menu (a Início pede conta desde a W8)
  await page.goto(`${APP_URL}/sobre-o-projeto`);
  await expect(page.getByRole('banner').getByRole('link', { name: 'Entrar', exact: true })).toBeVisible();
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
  await checkPeriod(twelveMonths.from, twelveMonths.to);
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
  await checkPeriod(thisYear.from, thisYear.to, { allowEmpty: true });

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
  await checkPeriod(CHOSEN.from, CHOSEN.to);

  // Act: F5
  await page.reload();

  // Assert: a mesma visão
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('CDI e inflação');
  await expect(page).toHaveURL(chosenUrl);
  await expect(page.getByLabel('De', { exact: true })).toHaveCount(0);
  await checkPeriod(CHOSEN.from, CHOSEN.to);

  // Act: Voltar até "Este ano" e F5
  await page.goBack();
  await expect(page).toHaveURL(`${APP_URL}/cdi-e-inflacao?periodo=este-ano`);
  await page.reload();

  // Assert
  await expect(page.getByRole('radio', { name: 'Este ano' })).toBeChecked();
  await checkPeriod(thisYear.from, thisYear.to, { allowEmpty: true });
  await expectNoViolations(page);
  expect(emptyReadings > 0 ? problems.filter((problem) => !isBrowserLogOf400(problem)) : problems).toEqual([]);
});
