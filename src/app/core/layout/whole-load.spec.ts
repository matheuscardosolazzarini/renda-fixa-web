import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { PAGE_RELOAD } from './page-reload';
import { type CarriedState, WholeLoad } from './whole-load';

const URL = '/investimentos/1';
const CARRIED: CarriedState = { rfSaved: 'deposit', confirmation: 'Depósito registrado.', accountId: 'conta-a' };

/** T-469. */
describe('WholeLoad', () => {
  let location: Location;
  let reload: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    reload = vi.fn<() => void>();
    TestBed.configureTestingModule({
      providers: [provideLocationMocks(), { provide: PAGE_RELOAD, useValue: reload }],
    });
    location = TestBed.inject(Location);
    location.go('/depositos/novo');
  });

  it('empilha o endereço com a marca e o que vai com ele, e só então recarrega', () => {
    // Arrange
    const whole = TestBed.inject(WholeLoad);
    reload.mockImplementation(() => {
      expect(location.path()).toBe(URL);
    });

    // Act
    whole.load(URL, false, CARRIED);

    // Assert
    expect(reload).toHaveBeenCalledTimes(1);
    expect(location.getState()).toEqual({ ...CARRIED, rfReloaded: true });
    location.back();
    expect(location.path()).toBe('/depositos/novo');
  });

  it('se o navegador recusa a entrada no histórico, não recarrega o endereço errado', () => {
    // Arrange
    const whole = TestBed.inject(WholeLoad);
    vi.spyOn(location, 'go').mockImplementation(() => {
      throw new DOMException('recusado', 'SecurityError');
    });

    // Act e Assert
    expect(() => {
      whole.load(URL, false, CARRIED);
    }).toThrow();
    expect(reload).not.toHaveBeenCalled();
  });

  it('num documento comum, nada foi pedido nem trazido', () => {
    // Arrange
    location.go(URL, '', { ...CARRIED });

    // Act
    const whole = TestBed.inject(WholeLoad);

    // Assert
    expect(whole.requested).toBe(false);
    expect(whole.savedAt(URL, 'conta-a')).toBeNull();
  });

  it('no documento que o app pediu, entrega o que foi gravado só no endereço e na conta certos', () => {
    // Arrange
    location.go(URL, '', { ...CARRIED, rfReloaded: true, navigationId: 3 });

    // Act
    const whole = TestBed.inject(WholeLoad);

    // Assert
    expect(whole.requested).toBe(true);
    expect(whole.savedAt(URL, 'conta-a')).toEqual({ kind: 'deposit', url: URL, state: CARRIED });
    expect(whole.savedAt(URL, 'conta-b')).toBeNull();
    expect(whole.savedAt(URL, null)).toBeNull();
    expect(whole.savedAt('/entrar', 'conta-a')).toBeNull();
  });

  it('ignora o que não tiver a forma esperada', () => {
    // Arrange
    location.go(URL, '', { rfReloaded: true, rfSaved: 'outro', confirmation: 42, accountId: {} });
    const whole = TestBed.inject(WholeLoad);

    // Act
    whole.mark(URL);

    // Assert
    expect(location.getState()).toEqual({ rfReloaded: true });
  });

  it('repete para o mesmo endereço o que veio, e nada para outro', () => {
    // Arrange
    location.go(URL, '', { ...CARRIED, rfReloaded: true });
    const whole = TestBed.inject(WholeLoad);

    // Act
    whole.mark(URL);
    const same = location.getState();
    whole.mark('/entrar');

    // Assert
    expect(same).toEqual({ ...CARRIED, rfReloaded: true });
    expect(location.getState()).toEqual({ rfReloaded: true });
  });

  it('quando a tela abre, tira do histórico só o que foi gravado e esquece o resto', () => {
    // Arrange
    location.go(URL, '', { ...CARRIED, rfReloaded: true, navigationId: 3 });
    const whole = TestBed.inject(WholeLoad);

    // Act
    whole.opened();

    // Assert
    expect(location.path()).toBe(URL);
    expect(location.getState()).toEqual({
      confirmation: CARRIED.confirmation,
      accountId: 'conta-a',
      rfReloaded: true,
      navigationId: 3,
    });
    expect(whole.savedAt(URL, 'conta-a')).toBeNull();
  });

  it('se o navegador recusa limpar o histórico, esquece assim mesmo, sem interromper quem chamou', () => {
    // Arrange
    location.go(URL, '', { ...CARRIED, rfReloaded: true });
    const whole = TestBed.inject(WholeLoad);
    vi.spyOn(location, 'replaceState').mockImplementation(() => {
      throw new DOMException('recusado', 'SecurityError');
    });

    // Act
    whole.opened();

    // Assert
    expect(whole.savedAt(URL, 'conta-a')).toBeNull();
  });

  it('no fim da sessão, esquece', () => {
    // Arrange
    location.go(URL, '', { ...CARRIED, rfReloaded: true });
    const whole = TestBed.inject(WholeLoad);

    // Act
    whole.forget();

    // Assert
    expect(whole.savedAt(URL, 'conta-a')).toBeNull();
  });
});
