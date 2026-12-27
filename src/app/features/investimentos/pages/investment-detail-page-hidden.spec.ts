import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { components } from '../../../api/schema';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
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
import {
  exampleAssetProjectionWithTwoDeposits,
  exampleChartProjection,
  exampleMaturityProjection,
} from '../data/testing/projection-fixtures';
import { InvestmentDetailPage } from './investment-detail-page';

type Projection = components['schemas']['AssetProjectionResponse'];

const ASSET_URL = '/api/Assets/24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const PAGE = '/investimentos/24e7dc84-5fd4-4f14-91de-7a2e4156cade';

function uncertain(projection: Projection): Projection {
  return { ...projection, positions: (projection.positions ?? []).map((item) => ({ ...item, isEstimated: true })) };
}

/** A carteira com o primeiro depósito em perda e o segundo sem render nada. */
function withLoss(): Projection {
  const base = exampleAssetProjectionWithTwoDeposits();
  const [first, second] = base.positions ?? [];
  return {
    ...base,
    totalNetYield: -87.71,
    positions: [
      { ...first, grossYield: -6.2, taxAmount: 0, iofAmount: 0 },
      { ...second, grossYield: 0, taxAmount: 0 },
    ],
  };
}

describe('InvestmentDetailPage com os valores escondidos (T-455, T-468)', () => {
  let hidden: WritableSignal<boolean>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    hidden = signal(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'investimentos/:id', component: InvestmentDetailPage }], withComponentInputBinding()),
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

  /** Abre a página e responde o investimento, a projeção da data, a do vencimento e as leituras do gráfico. */
  async function open(today: Projection | null, { asset = exampleAsset(), date = '' } = {}) {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(date === '' ? PAGE : `${PAGE}?data=${date}`);
    await settle(harness);
    const root = harness.routeNativeElement as HTMLElement;
    const loading = { reserved: reservedNote(root), visible: visibleNote(root) };
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(asset));
    const [request] = httpMock.match((req) => req.url === `${ASSET_URL}/projection`);
    if (today === null) {
      request.flush(errorEnvelope(500, 'Falha.'), { status: 500, statusText: 'Server Error' });
    } else {
      request.flush(successEnvelope(today));
    }
    await settle(harness);
    const maturity = httpMock.match((req) => req.params.get('referenceDate') === asset.maturityDate);
    maturity.forEach((item) => {
      item.flush(successEnvelope(exampleMaturityProjection()));
    });
    await settle(harness);
    const beforeChart = visibleNote(root);
    httpMock
      .match((req) => req.url === `${ASSET_URL}/projection`)
      .forEach((item, index) => {
        const slot = item.request.params.get('referenceDate') ?? '';
        item.flush(successEnvelope(exampleChartProjection(slot, 1003.27 + index * 10)));
      });
    await settle(harness);
    return { harness, root, loading, beforeChart };
  }

  it.each([
    ['com ganho, imposto e IOF', exampleAssetProjectionWithTwoDeposits(), exampleAsset()],
    ['com valores estimados', uncertain(exampleAssetProjectionWithTwoDeposits()), exampleAsset()],
    ['com perda e com zero', withLoss(), exampleAsset()],
    [
      'com o asterisco do Tesouro',
      exampleAssetProjectionWithTwoDeposits(),
      { ...exampleAsset(), assetType: 'TreasuryBond' as const },
    ],
  ])(
    '%s, nenhum valor fica na página, e o resto do texto é o mesmo (linhas 10 a 21, T-455, T-457)',
    async (_case, today, asset) => {
      // Arrange
      const { harness, root } = await open(today, { asset });
      const chart = Array.from({ length: 14 }, (_, index) => 1003.27 + index * 10);
      const left = amountsLeft(root, [...amountsOf(today), ...amountsOf(exampleMaturityProjection()), ...chart]);
      const [seenHidden, heardHidden] = [seen(root), heard(root)];

      // Act
      hidden.set(false);
      await settle(harness);

      // Assert
      expect(left).toEqual([]);
      expect(seen(root).match(/R\$/g)?.length).toBeGreaterThan(20);
      expect(seenHidden).toBe(masked(seen(root), '••••'));
      expect(heardHidden).toBe(masked(heard(root), 'valor escondido'));
    },
  );

  it('o percentual do IOF e o do imposto continuam (CA-50)', async () => {
    // Arrange e Act
    const { root } = await open(exampleAssetProjectionWithTwoDeposits());

    // Assert
    expect(seen(root)).toContain('−\u00a0•••• de IOF (40% do rendimento)');
    expect(seen(root)).toContain('17,5%');
  });

  it('a linha que ensina a mostrar vem antes dos cartões, com o lugar reservado ao carregar', async () => {
    // Arrange e Act
    const { root, loading } = await open(exampleAssetProjectionWithTwoDeposits());

    // Assert
    expect(root.querySelector('rf-hidden-amounts-note + .rf-detail__cards')).not.toBeNull();
    expect(root.querySelectorAll('.rf-hidden-amounts-note__text')).toHaveLength(1);
    expect(loading.reserved).not.toBeNull();
    expect(loading.visible).toBeNull();
  });

  it('antes do primeiro depósito ela vem antes do gráfico, e só quando ele aparece', async () => {
    // Arrange e Act
    const empty: Projection = {
      ...exampleAssetProjectionWithTwoDeposits(),
      positionCount: 0,
      positions: [],
      referenceDate: '2026-01-05',
    };
    const { root, beforeChart } = await open(empty, { date: '2026-01-05' });

    // Assert
    expect(root.textContent).toContain('Nenhum depósito deste investimento até 05/01/2026.');
    expect(beforeChart).toBeNull();
    expect(root.querySelector('rf-hidden-amounts-note + rf-detail-projection-chart')).not.toBeNull();
    expect(visibleNote(root)).not.toBeNull();
  });

  it('com erro ela não aparece', async () => {
    // Arrange e Act
    const { root } = await open(null);

    // Assert
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    expect(visibleNote(root) ?? reservedNote(root)).toBeNull();
  });
});
