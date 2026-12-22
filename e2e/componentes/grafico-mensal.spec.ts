import { expect, type Page } from '@playwright/test';
import { test } from '../support/fonte-do-navegador';
import { expectNoViolations } from '../support/axe';
import { listAnimations, openStory, settle } from '../support/storybook';

// P4: o gráfico mensal escolhe o leiaute pela largura que tem e pela largura do rótulo mais largo na fonte atual. O jsdom
// não tem layout, então "nenhum rótulo sobreposto, sem rolagem horizontal" só se prova aqui, num navegador (T-275).
const CDI_13 = 'componentes-gráfico-mensal--cdi-treze-meses';
const IPCA_12 = 'componentes-gráfico-mensal--inflacao-doze-meses';
const MONTHS_24 = 'componentes-gráfico-mensal--vinte-e-quatro-meses';
const MONTHS_120 = 'componentes-gráfico-mensal--cento-e-vinte-meses';
const ONE_MONTH = 'componentes-gráfico-mensal--um-mes';
const ALL_ZERO = 'componentes-gráfico-mensal--todos-em-zero';
const STACKED = 'componentes-gráfico-mensal--empilhado';

const WIDTHS = [360, 390, 480, 640, 768, 1024, 1280, 1440];

interface Probe {
  layout: string | null;
  labels: number;
  overlaps: string[];
  outside: string[];
  scrollWidth: number;
  clientWidth: number;
}

/** Mede o que está na tela: pares de rótulos que se tocam, rótulos fora do componente ou da janela, e a rolagem lateral. */
async function probe(page: Page): Promise<Probe> {
  return page.evaluate(() => {
    const host = document.querySelector<HTMLElement>('rf-monthly-bars');
    if (!host) {
      throw new Error('sem rf-monthly-bars na história');
    }
    const box = host.getBoundingClientRect();
    const labels = Array.from(host.querySelectorAll<HTMLElement>('.rf-monthly-bars__label')).map((element) => ({
      text: element.textContent.trim(),
      rect: element.getBoundingClientRect(),
    }));
    const overlaps: string[] = [];
    labels.forEach((a, index) => {
      for (const b of labels.slice(index + 1)) {
        const across = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const down = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        if (across > 0.5 && down > 0.5) {
          overlaps.push(`${a.text} x ${b.text}`);
        }
      }
    });
    const viewport = document.documentElement.clientWidth;
    const outside = labels
      .filter(
        ({ rect }) =>
          rect.left < box.left - 0.5 || rect.right > box.right + 0.5 || rect.left < -0.5 || rect.right > viewport + 0.5,
      )
      .map(({ text }) => text);
    return {
      layout: host.getAttribute('data-layout'),
      labels: labels.length,
      overlaps,
      outside,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: viewport,
    };
  });
}

async function expectClean(page: Page, context: string): Promise<void> {
  await expect
    .poll(
      async () => {
        const { labels, overlaps, outside, scrollWidth, clientWidth } = await probe(page);
        return { drawn: labels > 0, overlaps, outside, horizontalScroll: scrollWidth > clientWidth };
      },
      { message: context },
    )
    .toEqual({ drawn: true, overlaps: [], outside: [], horizontalScroll: false });
}

for (const [name, story, expectedAt] of [
  ['13 meses', CDI_13, { 360: 'rows', 1440: 'columns' }],
  ['24 meses', MONTHS_24, { 360: 'rows' }],
  ['120 meses', MONTHS_120, { 360: 'dense', 1440: 'dense' }],
] as const) {
  test.describe(`T-275 ${name}: nenhum rótulo se sobrepõe e a página não rola na horizontal`, () => {
    test('com a fonte padrão, de 360 a 1440 px', async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: WIDTHS[0], height: 900 });
      await openStory(page, story);

      for (const width of WIDTHS) {
        // Act
        await page.setViewportSize({ width, height: 900 });
        await settle(page);

        // Assert
        await expectClean(page, `${name}, ${String(width)} px, fonte padrão`);
        const expected = (expectedAt as Record<number, string | undefined>)[width];
        if (expected !== undefined) {
          await expect(page.locator('rf-monthly-bars')).toHaveAttribute('data-layout', expected);
        }
      }
    });

    test('com a fonte do navegador em 200%, de 360 a 1440 px', async ({ bigFontPage: page }) => {
      // O laço troca a largura oito vezes num navegador com fonte grande: no Firefox, sob carga, passa dos 30 s padrão.
      test.slow();

      // Arrange
      await page.setViewportSize({ width: WIDTHS[0], height: 900 });
      await openStory(page, story);

      for (const width of WIDTHS) {
        // Act
        await page.setViewportSize({ width, height: 900 });
        await settle(page);

        // Assert
        await expectClean(page, `${name}, ${String(width)} px, fonte em 200%`);
      }
    });
  });
}

test.describe('T-275 leiaute pela largura e pela fonte, não pela contagem', () => {
  test('os mesmos 13 meses são colunas com a fonte padrão e barras horizontais com a fonte em 200%, na mesma largura', async ({
    page,
    bigFontPage,
  }) => {
    // Arrange: 900 px comporta as colunas na fonte padrão, mas não com os rótulos dobrados
    await page.setViewportSize({ width: 900, height: 900 });
    await bigFontPage.setViewportSize({ width: 900, height: 900 });

    // Act
    await openStory(page, CDI_13);
    await openStory(bigFontPage, CDI_13);

    // Assert
    await expect(page.locator('rf-monthly-bars')).toHaveAttribute('data-layout', 'columns');
    await expect(bigFontPage.locator('rf-monthly-bars')).toHaveAttribute('data-layout', 'rows');
  });

  test('um mês só e todos em zero também não sobrepõem nada em 360 px', async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 360, height: 900 });

    for (const story of [ONE_MONTH, ALL_ZERO, IPCA_12]) {
      // Act
      await openStory(page, story);

      // Assert
      await expectClean(page, story);
    }
  });
});

test.describe('QA-W5-B08 layout empilhado: a barra é do mês de cima', () => {
  /** Por barra: a distância até o rótulo do seu mês (acima) e até o do mês seguinte (abaixo), em px. */
  async function distances(page: Page): Promise<{ own: number; next: number | null }[]> {
    return page.evaluate(() => {
      const host = document.querySelector<HTMLElement>('rf-monthly-bars');
      if (!host) {
        throw new Error('sem rf-monthly-bars na história');
      }
      const months = Array.from(host.querySelectorAll('.rf-monthly-bars__stack-row .rf-monthly-bars__month')).map(
        (label) => label.getBoundingClientRect(),
      );
      return Array.from(host.querySelectorAll('.rf-monthly-bars__bar')).map((bar, index) => {
        const rect = bar.getBoundingClientRect();
        const nextMonth = months.at(index + 1);
        return { own: rect.top - months[index].bottom, next: nextMonth ? nextMonth.top - rect.bottom : null };
      });
    });
  }

  /** Abre o empilhado a 390 px e confere que cada barra, menos a última, está claramente mais perto do seu mês. */
  async function expectBarCloserToOwnMonth(page: Page, context: string): Promise<void> {
    // Arrange
    await page.setViewportSize({ width: 390, height: 900 });
    await openStory(page, STACKED);
    await settle(page);
    await expect(page.locator('rf-monthly-bars')).toHaveAttribute('data-stacked', '');

    // Act
    const measured = await distances(page);

    // Assert
    expect(measured).toHaveLength(12);
    for (const { own, next } of measured.slice(0, -1)) {
      expect(own).toBeGreaterThanOrEqual(0);
      expect(next).not.toBeNull();
      // "Claramente menor": no máximo metade da distância até o rótulo do mês seguinte.
      expect(own * 2).toBeLessThanOrEqual(next ?? 0);
    }
    await expectClean(page, context);
  }

  test('com a fonte padrão, a barra fica claramente mais perto do rótulo do seu mês do que do mês seguinte', async ({
    page,
  }) => {
    await expectBarCloserToOwnMonth(page, 'empilhado, 390 px, fonte padrão');
  });

  test('com a fonte em 200%, a barra fica claramente mais perto do rótulo do seu mês do que do mês seguinte', async ({
    bigFontPage,
  }) => {
    await expectBarCloserToOwnMonth(bigFontPage, 'empilhado, 390 px, fonte em 200%');
  });
});

// O Firefox mede o contorno tracejado do mês parcial (1,5px) dentro da caixa da barra; o Chromium não.
const OUTLINE = 2;

test.describe('U6 espessura máxima da barra', () => {
  /** A largura da maior barra, e o quanto o centro do conjunto de barras está longe do centro do componente. */
  async function bars(
    page: Page,
  ): Promise<{ widest: number; offCenter: number; max: number; token: string; labelOff: number; yearOff: number }> {
    return page.evaluate(() => {
      const host = document.querySelector<HTMLElement>('rf-monthly-bars');
      if (!host) {
        throw new Error('sem rf-monthly-bars na história');
      }
      const rects = Array.from(host.querySelectorAll('.rf-monthly-bars__bar')).map((bar) =>
        bar.getBoundingClientRect(),
      );
      const box = host.getBoundingClientRect();
      const left = Math.min(...rects.map((rect) => rect.left));
      const right = Math.max(...rects.map((rect) => rect.right));
      // O rótulo do primeiro mês, no eixo, tem de ficar embaixo da primeira barra.
      const label = host.querySelector('.rf-monthly-bars__axis .rf-monthly-bars__label')?.getBoundingClientRect();
      const first = rects[0];
      const labelOff = label ? Math.abs(label.left + label.width / 2 - (first.left + first.width / 2)) : 0;
      // O ano, na linha própria, também: o rótulo ocupa a coluna inteira, então o que se mede é o texto, pelo Range.
      const yearLabel = host.querySelector('.rf-monthly-bars__axis--years .rf-monthly-bars__label');
      const textRange = document.createRange();
      if (yearLabel) {
        textRange.selectNodeContents(yearLabel);
      }
      const year = yearLabel ? textRange.getBoundingClientRect() : undefined;
      const yearOff = year ? Math.abs(year.left + year.width / 2 - (first.left + first.width / 2)) : 0;
      const token = getComputedStyle(host).getPropertyValue('--chart-bar-max').trim();
      const probe = document.createElement('span');
      probe.style.inlineSize = 'var(--chart-bar-max)';
      probe.style.display = 'block';
      host.append(probe);
      const max = probe.getBoundingClientRect().width;
      probe.remove();
      return {
        widest: Math.max(...rects.map((rect) => rect.width)),
        offCenter: Math.abs((left + right) / 2 - (box.left + box.width / 2)),
        max,
        token,
        labelOff,
        yearOff,
      };
    });
  }

  test('um mês só não vira uma barra larga como o gráfico: respeita --chart-bar-max e fica no centro', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 });
    await openStory(page, ONE_MONTH);
    await settle(page);

    // Act
    const { widest, offCenter, max, token, labelOff, yearOff } = await bars(page);

    // Assert
    expect(token).not.toBe('');
    expect(widest).toBeLessThanOrEqual(max + OUTLINE);
    expect(offCenter).toBeLessThanOrEqual(1);
    expect(labelOff, 'o mês no eixo fica sob a barra').toBeLessThanOrEqual(1);
    expect(yearOff, 'o ano fica sob a barra, não à esquerda do gráfico estreito').toBeLessThanOrEqual(1);
    await expectClean(page, 'um mês, 1280 px');
  });

  test('a espessura máxima vale também para 13 meses numa tela larga', async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1440, height: 800 });
    await openStory(page, CDI_13);
    await settle(page);

    // Act
    const { widest, max, token } = await bars(page);

    // Assert
    expect(token).not.toBe('');
    expect(widest).toBeLessThanOrEqual(max + OUTLINE);
    await expectClean(page, '13 meses, 1440 px');
  });
});

test.describe('T-276 cores forçadas', () => {
  test.use({ forcedColors: 'active', viewport: { width: 1280, height: 800 } });

  test('as barras ficam visíveis em cor de sistema, a linha de base também e o mês parcial continua tracejado', async ({
    page,
  }) => {
    // Arrange
    await openStory(page, CDI_13);
    await expect(page.locator('.rf-monthly-bars__bar')).toHaveCount(13);

    // Act
    const { system, bars, baseline } = await page.evaluate(() => {
      const probeElement = document.createElement('span');
      probeElement.style.color = 'CanvasText';
      document.body.append(probeElement);
      const system = getComputedStyle(probeElement).color;
      probeElement.remove();
      const bars = Array.from(document.querySelectorAll('.rf-monthly-bars__bar')).map((bar) => {
        const style = getComputedStyle(bar);
        return { fill: style.fill, stroke: style.stroke, dash: style.strokeDasharray, adjust: style.forcedColorAdjust };
      });
      const line = document.querySelector('.rf-monthly-bars__baseline');
      return { system, bars, baseline: line ? getComputedStyle(line).stroke : '' };
    });

    // Assert
    expect(baseline).toBe(system);
    const solid = bars.filter((_bar, index) => index !== 0 && index !== 12);
    for (const bar of solid) {
      expect(bar.fill).toBe(system);
    }
    for (const index of [0, 12]) {
      expect(bars[index].fill).toBe('none');
      expect(bars[index].stroke).toBe(system);
      expect(bars[index].dash).not.toBe('none');
    }
  });
});

test.describe('T-269 e T-270 cores e contorno fora das cores forçadas', () => {
  test('o positivo usa o token do rendimento, a deflação o do imposto, e o parcial só tem contorno tracejado', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 });
    await openStory(page, IPCA_12);
    await expect(page.locator('.rf-monthly-bars__bar')).toHaveCount(12);

    // Act
    const { yieldColor, taxColor, borderColor, bars } = await page.evaluate(() => {
      const resolve = (token: string): string => {
        const element = document.createElement('span');
        element.style.color = `var(${token})`;
        document.body.append(element);
        const color = getComputedStyle(element).color;
        element.remove();
        return color;
      };
      const bars = Array.from(document.querySelectorAll('.rf-monthly-bars__bar')).map((bar) => {
        const style = getComputedStyle(bar);
        return { fill: style.fill, dash: style.strokeDasharray };
      });
      const line = document.querySelector('.rf-monthly-bars__baseline');
      return {
        yieldColor: resolve('--color-chart-yield'),
        taxColor: resolve('--color-chart-tax'),
        borderColor: line ? getComputedStyle(line).stroke : '',
        bars,
      };
    });

    // Assert
    expect(bars[3].fill).toBe(yieldColor);
    expect(bars[8].fill).toBe(taxColor);
    expect(borderColor).toBe(
      await page.evaluate(() => {
        const element = document.createElement('span');
        element.style.color = 'var(--color-border-field)';
        document.body.append(element);
        const color = getComputedStyle(element).color;
        element.remove();
        return color;
      }),
    );
    expect(bars.every((bar) => bar.dash === 'none')).toBe(true);
  });

  test('o mês parcial não tem preenchimento e leva o contorno tracejado na cor do positivo', async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 });
    await openStory(page, CDI_13);
    await expect(page.locator('.rf-monthly-bars__bar')).toHaveCount(13);

    // Act
    const bars = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.rf-monthly-bars__bar')).map((bar) => {
        const style = getComputedStyle(bar);
        return { fill: style.fill, stroke: style.stroke, dash: style.strokeDasharray };
      }),
    );

    // Assert
    for (const index of [0, 12]) {
      expect(bars[index].fill).toBe('none');
      expect(bars[index].dash).not.toBe('none');
      expect(bars[index].stroke).toBe(bars[1].fill);
    }
    expect(bars[1].dash).toBe('none');
  });
});

test.describe('T-277 movimento', () => {
  test('com movimento reduzido as barras não animam', async ({ page }) => {
    // Arrange e Act
    await openStory(page, CDI_13);
    await settle(page);

    // Assert
    expect(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    expect(await listAnimations(page)).toEqual([]);
    const transforms = await page
      .locator('.rf-monthly-bars__bar')
      .evaluateAll((bars) => bars.map((bar) => getComputedStyle(bar).transform));
    expect(new Set(transforms)).toEqual(new Set(['none']));
  });

  test.describe('contraprova sem movimento reduzido', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('as barras crescem da linha de base, uma animação por barra', async ({ page }) => {
      // Arrange e Act
      await openStory(page, IPCA_12);
      await settle(page);

      // Assert
      const animations = await listAnimations(page);
      expect(animations.filter((animation) => animation.startsWith('animação rf-grow-y'))).toHaveLength(12);
    });

    test('nas barras horizontais crescem para o lado', async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: 360, height: 900 });

      // Act
      await openStory(page, CDI_13);
      await settle(page);

      // Assert
      const animations = await listAnimations(page);
      expect(animations.filter((animation) => animation.startsWith('animação rf-grow-x'))).toHaveLength(13);
    });
  });
});

test.describe('"Ver em tabela" e acessibilidade', () => {
  test('o <summary> é o único foco do gráfico e abre a tabela com Enter', async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 });
    await openStory(page, CDI_13);
    const summary = page.getByText('Ver em tabela', { exact: false }).first();

    // Act
    await page.keyboard.press('Tab');

    // Assert
    await expect(summary).toBeFocused();
    await expect(page.getByRole('table')).toBeHidden();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('table', { name: 'CDI mês a mês' })).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(14);
    await page.keyboard.press('Tab');
    expect(
      await page.evaluate(
        () =>
          document.activeElement === document.body ||
          !document.querySelector('rf-monthly-bars')?.contains(document.activeElement),
      ),
    ).toBe(true);
  });

  for (const [name, story, width] of [
    ['colunas', CDI_13, 1280],
    ['barras horizontais', IPCA_12, 390],
    ['colunas sem rótulo', MONTHS_120, 1280],
  ] as const) {
    test(`sem violação do axe: ${name}, com a tabela aberta`, async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 });
      await openStory(page, story);
      await page.getByText('Ver em tabela', { exact: false }).first().click();
      await expect(page.getByRole('table')).toBeVisible();

      // Act e Assert
      await expectNoViolations(page);
    });
  }
});
