import { USER_A } from '../../../core/session/testing/session-fakes';
import { AccountScreens, LOGIN_URL, PASSWORD, REFRESH_URL, setUpAccountScreens } from '../testing/account-harness';

const WRONG_PASSWORD_MESSAGE =
  'E-mail ou senha incorretos. Depois de várias tentativas seguidas, a entrada fica bloqueada por alguns minutos.';
const UNAVAILABLE_MESSAGE = 'Não conseguimos entrar agora. Espere um pouco e tente de novo.';
const SLOW_MESSAGE = 'Está demorando mais que o normal. Continue nesta tela.';
const ELSEWHERE_MESSAGE = 'Você já entrou em outra aba.';
const INSECURE_MESSAGE =
  'Por segurança, só dá para entrar abrindo o Rende por localhost ou por um endereço que comece com https://.';

describe('tela de entrar', () => {
  let screen: AccountScreens;
  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    screen.httpMock.verify();
    vi.useRealTimers();
  });

  async function openSignIn(url = '/entrar', options: { withoutLocks?: boolean } = {}): Promise<void> {
    screen = setUpAccountScreens(advance, options);
    await screen.open(url);
  }

  /** Deixa a aba dentro da conta antes de abrir a tela, como numa sessão que já existiu. */
  async function openAfterSession(reason: 'lost' | 'signed-out'): Promise<void> {
    screen = setUpAccountScreens(advance);
    await screen.open('/inicio', { resume: false });
    void screen.session.resume();
    await screen.settle();
    await screen.succeed(screen.request(REFRESH_URL));
    screen.channel.receive({ type: 'ended', userId: USER_A.id, sentAt: screen.clock.now() + 1, reason });
    await screen.settle();
    await screen.go('/entrar');
  }

  it('abre com os campos em branco, sem erro, sem aviso e sem levar o foco a um campo (T-383)', async () => {
    // Arrange / Act
    await openSignIn();

    // Assert
    expect(screen.root().querySelector('h1')?.textContent.trim()).toBe('Entre na sua conta');
    expect(screen.input('email').value).toBe('');
    expect(screen.input('password').value).toBe('');
    expect(screen.fieldError('email')).toBeNull();
    expect(screen.fieldError('password')).toBeNull();
    expect(screen.root().querySelector('rf-notice')).toBeNull();
    expect(document.activeElement?.tagName).not.toBe('INPUT');
    expect(screen.text()).toContain('Ainda não dá para recuperar a senha.');
    expect(screen.text()).toContain('Ainda não tem conta?');
    expect(screen.links('Criar conta')[0]?.getAttribute('href')).toBe('/criar-conta');
  });

  it('com os dois campos vazios, mostra um erro em cada um, leva o foco ao primeiro e não envia (T-383)', async () => {
    // Arrange
    await openSignIn();

    // Act
    await screen.submit();

    // Assert
    expect(screen.fieldError('email')).toBe('Digite o seu e-mail.');
    expect(screen.fieldError('password')).toBe('Digite a sua senha.');
    expect(document.activeElement).toBe(screen.input('email'));
    screen.httpMock.expectNone(LOGIN_URL);
  });

  it('só com a senha vazia, o foco vai à senha, e uma senha curta é enviada como está (T-383)', async () => {
    // Arrange
    await openSignIn();
    await screen.type('email', USER_A.email);

    // Act
    await screen.submit();
    const focused = document.activeElement;
    await screen.type('password', 'curta');
    await screen.submit();

    // Assert
    expect(focused).toBe(screen.input('password'));
    const pending = screen.request(LOGIN_URL);
    expect(pending.request.body).toEqual({ email: USER_A.email, password: 'curta' });
    await screen.succeed(pending);
  });

  it('envia uma vez só, com o botão em carregamento e os campos editáveis (T-383)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();

    // Act
    await screen.submit();
    await screen.submit();
    screen.root().querySelector('form')?.requestSubmit();
    await screen.settle();

    // Assert
    const pending = screen.request(LOGIN_URL);
    expect(screen.submitButton().getAttribute('aria-disabled')).toBe('true');
    expect(screen.input('email').disabled).toBe(false);
    expect(screen.input('email').readOnly).toBe(false);
    expect(screen.input('password').disabled).toBe(false);
    await screen.succeed(pending);
  });

  it('avisa que está demorando só depois de 15 s, abaixo do botão, e tira o aviso na resposta (T-383)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();
    const pending = screen.request(LOGIN_URL);
    const status = screen.root().querySelector('[role="status"]');

    // Act
    await screen.settle(14_900);
    const before = status?.textContent.trim();
    await screen.settle(200);
    const after = status?.textContent.trim();
    await screen.reply(pending, 401, WRONG_PASSWORD_MESSAGE);

    // Assert
    expect(before).toBe('');
    expect(after).toBe(SLOW_MESSAGE);
    expect(screen.submitButton().compareDocumentPosition(status as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(status?.textContent.trim()).toBe('');
    expect(screen.submitButton().getAttribute('aria-disabled')).toBeNull();
  });

  it('depois de entrar, apaga a senha do formulário, mantém o botão ocupado e não envia de novo', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();

    // Act
    await screen.succeed(screen.request(LOGIN_URL));
    await screen.submit();

    // Assert
    expect(screen.session.status()).toBe('active');
    expect(screen.input('password').value).toBe('');
    expect(screen.fieldError('password')).toBeNull();
    expect(screen.submitButton().getAttribute('aria-disabled')).toBe('true');
    screen.httpMock.expectNone(LOGIN_URL);
  });

  it('com e-mail ou senha errados, mostra a mensagem do login no alto, com o foco, sem marcar nem apagar nada (T-384)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();

    // Act
    await screen.reply(screen.request(LOGIN_URL), 401, WRONG_PASSWORD_MESSAGE);

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe(WRONG_PASSWORD_MESSAGE);
    expect(document.activeElement).toBe(screen.alert());
    expect(screen.input('email').getAttribute('aria-invalid')).toBeNull();
    expect(screen.input('password').getAttribute('aria-invalid')).toBeNull();
    expect(screen.input('email').value).toBe(USER_A.email);
    expect(screen.input('password').value).toBe(PASSWORD);
    const beforeFields = screen.alert()?.compareDocumentPosition(screen.input('email'));
    expect(beforeFields).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('uma nova tentativa tira o aviso da anterior e o repete com o foco se falhar de novo (T-384)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();
    await screen.reply(screen.request(LOGIN_URL), 401, WRONG_PASSWORD_MESSAGE);

    // Act
    await screen.submit();
    const whileSending = screen.alert();
    await screen.reply(screen.request(LOGIN_URL), 401, WRONG_PASSWORD_MESSAGE);

    // Assert
    expect(whileSending).toBeNull();
    expect(document.activeElement).toBe(screen.alert());
  });

  it('põe a mensagem de um 400 em cada campo de `fields`, com o foco no primeiro (T-385)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();

    // Act
    await screen.reply(screen.request(LOGIN_URL), 400, 'Confira os campos.', ['password', 'email']);

    // Assert
    expect(screen.fieldError('email')).toBe('Confira os campos.');
    expect(screen.fieldError('password')).toBe('Confira os campos.');
    expect(document.activeElement).toBe(screen.input('email'));
    expect(screen.alert()).toBeNull();
  });

  it('num 400 de um campo só marca esse campo, e digitar nele tira o erro (T-385)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();
    await screen.reply(
      screen.request(LOGIN_URL),
      400,
      'Confira o e-mail: ele precisa ser parecido com nome@exemplo.com.',
      ['email'],
    );
    const marked = [screen.fieldError('email'), screen.fieldError('password')];

    // Act
    await screen.type('email', 'outra@example.com');

    // Assert
    expect(marked).toEqual(['Confira o e-mail: ele precisa ser parecido com nome@exemplo.com.', null]);
    expect(screen.fieldError('email')).toBeNull();
  });

  it('um 400 sem campo da tela vai para o aviso do alto (T-385)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();

    // Act
    await screen.reply(screen.request(LOGIN_URL), 400, 'Não conseguimos ler os dados enviados.');

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe('Não conseguimos ler os dados enviados.');
    expect(screen.fieldError('email')).toBeNull();
  });

  it('com muitas tentativas, mostra a mensagem do login no alto (T-386)', async () => {
    // Arrange
    const message = 'Foram muitas tentativas de entrar em pouco tempo. Espere um minuto e tente de novo.';
    await openSignIn();
    await screen.fill();
    await screen.submit();

    // Act
    await screen.reply(screen.request(LOGIN_URL), 429, message);

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe(message);
    expect(document.activeElement).toBe(screen.alert());
  });

  it.each([403, 500, 502, 503])(
    'com %i, diz que não deu para entrar agora, sem o texto do servidor (T-386)',
    async (status) => {
      // Arrange
      await openSignIn();
      await screen.fill();
      await screen.submit();

      // Act
      await screen.reply(screen.request(LOGIN_URL), status, 'Texto do servidor.');

      // Assert
      expect(screen.alert()?.textContent.trim()).toBe(UNAVAILABLE_MESSAGE);
      expect(screen.input('password').value).toBe(PASSWORD);
    },
  );

  it('sem resposta, diz que não deu para entrar agora e envia um pedido só (T-386)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();

    // Act
    screen.request(LOGIN_URL).error(new ProgressEvent('error'));
    await screen.settle(20_000);

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe(UNAVAILABLE_MESSAGE);
    screen.httpMock.expectNone(LOGIN_URL);
  });

  it('com a trava ocupada por 15 s, nada é enviado e o texto é o de sem resposta (T-386)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    screen.locks.holdElsewhere();

    // Act
    await screen.submit();
    await screen.settle(15_000);

    // Assert
    screen.httpMock.expectNone(LOGIN_URL);
    expect(screen.alert()?.textContent.trim()).toBe(UNAVAILABLE_MESSAGE);
    expect(screen.root().querySelector('[role="status"]')?.textContent.trim()).toBe('');
    expect(screen.submitButton().getAttribute('aria-disabled')).toBeNull();
  });

  it('com os campos em branco, o aviso de outra aba faz a tela seguir sozinha (T-387)', async () => {
    // Arrange
    await openSignIn();

    // Act
    screen.channel.receive({ type: 'started', userId: USER_A.id, sentAt: screen.clock.now() });
    await screen.settle();
    await screen.succeed(screen.request(REFRESH_URL));

    // Assert
    expect(screen.session.status()).toBe('active');
    expect(screen.text()).not.toContain(ELSEWHERE_MESSAGE);
  });

  it('com algo digitado, avisa que já entrou em outra aba e só segue em "Continuar" (T-387)', async () => {
    // Arrange
    await openSignIn();
    await screen.type('email', 'pes');

    // Act
    screen.channel.receive({ type: 'started', userId: USER_A.id, sentAt: screen.clock.now() });
    await screen.settle();
    screen.httpMock.expectNone(REFRESH_URL);
    const warned = screen.text();
    screen.button('Continuar').click();
    await screen.settle();
    await screen.succeed(screen.request(REFRESH_URL));

    // Assert
    expect(warned).toContain(ELSEWHERE_MESSAGE);
    expect(screen.input('email').value).toBe('pes');
    expect(screen.session.status()).toBe('active');
    expect(screen.text()).not.toContain(ELSEWHERE_MESSAGE);
  });

  it('se "Continuar" não der certo por falha passageira, a tela diz e o aviso continua (T-387)', async () => {
    // Arrange
    await openSignIn();
    await screen.type('password', 'x');
    screen.channel.receive({ type: 'started', userId: USER_A.id, sentAt: screen.clock.now() });
    await screen.settle();

    // Act
    screen.button('Continuar').click();
    await screen.settle();
    await screen.reply(screen.request(REFRESH_URL), 500, 'Falhou.');

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe(UNAVAILABLE_MESSAGE);
    expect(screen.text()).toContain(ELSEWHERE_MESSAGE);
  });

  it('se a sessão da outra aba já acabou, "Continuar" tira o aviso e leva o foco ao e-mail (T-387)', async () => {
    // Arrange
    await openSignIn();
    await screen.type('password', 'x');
    screen.channel.receive({ type: 'started', userId: USER_A.id, sentAt: screen.clock.now() });
    await screen.settle();

    // Act
    screen.button('Continuar').focus();
    screen.button('Continuar').click();
    await screen.settle();
    await screen.reply(screen.request(REFRESH_URL), 401, 'Sua sessão terminou. Entre de novo.');

    // Assert
    expect(screen.text()).not.toContain(ELSEWHERE_MESSAGE);
    expect(document.activeElement).toBe(screen.input('email'));
  });

  it.each(['signed-out', 'lost'] as const)(
    'quando a outra aba sai ou perde a sessão (%s), o aviso some e o digitado fica (QA-W8-01)',
    async (reason) => {
      // Arrange
      await openSignIn();
      await screen.fill('pes', 'uma senha pela metade');
      screen.channel.receive({ type: 'started', userId: USER_A.id, sentAt: screen.clock.now() });
      await screen.settle();
      const warned = screen.text();

      // Act
      screen.channel.receive({ type: 'ended', userId: USER_A.id, sentAt: screen.clock.now(), reason });
      await screen.settle();

      // Assert
      expect(warned).toContain(ELSEWHERE_MESSAGE);
      expect(screen.text()).not.toContain(ELSEWHERE_MESSAGE);
      expect(screen.text()).not.toContain('Continuar');
      expect(screen.input('email').value).toBe('pes');
      expect(screen.input('password').value).toBe('uma senha pela metade');
    },
  );

  it.each([
    ['em "Continuar", vai ao e-mail', 'botão'],
    ['na senha, fica onde está', 'senha'],
  ])('quando a outra aba sai, o foco %s (QA-W8-01)', async (_case, where) => {
    // Arrange
    await openSignIn();
    await screen.type('password', 'x');
    screen.channel.receive({ type: 'started', userId: USER_A.id, sentAt: screen.clock.now() });
    await screen.settle();
    (where === 'botão' ? screen.button('Continuar') : screen.input('password')).focus();

    // Act
    screen.channel.receive({
      type: 'ended',
      userId: USER_A.id,
      sentAt: screen.clock.now(),
      reason: 'signed-out',
    });
    await screen.settle();

    // Assert
    expect(document.activeElement).toBe(screen.input(where === 'botão' ? 'email' : 'password'));
  });

  it('num endereço sem contexto seguro, avisa por quê e desliga o formulário (T-392)', async () => {
    // Arrange / Act
    await openSignIn('/entrar', { withoutLocks: true });
    screen.root().querySelector('form')?.requestSubmit();
    await screen.settle();

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe(INSECURE_MESSAGE);
    expect(screen.input('email').matches(':disabled')).toBe(true);
    expect(screen.input('password').matches(':disabled')).toBe(true);
    expect(screen.submitButton().matches(':disabled')).toBe(true);
    expect(screen.button('Mostrar').matches(':disabled')).toBe(true);
    screen.httpMock.expectNone(LOGIN_URL);
  });

  it('tem o formulário que o gerenciador de senhas reconhece, sem limite nem bloqueio de colar (T-393)', async () => {
    // Arrange
    await openSignIn();
    const form = screen.root().querySelector('form');

    // Act
    const pasted = (['email', 'password'] as const).map((name) => {
      const event = new Event('paste', { bubbles: true, cancelable: true });
      screen.input(name).dispatchEvent(event);
      return event.defaultPrevented;
    });

    // Assert
    expect(form?.noValidate).toBe(true);
    expect(screen.input('email').getAttribute('type')).toBe('email');
    expect(screen.input('email').getAttribute('name')).toBe('email');
    expect(screen.input('email').getAttribute('autocomplete')).toBe('username');
    expect(screen.input('password').getAttribute('type')).toBe('password');
    expect(screen.input('password').getAttribute('name')).toBe('password');
    expect(screen.input('password').getAttribute('autocomplete')).toBe('current-password');
    expect(screen.input('email').hasAttribute('maxlength')).toBe(false);
    expect(screen.input('password').hasAttribute('maxlength')).toBe(false);
    expect(screen.input('password').getAttribute('spellcheck')).toBe('false');
    expect(pasted).toEqual([false, false]);
  });

  it('envia o que o gerenciador de senhas escreveu nos campos sem avisar (T-393)', async () => {
    // Arrange
    await openSignIn();
    screen.input('email').value = USER_A.email;
    screen.input('password').value = PASSWORD;

    // Act
    await screen.submit();

    // Assert
    const pending = screen.request(LOGIN_URL);
    expect(pending.request.body).toEqual({ email: USER_A.email, password: PASSWORD });
    await screen.succeed(pending);
  });

  it('"Mostrar senha" troca o tipo sem perder o foco nem o conteúdo, e o envio esconde de novo (T-393)', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    const toggle = screen.button('Mostrar');
    screen.input('password').focus();

    // Act: com o ponteiro, o foco não sai do campo.
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    toggle.dispatchEvent(down);
    toggle.click();
    await screen.settle();

    // Assert
    expect(toggle.getAttribute('type')).toBe('button');
    expect(down.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(screen.input('password'));
    expect(screen.input('password').getAttribute('type')).toBe('text');
    expect(screen.input('password').value).toBe(PASSWORD);
    expect(toggle.textContent.trim()).toBe('Ocultar');
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar senha');

    // Act: pelo teclado, o foco fica no botão.
    toggle.focus();
    toggle.click();
    await screen.settle();

    // Assert
    expect(document.activeElement).toBe(toggle);
    expect(screen.input('password').getAttribute('type')).toBe('password');
    expect(toggle.textContent.trim()).toBe('Mostrar');
    expect(toggle.getAttribute('aria-label')).toBe('Mostrar senha');

    // Act: mostrada, e a pessoa envia.
    toggle.click();
    await screen.settle();
    await screen.submit();

    // Assert
    expect(screen.input('password').getAttribute('type')).toBe('password');
    await screen.succeed(screen.request(LOGIN_URL));
  });

  /** O que o navegador faz ao guardar a página no cache do "Voltar" (ou ao descartá-la, com `persisted` falso). */
  function leavePage(persisted = true): void {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted }));
  }

  it('guardada no cache do "Voltar", a página perde a senha já no pagehide, escondida de novo, e o e-mail fica', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    screen.button('Mostrar').click();
    await screen.settle();

    // Act
    leavePage();
    const atOnce = { value: screen.input('password').value, type: screen.input('password').type };
    await screen.settle();

    // Assert: antes de qualquer renderização, que o navegador pode não dar tempo de acontecer
    expect(atOnce).toEqual({ value: '', type: 'password' });
    expect(screen.input('password').value).toBe('');
    expect(screen.input('password').type).toBe('password');
    expect(screen.button('Mostrar').getAttribute('aria-label')).toBe('Mostrar senha');
    expect(screen.input('email').value).toBe(USER_A.email);
  });

  it('depois de uma tentativa recusada, o campo apagado pela página guardada não aparece com erro', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();
    await screen.reply(screen.request(LOGIN_URL), 401, WRONG_PASSWORD_MESSAGE);

    // Act
    leavePage();
    await screen.settle();

    // Assert
    expect(screen.input('password').value).toBe('');
    expect(screen.fieldError('password')).toBeNull();
  });

  it('com o envio em curso, a senha enviada não muda, e a recusa que chega depois ainda marca o campo', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();
    await screen.submit();
    const pending = screen.request(LOGIN_URL);

    // Act
    leavePage();
    await screen.settle();
    const sent: unknown = pending.request.body;
    await screen.reply(pending, 400, 'Senha recusada.', ['password']);

    // Assert
    expect(sent).toEqual({ email: USER_A.email, password: PASSWORD });
    expect(screen.input('password').value).toBe('');
    expect(screen.fieldError('password')).toBe('Senha recusada.');
  });

  it('uma página que o navegador vai descartar não é mexida', async () => {
    // Arrange
    await openSignIn();
    await screen.fill();

    // Act
    leavePage(false);
    await screen.settle();

    // Assert
    expect(screen.input('password').value).toBe(PASSWORD);
  });

  it('nunca põe a senha no endereço, no histórico nem no armazenamento do navegador', async () => {
    // Arrange
    await openSignIn('/entrar?voltar=%2Fdepositos');
    await screen.fill();

    // Act
    await screen.submit();
    await screen.reply(screen.request(LOGIN_URL), 401, WRONG_PASSWORD_MESSAGE);
    await screen.clickLink('Criar conta');

    // Assert
    expect(screen.url()).toBe('/criar-conta?voltar=%2Fdepositos');
    expect(JSON.stringify(history.state ?? {})).not.toContain(PASSWORD);
    expect(localStorage.length + sessionStorage.length).toBe(0);
    expect(screen.input('password').value).toBe('');
  });

  it('leva o e-mail digitado e o endereço de volta para criar conta e de volta, nunca a senha', async () => {
    // Arrange
    await openSignIn('/entrar?voltar=%2Fdepositos%2Fnovo');
    await screen.fill();

    // Act
    await screen.clickLink('Criar conta');
    const signUp = { email: screen.input('email').value, password: screen.input('password').value };
    await screen.clickLink('Entrar');

    // Assert
    expect(signUp).toEqual({ email: USER_A.email, password: '' });
    expect(screen.url()).toBe('/entrar?voltar=%2Fdepositos%2Fnovo');
    expect(screen.input('email').value).toBe(USER_A.email);
    expect(screen.input('password').value).toBe('');
  });

  it('não guarda o e-mail quando a pessoa vai para uma tela que não é de conta', async () => {
    // Arrange
    await openSignIn();
    await screen.type('email', USER_A.email);

    // Act
    await screen.go('/sobre-o-projeto');
    await screen.go('/entrar');

    // Assert
    expect(screen.input('email').value).toBe('');
  });

  it.each([
    ['lost', 'Sua sessão terminou. Entre de novo para continuar.'],
    ['signed-out', 'Você saiu da sua conta.'],
  ] as const)('numa aba que esteve dentro, com o motivo %s, avisa e anuncia "%s"', async (reason, message) => {
    // Arrange / Act
    await openAfterSession(reason);
    await screen.settle(150);

    // Assert
    const notice = screen.root().querySelector('rf-notice');
    expect(notice?.textContent.trim()).toBe(message);
    expect(notice?.classList.contains('rf-notice--info')).toBe(true);
    expect(document.querySelector('.cdk-live-announcer-element')?.textContent).toBe(message);
  });

  it('não diz que a sessão terminou numa aba que nunca esteve dentro, nem pelo que sobrou no histórico', async () => {
    // Arrange
    history.replaceState({ sessionEnd: 'lost' }, '');
    screen = setUpAccountScreens(advance);
    await screen.open('/inicio');

    // Act
    await screen.go('/entrar');

    // Assert
    expect(screen.root().querySelector('rf-notice')).toBeNull();
    history.replaceState(null, '');
  });

  it('o aviso some depois que a pessoa entra de novo', async () => {
    // Arrange
    await openAfterSession('lost');
    await screen.fill();
    await screen.submit();

    // Act
    await screen.succeed(screen.request(LOGIN_URL));

    // Assert
    expect(screen.text()).not.toContain('Sua sessão terminou');
  });
});
