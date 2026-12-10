import { LiveAnnouncer } from '@angular/cdk/a11y';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { components } from '../../../api/schema';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, successEnvelope } from '../../../core/http/testing/envelopes';
import {
  examplePortfolioSummary,
  examplePortfolioSummaryWithTwoAssets,
} from '../../../core/portfolio/testing/portfolio-fixtures';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import { InvestmentsPage } from './investments-page';

type PortfolioSummaryResponse = components['schemas']['PortfolioSummaryResponse'];

@Component({ selector: 'rf-fake-detail', template: '<h1>Detalhe</h1>' })
class FakeDetail {}

const SUMMARY_PATH = '/api/Portfolio/summary';
const ASSETS_PATH = '/api/Assets';
const NBSP = ' ';

function text(element: Element | null | undefined): string {
  return (element?.textContent ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
}

describe('InvestmentsPage', () => {
  let httpMock: HttpTestingController;
  let today: string;
  let announce: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    today = '2026-11-30';
    announce = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'investimentos', component: InvestmentsPage },
            { path: 'investimentos/:id', component: FakeDetail },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
        { provide: TODAY, useValue: () => today },
        { provide: LiveAnnouncer, useValue: { announce } },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  async function settle(harness: RouterTestingHarness): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
      harness.fixture.detectChanges();
      await new Promise((resolve) => {
        setTimeout(resolve);
      });
    }
  }

  async function open(url: string): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await settle(harness);
    return { harness, root: harness.routeNativeElement as HTMLElement };
  }

  async function openLoaded(
    url: string,
    summary: PortfolioSummaryResponse = examplePortfolioSummary(),
  ): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const opened = await open(url);
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope(assetsFor(summary)));
    httpMock.expectOne((request) => request.url === SUMMARY_PATH).flush(successEnvelope(summary));
    await settle(opened.harness);
    return opened;
  }

  function assetsFor(summary: PortfolioSummaryResponse) {
    return (summary.positions ?? []).map(({ asset }) => asset);
  }

  function rows(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>('rf-table tbody tr'));
  }

  it('T-191 cruza os títulos de /api/assets com os totais de byAsset por assetId', async () => {
    // Arrange e Act
    const { root } = await openLoaded('/investimentos', examplePortfolioSummaryWithTwoAssets());

    // Assert
    expect(rows(root)).toHaveLength(2);
    expect(text(rows(root)[0].querySelector('td:nth-child(2)'))).toBe('01/06/2027');
    expect(text(rows(root)[1].querySelector('td:nth-child(2)'))).toBe('15/05/2035');
    expect(text(rows(root)[1].querySelector('[data-label="Você colocou"]'))).toContain('R$ 2.000,00');
  });

  it('T-192 apresenta a ação de depósito para um investimento sem posição no consolidado', async () => {
    // Arrange
    const summary = examplePortfolioSummary();
    const position = summary.positions?.[0];
    if (!position) throw new Error('fixture sem investimento');
    const noDeposit = {
      ...position.asset,
      id: 'f0b36ed9-b4c6-4f9c-8d72-15e39e76f571',
      name: 'LCI sem depósito',
      assetType: 'Lci' as const,
    };

    // Act
    const opened = await open('/investimentos?data=2026-11-30');
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope([...assetsFor(summary), noDeposit]));
    httpMock.expectOne((request) => request.url === SUMMARY_PATH).flush(successEnvelope(summary));
    await settle(opened.harness);

    // Assert
    const noDepositRow = rows(opened.root).find((row) => text(row).includes('LCI sem depósito'));
    expect(text(noDepositRow?.querySelector('[data-label="Você colocou"]'))).toBe('Nenhum depósito até 30/11/2026');
    const depositLink = Array.from(noDepositRow?.querySelectorAll('a') ?? []).find((link) =>
      text(link).startsWith('Registrar depósito'),
    );
    expect(depositLink?.getAttribute('href')).toBe('/depositos/novo?investimento=f0b36ed9-b4c6-4f9c-8d72-15e39e76f571');
    expect(text(depositLink)).toBe('Registrar depósito em LCI sem depósito');
  });

  it('T-193 escolhe rótulos de data e nota conforme a data usada', async () => {
    // Arrange
    const summary = { ...examplePortfolioSummary(), referenceDate: '2026-10-30' };
    const position = summary.positions?.[0];
    if (!position) throw new Error('fixture sem investimento');
    const asset = position.asset;
    if (!asset) throw new Error('fixture sem ativo');
    asset.maturityDate = '2026-05-15';

    // Act
    const { root } = await openLoaded('/investimentos?data=2026-10-30', summary);

    // Assert
    expect(text(root.querySelector('rf-table th:last-child'))).toBe('Recebia em 30/10/2026');
    expect(text(rows(root)[0].querySelector('td:nth-child(2)'))).toBe('Venceu em 15/05/2026');
    expect(text(root.querySelector('.rf-investments__footnote'))).toContain(
      '“Recebia em 30/10/2026” já desconta o Imposto de Renda e o IOF que você pagaria se resgatasse nessa data.',
    );
  });

  it('T-194 marca valores estimados e Tesouro antes do vencimento e sinaliza ganho negativo', async () => {
    // Arrange
    const summary = examplePortfolioSummaryWithTwoAssets();
    const treasuryTotals = summary.byAsset?.[0];
    if (!treasuryTotals) throw new Error('fixture sem totais do Tesouro');
    treasuryTotals.totalNetYield = -124.61;

    // Act
    const { root } = await openLoaded('/investimentos', summary);

    // Assert
    const treasuryRow = rows(root).find((row) => text(row).includes('Tesouro IPCA+ 2035'));
    expect(text(treasuryRow)).toContain('cerca de R$ 2.124,61*');
    expect(text(treasuryRow)).toContain('− R$ 124,61');
    expect(text(treasuryRow)).toContain('ficou para você cerca de − R$ 124,61');
    expect(root.querySelectorAll('.rf-investments__treasury-note')).toHaveLength(1);
  });

  it('T-194 o asterisco do Tesouro tem texto para leitor de tela e o cerca de fica fora do valor em mono', async () => {
    // Arrange
    const summary = examplePortfolioSummaryWithTwoAssets();

    // Act
    const { root } = await openLoaded('/investimentos', summary);

    // Assert
    const treasuryRow = rows(root).find((row) => text(row).includes('Tesouro IPCA+ 2035'));
    const value = treasuryRow?.querySelector('.rf-table__value');
    expect(text(treasuryRow?.querySelector('.rf-investments__note-label'))).toBe('(veja a nota)');
    expect(treasuryRow?.querySelector('.rf-investments__note-label')?.classList.contains('cdk-visually-hidden')).toBe(
      true,
    );
    expect(value?.textContent).not.toContain('cerca de');
    expect(text(treasuryRow?.querySelector('.rf-investments__approx'))).toBe('cerca de');
    expect(treasuryRow?.querySelectorAll('.rf-investments__gain-value')).toHaveLength(1);
    expect(text(treasuryRow?.querySelector('.rf-investments__gain-value'))).toMatch(/^[+−]/);
  });

  it('T-195 filtra LCI e LCA pela regra de isenção sem fazer novas requisições', async () => {
    // Arrange
    const summary = examplePortfolioSummaryWithTwoAssets();
    const positions = summary.positions ?? [];
    const cdbPosition = positions[0];
    const treasuryPosition = positions[1];
    const cdb = cdbPosition.asset;
    const treasury = treasuryPosition.asset;
    const lci = { ...cdb, id: 'lci-id', name: 'LCI', assetType: 'Lci' as const };
    const ipcaLca = { ...treasury, id: 'lca-id', name: 'LCA', assetType: 'Lca' as const };
    const opened = await open('/investimentos');
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope([cdb, treasury, lci, ipcaLca]));
    httpMock.expectOne((request) => request.url === SUMMARY_PATH).flush(successEnvelope(summary));
    await settle(opened.harness);

    // Act
    const exempt = Array.from(opened.root.querySelectorAll('button')).find((button) =>
      text(button).includes('Sem Imposto de Renda'),
    );
    exempt?.click();
    opened.harness.fixture.detectChanges();

    // Assert
    expect(rows(opened.root).map((row) => text(row.querySelector('a')))).toEqual(['LCA', 'LCI']);
    httpMock.expectNone(ASSETS_PATH);
    httpMock.expectNone((request) => request.url === SUMMARY_PATH);
  });

  it('T-196 oferece limpar filtros e anuncia quando não há resultados', async () => {
    // Arrange
    const { root, harness } = await openLoaded('/investimentos', examplePortfolioSummary());

    // Act
    Array.from(root.querySelectorAll('button'))
      .find((button) => text(button).includes('Protege da inflação'))
      ?.click();
    harness.fixture.detectChanges();

    // Assert
    expect(text(root)).toContain('Nenhum investimento com esse filtro.');
    expect(Array.from(root.querySelectorAll('button')).some((button) => text(button) === 'Limpar filtros')).toBe(true);
    expect(announce).toHaveBeenCalledWith('Nenhum investimento com esse filtro.', 'polite');

    // Act
    Array.from(root.querySelectorAll('button'))
      .find((button) => text(button) === 'Limpar filtros')
      ?.click();
    harness.fixture.detectChanges();

    // Assert
    expect(document.activeElement).toBe(root.querySelector('rf-choice button'));
    expect(rows(root)).toHaveLength(1);
    expect(announce).toHaveBeenLastCalledWith('Mostrando 1 investimento', 'polite');
  });

  it('T-197 apresenta vazio sem contagem nem filtros quando não há investimentos', async () => {
    // Arrange
    const summary: PortfolioSummaryResponse = {
      ...examplePortfolioSummary(),
      positions: [],
      byAsset: [],
      positionCount: 0,
    };

    // Act
    const { root } = await openLoaded('/investimentos', summary);
    httpMock.expectNone(ASSETS_PATH);

    // Assert
    expect(text(root)).toContain('Comece pelo seu primeiro investimento');
    expect(root.querySelector('rf-choice')).toBeNull();
    expect(root.querySelector('rf-reference-date')).toBeNull();
    expect(root.querySelector('.rf-investments__date-line')).toBeNull();
    expect(root.querySelector('.rf-investments__empty .rf-investments__mark')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(text(root)).not.toContain('0 investimentos');
    expect(Array.from(root.querySelectorAll('a')).some((link) => text(link) === 'Cadastrar investimento')).toBe(true);
  });

  it('UI-06 sem nenhum título e com erro do consolidado mostra só o aviso, sem filtros nem "sem resultado"', async () => {
    // Arrange
    const opened = await open('/investimentos');
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope([]));

    // Act
    httpMock.expectOne(SUMMARY_PATH).flush(errorEnvelope(500, 'Falha'), { status: 500, statusText: 'Server Error' });
    await settle(opened.harness);

    // Assert
    expect(text(opened.root.querySelector('rf-notice'))).toContain('Ocorreu um erro inesperado. Tente de novo.');
    expect(opened.root.querySelector('rf-choice')).toBeNull();
    expect(opened.root.querySelector('.rf-investments__no-results')).toBeNull();
    expect(text(opened.root)).not.toContain('Nenhum investimento com esse filtro.');
    expect(Array.from(opened.root.querySelectorAll('button')).map(text)).not.toContain('Limpar filtros');
  });

  it('o vencimento e o valor de "Você colocou" não quebram no meio, para o cartão não partir "R$ 1.234 / .567,89"', async () => {
    // Arrange e Act
    const { root } = await openLoaded('/investimentos');

    // Assert
    const row = rows(root)[0];
    const maturity = row.querySelector('[data-label="Vence em"] .rf-investments__nowrap');
    const invested = row.querySelector('[data-label="Você colocou"] .rf-investments__nowrap');
    expect(text(maturity)).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    expect(text(invested)).toMatch(/^R\$/);
  });

  it('T-198 ao errar /api/assets permite repetir as duas leituras', async () => {
    // Arrange
    const opened = await open('/investimentos');
    httpMock.expectOne(ASSETS_PATH).flush(errorEnvelope(500, 'Falha em títulos'), {
      status: 500,
      statusText: 'Internal Server Error',
    });
    httpMock.expectOne(SUMMARY_PATH).flush(successEnvelope(examplePortfolioSummary()));
    await settle(opened.harness);

    // Assert
    // 500: o texto genérico da W1, não a mensagem da API.
    expect(text(opened.root.querySelector('rf-notice'))).toContain('Ocorreu um erro inesperado. Tente de novo.');
    expect(Array.from(opened.root.querySelectorAll('button')).some((button) => text(button) === 'Tentar de novo')).toBe(
      true,
    );

    // Act
    Array.from(opened.root.querySelectorAll('button'))
      .find((button) => text(button) === 'Tentar de novo')
      ?.click();
    opened.harness.fixture.detectChanges();

    // Assert
    const assetsRequest = httpMock.expectOne(ASSETS_PATH);
    const summaryRequest = httpMock.expectOne(SUMMARY_PATH);
    expect(assetsRequest.request.method).toBe('GET');
    expect(summaryRequest.request.method).toBe('GET');
    assetsRequest.flush(successEnvelope(assetsFor(examplePortfolioSummary())));
    summaryRequest.flush(successEnvelope(examplePortfolioSummary()));
    await settle(opened.harness);
  });

  it('T-199 mantém tabela básica e links quando só o consolidado falha', async () => {
    // Arrange
    const opened = await open('/investimentos?data=2026-11-30');
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope(assetsFor(examplePortfolioSummary())));
    httpMock
      .expectOne((request) => request.url === SUMMARY_PATH)
      .flush(errorEnvelope(400, 'Sem cotação'), {
        status: 400,
        statusText: 'Bad Request',
      });
    await settle(opened.harness);

    // Assert
    expect(text(opened.root.querySelector('rf-notice'))).toContain('Sem cotação');
    expect(Array.from(opened.root.querySelectorAll('rf-table th')).map(text)).toEqual(['Investimento', 'Vence em']);
    expect(Array.from(opened.root.querySelectorAll('rf-notice button')).map(text)).toContain('Escolher outra data');
    expect(opened.root.querySelector('rf-table a')?.getAttribute('href')).toContain('?data=2026-11-30');
  });

  it('T-200 mostra e consome a confirmação da navegação', async () => {
    // Arrange
    const harness = await RouterTestingHarness.create();
    await TestBed.inject(Router).navigateByUrl('/investimentos', {
      state: { confirmation: 'Investimento cadastrado.' },
    });
    await settle(harness);
    const root = harness.routeNativeElement as HTMLElement;
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope(assetsFor(examplePortfolioSummary())));
    httpMock.expectOne((request) => request.url === SUMMARY_PATH).flush(successEnvelope(examplePortfolioSummary()));
    await settle(harness);

    // Assert
    expect(text(root.querySelector('rf-notice'))).toContain('Investimento cadastrado.');
    const state = window.history.state as { confirmation?: unknown } | null;
    expect(state?.confirmation).toBeUndefined();

    // Act
    await harness.navigateByUrl('/investimentos/24e7dc84-5fd4-4f14-91de-7a2e4156cade');
    await harness.navigateByUrl('/investimentos');
    await settle(harness);
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope(assetsFor(examplePortfolioSummary())));
    httpMock.expectOne((request) => request.url === SUMMARY_PATH).flush(successEnvelope(examplePortfolioSummary()));
    await settle(harness);

    // Assert
    expect(text(harness.routeNativeElement?.querySelector('rf-notice'))).not.toContain('Investimento cadastrado.');
  });

  it('T-201 preserva ?data= no link ao Detalhe', async () => {
    // Arrange e Act
    const { root } = await openLoaded('/investimentos?data=2026-11-30');

    // Assert
    expect(root.querySelector('rf-table a')?.getAttribute('href')).toBe(
      '/investimentos/24e7dc84-5fd4-4f14-91de-7a2e4156cade?data=2026-11-30',
    );
  });

  it('T-255 apresenta a contagem no singular para um investimento', async () => {
    // Arrange e Act
    const { root } = await openLoaded('/investimentos');

    // Assert
    expect(text(root.querySelector('.rf-investments__count'))).toBe('1 investimento');
  });

  it('T-256 usa o ganho compartilhado da Início para a lista', async () => {
    // Arrange e Act
    const { root } = await openLoaded('/investimentos');

    // Assert
    expect(text(rows(root)[0])).toContain(`+${NBSP}R$ 85,39`);
    expect(text(rows(root)[0])).toContain('ficou para você');
  });

  it('enquanto carrega reserva o espaço da contagem, do botão e da linha de data para a tela não pular', async () => {
    // Arrange e Act
    const { harness, root } = await open('/investimentos');

    // Assert
    expect(root.querySelector('.rf-investments__count-placeholder')).not.toBeNull();
    expect(root.querySelector('.rf-investments__action-placeholder')).not.toBeNull();
    expect(root.querySelector('.rf-investments__date-line-placeholder')).not.toBeNull();
    expect(root.querySelectorAll('.rf-investments__skeleton-row')).toHaveLength(3);
    expect(root.querySelector('.rf-investments__skeleton-filters')).not.toBeNull();
    expect(root.querySelector('.rf-investments__count')).toBeNull();
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope(assetsFor(examplePortfolioSummary())));
    httpMock.expectOne((request) => request.url === SUMMARY_PATH).flush(successEnvelope(examplePortfolioSummary()));
    await settle(harness);
    expect(root.querySelector('.rf-investments__count-placeholder')).toBeNull();
    expect(root.querySelector('.rf-investments__date-line-placeholder')).toBeNull();
  });

  it('ao tentar de novo depois do erro leva o foco ao título da página', async () => {
    // Arrange
    const opened = await open('/investimentos');
    httpMock.expectOne(ASSETS_PATH).flush(errorEnvelope(500, 'Falha'), { status: 500, statusText: 'Server Error' });
    httpMock.expectOne(SUMMARY_PATH).flush(successEnvelope(examplePortfolioSummary()));
    await settle(opened.harness);

    // Act
    Array.from(opened.root.querySelectorAll('button'))
      .find((button) => text(button) === 'Tentar de novo')
      ?.click();
    await settle(opened.harness);

    // Assert
    expect(document.activeElement).toBe(opened.root.querySelector('h1'));
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope(assetsFor(examplePortfolioSummary())));
    httpMock.expectOne(SUMMARY_PATH).flush(successEnvelope(examplePortfolioSummary()));
  });

  it('T-192 o texto sem número da coluna Você colocou fica fora do valor em mono', async () => {
    // Arrange
    const summary = examplePortfolioSummary();
    const position = summary.positions?.[0];
    if (!position) throw new Error('fixture sem investimento');
    const noDeposit = { ...position.asset, id: 'f0b36ed9-b4c6-4f9c-8d72-15e39e76f571', name: 'LCI sem depósito' };

    // Act
    const opened = await open('/investimentos');
    httpMock.expectOne(ASSETS_PATH).flush(successEnvelope([...assetsFor(summary), noDeposit]));
    httpMock.expectOne((request) => request.url === SUMMARY_PATH).flush(successEnvelope(summary));
    await settle(opened.harness);

    // Assert
    const noDepositRow = rows(opened.root).find((row) => text(row).includes('LCI sem depósito'));
    const cell = noDepositRow?.querySelector('[data-label="Você colocou"]');
    expect(text(cell)).toBe('Nenhum depósito ainda');
    expect(cell?.classList.contains('rf-investments__amount')).toBe(true);
    expect(cell?.querySelector('.rf-table__value')).toBeNull();
  });
});
