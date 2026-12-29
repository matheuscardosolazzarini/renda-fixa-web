import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RfConfirm } from '../../shared/ui/rf-confirm-dialog/rf-confirm-dialog';
import { apiEnvelopeInterceptor } from '../http/api-envelope.interceptor';
import { successEnvelope } from '../http/testing/envelopes';
import { PortfolioStore } from '../portfolio/portfolio.store';
import { examplePortfolioSummary } from '../portfolio/testing/portfolio-fixtures';
import { provideDialogDismissal } from './dialog-dismissal';
import { Session } from './session';
import { SESSION_CHANNEL } from './session-channel';
import { sessionInterceptor } from './session.interceptor';
import { SESSION_LOCKS } from './session-lock';
import { authEnvelope, FakeChannel, FakeLocks, USER_A } from './testing/session-fakes';

describe('limpeza do fim da sessão (T-376)', () => {
  let session: Session;
  let httpMock: HttpTestingController;
  let channel: FakeChannel;

  beforeEach(async () => {
    channel = new FakeChannel();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor, sessionInterceptor])),
        provideHttpClientTesting(),
        provideDialogDismissal(),
        { provide: SESSION_LOCKS, useValue: new FakeLocks() },
        { provide: SESSION_CHANNEL, useValue: channel },
      ],
    });
    session = TestBed.inject(Session);
    httpMock = TestBed.inject(HttpTestingController);
    const resumed = session.resume();
    const refresh = await vi.waitFor(() => httpMock.expectOne('/api/auth/refresh'));
    refresh.flush(authEnvelope(USER_A, 'token-a'));
    await resumed;
  });

  function endSession(): void {
    channel.receive({ type: 'ended', userId: USER_A.id, sentAt: Date.now() + 1000, reason: 'lost' });
  }

  function loadPortfolio(): InstanceType<typeof PortfolioStore> {
    const store = TestBed.inject(PortfolioStore);
    store.load('2026-11-30');
    httpMock
      .expectOne('/api/Portfolio/summary?referenceDate=2026-11-30')
      .flush(successEnvelope(examplePortfolioSummary()));
    return store;
  }

  it('zera o PortfolioStore', () => {
    // Arrange
    const store = loadPortfolio();
    expect(store.investments().length).toBeGreaterThan(0);
    expect(Object.keys(store.known())).not.toEqual([]);

    // Act
    endSession();

    // Assert
    expect(store.summary()).toBeNull();
    expect(store.investments()).toEqual([]);
    expect(store.known()).toEqual({});
    expect(store.referenceDate()).toBeNull();
    expect(store.status()).toBe('idle');
  });

  it('a resposta que ainda estava a caminho não volta a encher o PortfolioStore', () => {
    // Arrange
    const store = loadPortfolio();
    store.reload();
    const pending = httpMock.expectOne('/api/Portfolio/summary?referenceDate=2026-11-30');

    // Act
    endSession();

    // Assert
    expect(pending.cancelled).toBe(true);
    expect(store.summary()).toBeNull();
  });

  it('fecha o diálogo aberto, e quem esperava a resposta recebe "não"', () => {
    // Arrange
    const answers: boolean[] = [];
    TestBed.inject(RfConfirm)
      .open({ title: 'Excluir CDB?', message: 'Sai da lista.', confirmLabel: 'Excluir', cancelLabel: 'Cancelar' })
      .subscribe((answer) => answers.push(answer));
    TestBed.tick();
    expect(document.querySelector('rf-confirm-dialog')).not.toBeNull();

    // Act
    endSession();
    TestBed.tick();

    // Assert
    expect(document.querySelector('rf-confirm-dialog')).toBeNull();
    expect(answers).toEqual([false]);
  });

  it('não mexe nas telas públicas: o pedido das cotações continua', () => {
    // Arrange
    const http = TestBed.inject(HttpClient);
    const received: unknown[] = [];
    http.get('/api/Indexes').subscribe((body) => received.push(body));

    // Act
    endSession();
    httpMock.expectOne('/api/Indexes').flush(successEnvelope([]));

    // Assert
    expect(received).toEqual([[]]);
  });
});
