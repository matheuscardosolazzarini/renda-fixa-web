import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { Subject } from 'rxjs';
import { EntryDestination } from './entry-destination';
import { accountGuard, guestGuard } from './session.guard';
import { Session, SessionEnd, SessionStatus } from './session';
import { USER_A, USER_B } from './testing/session-fakes';

/** A sessão vista pelos guardas: o estado, a conta, a retomada e o aviso de fim. */
class StubSession {
  state: SessionStatus = 'resuming';
  account: typeof USER_A | null = null;
  readonly ended = new Subject<SessionEnd>();
  private finish: () => void = () => undefined;
  private readonly resumed = new Promise<void>((resolve) => (this.finish = resolve));

  status = (): SessionStatus => this.state;
  user = (): typeof USER_A | null => this.account;
  resume = (): Promise<void> => this.resumed;

  answer(state: SessionStatus, account: typeof USER_A | null = null): void {
    this.state = state;
    this.account = account;
    this.finish();
  }
}

describe('guardas da sessão', () => {
  let session: StubSession;

  beforeEach(() => {
    session = new StubSession();
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Session, useValue: session }] });
    TestBed.inject(EntryDestination);
  });

  function run(guard: CanActivateFn, url: string): Promise<boolean | UrlTree> {
    return TestBed.runInInjectionContext(
      () =>
        guard({} as unknown as ActivatedRouteSnapshot, { url } as unknown as RouterStateSnapshot) as Promise<
          boolean | UrlTree
        >,
    );
  }

  const address = (result: boolean | UrlTree): boolean | string =>
    result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;

  function lose(user: typeof USER_A): void {
    session.ended.next({ reason: 'lost', elsewhere: false, keepForm: true, userId: user.id, write: null });
  }

  describe('accountGuard', () => {
    it('T-370 fora da sessão, vai a /entrar com o caminho e a consulta pedidos', async () => {
      // Arrange
      const result = run(accountGuard, '/depositos/novo?investimento=abc&data=2026-11-30');

      // Act
      session.answer('signed-out');

      // Assert
      const tree = (await result) as UrlTree;
      expect(address(tree).toString().split('?')[0]).toBe('/entrar');
      expect(tree.queryParams).toEqual({ voltar: '/depositos/novo?investimento=abc&data=2026-11-30' });
    });

    it.each<SessionStatus>(['active', 'unavailable'])('com a sessão %s, deixa passar', async (status) => {
      // Arrange
      const result = run(accountGuard, '/inicio');

      // Act
      session.answer(status, status === 'active' ? USER_A : null);

      // Assert
      expect(await result).toBe(true);
    });

    it('T-372 não decide antes de a retomada responder', async () => {
      // Arrange
      const settled = vi.fn();
      void run(accountGuard, '/inicio').then(settled);

      // Act
      await Promise.resolve();
      await Promise.resolve();

      // Assert
      expect(settled).not.toHaveBeenCalled();
    });
  });

  describe('guestGuard (T-382)', () => {
    it.each([
      ['/entrar', '/inicio'],
      ['/entrar?voltar=%2Finvestimentos%3Fdata%3D2026-11-30', '/investimentos?data=2026-11-30'],
      ['/entrar?voltar=%2F%2Fevil.example', '/inicio'],
      ['/entrar?voltar=%2Fentrar', '/inicio'],
      ['/entrar?voltar=%2Fdepositos&voltar=%2Finvestimentos', '/inicio'],
      // Criar conta leva sempre à Início: a conta nova não tem o que o endereço pede.
      ['/criar-conta', '/inicio'],
      ['/criar-conta?voltar=%2Fdepositos', '/inicio'],
    ])('quem está dentro e abre %s vai para %s', async (url, expected) => {
      // Arrange
      const result = run(guestGuard, url);

      // Act
      session.answer('active', USER_A);

      // Assert
      expect(address(await result)).toBe(expected);
    });

    it.each<SessionStatus>(['signed-out', 'unavailable'])('com a sessão %s, a tela abre', async (status) => {
      // Arrange
      const result = run(guestGuard, '/entrar');

      // Act
      session.answer(status);

      // Assert
      expect(await result).toBe(true);
    });

    it.each([
      { lost: USER_A, entering: USER_A, expected: '/investimentos' },
      { lost: USER_A, entering: USER_B, expected: '/inicio' },
    ])('T-375 o endereço de volta só vale para a conta que perdeu a sessão', async ({ lost, entering, expected }) => {
      // Arrange
      lose(lost);
      const result = run(guestGuard, '/entrar?voltar=%2Finvestimentos');

      // Act
      session.answer('active', entering);

      // Assert
      expect(address(await result)).toBe(expected);
    });
  });
});
