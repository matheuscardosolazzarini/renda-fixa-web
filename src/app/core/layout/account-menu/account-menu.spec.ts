import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { USER_A, USER_B } from '../../session/testing/session-fakes';
import { LOGOUT_URL, REFRESH_URL, setUpSession } from '../../session/testing/session-harness';
import { AccountMenu } from './account-menu';

const RATE_LIMITED =
  'Muitas tentativas em pouco tempo. Você continua na sua conta: espere um minuto e tente sair de novo.';
const UNCONFIRMED =
  'Não conseguimos confirmar a saída. Considere que a sua conta continua aberta neste navegador e tente de novo.';

@Component({ template: '' })
class FakePage {}

describe('AccountMenu', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'depositos', component: FakePage }])] });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.querySelectorAll('[data-test-outside]').forEach((element) => {
      element.remove();
    });
  });

  function setUp() {
    const harness = setUpSession((ms) => vi.advanceTimersByTimeAsync(ms));
    const fixture: ComponentFixture<AccountMenu> = TestBed.createComponent(AccountMenu);
    const root = fixture.nativeElement as HTMLElement;
    document.body.append(root);

    const settle = async (): Promise<void> => {
      await harness.settle();
      fixture.detectChanges();
      await harness.settle();
      fixture.detectChanges();
    };

    const button = (name: string): HTMLButtonElement | undefined =>
      Array.from(root.querySelectorAll('button')).find(
        (item) => spokenText(item).replace('Carregando', '').trim() === name,
      );
    const trigger = (): HTMLButtonElement => button('Conta') as HTMLButtonElement;
    const signOutButton = (): HTMLButtonElement | undefined => button('Sair');
    const expanded = (): string | null | undefined => trigger().getAttribute('aria-expanded');
    const alert = (): HTMLElement | null => root.querySelector('[role="alert"]');

    const enter = async (user = USER_A): Promise<void> => {
      await harness.enter(user);
      await settle();
    };

    const openPanel = async (): Promise<void> => {
      trigger().click();
      await settle();
    };

    const escape = async (): Promise<void> => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
    };

    const outside = (): HTMLElement => {
      const element = document.createElement('button');
      element.setAttribute('data-test-outside', '');
      document.body.append(element);
      return element;
    };

    const signOut = async (): Promise<void> => {
      signOutButton()?.click();
      await settle();
    };

    return {
      ...harness,
      fixture,
      root,
      settle,
      trigger,
      signOutButton,
      expanded,
      alert,
      enter,
      openPanel,
      escape,
      outside,
      signOut,
    };
  }

  const text = (element: Element | null | undefined): string =>
    (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

  /** O texto sem o que é `aria-hidden` (a inicial e os ícones dos botões): o que dá o nome acessível. */
  const spokenText = (element: Element): string => {
    const copy = element.cloneNode(true) as Element;
    copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => {
      hidden.remove();
    });
    return text(copy);
  };

  describe('o que aparece no cabeçalho', () => {
    it('enquanto não se sabe, nada: nem botão, nem link, nem texto', async () => {
      // Arrange / Act
      const { root, fail, expectRequest, session, settle } = setUp();
      await settle();
      const resuming = text(root);
      void session.resume();
      fail(await expectRequest(REFRESH_URL), 500);
      await settle();

      // Assert
      expect(resuming).toBe('');
      expect(session.status()).toBe('unavailable');
      expect(text(root)).toBe('');
    });

    it('fora da conta, o link "Entrar"', async () => {
      // Arrange
      const { root, session, expectRequest, fail, settle, trigger } = setUp();

      // Act
      void session.resume();
      fail(await expectRequest(REFRESH_URL), 401);
      await settle();

      // Assert
      const link = root.querySelector('a');
      expect(text(link)).toBe('Entrar');
      expect(link?.getAttribute('href')).toBe('/entrar');
      expect(trigger()).toBeUndefined();
    });

    it('dentro, o botão "Conta" fechado, sem o e-mail no DOM', async () => {
      // Arrange
      const { root, enter, expanded } = setUp();

      // Act
      await enter();

      // Assert
      expect(expanded()).toBe('false');
      expect(root.textContent).not.toContain(USER_A.email);
    });
  });

  describe('o botão "Conta" (T-435)', () => {
    it.each([
      ['letra', 'pessoa@example.com', 'P'],
      ['número', '7dias@example.com', '7'],
      ['símbolo', '_reserva@example.com', '_'],
      ['letra fora do plano básico, inteira', '\u{10428}lfa@example.com', '\u{10400}'],
    ])('mostra a inicial do e-mail em maiúscula (%s), com o nome "Conta" (T-435)', async (_kind, email, initial) => {
      // Arrange
      const { enter, trigger } = setUp();

      // Act
      await enter({ ...USER_A, email });

      // Assert
      const hidden = Array.from(trigger().querySelectorAll('[aria-hidden="true"]'));
      expect(hidden.map((element) => element.tagName.toLowerCase())).toEqual(['span', 'svg']);
      expect(text(hidden[0])).toBe(initial);
      expect(hidden[1].getAttribute('focusable')).toBe('false');
      expect(spokenText(trigger())).toBe('Conta');
      expect(trigger().hasAttribute('aria-label')).toBe(false);
    });
  });

  describe('o que o painel mostra', () => {
    const LONG_EMAIL = `${'um-nome-muito-comprido.'.repeat(5)}pessoa@um-dominio-tambem-comprido.example.com`;

    const blocks = (panel: Element | null): string[] =>
      Array.from(panel?.querySelectorAll('p, [role="alert"], button') ?? []).map(spokenText);

    it('o rótulo, o e-mail inteiro e "Sair", nesta ordem, e nada do e-mail fechado (T-436)', async () => {
      // Arrange
      const { root, enter, openPanel, signOutButton } = setUp();
      await enter({ ...USER_A, email: LONG_EMAIL });
      const closed = root.textContent;

      // Act
      await openPanel();

      // Assert
      expect(closed).not.toContain(LONG_EMAIL);
      expect(blocks(root.querySelector('#rf-account-panel'))).toEqual(['Você entrou como', LONG_EMAIL, 'Sair']);
      expect(signOutButton()?.classList).toContain('rf-button--danger');
      const icon = signOutButton()?.querySelector('svg');
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
      expect(icon?.getAttribute('focusable')).toBe('false');
    });

    it('com erro na saída, o aviso fica antes de "Sair" e recebe o foco (T-437)', async () => {
      // Arrange
      const { root, enter, openPanel, signOut, expectRequest, fail, settle, alert } = setUp();
      await enter();
      await openPanel();
      await signOut();

      // Act
      fail(await expectRequest(LOGOUT_URL), 500);
      await settle();

      // Assert
      expect(blocks(root.querySelector('#rf-account-panel'))).toEqual([
        'Você entrou como',
        USER_A.email,
        UNCONFIRMED,
        'Sair',
      ]);
      expect(document.activeElement).toBe(alert());
    });
  });

  describe('o painel (T-395)', () => {
    it('abre com o e-mail inteiro e o botão "Sair", e o botão aponta para ele', async () => {
      // Arrange
      const { root, enter, openPanel, expanded, trigger, signOutButton } = setUp();
      await enter();

      // Act
      await openPanel();

      // Assert
      const panel = document.getElementById(trigger().getAttribute('aria-controls') ?? '');
      expect(expanded()).toBe('true');
      expect(panel).not.toBeNull();
      expect(root.contains(panel)).toBe(true);
      expect(text(panel)).toContain(USER_A.email);
      expect(panel?.contains(signOutButton() ?? null)).toBe(true);
    });

    it('o mesmo botão fecha', async () => {
      // Arrange
      const { enter, openPanel, expanded } = setUp();
      await enter();
      await openPanel();

      // Act
      await openPanel();

      // Assert
      expect(expanded()).toBe('false');
    });

    it('Esc fecha e devolve o foco ao botão', async () => {
      // Arrange
      const { enter, openPanel, escape, expanded, trigger, signOutButton } = setUp();
      await enter();
      await openPanel();
      signOutButton()?.focus();

      // Act
      await escape();

      // Assert
      expect(expanded()).toBe('false');
      expect(document.activeElement).toBe(trigger());
    });

    it('um clique fora fecha, e um clique dentro não', async () => {
      // Arrange
      const { root, enter, openPanel, outside, expanded, settle } = setUp();
      await enter();
      await openPanel();
      (root.querySelector('p') as HTMLElement).click();
      await settle();
      const afterInside = expanded();

      // Act
      outside().click();
      await settle();

      // Assert
      expect(afterInside).toBe('true');
      expect(expanded()).toBe('false');
    });

    it('o foco que sai do painel fecha, e o que só se perde (clique no texto) não', async () => {
      // Arrange
      const { enter, openPanel, outside, expanded, signOutButton, settle } = setUp();
      await enter();
      await openPanel();
      signOutButton()?.focus();
      signOutButton()?.blur();
      await settle();
      const afterBlur = expanded();

      // Act: o Tab leva o foco a um elemento de fora.
      signOutButton()?.focus();
      outside().focus();
      await settle();

      // Assert
      expect(afterBlur).toBe('true');
      expect(expanded()).toBe('false');
    });

    it('a troca de tela fecha', async () => {
      // Arrange
      const { enter, openPanel, expanded, settle } = setUp();
      await enter();
      await openPanel();

      // Act
      await TestBed.inject(Router).navigateByUrl('/depositos');
      await settle();

      // Assert
      expect(expanded()).toBe('false');
    });

    it('a troca de conta fecha', async () => {
      // Arrange
      const { channel, enter, openPanel, answerRefresh, expanded, settle, root } = setUp();
      await enter();
      await openPanel();

      // Act
      channel.receive({ type: 'started', userId: USER_B.id, sentAt: Date.now() + 1 });
      await answerRefresh(USER_B, 'token-b');
      await settle();

      // Assert
      expect(expanded()).toBe('false');
      expect(root.textContent).not.toContain(USER_B.email);
    });

    it('com a saída em andamento não fecha, e "Sair" fica em carregamento', async () => {
      // Arrange
      const { enter, openPanel, signOut, escape, outside, expanded, settle, signOutButton, expectRequest, httpMock } =
        setUp();
      await enter();
      await openPanel();
      await signOut();
      await expectRequest(LOGOUT_URL);

      // Act
      await escape();
      outside().click();
      outside().focus();
      await TestBed.inject(Router).navigateByUrl('/depositos');
      await openPanel();
      await signOut();
      await settle();

      // Assert
      expect(expanded()).toBe('true');
      expect(signOutButton()?.getAttribute('aria-disabled')).toBe('true');
      httpMock.expectNone(LOGOUT_URL);
    });
  });

  describe('a saída (T-396)', () => {
    it('com 204 encerra a sessão, e no lugar fica "Entrar"', async () => {
      // Arrange
      const { root, session, enter, openPanel, signOut, expectRequest, settle } = setUp();
      await enter();
      await openPanel();
      await signOut();

      // Act
      (await expectRequest(LOGOUT_URL)).flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      // Assert
      expect(session.status()).toBe('signed-out');
      expect(text(root)).toBe('Entrar');
    });

    it.each([
      ['429', 429, RATE_LIMITED],
      ['500', 500, UNCONFIRMED],
      ['403', 403, UNCONFIRMED],
    ])('com %s a pessoa continua dentro, e o alerta recebe o foco', async (_name, status, message) => {
      // Arrange
      const { root, session, enter, openPanel, signOut, expectRequest, fail, settle, alert, expanded } = setUp();
      await enter();
      await openPanel();
      await signOut();

      // Act
      fail(await expectRequest(LOGOUT_URL), status);
      await settle();

      // Assert
      expect(session.status()).toBe('active');
      expect(expanded()).toBe('true');
      expect(text(alert())).toBe(message);
      expect(document.activeElement).toBe(alert());
      expect(root.textContent).not.toContain('saiu');
    });

    it('sem resposta, diz que a conta pode continuar aberta', async () => {
      // Arrange
      const { session, enter, openPanel, signOut, expectRequest, settle, alert } = setUp();
      await enter();
      await openPanel();
      await signOut();

      // Act
      (await expectRequest(LOGOUT_URL)).error(new ProgressEvent('error'), { status: 0 });
      await settle();

      // Assert
      expect(session.status()).toBe('active');
      expect(text(alert())).toBe(UNCONFIRMED);
    });

    it('com a trava ocupada por 15 s, o mesmo aviso, sem enviar nada', async () => {
      // Arrange
      const { locks, enter, openPanel, signOut, settle, alert, httpMock, signOutButton } = setUp();
      await enter();
      await openPanel();
      const release = locks.holdElsewhere();
      await signOut();

      // Act
      await vi.advanceTimersByTimeAsync(15_000);
      await settle();

      // Assert
      expect(text(alert())).toBe(UNCONFIRMED);
      expect(signOutButton()?.getAttribute('aria-disabled')).toBeNull();
      httpMock.expectNone(LOGOUT_URL);
      release();
    });

    it('fechar o painel limpa o aviso, e tentar de novo também', async () => {
      // Arrange
      const { enter, openPanel, signOut, expectRequest, fail, settle, alert, escape } = setUp();
      await enter();
      await openPanel();
      await signOut();
      fail(await expectRequest(LOGOUT_URL), 500);
      await settle();

      // Act
      await signOut();
      const duringRetry = alert();
      fail(await expectRequest(LOGOUT_URL), 500);
      await settle();
      await escape();
      await openPanel();

      // Assert
      expect(duringRetry).toBeNull();
      expect(alert()).toBeNull();
    });

    it('a sessão que volta depois de uma troca não herda o aviso nem o painel aberto', async () => {
      // Arrange
      const { channel, enter, openPanel, signOut, expectRequest, fail, settle, alert, expanded, answerRefresh } =
        setUp();
      await enter();
      await openPanel();
      await signOut();
      fail(await expectRequest(LOGOUT_URL), 500);
      await settle();

      // Act
      channel.receive({ type: 'started', userId: USER_B.id, sentAt: Date.now() + 1 });
      await answerRefresh(USER_B, 'token-b');
      await settle();

      // Assert
      expect(expanded()).toBe('false');
      expect(alert()).toBeNull();
    });
  });
});
