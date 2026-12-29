import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiEnvelopeInterceptor } from '../http/api-envelope.interceptor';
import { ApiError } from '../http/api-error';
import { successEnvelope } from '../http/testing/envelopes';
import { PortfolioStore } from '../portfolio/portfolio.store';
import { AssetsApi } from './assets.api';

function asset(id: string, name: string) {
  return {
    id,
    name,
    issuer: 'Banco',
    assetType: 'Cdb',
    indexType: 'Cdi',
    rate: 110,
    issueDate: '2026-01-01',
    maturityDate: '2027-01-01',
  };
}

describe('AssetsApi', () => {
  let httpMock: HttpTestingController;
  let api: AssetsApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AssetsApi, provideHttpClient(withInterceptors([apiEnvelopeInterceptor])), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    api = TestBed.inject(AssetsApi);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('T-185 ordena os nomes em pt-BR', async () => {
    // Arrange
    TestBed.tick();

    // Act
    httpMock.expectOne('/api/Assets').flush(successEnvelope([asset('2', 'Banco'), asset('1', 'Álcool')]));
    await TestBed.inject(ApplicationRef).whenStable();

    // Assert
    expect(api.list.value()?.map(({ name }) => name)).toEqual(['Álcool', 'Banco']);
  });

  it('T-491 ensina ao PortfolioStore o título de cada investimento, menos o que mudou depois do pedido', async () => {
    // Arrange
    const portfolio = TestBed.inject(PortfolioStore);
    TestBed.tick();

    // Act
    portfolio.forget('2');
    httpMock.expectOne('/api/Assets').flush(successEnvelope([asset('1', 'Álcool'), asset('2', 'Banco')]));
    await TestBed.inject(ApplicationRef).whenStable();

    // Assert
    expect(Object.keys(portfolio.known())).toEqual(['1']);
    expect(portfolio.known()['1']?.name).toBe('Álcool');
  });

  it('T-185 recusa item sem id com ApiError genérico', async () => {
    // Arrange
    TestBed.tick();

    // Act
    httpMock.expectOne('/api/Assets').flush(successEnvelope([{ ...asset('1', 'Banco'), id: undefined }]));
    await TestBed.inject(ApplicationRef).whenStable();

    // Assert
    expect(api.list.error()).toBeInstanceOf(ApiError);
    expect((api.list.error() as ApiError).message).toBe('Ocorreu um erro inesperado. Tente de novo.');
  });
});
