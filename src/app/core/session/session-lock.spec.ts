import { TestBed } from '@angular/core/testing';
import { SESSION_LOCKS, underSessionLock } from './session-lock';
import { FakeLocks } from './testing/session-fakes';

describe('SESSION_LOCKS', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('repassa o pedido ao Web Locks do navegador', async () => {
    // Arrange
    const request = vi.fn((_name: string, _options: object, task: () => Promise<string>) => task());
    vi.stubGlobal('navigator', { locks: { request } });
    const signal = new AbortController().signal;

    // Act
    const result = await TestBed.inject(SESSION_LOCKS)?.request('rende-sessao', { mode: 'exclusive', signal }, () =>
      Promise.resolve('feito'),
    );

    // Assert
    expect(result).toBe('feito');
    expect(request).toHaveBeenCalledWith('rende-sessao', { mode: 'exclusive', signal }, expect.any(Function));
  });

  it.each([
    { name: 'o navegador não tem Web Locks', navigator: {}, secure: true },
    { name: 'o endereço não é um contexto seguro', navigator: { locks: {} }, secure: false },
  ])('é nulo quando $name', ({ navigator, secure }) => {
    // Arrange
    vi.stubGlobal('navigator', navigator);
    vi.stubGlobal('isSecureContext', secure);

    // Act
    const locks = TestBed.inject(SESSION_LOCKS);

    // Assert
    expect(locks).toBeNull();
  });

  it('a falha da tarefa que já começou não vira "nada foi enviado"', async () => {
    // Arrange
    const locked = underSessionLock(new FakeLocks(), () => Promise.reject(new Error('falhou')));

    // Act
    const result = await locked.done.catch((error: unknown) => error);

    // Assert
    expect(result).toEqual(new Error('falhou'));
    expect(locked.sent()).toBe(true);
  });
});
