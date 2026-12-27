import { Location } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER } from 'rxjs';
import { depositDraftState } from '../../../core/deposits/deposit-draft';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { Session } from '../../../core/session/session';
import { authEnvelope, USER_A, USER_B } from '../../../core/session/testing/session-fakes';
import { LOGIN_URL, LOGOUT_URL, setUpSession } from '../../../core/session/testing/session-harness';
import { DepositCreatePage } from './deposit-create-page';

const DRAFT = { investedAmount: '8.000,00', applicationDate: '2026-11-03' };
const MARK = 'marca-desta-sessao';

// Quando a porta da sessão cria a página depois de a navegação terminar, o rascunho só está no `history.state` (W8).
describe('DepositCreatePage: o rascunho e a conta (T-378)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'depositos/novo', component: DepositCreatePage }]),
        provideLocationMocks(),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
        {
          provide: Session,
          useValue: { user: () => USER_A, sessionMark: () => MARK, ended: NEVER, signedOutElsewhere: NEVER },
        },
      ],
    });
  });

  /** Abre a tela sem navegação em curso com estado: o rascunho já está na entrada do histórico. */
  async function open(accountId: string, mark = MARK): Promise<{ amount: string; state: unknown }> {
    const location = TestBed.inject(Location);
    location.go('/depositos/novo', '', { navigationId: 1, ...depositDraftState(DRAFT, accountId, mark) });
    const historyState = location.getState();
    const getState = vi.spyOn(location, 'getState').mockReturnValue(historyState);
    const replaceState = vi.spyOn(location, 'replaceState');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/depositos/novo');
    TestBed.inject(HttpTestingController)
      .expectOne('/api/Assets')
      .flush(successEnvelope([exampleAsset()]));
    await harness.fixture.whenStable();
    harness.detectChanges();
    getState.mockRestore();
    expect(TestBed.inject(Router).url).toBe('/depositos/novo');
    const root = harness.routeNativeElement as HTMLElement;
    return {
      amount: root.querySelector<HTMLInputElement>('input[data-field="investedAmount"]')?.value ?? '',
      state: replaceState.mock.calls.at(-1)?.[2],
    };
  }

  it('preenche com o que a mesma conta digitou', async () => {
    // Act
    const { amount } = await open(USER_A.id);

    // Assert
    expect(amount).toBe('8.000,00');
  });

  it('ignora o de outra sessão da mesma conta, como depois de recarregar, e o apaga do histórico', async () => {
    // Act
    const { amount, state } = await open(USER_A.id, 'marca-de-antes');

    // Assert
    expect(amount).toBe('');
    expect(state).toEqual({ navigationId: 1 });
  });

  it('ignora o de outra conta e o apaga do histórico', async () => {
    // Act
    const { amount, state } = await open(USER_B.id);

    // Assert
    expect(amount).toBe('');
    expect(state).toEqual({ navigationId: 1 });
  });
});

describe('DepositCreatePage: o rascunho e a saída (QA-W8-02)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'depositos/novo', component: DepositCreatePage }]), provideLocationMocks()],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('depois de sair, Voltar na mesma conta não traz o rascunho do depósito', async () => {
    // Arrange: o rascunho fica no histórico, a pessoa sai e entra de novo na mesma conta
    const { session, httpMock, enter, settle, expectRequest } = setUpSession((ms) => vi.advanceTimersByTimeAsync(ms));
    await enter();
    const location = TestBed.inject(Location);
    location.go('/depositos/novo', '', {
      navigationId: 1,
      ...depositDraftState(DRAFT, USER_A.id, session.sessionMark()),
    });
    const historyState = location.getState();
    void session.signOut();
    (await expectRequest(LOGOUT_URL)).flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    void session.signIn({ email: USER_A.email, password: 'uma senha com 15 ou mais' });
    (await expectRequest(LOGIN_URL)).flush(authEnvelope(USER_A, 'token-novo'));
    await settle();
    vi.spyOn(location, 'getState').mockReturnValue(historyState);
    const replaceState = vi.spyOn(location, 'replaceState');

    // Act: "Voltar"
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/depositos/novo');
    await settle();
    httpMock.expectOne('/api/Assets').flush(successEnvelope([exampleAsset()]));
    await settle();
    harness.detectChanges();

    // Assert
    const root = harness.routeNativeElement as HTMLElement;
    expect(root.querySelector<HTMLInputElement>('input[data-field="investedAmount"]')?.value).toBe('');
    expect(root.querySelector<HTMLInputElement>('input[data-field="applicationDate"]')?.value).toBe('');
    expect(replaceState.mock.calls.at(-1)?.[2]).toEqual({ navigationId: 1 });
  });
});
