import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { DepositsPage } from './deposits-page';

const POSITIONS_PATH = '/api/Positions';
const ASSETS_PATH = '/api/Assets';
const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';

function text(element: Element | null | undefined): string {
  return (element?.textContent ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
}

function deposit(id: string, applicationDate: string, investedAmount: number, assetId = ASSET_ID) {
  return { id, assetId, investedAmount, applicationDate };
}

describe('DepositsPage', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'depositos', component: DepositsPage }]),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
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
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  async function open(): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/depositos');
    await settle(harness);
    return { harness, root: harness.routeNativeElement as HTMLElement };
  }

  function pendingReadings(): { positions: TestRequest; assets: TestRequest } {
    return {
      positions: httpMock.expectOne(POSITIONS_PATH),
      assets: httpMock.expectOne(ASSETS_PATH),
    };
  }

  it('T-221 mostra os depósitos por data decrescente, com investimento, valor e data formatados', async () => {
    // Arrange
    const { harness, root } = await open();
    const first = deposit('pos-older', '2026-06-01', 8000);
    const second = deposit('pos-newer', '2026-11-30', 1250.5);
    const requests = pendingReadings();

    // Act
    requests.positions.flush(successEnvelope([first, second]));
    requests.assets.flush(successEnvelope([exampleAsset()]));
    await settle(harness);

    // Assert
    const rows = Array.from(root.querySelectorAll('rf-table tbody tr'));
    expect(text(root.querySelector('h1'))).toBe('Depósitos');
    expect(text(root.querySelector('.rf-deposits__count'))).toBe('2 depósitos');
    expect(rows).toHaveLength(2);
    expect(text(rows[0].querySelector('td[data-label="Data"]'))).toBe('30/11/2026');
    expect(text(rows[0].querySelector('td[data-label="Investimento"]'))).toContain('QA-01 CDB XYZ 100% CDI');
    expect(text(rows[0].querySelector('.rf-table__detail'))).toBe('CDB');
    expect(rows[0].querySelector('td[data-label="Data"] .rf-table__value')).not.toBeNull();
    expect(rows[0].querySelector('a')?.getAttribute('href')).toBe(`/investimentos/${ASSET_ID}`);
    expect(text(rows[0].querySelector('td[data-label="Valor"]'))).toContain('R$');
    expect(text(rows[1].querySelector('td[data-label="Data"]'))).toBe('01/06/2026');
    expect(text(root)).toContain('Depois de registrado, um depósito não pode ser apagado');
  });

  it('T-222 ordena depósitos da mesma data pelo id em ordem crescente', async () => {
    // Arrange
    const { harness, root } = await open();
    const requests = pendingReadings();

    // Act
    requests.positions.flush(
      successEnvelope([deposit('pos-b', '2026-11-30', 2000), deposit('pos-a', '2026-11-30', 1000)]),
    );
    requests.assets.flush(successEnvelope([exampleAsset()]));
    await settle(harness);

    // Assert
    const values = Array.from(root.querySelectorAll('rf-table tbody tr td[data-label="Valor"]')).map(text);
    expect(values[0]).toContain('1.000,00');
    expect(values[1]).toContain('2.000,00');
  });

  it('T-223 mostra erro genérico e nenhuma linha quando um depósito referencia investimento ausente', async () => {
    // Arrange
    const { harness, root } = await open();
    const requests = pendingReadings();

    // Act
    requests.positions.flush(successEnvelope([deposit('pos-missing', '2026-11-30', 1000, 'missing-asset')]));
    requests.assets.flush(successEnvelope([exampleAsset()]));
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe('Ocorreu um erro inesperado. Tente de novo.');
    expect(root.querySelector('rf-table tbody tr')).toBeNull();
    expect(root.querySelector('a[href="/investimentos/missing-asset"]')).toBeNull();
  });

  it('T-224 mostra o vazio sem contagem quando há investimentos cadastrados', async () => {
    // Arrange
    const { harness, root } = await open();
    const initial = pendingReadings();

    // Act: carteira com investimento, sem depósito
    initial.positions.flush(successEnvelope([]));
    initial.assets.flush(successEnvelope([exampleAsset()]));
    await settle(harness);

    // Assert
    expect(text(root)).toContain('Nenhum depósito registrado ainda.');
    expect(root.querySelector('.rf-deposits__count')).toBeNull();
    expect(root.querySelector('a[href="/depositos/novo"]')).not.toBeNull();
    expect(root.querySelector('a[href="/investimentos/novo"]')).toBeNull();
    expect(root.querySelector('.rf-deposits__empty .rf-deposits__mark')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.rf-deposits__footnote')).toBeNull();
    expect(text(root)).not.toContain('Depois de registrado');
  });

  it('T-224 mostra o convite para cadastrar investimento no vazio sem investimento cadastrado', async () => {
    // Arrange
    const { harness, root } = await open();
    const requests = pendingReadings();

    // Act
    requests.positions.flush(successEnvelope([]));
    requests.assets.flush(successEnvelope([]));
    await settle(harness);

    // Assert
    expect(text(root)).toContain('Cadastre um investimento antes de registrar um depósito.');
    expect(root.querySelector('.rf-deposits__count')).toBeNull();
    expect(root.querySelector('a[href="/investimentos/novo"]')).not.toBeNull();
    expect(root.querySelector('.rf-deposits__empty .rf-deposits__mark')).not.toBeNull();
    expect(root.querySelector('.rf-deposits__footnote')).toBeNull();
  });

  it('T-224 singulariza a contagem de um depósito', async () => {
    // Arrange
    const { harness, root } = await open();
    const requests = pendingReadings();

    // Act
    requests.positions.flush(successEnvelope([deposit('pos-only', '2026-11-30', 1000)]));
    requests.assets.flush(successEnvelope([exampleAsset()]));
    await settle(harness);

    // Assert
    expect(text(root.querySelector('.rf-deposits__count'))).toBe('1 depósito');
  });

  it('T-225 ao falhar uma leitura mostra erro e tentar de novo repete as duas leituras', async () => {
    // Arrange
    const { harness, root } = await open();
    const initial = pendingReadings();

    // Act
    initial.positions.flush(errorEnvelope(500, 'erro interno'), {
      status: 500,
      statusText: 'Internal Server Error',
    });
    initial.assets.flush(successEnvelope([exampleAsset()]));
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe('Ocorreu um erro inesperado. Tente de novo.');
    const retry = Array.from(root.querySelectorAll('button')).find((button) => text(button) === 'Tentar de novo');
    expect(retry).toBeDefined();

    // Act
    retry?.click();
    await settle(harness);

    // Assert
    const retried = pendingReadings();
    expect(retried.positions.request.method).toBe('GET');
    expect(retried.assets.request.method).toBe('GET');
    retried.positions.flush(successEnvelope([]));
    retried.assets.flush(successEnvelope([exampleAsset()]));
  });

  it('T-225 ao tentar de novo leva o foco ao título da página, que aceita foco por código', async () => {
    // Arrange
    const { harness, root } = await open();
    const initial = pendingReadings();
    initial.positions.flush(errorEnvelope(500, 'erro interno'), { status: 500, statusText: 'Internal Server Error' });
    initial.assets.flush(successEnvelope([exampleAsset()]));
    await settle(harness);

    // Act
    Array.from(root.querySelectorAll('button'))
      .find((button) => text(button) === 'Tentar de novo')
      ?.click();
    await settle(harness);

    // Assert
    expect(root.querySelector('h1')?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(root.querySelector('h1'));
    const retried = pendingReadings();
    retried.positions.flush(successEnvelope([]));
    retried.assets.flush(successEnvelope([exampleAsset()]));
  });

  it('enquanto carrega o esqueleto tem três cartões e o espaço reservado da contagem e do botão', async () => {
    // Arrange e Act
    const { harness, root } = await open();

    // Assert
    expect(root.querySelectorAll('.rf-deposits__skeleton-row')).toHaveLength(3);
    expect(root.querySelector('.rf-deposits__count-placeholder')).not.toBeNull();
    expect(root.querySelector('.rf-deposits__action-placeholder')).not.toBeNull();
    const requests = pendingReadings();
    requests.positions.flush(successEnvelope([]));
    requests.assets.flush(successEnvelope([]));
    await settle(harness);
  });
});
