import { createEnvironmentInjector, EnvironmentInjector, Injector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { EntryDestination } from './entry-destination';
import { FormContent, InterruptedForm, OpenForm } from './interrupted-form';
import { authEnvelope, USER_A, USER_B } from './testing/session-fakes';
import { LOGIN_URL, LOGOUT_URL, REFRESH_URL, setUpSession, track } from './testing/session-harness';

const NOW = 1_000_000;
const HALF_HOUR = 30 * 60 * 1000;
const CREDENTIALS = { email: USER_A.email, password: 'uma senha com 15 ou mais' };
const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';

const CREATE: FormContent = {
  screen: 'create-investment',
  target: '',
  url: '/investimentos/novo',
  values: { name: 'Reserva', rate: '110' },
};

describe('InterruptedForm', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function setUp() {
    const harness = setUpSession((ms) => vi.advanceTimersByTimeAsync(ms));
    await harness.enter();
    const interrupted = TestBed.inject(InterruptedForm);
    const content = { current: CREATE };

    /** Abre um formulário como uma tela faria; `close()` é a tela saindo. */
    const open = (): { form: OpenForm; close: () => void } => {
      const injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
      const form = runInInjectionContext(injector.get(Injector), () => interrupted.open(() => content.current));
      const close = (): void => {
        injector.destroy();
      };
      return { form, close };
    };

    const settle = async (): Promise<void> => {
      await harness.settle();
      TestBed.tick();
      await harness.settle();
    };

    /** Outra aba encerrou a sessão desta conta. */
    const endElsewhere = async (reason: 'lost' | 'signed-out'): Promise<void> => {
      harness.channel.receive({ type: 'ended', userId: USER_A.id, sentAt: harness.clock.now() + 1, reason });
      await settle();
    };

    const enterAgain = async (user = USER_A): Promise<void> => {
      void harness.session.signIn(CREDENTIALS);
      (await harness.expectRequest(LOGIN_URL)).flush(authEnvelope(user, 'token-novo'));
      await settle();
    };

    /** Uma escrita da tela, pela sessão de verdade. */
    const write = (form: OpenForm, method = 'POST', url = '/api/Assets') =>
      track(
        form.send('create-investment', method, url, () =>
          firstValueFrom(harness.http.request(method, url, { body: {} })),
        ),
      );

    return { ...harness, interrupted, content, open, settle, endElsewhere, enterAgain, write };
  }

  describe('sessão perdida (T-397)', () => {
    it('devolve o que foi digitado à mesma conta, na mesma tela, uma vez só', async () => {
      // Arrange
      const { interrupted, open, endElsewhere, enterAgain } = await setUp();
      const first = open();
      await endElsewhere('lost');
      first.close();
      expect(interrupted.report()).toEqual({ kind: 'held', screen: 'create-investment', unanswered: false });
      await enterAgain();

      // Act
      const { form } = open();
      const recovered = form.recover('create-investment', '');
      const again = form.recover('create-investment', '');

      // Assert
      expect(recovered).toEqual({
        values: { name: 'Reserva', rate: '110' },
        unanswered: false,
        investmentSaved: false,
      });
      expect(again).toBeNull();
      expect(interrupted.report()).toBeNull();
    });

    it('não entrega a outra tela nem a outro investimento, e continua guardado para a certa', async () => {
      // Arrange
      const { content, open, endElsewhere, enterAgain } = await setUp();
      content.current = { screen: 'edit-investment', target: ASSET_ID, url: '/x', values: { name: 'Outro nome' } };
      const first = open();
      await endElsewhere('lost');
      first.close();
      await enterAgain();
      const { form } = open();

      // Act
      const otherScreen = form.recover('create-investment', '');
      const otherAsset = form.recover('edit-investment', 'outro-id');
      const right = form.recover('edit-investment', ASSET_ID);

      // Assert
      expect(otherScreen).toBeNull();
      expect(otherAsset).toBeNull();
      expect(right?.values).toEqual({ name: 'Outro nome' });
    });

    it('sem nada digitado nem envio, não guarda nada nem avisa', async () => {
      // Arrange
      const { interrupted, content, open, endElsewhere } = await setUp();
      content.current = { ...CREATE, values: null };
      open();

      // Act
      await endElsewhere('lost');

      // Assert
      expect(interrupted.report()).toBeNull();
    });

    it('não lê a tela que já saiu', async () => {
      // Arrange
      const { interrupted, open, endElsewhere } = await setUp();
      open().close();

      // Act
      await endElsewhere('lost');

      // Assert
      expect(interrupted.report()).toBeNull();
    });

    it('não guarda o que já foi salvo, e o endereço de volta é o do investimento', async () => {
      // Arrange
      const { interrupted, open, endElsewhere } = await setUp();
      const { form } = open();
      form.saved(`/investimentos/${ASSET_ID}`);

      // Act
      await endElsewhere('lost');

      // Assert
      expect(interrupted.report()).toBeNull();
      expect(TestBed.inject(EntryDestination).returnTo('/investimentos/novo')).toBe(`/investimentos/${ASSET_ID}`);
    });

    it('com o investimento já salvo, o endereço de volta é o do depósito, nunca o do cadastro (T-399)', async () => {
      // Arrange
      const { content, open, endElsewhere } = await setUp();
      const url = `/depositos/novo?investimento=${ASSET_ID}`;
      content.current = {
        screen: 'create-deposit',
        target: ASSET_ID,
        url,
        values: { assetId: ASSET_ID, investedAmount: '8.000,00', applicationDate: '2026-11-30' },
        investmentSaved: true,
      };
      open();

      // Act
      await endElsewhere('lost');

      // Assert
      expect(TestBed.inject(EntryDestination).returnTo('/investimentos/novo')).toBe(url);
    });
  });

  describe('descarte (T-398 e T-401)', () => {
    it('outra conta não recebe nada e não fica sabendo, e a primeira também não recebe depois', async () => {
      // Arrange
      const { interrupted, open, endElsewhere, enterAgain } = await setUp();
      const first = open();
      await endElsewhere('lost');
      first.close();

      // Act
      await enterAgain(USER_B);
      const { form } = open();
      const forOther = form.recover('create-investment', '');
      await endElsewhere('lost');
      await enterAgain();
      const forFirst = open().form.recover('create-investment', '');

      // Assert
      expect(forOther).toBeNull();
      expect(forFirst).toBeNull();
      expect(interrupted.report()).toBeNull();
    });

    it('vencidos os 30 minutos descarta, e o aviso passa a dizer isso', async () => {
      // Arrange
      const { interrupted, open, endElsewhere, enterAgain } = await setUp();
      const first = open();
      await endElsewhere('lost');
      first.close();
      await vi.advanceTimersByTimeAsync(HALF_HOUR - 2000);
      expect(interrupted.report()?.kind).toBe('held');

      // Act
      await vi.advanceTimersByTimeAsync(2000);

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'expired', screen: 'create-investment', unanswered: false });
      await enterAgain();
      expect(open().form.recover('create-investment', '')).toBeNull();
    });

    it('confere o prazo pelo relógio na entrega, porque o temporizador para com o computador dormindo', async () => {
      // Arrange
      const { clock, open, endElsewhere, enterAgain } = await setUp();
      const first = open();
      await endElsewhere('lost');
      first.close();
      await enterAgain();

      // Act
      clock.skew = HALF_HOUR;
      const recovered = open().form.recover('create-investment', '');

      // Assert
      expect(recovered).toBeNull();
    });

    it('quando a aba volta a aparecer, o prazo vencido é conferido pelo relógio e o aviso troca', async () => {
      // Arrange
      const { clock, interrupted, open, endElsewhere } = await setUp();
      const first = open();
      await endElsewhere('lost');
      first.close();
      clock.skew = HALF_HOUR;
      const whileAsleep = interrupted.report()?.kind;

      // Act
      document.dispatchEvent(new Event('visibilitychange'));

      // Assert
      expect(whileAsleep).toBe('held');
      expect(interrupted.report()?.kind).toBe('expired');
    });

    it.each(['focusin', 'input'])(
      'prazo vencido sem o temporizador disparar é dito na tela em que a pessoa está (%s, QA-W8-04)',
      async (type) => {
        // Arrange
        const { clock, interrupted, open, endElsewhere } = await setUp();
        const first = open();
        await endElsewhere('lost');
        first.close();
        clock.skew = HALF_HOUR - 1;
        document.body.dispatchEvent(new Event(type, { bubbles: true }));
        const beforeTheDeadline = interrupted.report()?.kind;

        // Act
        clock.skew = HALF_HOUR;
        const whileIdle = interrupted.report()?.kind;
        document.body.dispatchEvent(new Event(type, { bubbles: true }));

        // Assert
        expect(beforeTheDeadline).toBe('held');
        expect(whileIdle).toBe('held');
        expect(interrupted.report()).toEqual({ kind: 'expired', screen: 'create-investment', unanswered: false });
      },
    );

    it('os ouvintes do prazo saem junto com o serviço', async () => {
      // Arrange
      await setUp();
      const removed = vi.spyOn(document, 'removeEventListener');

      // Act
      TestBed.resetTestingModule();

      // Assert
      expect(removed.mock.calls.map(([type]) => type)).toEqual(
        expect.arrayContaining(['visibilitychange', 'focusin', 'input']),
      );
      removed.mockRestore();
    });

    it('a saída nesta aba descarta sem dizer nada do formulário', async () => {
      // Arrange
      const { session, interrupted, open, expectRequest, settle, enterAgain } = await setUp();
      open();

      // Act
      void session.signOut();
      (await expectRequest(LOGOUT_URL)).flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      // Assert
      expect(interrupted.report()).toBeNull();
      await enterAgain();
      expect(open().form.recover('create-investment', '')).toBeNull();
    });

    it('a saída em outra aba descarta e diz o que foi descartado', async () => {
      // Arrange
      const { interrupted, open, endElsewhere, enterAgain } = await setUp();
      const first = open();

      // Act
      await endElsewhere('signed-out');
      first.close();

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'discarded', screen: 'create-investment', unanswered: false });
      await enterAgain();
      expect(open().form.recover('create-investment', '')).toBeNull();
    });

    it('a saída em outra aba também descarta o que já esperava numa aba fora da conta', async () => {
      // Arrange
      const { interrupted, open, endElsewhere, enterAgain } = await setUp();
      const first = open();
      await endElsewhere('lost');
      first.close();

      // Act
      await endElsewhere('signed-out');

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'discarded', screen: 'create-investment', unanswered: false });
      await enterAgain();
      expect(open().form.recover('create-investment', '')).toBeNull();
    });

    it('a página que voltou do histórico e recebe 401 descarta e diz', async () => {
      // Arrange
      const { session, interrupted, open, expectRequest, fail, settle, enterAgain } = await setUp();
      const first = open();

      // Act
      void session.renewAfterRestore();
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();
      first.close();

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'discarded', screen: 'create-investment', unanswered: false });
      await enterAgain();
      expect(open().form.recover('create-investment', '')).toBeNull();
    });

    it('na troca de conta descarta, e o que há a dizer fica para a Início, uma vez', async () => {
      // Arrange
      const { interrupted, channel, open, settle, answerRefresh } = await setUp();
      const first = open();

      // Act
      channel.receive({ type: 'started', userId: USER_B.id, sentAt: NOW + 1 });
      first.close();
      await answerRefresh(USER_B, 'token-b');
      await settle();

      // Assert
      expect(interrupted.report()).toBeNull();
      expect(interrupted.takeSwitchNote()).toEqual({ screen: 'create-investment', unanswered: false });
      expect(interrupted.takeSwitchNote()).toBeNull();
      expect(open().form.recover('create-investment', '')).toBeNull();
    });
  });

  describe('com o investimento do cadastro já salvo (T-431)', () => {
    const SAVED: FormContent = {
      screen: 'create-deposit',
      target: ASSET_ID,
      url: `/depositos/novo?investimento=${ASSET_ID}`,
      values: { assetId: ASSET_ID, investedAmount: '8.000,00', applicationDate: '2026-11-30' },
      investmentSaved: true,
    };
    const RECORD = { screen: 'create-deposit', unanswered: false, investmentSaved: true } as const;

    async function setUpSaved() {
      const context = await setUp();
      context.content.current = SAVED;
      const signOutHere = async (): Promise<void> => {
        void context.session.signOut();
        (await context.expectRequest(LOGOUT_URL)).flush(null, { status: 204, statusText: 'No Content' });
        await context.settle();
      };
      return { ...context, signOutHere };
    }

    it('a sessão perdida guarda que o investimento foi salvo, e o prazo vencido também', async () => {
      // Arrange
      const { interrupted, open, endElsewhere } = await setUpSaved();
      const first = open();
      await endElsewhere('lost');
      first.close();
      const whileHeld = interrupted.report();

      // Act
      await vi.advanceTimersByTimeAsync(HALF_HOUR);

      // Assert
      expect(whileHeld).toEqual({ kind: 'held', ...RECORD });
      expect(interrupted.report()).toEqual({ kind: 'expired', ...RECORD });
    });

    it('sair nesta aba, sem envio pendente, também diz', async () => {
      // Arrange
      const { interrupted, open, signOutHere } = await setUpSaved();
      open();

      // Act
      await signOutHere();

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'discarded', ...RECORD });
    });

    it('a saída em outra aba depois de a sessão terminar diz que foi saída', async () => {
      // Arrange
      const { interrupted, open, endElsewhere } = await setUpSaved();
      const first = open();
      await endElsewhere('lost');
      first.close();

      // Act
      await endElsewhere('signed-out');

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'discarded', ...RECORD, signedOut: true });
    });

    it('a página que voltou do histórico e recebe 401 descarta sem dizer que foi saída', async () => {
      // Arrange
      const { session, interrupted, open, expectRequest, fail, settle } = await setUpSaved();
      open();

      // Act
      void session.renewAfterRestore();
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'discarded', ...RECORD });
    });

    it('com o investimento excluído, não há o que dizer dele', async () => {
      // Arrange
      const { interrupted, content, open, signOutHere } = await setUpSaved();
      content.current = { ...SAVED, url: '/investimentos', values: null };
      open();

      // Act
      await signOutHere();

      // Assert
      expect(interrupted.report()).toBeNull();
    });
  });

  describe('o destino do envio (T-400)', () => {
    it('um envio no ar quando outra aba encerra a sessão fica sem resposta', async () => {
      // Arrange
      const { interrupted, open, endElsewhere, expectRequest, write, enterAgain } = await setUp();
      const first = open();
      const sent = write(first.form);
      await expectRequest('/api/Assets');

      // Act
      await endElsewhere('lost');
      first.close();

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'held', screen: 'create-investment', unanswered: true });
      expect(sent.settled).toBe(false);
      await enterAgain();
      expect(open().form.recover('create-investment', '')?.unanswered).toBe(true);
    });

    it('um envio recusado com 401 não gravou nada, e não pede para conferir', async () => {
      // Arrange
      const { interrupted, open, expectRequest, fail, write, settle } = await setUp();
      const { form } = open();
      write(form);
      fail(await expectRequest('/api/Assets'), 401);

      // Act
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'held', screen: 'create-investment', unanswered: false });
    });

    it('um envio anterior sem resposta continua assim, mesmo que o seguinte seja recusado', async () => {
      // Arrange
      const { interrupted, open, expectRequest, fail, write, settle } = await setUp();
      const { form } = open();
      write(form);
      (await expectRequest('/api/Assets')).error(new ProgressEvent('error'), { status: 0 });
      await settle();
      write(form);
      fail(await expectRequest('/api/Assets'), 401);

      // Act
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'held', screen: 'create-investment', unanswered: true });
    });

    it('um erro com resposta do servidor não pede para conferir', async () => {
      // Arrange
      const { interrupted, open, expectRequest, fail, write, endElsewhere, settle } = await setUp();
      const { form } = open();
      write(form);
      fail(await expectRequest('/api/Assets'), 500);
      await settle();

      // Act
      await endElsewhere('lost');

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'held', screen: 'create-investment', unanswered: false });
    });

    it('a escrita sem resposta de outra tela não é atribuída ao formulário aberto', async () => {
      // Arrange
      const { http, interrupted, open, expectRequest, endElsewhere } = await setUp();
      void firstValueFrom(http.delete(`/api/Assets/${ASSET_ID}`)).catch(() => undefined);
      (await expectRequest(`/api/Assets/${ASSET_ID}`)).error(new ProgressEvent('error'), { status: 0 });
      open();

      // Act
      await endElsewhere('lost');

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'held', screen: 'create-investment', unanswered: false });
    });

    it('o que foi recuperado sem resposta continua sem resposta numa segunda perda', async () => {
      // Arrange
      const { interrupted, open, endElsewhere, expectRequest, write, enterAgain } = await setUp();
      const first = open();
      write(first.form);
      await expectRequest('/api/Assets');
      await endElsewhere('lost');
      first.close();
      await enterAgain();
      open().form.recover('create-investment', '');

      // Act
      await endElsewhere('lost');

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'held', screen: 'create-investment', unanswered: true });
    });

    it('ao sair nesta aba com um envio sem resposta, diz para conferir', async () => {
      // Arrange
      const { session, interrupted, open, expectRequest, write, settle } = await setUp();
      const { form } = open();
      write(form);
      await expectRequest('/api/Assets');

      // Act
      void session.signOut();
      (await expectRequest(LOGOUT_URL)).flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      // Assert
      expect(interrupted.report()).toEqual({ kind: 'discarded', screen: 'create-investment', unanswered: true });
    });
  });
});
