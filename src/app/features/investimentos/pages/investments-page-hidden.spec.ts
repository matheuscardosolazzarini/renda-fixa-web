import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { components } from '../../../api/schema';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, successEnvelope } from '../../../core/http/testing/envelopes';
import {
  examplePortfolioSummary,
  examplePortfolioSummaryWithTwoAssets,
} from '../../../core/portfolio/testing/portfolio-fixtures';
import {
  amountsHiddenAs,
  amountsLeft,
  amountsOf,
  heard,
  masked,
  reservedNote,
  seen,
  visibleNote,
} from '../../../core/preferences/testing/hidden-amounts-checks';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import { InvestmentsPage } from './investments-page';

type Summary = components['schemas']['PortfolioSummaryResponse'];

function assetsOf(summary: Summary) {
  return (summary.positions ?? []).map(({ asset }) => asset);
}

function lciWithoutDeposit() {
  const [asset] = assetsOf(examplePortfolioSummary());
  return { ...asset, id: 'f0b36ed9-b4c6-4f9c-8d72-15e39e76f571', name: 'LCI sem depósito', assetType: 'Lci' as const };
}

describe('InvestmentsPage com os valores escondidos (T-453, T-468)', () => {
  let hidden: WritableSignal<boolean>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    hidden = signal(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'investimentos', component: InvestmentsPage }], withComponentInputBinding()),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
        { provide: TODAY, useValue: () => '2026-11-30' },
        amountsHiddenAs(hidden),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  async function settle(harness: RouterTestingHarness): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
      harness.fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  async function open(assets: unknown[], summary: Summary | null) {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/investimentos');
    await settle(harness);
    const root = harness.routeNativeElement as HTMLElement;
    const loading = { reserved: reservedNote(root), visible: visibleNote(root) };
    httpMock.expectOne('/api/Assets').flush(successEnvelope(assets));
    const request = httpMock.expectOne((req) => req.url === '/api/Portfolio/summary');
    if (summary === null) {
      request.flush(errorEnvelope(500, 'Falha.'), { status: 500, statusText: 'Server Error' });
    } else {
      request.flush(successEnvelope(summary));
    }
    await settle(harness);
    return { harness, root, loading };
  }

  function press(root: HTMLElement, label: string): void {
    Array.from(root.querySelectorAll('button'))
      .find((button) => button.textContent.includes(label))
      ?.click();
  }

  it.each([-124.61, 0, 124.61])(
    'com rendimento %s, nenhum valor fica na página, e o resto do texto é o mesmo (linhas 6 a 8, T-453, T-457)',
    async (netYield) => {
      // Arrange
      const summary = examplePortfolioSummaryWithTwoAssets();
      const [first] = summary.byAsset ?? [];
      first.totalNetYield = netYield;
      const { harness, root } = await open([...assetsOf(summary), lciWithoutDeposit()], summary);
      const left = amountsLeft(root, amountsOf(summary));
      const [seenHidden, heardHidden] = [seen(root), heard(root)];

      // Act
      hidden.set(false);
      await settle(harness);

      // Assert
      expect(left).toEqual([]);
      expect(seen(root)).toContain('R$');
      expect(seenHidden).toBe(masked(seen(root), '••••'));
      expect(heardHidden).toBe(masked(heard(root), 'valor escondido'));
    },
  );

  it('a linha que ensina a mostrar vem depois dos filtros e antes da tabela, com o lugar reservado ao carregar', async () => {
    // Arrange e Act
    const summary = examplePortfolioSummary();
    const { root, loading } = await open(assetsOf(summary), summary);

    // Assert
    const order = Array.from(root.querySelectorAll('rf-choice, rf-hidden-amounts-note, rf-table'));
    expect(order.map((element) => element.tagName.toLowerCase())).toEqual([
      'rf-choice',
      'rf-hidden-amounts-note',
      'rf-table',
    ]);
    expect(visibleNote(root)).not.toBeNull();
    expect(loading.reserved).not.toBeNull();
    expect(loading.visible).toBeNull();
  });

  it('ela some com o filtro sem resultado e com o filtro que só deixa linhas sem valor', async () => {
    // Arrange
    const summary = examplePortfolioSummary();
    const { harness, root } = await open([...assetsOf(summary), lciWithoutDeposit()], summary);

    // Act: primeiro só a LCI sem depósito, depois nenhuma linha
    press(root, 'Sem Imposto de Renda');
    await settle(harness);
    const withoutAmounts = { rows: root.querySelectorAll('tbody tr').length, note: visibleNote(root) };
    press(root, 'Sem Imposto de Renda');
    press(root, 'Protege da inflação');
    await settle(harness);

    // Assert
    expect(withoutAmounts).toEqual({ rows: 1, note: null });
    expect(root.querySelector('rf-table')).toBeNull();
    expect(visibleNote(root)).toBeNull();
  });

  it('ela não aparece sem investimento nenhum', async () => {
    // Arrange e Act
    const { root } = await open([], { ...examplePortfolioSummary(), positions: [], byAsset: [], positionCount: 0 });

    // Assert
    expect(root.textContent).toContain('Comece pelo seu primeiro investimento');
    expect(visibleNote(root) ?? reservedNote(root)).toBeNull();
  });

  it('ela não aparece com o consolidado em erro', async () => {
    // Arrange e Act
    const { root } = await open(assetsOf(examplePortfolioSummary()), null);

    // Assert
    expect(root.querySelector('rf-table')).not.toBeNull();
    expect(visibleNote(root) ?? reservedNote(root)).toBeNull();
  });
});
