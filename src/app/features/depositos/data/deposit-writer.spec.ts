import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { successEnvelope } from '../../../core/http/testing/envelopes';
import { DepositWriter } from './deposit-writer';

describe('DepositWriter', () => {
  let writer: DepositWriter;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        DepositWriter,
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    writer = TestBed.inject(DepositWriter);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('T-188 envia investedAmount como string e devolve o depósito desembrulhado', async () => {
    // Arrange
    const request = { assetId: 'asset-id', investedAmount: '8000.00', applicationDate: '2026-06-01' };
    const result = firstValueFrom(writer.create(request));

    // Act
    const req = httpMock.expectOne('/api/Positions');
    req.flush(successEnvelope({ id: 'position-id', ...request }), { status: 201, statusText: 'Created' });

    // Assert
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({ investedAmount: '8000.00' });
    await expect(result).resolves.toMatchObject({ id: 'position-id', assetId: 'asset-id' });
  });
});
