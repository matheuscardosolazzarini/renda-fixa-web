import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, type Observable } from 'rxjs';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { readInvestmentAsset } from '../../../core/assets/asset.models';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { InvestmentWriter } from './investment-writer';

describe('InvestmentWriter', () => {
  let writer: InvestmentWriter;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        InvestmentWriter,
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    writer = TestBed.inject(InvestmentWriter);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('T-186 create envia rate como string e devolve o investimento desembrulhado', async () => {
    // Arrange
    const request = {
      name: 'CDB de teste',
      issuer: 'Banco',
      assetType: 'Cdb',
      indexType: 'Cdi',
      rate: '110.5',
      issueDate: '2026-01-01',
      maturityDate: '2027-01-01',
    };
    const result = firstValueFrom(writer.create(request));

    // Act
    const req = httpMock.expectOne('/api/Assets');
    req.flush(successEnvelope(exampleAsset()), { status: 201, statusText: 'Created' });

    // Assert
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({ rate: '110.5' });
    await expect(result).resolves.toEqual(exampleAsset());
  });

  it('T-187 remove trata 204 sem corpo como sucesso', async () => {
    // Arrange
    const result = firstValueFrom(writer.remove('asset-id'));

    // Act
    httpMock.expectOne('/api/Assets/asset-id').flush(null, { status: 204, statusText: 'No Content' });

    // Assert
    await expect(result).resolves.toBeUndefined();
  });

  it('T-188 createDeposit envia investedAmount como string e devolve o depósito', async () => {
    // Arrange
    const request = { assetId: 'asset-id', investedAmount: '8000.00', applicationDate: '2026-06-01' };
    const result = firstValueFrom(writer.createDeposit(request));

    // Act
    const req = httpMock.expectOne('/api/Positions');
    req.flush(successEnvelope({ id: 'position-id', ...request, investedAmount: 8000 }), {
      status: 201,
      statusText: 'Created',
    });

    // Assert
    expect(req.request.body).toMatchObject({ investedAmount: '8000.00' });
    await expect(result).resolves.toMatchObject({ id: 'position-id', assetId: 'asset-id' });
  });

  describe('T-491 o que se sabia do investimento', () => {
    const changes = { name: 'Novo', issuer: 'Banco', rate: '1', issueDate: '2026-01-01', maturityDate: '2027-01-01' };

    it.each<[string, () => Observable<unknown>]>([
      ['a edição', () => writer.update(exampleAsset().id ?? '', changes)],
      ['a exclusão', () => writer.remove(exampleAsset().id ?? '')],
    ])('%s o apaga ao sair e de novo ao terminar, mesmo sem resposta', async (_, send) => {
      // Arrange
      const portfolio = TestBed.inject(PortfolioStore);
      const asset = readInvestmentAsset(exampleAsset());
      portfolio.remember([asset], portfolio.readingStarted());

      // Act
      const sent = firstValueFrom(send()).catch(() => 'falhou');

      // Assert
      expect(portfolio.known()).toEqual({});

      // Act: uma leitura durante o envio ainda pode trazer o nome antigo
      const during = portfolio.readingStarted();
      portfolio.remember([asset], during);
      httpMock.expectOne(`/api/Assets/${asset.id}`).error(new ProgressEvent('error'));

      // Assert
      await expect(sent).resolves.toBe('falhou');
      expect(portfolio.known()).toEqual({});
      portfolio.remember([asset], during);
      expect(portfolio.known()).toEqual({});
    });
  });
});
