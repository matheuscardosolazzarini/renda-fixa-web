import { signal, type WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  amountsHiddenAs,
  amountsLeft,
  heard,
  masked,
  seen,
} from '../../../core/preferences/testing/hidden-amounts-checks';
import type { ChartState } from '../data/investment-detail';
import type { ChartPlan, ProjectionPoint } from '../data/projection-points';
import { DetailProjectionChart } from './detail-projection-chart';

const NBSP = String.fromCodePoint(0xa0);
const BLOCK = 'rf-detail-projection-chart';
const TREASURY_NOTE =
  '* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor.';
const BASE_NOTE = 'Cada ponto é o que você receberia se resgatasse naquele dia. A linha só liga os pontos.';
const DASHED_NOTE =
  'A parte tracejada supõe que o CDI e a inflação mais recentes se mantêm até o vencimento. É uma estimativa, não uma garantia.';
const ESTIMATE_NOTICE =
  'A inflação mais recente ainda não saiu. Usamos a última publicada para estimar QA-01 CDB XYZ 100% CDI.';

function money(value: string): string {
  return `R$${NBSP}${value}`;
}

function point(date: string, netAmount: number, flags: Partial<ProjectionPoint> = {}): ProjectionPoint {
  return { date, netAmount, projected: false, estimated: false, ...flags };
}

const PLAN: ChartPlan = {
  first: '2026-06-01',
  maturity: '2027-06-01',
  slots: [],
  deposits: [
    { date: '2026-06-01', amounts: [1000] },
    { date: '2026-11-18', amounts: [500] },
  ],
};

/** Os pontos de uma carteira de dois depósitos (1.000 em 01/06/2026 e 500 em 18/11/2026), sem nada projetado. */
function exactPoints(): ProjectionPoint[] {
  return [
    point('2026-06-01', 1000),
    point('2026-11-17', 1060.5),
    point('2026-11-18', 1560.5),
    point('2027-06-01', 1673.4),
  ];
}

function ready(points: ProjectionPoint[], plan: ChartPlan = PLAN): ChartState {
  return { status: 'ready', plan, points };
}

describe('DetailProjectionChart', () => {
  let fixture: ComponentFixture<DetailProjectionChart>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DetailProjectionChart] });
    fixture = TestBed.createComponent(DetailProjectionChart);
    fixture.componentRef.setInput('chart', ready(exactPoints()));
    fixture.componentRef.setInput('today', null);
    fixture.componentRef.setInput('todayDate', '2026-12-10');
    fixture.componentRef.setInput('assetName', 'QA-01 CDB XYZ 100% CDI');
    fixture.componentRef.setInput('treasury', false);
  });

  function render(): HTMLElement {
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function text(element: Element | null): string {
    return (element?.textContent ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
  }

  function all(root: HTMLElement, selector: string): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>(selector));
  }

  function rows(root: HTMLElement): HTMLElement[] {
    return all(root, 'tbody tr');
  }

  function cells(row: HTMLElement): string[] {
    return all(row, 'td').map((cell) => text(cell));
  }

  describe('estrutura (T-292, UI-09)', () => {
    it('tem o <h2> "Quanto você receberia ao longo do tempo"', () => {
      // Arrange e Act
      const root = render();

      // Assert
      expect(text(root.querySelector('h2'))).toBe('Quanto você receberia ao longo do tempo');
    });

    it('o desenho é um SVG com role="img" e o aria-label curto, sem nenhum valor', () => {
      // Arrange e Act
      const root = render();

      // Assert
      const svg = root.querySelector('svg[role="img"]');
      expect(svg?.getAttribute('aria-label')).toBe(
        'Gráfico de quanto você receberia ao longo do tempo, de 01/06/2026 ao vencimento em 01/06/2027. Os valores estão em Ver em tabela, logo abaixo.',
      );
    });

    it('os textos do desenho ficam escondidos do leitor de tela, porque a tabela diz tudo', () => {
      // Arrange
      fixture.componentRef.setInput('today', point('2026-12-10', 1590.1));

      // Act
      const root = render();

      // Assert
      for (const part of ['maturity', 'today-label', 'axis', 'legend']) {
        expect(root.querySelector(`.${BLOCK}__${part}`)?.getAttribute('aria-hidden'), part).toBe('true');
      }
      expect(root.querySelector(`.${BLOCK}__visual`)?.getAttribute('aria-hidden')).toBeNull();
    });

    it('mostra as datas das duas pontas do eixo em dd/mm/aaaa', () => {
      // Arrange e Act
      const root = render();

      // Assert
      expect(all(root, `.${BLOCK}__axis span`).map((span) => text(span))).toEqual(['01/06/2026', '01/06/2027']);
    });

    it('o vencimento leva o valor ao lado, sem "cerca de" quando nada é projetado nem estimado', () => {
      // Arrange e Act
      const root = render();

      // Assert
      expect(text(root.querySelector(`.${BLOCK}__maturity`))).toBe(`vencimento ${money('1.673,40')}`);
    });

    it('o vencimento projetado leva "cerca de" antes do valor', () => {
      // Arrange
      const points = exactPoints();
      points[3] = point('2027-06-01', 1673.4, { projected: true });
      fixture.componentRef.setInput('chart', ready(points));

      // Act
      const root = render();

      // Assert
      expect(text(root.querySelector(`.${BLOCK}__maturity`))).toBe(`vencimento cerca de ${money('1.673,40')}`);
    });

    it('U11 "cerca de" fica fora do número em fonte mono: o __amount tem só o valor', () => {
      // Arrange
      const points = exactPoints();
      points[3] = point('2027-06-01', 1673.4, { projected: true });
      fixture.componentRef.setInput('chart', ready(points));

      // Act
      const root = render();

      // Assert
      const maturity = root.querySelector(`.${BLOCK}__maturity`);
      expect(text(maturity?.querySelector(`.${BLOCK}__amount`) ?? null)).toBe(money('1.673,40'));
      expect(text(maturity?.querySelector(`.${BLOCK}__approximate`) ?? null)).toBe('cerca de');
    });

    it('o vencimento estimado (IPCA+) também leva "cerca de"', () => {
      // Arrange
      const points = exactPoints();
      points[3] = point('2027-06-01', 1673.4, { estimated: true });
      fixture.componentRef.setInput('chart', ready(points));

      // Act
      const root = render();

      // Assert
      expect(text(root.querySelector(`.${BLOCK}__maturity`))).toBe(`vencimento cerca de ${money('1.673,40')}`);
    });
  });

  describe('linha cheia e tracejada pelas flags da API (T-294, CA-03)', () => {
    it('é cheia entre pontos não projetados e tracejada a partir do primeiro projetado', () => {
      // Arrange
      const points = [
        point('2026-06-01', 1000),
        point('2026-09-01', 1040),
        point('2026-12-01', 1090, { projected: true }),
        point('2027-06-01', 1673.4, { projected: true }),
      ];
      fixture.componentRef.setInput('chart', ready(points));

      // Act
      const root = render();

      // Assert: 1 a 2 cheio; 2 a 3 e 3 a 4 tracejados (cada um termina num ponto projetado)
      const kinds = all(root, `line.${BLOCK}__segment`).map((line) =>
        line.classList.contains(`${BLOCK}__segment--dashed`) ? 'dashed' : 'solid',
      );
      expect(kinds).toEqual(['solid', 'dashed', 'dashed']);
    });

    it('a data não decide: ponto no futuro sem flag da API fica cheio (prefixado, sem tracejado nem a frase da parte tracejada)', () => {
      // Arrange: o vencimento está depois de hoje (2026-12-10), mas a API não marcou nada como projetado
      const root = render();

      // Assert
      expect(all(root, `.${BLOCK}__segment--dashed`)).toHaveLength(0);
      expect(all(root, `.${BLOCK}__segment--solid`)).toHaveLength(3);
      expect(text(root)).toContain(BASE_NOTE);
      expect(text(root)).not.toContain('A parte tracejada');
    });

    it('com ponto projetado, a nota diz o que a parte tracejada supõe', () => {
      // Arrange
      const points = exactPoints();
      points[3] = point('2027-06-01', 1673.4, { projected: true });
      fixture.componentRef.setInput('chart', ready(points));

      // Act
      const root = render();

      // Assert
      const note = text(root.querySelector(`.${BLOCK}__note`));
      expect(note).toBe(`${BASE_NOTE} ${DASHED_NOTE}`);
    });

    it('sem ponto estimado não há o aviso de estimativa', () => {
      // Arrange e Act
      const root = render();

      // Assert
      expect(root.querySelector('rf-notice')).toBeNull();
    });

    it('com ponto estimado mostra o aviso de estimativa com o nome do investimento', () => {
      // Arrange
      const points = exactPoints();
      points[3] = point('2027-06-01', 1673.4, { projected: true, estimated: true });
      fixture.componentRef.setInput('chart', ready(points));

      // Act
      const root = render();

      // Assert
      expect(text(root.querySelector('rf-notice'))).toBe(ESTIMATE_NOTICE);
    });
  });

  describe('marcadores (T-292, DESIGN 4.3)', () => {
    it('o dia de cada depósito tem um quadrado, que não é o ponto redondo, e a legenda "depósito"', () => {
      // Arrange e Act
      const root = render();

      // Assert: 2 depósitos com ponto (01/06/2026 e 18/11/2026) e 2 pontos redondos comuns
      expect(all(root, `rect.${BLOCK}__deposit`)).toHaveLength(2);
      expect(all(root, `circle.${BLOCK}__dot`)).toHaveLength(2);
      expect(text(root.querySelector(`.${BLOCK}__legend`))).toBe('depósito');
    });

    it('um depósito que não ganhou ponto não desenha quadrado, e sem nenhum quadrado não há legenda', () => {
      // Arrange
      fixture.componentRef.setInput('chart', ready([point('2026-07-01', 1000), point('2027-06-01', 1100)]));

      // Act
      const root = render();

      // Assert
      expect(all(root, `rect.${BLOCK}__deposit`)).toHaveLength(0);
      expect(root.querySelector(`.${BLOCK}__legend`)).toBeNull();
    });

    it('sem "hoje" não há marcador de acento nem rótulo de hoje', () => {
      // Arrange e Act
      const root = render();

      // Assert
      expect(root.querySelector(`.${BLOCK}__today`)).toBeNull();
      expect(root.querySelector(`.${BLOCK}__today-label`)).toBeNull();
    });

    it('hoje dentro do eixo: um só marcador de acento, com o rótulo "hoje" e o valor de hoje', () => {
      // Arrange
      fixture.componentRef.setInput('today', point('2026-12-10', 1590.1));

      // Act
      const root = render();

      // Assert
      expect(all(root, `.${BLOCK}__today`)).toHaveLength(1);
      expect(text(root.querySelector(`.${BLOCK}__today-label`))).toBe(`hoje ${money('1.590,10')}`);
    });

    it('com data escolhida o rótulo é "em dd/mm/aaaa"', () => {
      // Arrange
      fixture.componentRef.setInput('today', point('2026-09-30', 1049.9));

      // Act
      const root = render();

      // Assert
      expect(text(root.querySelector(`.${BLOCK}__today-label`))).toBe(`em 30/09/2026 ${money('1.049,90')}`);
    });

    it('hoje projetado ou estimado leva "cerca de", como o cartão', () => {
      // Arrange
      fixture.componentRef.setInput('today', point('2027-01-15', 1600, { projected: true }));

      // Act
      const root = render();

      // Assert
      expect(text(root.querySelector(`.${BLOCK}__today-label`))).toBe(`em 15/01/2027 cerca de ${money('1.600,00')}`);
      expect(text(root.querySelector(`.${BLOCK}__today-label .${BLOCK}__amount`))).toBe(money('1.600,00'));
      expect(text(root.querySelector(`.${BLOCK}__today-label .${BLOCK}__approximate`))).toBe('cerca de');
    });

    it('T-296 hoje antes do primeiro depósito, no vencimento ou depois dele: sem marcador, com os mesmos pontos', () => {
      // Arrange
      const before = render();
      const baseline = all(before, `.${BLOCK}__dot, .${BLOCK}__deposit`).length;

      for (const date of ['2026-05-31', '2027-06-01', '2027-08-01']) {
        // Act
        fixture.componentRef.setInput('today', point(date, 1700));
        fixture.detectChanges();

        // Assert
        const root = fixture.nativeElement as HTMLElement;
        expect(root.querySelector(`.${BLOCK}__today`), date).toBeNull();
        expect(root.querySelector(`.${BLOCK}__today-label`), date).toBeNull();
        expect(all(root, `.${BLOCK}__dot, .${BLOCK}__deposit`), date).toHaveLength(baseline);
        expect(all(root, 'tbody tr'), date).toHaveLength(4);
      }
    });

    it('T-296 investimento vencido: linha toda cheia e sem marcador de hoje', () => {
      // Arrange: a API não marca nada como projetado e a página não manda "hoje"
      fixture.componentRef.setInput('today', null);

      // Act
      const root = render();

      // Assert
      expect(all(root, `.${BLOCK}__segment--dashed`)).toHaveLength(0);
      expect(root.querySelector(`.${BLOCK}__today`)).toBeNull();
    });

    it('T-298 trocar o ponto de hoje muda só o marcador, o rótulo e uma linha da tabela', () => {
      // Arrange
      fixture.componentRef.setInput('today', point('2026-09-30', 1049.9));
      const root = render();
      const firstSegments = all(root, `.${BLOCK}__segment`).length;

      // Act
      fixture.componentRef.setInput('today', point('2026-12-10', 1590.1));
      fixture.detectChanges();

      // Assert
      expect(text(root.querySelector(`.${BLOCK}__today-label`))).toBe(`hoje ${money('1.590,10')}`);
      expect(all(root, `.${BLOCK}__segment`)).toHaveLength(firstSegments);
      expect(cells(rows(root)[3])).toEqual(['10/12/2026', money('1.590,10')]);
    });
  });

  describe('geometria só para desenhar (decisão 9)', () => {
    it('a posição do marcador de hoje é a distância em dias sobre a distância total', () => {
      // Arrange: de 2026-01-01 a 2027-01-01 são 365 dias, e 2026-07-02 está a 182
      fixture.componentRef.setInput(
        'chart',
        ready([point('2026-01-01', 1000), point('2027-01-01', 2000)], {
          ...PLAN,
          first: '2026-01-01',
          maturity: '2027-01-01',
          deposits: [{ date: '2026-01-01', amounts: [1000] }],
        }),
      );
      fixture.componentRef.setInput('today', point('2026-07-02', 1500));

      // Act
      const root = render();

      // Assert
      const marker = root.querySelector(`.${BLOCK}__today`);
      expect(marker?.getAttribute('cx')).toBe('49.86%');
      expect(marker?.getAttribute('cy')).toBe('50%');
    });

    it('a véspera e o dia do depósito ficam na mesma vertical, em alturas diferentes (degrau)', () => {
      // Arrange e Act
      const root = render();

      // Assert
      const squares = all(root, `rect.${BLOCK}__deposit`);
      const dots = all(root, `circle.${BLOCK}__dot`);
      const eve = dots[0];
      const day = squares[1];
      expect(
        Number.parseFloat(day.getAttribute('x') ?? '0') - Number.parseFloat(eve.getAttribute('cx') ?? '0'),
      ).toBeCloseTo(0.26, 1);
      expect(Number.parseFloat(day.getAttribute('y') ?? '0')).toBeLessThan(
        Number.parseFloat(eve.getAttribute('cy') ?? '0'),
      );
    });
  });

  describe('"Ver em tabela" (T-295, D-11)', () => {
    it('tem <caption>, as colunas "Data" e "Receberia" e uma linha por ponto, em ordem', () => {
      // Arrange e Act
      const root = render();

      // Assert
      expect(text(root.querySelector('summary'))).toContain('Ver em tabela');
      expect(text(root.querySelector('caption'))).toBe('Quanto você receberia ao longo do tempo');
      expect(all(root, 'th').map((header) => text(header))).toEqual(['Data', 'Receberia']);
      expect(rows(root).map((row) => cells(row))).toEqual([
        [`01/06/2026, depósito de ${money('1.000,00')}`, money('1.000,00')],
        ['17/11/2026', money('1.060,50')],
        [`18/11/2026, depósito de ${money('500,00')}`, money('1.560,50')],
        ['01/06/2027', money('1.673,40')],
      ]);
    });

    it('"cerca de" só nos pontos projetados ou estimados', () => {
      // Arrange
      const points = [
        point('2026-06-01', 1000),
        point('2026-11-17', 1060.5),
        point('2026-11-18', 1560.5, { estimated: true }),
        point('2027-06-01', 1673.4, { projected: true }),
      ];
      fixture.componentRef.setInput('chart', ready(points));

      // Act
      const root = render();

      // Assert
      expect(rows(root).map((row) => cells(row)[1])).toEqual([
        money('1.000,00'),
        money('1.060,50'),
        `cerca de ${money('1.560,50')}`,
        `cerca de ${money('1.673,40')}`,
      ]);
    });

    it('depósitos no mesmo dia aparecem juntos na data, com cada valor da API', () => {
      // Arrange
      fixture.componentRef.setInput(
        'chart',
        ready([point('2026-06-01', 1800), point('2027-06-01', 1900)], {
          ...PLAN,
          deposits: [{ date: '2026-06-01', amounts: [1000, 800] }],
        }),
      );

      // Act
      const root = render();

      // Assert
      expect(cells(rows(root)[0])[0]).toBe(`01/06/2026, depósitos de ${money('1.000,00')} e ${money('800,00')}`);
    });

    it('a linha de hoje entra na tabela na ordem das datas', () => {
      // Arrange
      fixture.componentRef.setInput('today', point('2026-12-10', 1590.1));

      // Act
      const root = render();

      // Assert
      expect(rows(root).map((row) => cells(row)[0])).toEqual([
        `01/06/2026, depósito de ${money('1.000,00')}`,
        '17/11/2026',
        `18/11/2026, depósito de ${money('500,00')}`,
        '10/12/2026',
        '01/06/2027',
      ]);
    });

    it('a tabela é a única fonte dos valores para o leitor de tela: todo "R$" do desenho está nela', () => {
      // Arrange
      fixture.componentRef.setInput('today', point('2026-12-10', 1590.1));
      const root = render();

      // Act
      const visual = text(root.querySelector(`.${BLOCK}__visual`)).match(/R\$ [\d.]+,\d{2}/g) ?? [];
      const table = text(root.querySelector('table'));

      // Assert
      expect(visual.length).toBeGreaterThan(0);
      for (const value of visual) {
        expect(table).toContain(value);
      }
    });
  });

  describe('Tesouro antes do vencimento (CA-17)', () => {
    it('os pontos antes do vencimento levam o asterisco e a nota vem logo embaixo do gráfico', () => {
      // Arrange
      fixture.componentRef.setInput('treasury', true);
      fixture.componentRef.setInput('today', point('2026-12-10', 1590.1));

      // Act
      const root = render();

      // Assert
      expect(rows(root).map((row) => cells(row)[1])).toEqual([
        `${money('1.000,00')}* (veja a nota)`,
        `${money('1.060,50')}* (veja a nota)`,
        `${money('1.560,50')}* (veja a nota)`,
        `${money('1.590,10')}* (veja a nota)`,
        money('1.673,40'),
      ]);
      expect(text(root.querySelector(`.${BLOCK}__today-label`))).toBe(`hoje ${money('1.590,10')}*`);
      expect(all(root, `.${BLOCK}__note`).map((note) => text(note))).toContain(TREASURY_NOTE);
    });

    it('fora do Tesouro não há asterisco nem nota', () => {
      // Arrange e Act
      const root = render();

      // Assert
      expect(text(root)).not.toContain('*');
    });
  });

  describe('com os valores escondidos (T-456, UI-19)', () => {
    let hidden: WritableSignal<boolean>;

    const AMOUNTS = [1003.27, 1060.51, 1560.52, 1590.13, 1673.44, 1000.17, 500.83];

    beforeEach(() => {
      hidden = signal(true);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ imports: [DetailProjectionChart], providers: [amountsHiddenAs(hidden)] });
      fixture = TestBed.createComponent(DetailProjectionChart);
      fixture.componentRef.setInput(
        'chart',
        ready(
          [
            point('2026-06-01', 1003.27),
            point('2026-11-17', 1060.51),
            point('2026-11-18', 1560.52),
            point('2027-06-01', 1673.44, { projected: true }),
          ],
          {
            ...PLAN,
            deposits: [
              { date: '2026-06-01', amounts: [1000.17] },
              { date: '2026-11-18', amounts: [500.83, 500.83] },
            ],
          },
        ),
      );
      fixture.componentRef.setInput('today', point('2026-12-10', 1590.13));
      fixture.componentRef.setInput('todayDate', '2026-12-10');
      fixture.componentRef.setInput('assetName', 'Tesouro');
      fixture.componentRef.setInput('treasury', true);
    });

    /** As posições do desenho, pelo nome do atributo. */
    function positions(root: HTMLElement, names: readonly string[]): string[] {
      return all(root, 'svg *').flatMap((element) => names.flatMap((name) => element.getAttribute(name) ?? []));
    }

    it('os rótulos e a tabela perdem os valores, e o resto do texto é o mesmo (linhas 13 a 16, T-456, T-457)', () => {
      // Arrange
      const root = render();
      const left = amountsLeft(root, AMOUNTS);
      const [seenHidden, heardHidden] = [seen(root), heard(root)];

      // Act
      hidden.set(false);
      fixture.detectChanges();

      // Assert
      expect(left).toEqual([]);
      expect(seenHidden).toBe(masked(seen(root), '••••'));
      expect(heardHidden).toBe(masked(heard(root), 'valor escondido'));
      expect(cells(rows(root)[2])[0]).toBe(`18/11/2026, depósitos de ${money('500,83')} e ${money('500,83')}`);
    });

    it('a descrição do desenho não manda procurar os valores onde eles também estão escondidos (T-456)', () => {
      // Arrange e Act
      const root = render();

      // Assert
      expect(root.querySelector('svg[role="img"]')?.getAttribute('aria-label')).toBe(
        'Gráfico de quanto você receberia ao longo do tempo, de 01/06/2026 ao vencimento em 01/06/2027. Os valores estão escondidos, também em Ver em tabela, logo abaixo.',
      );
    });

    it('nenhuma altura tem mais de uma casa, e a posição horizontal, que vem das datas, não muda (T-456)', () => {
      // Arrange
      const root = render();
      const heights = positions(root, ['y', 'y1', 'y2', 'cy']);
      const across = positions(root, ['x', 'x1', 'x2', 'cx']);

      // Act
      hidden.set(false);
      fixture.detectChanges();

      // Assert
      expect(heights.length).toBeGreaterThan(8);
      for (const height of heights) expect(height).toMatch(/^\d+(\.\d)?%$/);
      expect(positions(root, ['x', 'x1', 'x2', 'cx'])).toEqual(across);
      expect(positions(root, ['y', 'y1', 'y2', 'cy'])).not.toEqual(heights);
    });

    it('cada célula da tabela é um elemento só, para o asterisco não descer sozinho no cartão do celular', () => {
      // Arrange e Act
      const root = render();

      // Assert
      for (const cell of all(root, 'td')) expect(cell.childElementCount).toBe(1);
    });
  });

  describe('estados (UI-04, UI-05)', () => {
    it('carregando: esqueleto e texto só para o leitor de tela, sem desenho', () => {
      // Arrange
      fixture.componentRef.setInput('chart', { status: 'loading' } satisfies ChartState);

      // Act
      const root = render();

      // Assert
      expect(root.querySelector('rf-skeleton')).not.toBeNull();
      expect(text(root.querySelector('.cdk-visually-hidden'))).toBe('Carregando o gráfico');
      expect(root.querySelector('svg[role="img"]')).toBeNull();
      expect(text(root.querySelector('h2'))).toBe('Quanto você receberia ao longo do tempo');
    });

    it('T-297 erro: "Não conseguimos carregar o gráfico." com "Tentar de novo", que pede para repetir', () => {
      // Arrange
      fixture.componentRef.setInput('chart', { status: 'error', rateLimited: false } satisfies ChartState);
      const retry = vi.fn();
      fixture.componentInstance.retry.subscribe(retry);
      const root = render();

      // Act
      const button = all(root, 'button').find((candidate) => text(candidate) === 'Tentar de novo');
      button?.click();
      fixture.detectChanges();

      // Assert
      expect(text(root.querySelector('rf-notice'))).toContain('Não conseguimos carregar o gráfico.');
      expect(root.querySelector('svg[role="img"]')).toBeNull();
      expect(retry).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(root.querySelector('h2'));
    });

    it('T-339 recusado pelo limite de leituras: diz para esperar um minuto, com o mesmo "Tentar de novo"', () => {
      // Arrange
      fixture.componentRef.setInput('chart', { status: 'error', rateLimited: true } satisfies ChartState);
      const retry = vi.fn();
      fixture.componentInstance.retry.subscribe(retry);
      const root = render();

      // Act
      const button = all(root, 'button').find((candidate) => text(candidate) === 'Tentar de novo');
      button?.click();

      // Assert
      const notice = text(root.querySelector('rf-notice'));
      expect(notice).toContain('Muitas consultas em pouco tempo. Espere um minuto e tente de novo.');
      expect(notice).not.toContain('Não conseguimos carregar o gráfico.');
      expect(retry).toHaveBeenCalledTimes(1);
    });

    it('sem pontos não desenha SVG nem tabela', () => {
      // Arrange
      fixture.componentRef.setInput('chart', { status: 'hidden' } satisfies ChartState);

      // Act
      const root = render();

      // Assert
      expect(root.querySelector('svg[role="img"]')).toBeNull();
      expect(root.querySelector('table')).toBeNull();
      expect(root.querySelector('h2')).toBeNull();
    });
  });
});
