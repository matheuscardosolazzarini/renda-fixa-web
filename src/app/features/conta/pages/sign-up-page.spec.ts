import { USER_A } from '../../../core/session/testing/session-fakes';
import {
  AccountScreens,
  LOGIN_URL,
  PASSWORD,
  REFRESH_URL,
  REGISTER_URL,
  setUpAccountScreens,
} from '../testing/account-harness';

const HINT = 'Pelo menos 15 caracteres. Uma frase que só você conhece funciona bem.';
const RECOVERY_LINE = 'Ainda não dá para recuperar a senha. Guarde a sua num gerenciador de senhas.';
const TOO_SHORT = 'A senha precisa ter pelo menos 15 caracteres.';
const TOO_LONG = 'A senha pode ter no máximo 128 caracteres.';
const TAKEN = 'Já existe uma conta com este e-mail. Entre com a sua senha.';
const CLOSED = 'O cadastro de novas contas está fechado no momento.';
const RATE_LIMITED = 'Muitas tentativas em pouco tempo. Sua conta não foi criada. Espere um minuto e tente de novo.';
const NO_RESPONSE =
  'Não tivemos resposta. A conta pode ter sido criada: tente entrar com este e-mail e esta senha antes de criar de novo.';
const NOT_SENT = 'Não conseguimos criar a sua conta agora. Nada foi enviado: tente de novo.';

/** Um caractere fora do plano básico: um ponto de código, duas unidades do `length`. */
const EMOJI = '\u{1F511}';

describe('tela de criar conta', () => {
  let screen: AccountScreens;
  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    screen.httpMock.verify();
    vi.useRealTimers();
  });

  async function openSignUp(url = '/criar-conta', options: { withoutLocks?: boolean } = {}): Promise<void> {
    screen = setUpAccountScreens(advance, options);
    await screen.open(url);
  }

  async function send(): Promise<void> {
    await screen.fill();
    await screen.submit();
  }

  it('mostra os dois campos, a dica da senha, a linha da recuperação e o link para entrar', async () => {
    // Arrange / Act
    await openSignUp();

    // Assert
    expect(screen.root().querySelector('h1')?.textContent.trim()).toBe('Crie sua conta');
    const described = screen.input('password').getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(described)?.textContent.trim()).toBe(HINT);
    expect(screen.text()).toContain(RECOVERY_LINE);
    expect(screen.submitButton().textContent.trim()).toBe('Criar conta');
    expect(screen.text()).toContain('Já tem conta?');
    expect(screen.links('Entrar')[0]?.getAttribute('href')).toBe('/entrar');
    expect(screen.root().querySelector('rf-notice')).toBeNull();
  });

  it('pede o e-mail e a senha vazios, com o foco no primeiro', async () => {
    // Arrange
    await openSignUp();

    // Act
    await screen.submit();

    // Assert
    expect(screen.fieldError('email')).toBe('Digite o seu e-mail.');
    expect(screen.fieldError('password')).toBe('Digite a sua senha.');
    expect(document.activeElement).toBe(screen.input('email'));
    screen.httpMock.expectNone(REGISTER_URL);
  });

  it.each([
    ['14 letras', 'a'.repeat(14)],
    ['14 emojis, 28 unidades', EMOJI.repeat(14)],
  ])('recusa senha com %s, no campo e sem enviar (T-394)', async (_, password) => {
    // Arrange
    await openSignUp();
    await screen.fill(USER_A.email, password);

    // Act
    await screen.submit();

    // Assert
    expect(screen.fieldError('password')).toBe(TOO_SHORT);
    expect(document.activeElement).toBe(screen.input('password'));
    screen.httpMock.expectNone(REGISTER_URL);
  });

  it.each([
    ['15 emojis', EMOJI.repeat(15)],
    ['128 emojis, 256 unidades', EMOJI.repeat(128)],
    ['128 letras', 'a'.repeat(128)],
  ])('aceita senha com %s (T-394)', async (_, password) => {
    // Arrange
    await openSignUp();
    await screen.fill(USER_A.email, password);

    // Act
    await screen.submit();

    // Assert
    const pending = screen.request(REGISTER_URL);
    expect(pending.request.body).toEqual({ email: USER_A.email, password });
    await screen.succeed(pending, USER_A, 201);
  });

  it('com 129 caracteres dá erro e não corta o que foi digitado (T-394)', async () => {
    // Arrange
    const password = EMOJI.repeat(129);
    await openSignUp();
    await screen.fill(USER_A.email, password);

    // Act
    await screen.submit();

    // Assert
    expect(screen.fieldError('password')).toBe(TOO_LONG);
    expect(screen.input('password').value).toBe(password);
    screen.httpMock.expectNone(REGISTER_URL);
  });

  it('põe a mensagem de um 400 no campo de `fields`, com o foco (T-385)', async () => {
    // Arrange
    await openSignUp();
    await send();

    // Act
    await screen.reply(screen.request(REGISTER_URL), 400, 'Esta senha é muito comum. Escolha outra.', ['password']);

    // Assert
    expect(screen.fieldError('password')).toBe('Esta senha é muito comum. Escolha outra.');
    expect(screen.fieldError('email')).toBeNull();
    expect(document.activeElement).toBe(screen.input('password'));
    expect(screen.alert()).toBeNull();
  });

  it('com os dois campos num 400, marca os dois e leva o foco ao primeiro (T-385)', async () => {
    // Arrange
    await openSignUp();
    await send();

    // Act
    await screen.reply(screen.request(REGISTER_URL), 400, 'Confira os campos.', ['password', 'email']);

    // Assert
    expect(screen.fieldError('email')).toBe('Confira os campos.');
    expect(screen.fieldError('password')).toBe('Confira os campos.');
    expect(document.activeElement).toBe(screen.input('email'));
  });

  it('criada a conta, a pessoa está dentro, a senha é apagada e o botão fica ocupado (T-388)', async () => {
    // Arrange
    await openSignUp();
    await send();

    // Act
    await screen.succeed(screen.request(REGISTER_URL), USER_A, 201);

    // Assert
    expect(screen.session.status()).toBe('active');
    expect(screen.input('password').value).toBe('');
    expect(screen.submitButton().getAttribute('aria-disabled')).toBe('true');
    expect(screen.alert()).toBeNull();
  });

  it('com o cadastro fechado, mostra a mensagem do login no alto e mantém o formulário (T-388)', async () => {
    // Arrange
    await openSignUp();
    await send();

    // Act
    await screen.reply(screen.request(REGISTER_URL), 403, CLOSED);

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe(CLOSED);
    expect(document.activeElement).toBe(screen.alert());
    expect(screen.input('email').value).toBe(USER_A.email);
    expect(screen.input('password').value).toBe(PASSWORD);
    expect(screen.links('Entrar com este e-mail')).toHaveLength(0);
  });

  it('com e-mail já cadastrado, mostra a mensagem no campo do e-mail e o link logo abaixo (T-389)', async () => {
    // Arrange
    await openSignUp('/criar-conta?voltar=%2Fdepositos');
    await send();

    // Act
    await screen.reply(screen.request(REGISTER_URL), 409, TAKEN, ['email']);

    // Assert
    expect(screen.fieldError('email')).toBe(TAKEN);
    expect(document.activeElement).toBe(screen.input('email'));
    expect(screen.alert()).toBeNull();
    const [link] = screen.links('Entrar com este e-mail');
    expect(link.getAttribute('href')).toBe('/entrar?voltar=%2Fdepositos');
    const emailField = screen.input('email').closest('rf-field');
    expect(emailField?.nextElementSibling).toBe(link);
  });

  it('o link "Entrar com este e-mail" leva o e-mail para a entrada, sem a senha (T-389)', async () => {
    // Arrange
    await openSignUp();
    await send();
    await screen.reply(screen.request(REGISTER_URL), 409, TAKEN, ['email']);

    // Act
    await screen.clickLink('Entrar com este e-mail');

    // Assert
    expect(screen.url()).toBe('/entrar');
    expect(screen.input('email').value).toBe(USER_A.email);
    expect(screen.input('password').value).toBe('');
  });

  it('mudar o e-mail tira o erro e o link (T-389)', async () => {
    // Arrange
    await openSignUp();
    await send();
    await screen.reply(screen.request(REGISTER_URL), 409, TAKEN, ['email']);

    // Act
    await screen.type('email', 'outra@example.com');

    // Assert
    expect(screen.fieldError('email')).toBeNull();
    expect(screen.links('Entrar com este e-mail')).toHaveLength(0);
  });

  it('com muitas tentativas, diz que a conta não foi criada (T-390)', async () => {
    // Arrange
    await openSignUp();
    await send();

    // Act
    await screen.reply(
      screen.request(REGISTER_URL),
      429,
      'Foram muitas tentativas de criar conta em pouco tempo. Espere um minuto e tente de novo.',
    );

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe(RATE_LIMITED);
    expect(document.activeElement).toBe(screen.alert());
  });

  it.each([500, 502, 503, 504])('com %i, diz que a conta pode ter sido criada, com o link (T-390)', async (status) => {
    // Arrange
    await openSignUp('/criar-conta?voltar=%2Fdepositos');
    await send();

    // Act
    await screen.reply(screen.request(REGISTER_URL), status, 'Texto do servidor.');

    // Assert
    const notice = screen.alert()?.closest('rf-notice');
    expect(screen.alert()?.textContent.trim()).toBe(NO_RESPONSE);
    expect(notice?.querySelector('a')?.textContent.trim()).toBe('Entrar');
    expect(notice?.querySelector('a')?.getAttribute('href')).toBe('/entrar?voltar=%2Fdepositos');
  });

  it('sem resposta, diz que a conta pode ter sido criada (T-390)', async () => {
    // Arrange
    await openSignUp();
    await send();

    // Act
    screen.request(REGISTER_URL).error(new ProgressEvent('error'));
    await screen.settle();

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe(NO_RESPONSE);
  });

  it('com uma resposta de sucesso sem os dados da conta, também não dá a conta por não criada (T-390)', async () => {
    // Arrange
    await openSignUp();
    await send();

    // Act
    screen.request(REGISTER_URL).flush('<html></html>', { status: 201, statusText: 'Created' });
    await screen.settle();

    // Assert
    expect(screen.alert()?.textContent.trim()).toBe(NO_RESPONSE);
  });

  it('com a trava ocupada por 15 s, diz que nada foi enviado (T-390)', async () => {
    // Arrange
    await openSignUp();
    await screen.fill();
    screen.locks.holdElsewhere();

    // Act
    await screen.submit();
    await screen.settle(15_000);

    // Assert
    screen.httpMock.expectNone(REGISTER_URL);
    expect(screen.alert()?.textContent.trim()).toBe(NOT_SENT);
    expect(screen.links('Entrar')).toHaveLength(1);
  });

  it('com algo digitado, também avisa que já entrou em outra aba (T-387)', async () => {
    // Arrange
    await openSignUp();
    await screen.type('email', 'pes');

    // Act
    screen.channel.receive({ type: 'started', userId: USER_A.id, sentAt: screen.clock.now() });
    await screen.settle();

    // Assert
    screen.httpMock.expectNone(REFRESH_URL);
    expect(screen.text()).toContain('Você já entrou em outra aba.');
  });

  it('num endereço sem contexto seguro, avisa e desliga o formulário (T-392)', async () => {
    // Arrange / Act
    await openSignUp('/criar-conta', { withoutLocks: true });
    screen.root().querySelector('form')?.requestSubmit();
    await screen.settle();

    // Assert
    expect(screen.alert()?.textContent).toContain('https://');
    expect(screen.submitButton().matches(':disabled')).toBe(true);
    screen.httpMock.expectNone(REGISTER_URL);
  });

  it('pede ao gerenciador de senhas uma senha nova, sem limite de digitação (T-393)', async () => {
    // Arrange / Act
    await openSignUp();

    // Assert
    expect(screen.root().querySelector('form')?.noValidate).toBe(true);
    expect(screen.input('email').getAttribute('type')).toBe('email');
    expect(screen.input('email').getAttribute('name')).toBe('email');
    expect(screen.input('email').getAttribute('autocomplete')).toBe('username');
    expect(screen.input('password').getAttribute('name')).toBe('password');
    expect(screen.input('password').getAttribute('autocomplete')).toBe('new-password');
    expect(screen.input('password').hasAttribute('maxlength')).toBe(false);
    screen.httpMock.expectNone(LOGIN_URL);
  });
});
