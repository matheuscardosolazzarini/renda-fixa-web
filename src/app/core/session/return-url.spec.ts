import { safeReturnUrl } from './return-url';

const ORIGIN = 'https://rende.test';
const TOO_LONG = `/inicio?x=${'a'.repeat(2000)}`;
/** Exatamente 2000 caracteres. */
const AT_LIMIT = `/inicio?x=${'a'.repeat(1990)}`;

describe('endereço de volta (T-374)', () => {
  it.each([
    ['/inicio', '/inicio'],
    ['/inicio?data=2026-11-30', '/inicio?data=2026-11-30'],
    [
      '/investimentos/24e7dc84-5fd4-4f14-91de-7a2e4156cade/editar',
      '/investimentos/24e7dc84-5fd4-4f14-91de-7a2e4156cade/editar',
    ],
    ['/depositos/novo?investimento=abc', '/depositos/novo?investimento=abc'],
    ['/cdi-e-inflacao?periodo=12', '/cdi-e-inflacao?periodo=12'],
    ['/sobre-o-projeto', '/sobre-o-projeto'],
    // Só o caminho e a consulta seguem.
    ['/inicio#beneficios', '/inicio'],
    // Segue o caminho já normalizado, e não o texto como veio.
    ['/inicio/../depositos', '/depositos'],
    ['/inicio/%2e%2e/investimentos', '/investimentos'],
    [AT_LIMIT, AT_LIMIT],
  ])('aceita %s', (value, expected) => {
    expect(safeReturnUrl(value, ORIGIN)).toBe(expected);
  });

  it.each([
    ['//x'],
    ['//evil.example/inicio'],
    ['/\\x'],
    ['/inicio\\..\\entrar'],
    ['https://evil.example/inicio'],
    ['https://rende.test/inicio'],
    ['javascript:alert(1)'],
    ['inicio'],
    [''],
    ['/'],
    ['/%2f/x'],
    ['/\t/evil.example'],
    ['/inicio\t'],
    ['/inicio\n'],
    ['/inicio\u0000'],
    ['/inicio\u007f'],
    ['@evil.example'],
    ['/@evil.example'],
    ['/inicio@evil.example'],
    ['/api/auth/logout'],
    ['/api'],
    ['/entrar'],
    ['/entrar?voltar=/inicio'],
    ['/criar-conta'],
    ['/inicio/../entrar'],
    ['/inicio/%2e%2e/entrar'],
    ['/inicio/%2E%2E/criar-conta'],
    ['/inicio;x=1'],
    ['/inicio(popup:entrar)'],
    ['/rota-que-nao-existe'],
    [TOO_LONG],
  ])('recusa %j', (value) => {
    expect(safeReturnUrl(value, ORIGIN)).toBeNull();
  });

  it.each([undefined, null, 7, ['/inicio'], {}])('recusa o que não é texto (%j)', (value) => {
    expect(safeReturnUrl(value, ORIGIN)).toBeNull();
  });
});
