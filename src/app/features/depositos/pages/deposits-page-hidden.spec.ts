import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import {
  amountsHiddenAs,
  amountsLeft,
  heard,
  masked,
  reservedNote,
  seen,
  visibleNote,
} from '../../../core/preferences/testing/hidden-amounts-checks';
import { DepositsPage } from './deposits-page';

const DEPOSITS = [8000, 1250.5].map((investedAmount, index) => ({
  id: `deposito-${String(index)}`,
  assetId: exampleAsset().id,
  investedAmount,
  applicationDate: '2026-06-01',
}));

describe('DepositsPage com os valores escondidos (T-454, T-468)', () => {
  let hidden: WritableSignal<boolean>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    hidden = signal(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'depositos', component: DepositsPage }]),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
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

  async function open(deposits: unknown[] | null) {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/depositos');
    await settle(harness);
    const root = harness.routeNativeElement as HTMLElement;
    const loading = { reserved: reservedNote(root), visible: visibleNote(root) };
    httpMock.expectOne('/api/Assets').flush(successEnvelope([exampleAsset()]));
    const request = httpMock.expectOne('/api/Positions');
    if (deposits === null) {
      request.flush(errorEnvelope(500, 'Falha.'), { status: 500, statusText: 'Server Error' });
    } else {
      request.flush(successEnvelope(deposits));
    }
    await settle(harness);
    return { harness, root, loading };
  }

  it('nenhum valor fica na página, e o resto do texto é o mesmo (linha 9, T-454)', async () => {
    // Arrange
    const { harness, root } = await open(DEPOSITS);
    const left = amountsLeft(root, [8000, 1250.5]);
    const [seenHidden, heardHidden] = [seen(root), heard(root)];

    // Act
    hidden.set(false);
    await settle(harness);

    // Assert
    expect(left).toEqual([]);
    expect(seen(root)).toContain('R$');
    expect(seenHidden).toBe(masked(seen(root), '••••'));
    expect(heardHidden).toBe(masked(heard(root), 'valor escondido'));
  });

  it('a linha que ensina a mostrar vem antes da tabela, com o lugar reservado ao carregar', async () => {
    // Arrange e Act
    const { root, loading } = await open(DEPOSITS);

    // Assert
    expect(root.querySelector('rf-hidden-amounts-note + rf-table')).not.toBeNull();
    expect(visibleNote(root)).not.toBeNull();
    expect(loading.reserved).not.toBeNull();
    expect(loading.visible).toBeNull();
  });

  it.each([
    ['sem depósito', []],
    ['com erro', null],
  ])('%s ela não aparece', async (_case, deposits) => {
    // Arrange e Act
    const { root } = await open(deposits);

    // Assert
    expect(visibleNote(root) ?? reservedNote(root)).toBeNull();
  });
});
