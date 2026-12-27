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
import { HomePage } from './home-page';

type Summary = components['schemas']['PortfolioSummaryResponse'];

/** O mesmo consolidado com o rendimento da carteira e do primeiro investimento trocado. */
function withYield(netYield: number): Summary {
  const summary = examplePortfolioSummary();
  return {
    ...summary,
    totalNetYield: netYield,
    byAsset: (summary.byAsset ?? []).map((asset) => ({ ...asset, totalNetYield: netYield })),
  };
}

describe('HomePage com os valores escondidos (T-452, T-468)', () => {
  let hidden: WritableSignal<boolean>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    hidden = signal(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'inicio', component: HomePage }], withComponentInputBinding()),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
        { provide: TODAY, useValue: () => '2026-11-30' },
        amountsHiddenAs(hidden),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  async function open(url = '/inicio') {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await harness.fixture.whenStable();
    const request = httpMock.expectOne((req) => req.url === '/api/Portfolio/summary');
    const answer = async (summary: Summary): Promise<void> => {
      request.flush(successEnvelope(summary));
      await harness.fixture.whenStable();
    };
    return { harness, request, answer, root: harness.routeNativeElement as HTMLElement };
  }

  it.each([
    ['com ganho', withYield(85.39)],
    ['com perda', withYield(-85.39)],
    ['sem ganho nem perda', withYield(0)],
    ['com Tesouro e estimativa', examplePortfolioSummaryWithTwoAssets()],
  ])(
    '%s, nenhum valor fica na página, e o resto do texto é o mesmo (linhas 1 a 5, T-452, T-457)',
    async (_case, summary) => {
      // Arrange
      const { harness, root, answer } = await open();
      await answer(summary);
      const left = amountsLeft(root, amountsOf(summary));
      const [seenHidden, heardHidden] = [seen(root), heard(root)];

      // Act
      hidden.set(false);
      await harness.fixture.whenStable();

      // Assert
      expect(left).toEqual([]);
      expect(seen(root)).toContain('R$');
      expect(seenHidden).toBe(masked(seen(root), '••••'));
      expect(heardHidden).toBe(masked(heard(root), 'valor escondido'));
    },
  );

  it('a linha que ensina a mostrar vem antes do primeiro valor, e some com os valores à mostra', async () => {
    // Arrange
    const { harness, root, answer } = await open();
    await answer(examplePortfolioSummary());
    const note = visibleNote(root);
    const amount = root.querySelector('rf-amount');

    // Act
    hidden.set(false);
    await harness.fixture.whenStable();

    // Assert
    expect(note && amount && note.compareDocumentPosition(amount) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(visibleNote(root)).toBeNull();
  });

  it('carregando, o lugar dela fica reservado, sem ela aparecer', async () => {
    // Arrange e Act
    const { root, answer } = await open();
    const [reserved, visible] = [reservedNote(root), visibleNote(root)];
    await answer(examplePortfolioSummary());

    // Assert
    expect(reserved).not.toBeNull();
    expect(visible).toBeNull();
    expect(reservedNote(root)).toBeNull();
  });

  it.each([
    ['na primeira visita', '/inicio'],
    ['sem depósito na data', '/inicio?data=2026-01-05'],
  ])('%s não há valor, e ela não aparece', async (_case, url) => {
    // Arrange
    const { root, answer } = await open(url);

    // Act
    await answer({ ...examplePortfolioSummary(), positionCount: 0, positions: [], byAsset: [], byAssetType: [] });

    // Assert
    expect(root.querySelector('rf-amount')).toBeNull();
    expect(visibleNote(root) ?? reservedNote(root)).toBeNull();
  });

  it('com erro ela não aparece', async () => {
    // Arrange
    const { harness, root, request } = await open();

    // Act
    request.flush(errorEnvelope(500, 'Falha.'), { status: 500, statusText: 'Server Error' });
    await harness.fixture.whenStable();

    // Assert
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    expect(visibleNote(root) ?? reservedNote(root)).toBeNull();
  });
});
