import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { successEnvelope } from '../../../core/http/testing/envelopes';
import { DepositsApi } from './deposits.api';

describe('DepositsApi', () => {
  let api: DepositsApi;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        DepositsApi,
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    api = TestBed.inject(DepositsApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lê os depósitos de /api/Positions', async () => {
    // Arrange
    TestBed.tick();
    const positions = [{ id: 'position-id', assetId: 'asset-id', investedAmount: 8000, applicationDate: '2026-06-01' }];

    // Act
    httpMock.expectOne('/api/Positions').flush(successEnvelope(positions));
    await TestBed.inject(ApplicationRef).whenStable();

    // Assert
    expect(api.list.value()).toEqual(positions);
  });
});
