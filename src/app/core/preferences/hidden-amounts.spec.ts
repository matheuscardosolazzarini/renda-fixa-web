import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AMOUNTS_HIDDEN } from '../../shared/format/amounts-hidden';
import { HiddenAmounts } from './hidden-amounts';
import { provideHiddenAmounts } from './provide-hidden-amounts';

const KEY = 'rende-esconder-valores';

describe('HiddenAmounts', () => {
  const view = document.defaultView as Window & typeof globalThis;

  beforeEach(() => {
    view.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    view.localStorage.clear();
  });

  /** O navegador recusa até o acesso ao armazenamento, como com os cookies bloqueados. */
  function refuseAccess(): void {
    vi.spyOn(view, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Recusado', 'SecurityError');
    });
  }

  /** O que o navegador faz nesta aba depois de outra mudar o armazenamento. */
  function changeElsewhere(change: () => void, key: string | null = KEY): void {
    change();
    view.dispatchEvent(new StorageEvent('storage', { key }));
  }

  const saveElsewhere = (): void => {
    changeElsewhere(() => {
      view.localStorage.setItem(KEY, '1');
    });
  };

  const eraseElsewhere = (): void => {
    changeElsewhere(() => {
      view.localStorage.removeItem(KEY);
    });
  };

  describe('ao nascer (T-443)', () => {
    it('sem a chave, os valores ficam à mostra', () => {
      // Arrange e Act
      const amounts = TestBed.inject(HiddenAmounts);

      // Assert
      expect(amounts.hidden()).toBe(false);
      expect(amounts.unsaved()).toBeNull();
    });

    it.each(['1', '0', 'false', 'qualquer', ''])(
      'com a chave em "%s", os valores já nascem escondidos, sem esperar nada',
      (value) => {
        // Arrange
        view.localStorage.setItem(KEY, value);

        // Act: a leitura é síncrona
        const hidden = TestBed.inject(HiddenAmounts).hidden();

        // Assert
        expect(hidden).toBe(true);
      },
    );

    it('com o acesso ao armazenamento recusado, vale como sem preferência, sem erro', () => {
      // Arrange
      refuseAccess();

      // Act
      const amounts = TestBed.inject(HiddenAmounts);

      // Assert
      expect(amounts.hidden()).toBe(false);
      expect(amounts.unsaved()).toBeNull();
    });
  });

  describe('a escolha nesta aba (T-444)', () => {
    it('ligar grava só a chave e o valor fixos', () => {
      // Arrange
      const amounts = TestBed.inject(HiddenAmounts);

      // Act
      amounts.set(true);

      // Assert
      expect(amounts.hidden()).toBe(true);
      expect(amounts.unsaved()).toBeNull();
      expect(Object.entries(view.localStorage)).toEqual([[KEY, '1']]);
    });

    it('desligar apaga a chave', () => {
      // Arrange
      view.localStorage.setItem(KEY, '1');
      const amounts = TestBed.inject(HiddenAmounts);

      // Act
      amounts.set(false);

      // Assert
      expect(amounts.hidden()).toBe(false);
      expect(amounts.unsaved()).toBeNull();
      expect(view.localStorage).toHaveLength(0);
    });

    it('sem espaço para gravar, a escolha vale na aba, e o serviço diz que não foi guardada', () => {
      // Arrange
      const amounts = TestBed.inject(HiddenAmounts);
      vi.spyOn(Object.getPrototypeOf(view.localStorage) as Storage, 'setItem').mockImplementation(() => {
        throw new DOMException('Cheio', 'QuotaExceededError');
      });

      // Act
      amounts.set(true);

      // Assert
      expect(amounts.hidden()).toBe(true);
      expect(amounts.unsaved()).toBe('refused');
    });

    it('com o acesso recusado, ligar vale na aba com o aviso, e desligar não deixa aviso', () => {
      // Arrange
      refuseAccess();
      const amounts = TestBed.inject(HiddenAmounts);

      // Act
      amounts.set(true);
      const on = [amounts.hidden(), amounts.unsaved()];
      amounts.set(false);

      // Assert: à mostra é o que a recarga daria de qualquer jeito
      expect(on).toEqual([true, 'refused']);
      expect([amounts.hidden(), amounts.unsaved()]).toEqual([false, null]);
    });

    it('se a chave não puder ser apagada, os valores aparecem aqui, e o serviço diz que a recarga os esconde', () => {
      // Arrange
      view.localStorage.setItem(KEY, '1');
      const amounts = TestBed.inject(HiddenAmounts);
      vi.spyOn(Object.getPrototypeOf(view.localStorage) as Storage, 'removeItem').mockImplementation(() => {
        throw new DOMException('Recusado', 'SecurityError');
      });

      // Act
      amounts.set(false);

      // Assert
      expect(amounts.hidden()).toBe(false);
      expect(amounts.unsaved()).toBe('refused');
    });
  });

  describe('outra aba (T-445)', () => {
    it('ligar em outra aba esconde aqui', () => {
      // Arrange
      const amounts = TestBed.inject(HiddenAmounts);

      // Act
      saveElsewhere();

      // Assert
      expect(amounts.hidden()).toBe(true);
      expect(amounts.unsaved()).toBeNull();
    });

    it('desligar em outra aba mantém escondido aqui, e o serviço diz que a escolha já não está guardada', () => {
      // Arrange
      view.localStorage.setItem(KEY, '1');
      const amounts = TestBed.inject(HiddenAmounts);

      // Act
      eraseElsewhere();

      // Assert
      expect(amounts.hidden()).toBe(true);
      expect(amounts.unsaved()).toBe('shown-elsewhere');
    });

    it('apagar tudo em outra aba também mantém escondido', () => {
      // Arrange
      view.localStorage.setItem(KEY, '1');
      const amounts = TestBed.inject(HiddenAmounts);

      // Act
      changeElsewhere(() => {
        view.localStorage.clear();
      }, null);

      // Assert
      expect(amounts.hidden()).toBe(true);
      expect(amounts.unsaved()).toBe('shown-elsewhere');
    });

    it('ligar de novo em outra aba tira o aviso', () => {
      // Arrange
      view.localStorage.setItem(KEY, '1');
      const amounts = TestBed.inject(HiddenAmounts);
      eraseElsewhere();

      // Act
      saveElsewhere();

      // Assert
      expect(amounts.hidden()).toBe(true);
      expect(amounts.unsaved()).toBeNull();
    });

    it('desligar em outra aba não muda nada na que já mostra os valores', () => {
      // Arrange
      const amounts = TestBed.inject(HiddenAmounts);

      // Act
      eraseElsewhere();

      // Assert
      expect(amounts.hidden()).toBe(false);
      expect(amounts.unsaved()).toBeNull();
    });

    it('outra chave não muda nada', () => {
      // Arrange
      const amounts = TestBed.inject(HiddenAmounts);

      // Act
      changeElsewhere(() => {
        view.localStorage.setItem(KEY, '1');
      }, 'outra-chave');

      // Assert
      expect(amounts.hidden()).toBe(false);
    });

    it('se a chave que não pôde ser apagada some em outra aba, o aviso sai: a recarga já dá o mesmo resultado', () => {
      // Arrange
      view.localStorage.setItem(KEY, '1');
      const amounts = TestBed.inject(HiddenAmounts);
      const refusal = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new DOMException('Recusado', 'SecurityError');
      });
      amounts.set(false);
      const before = amounts.unsaved();
      refusal.mockRestore();

      // Act
      eraseElsewhere();

      // Assert
      expect(before).toBe('refused');
      expect(amounts.hidden()).toBe(false);
      expect(amounts.unsaved()).toBeNull();
    });

    it('a escolha que o navegador recusou continua com o aviso dela quando outra aba apaga a chave', () => {
      // Arrange
      const amounts = TestBed.inject(HiddenAmounts);
      vi.spyOn(Object.getPrototypeOf(view.localStorage) as Storage, 'setItem').mockImplementation(() => {
        throw new DOMException('Cheio', 'QuotaExceededError');
      });
      amounts.set(true);

      // Act
      eraseElsewhere();

      // Assert
      expect(amounts.hidden()).toBe(true);
      expect(amounts.unsaved()).toBe('refused');
    });
  });

  describe('a página ou a aba que volta (T-446)', () => {
    const returns = [
      ['pageshow', () => view.dispatchEvent(new Event('pageshow'))],
      ['visibilitychange', () => document.dispatchEvent(new Event('visibilitychange'))],
    ] as const;

    it.each(returns)('no %s, a chave gravada enquanto ela estava fora esconde os valores', (_name, comeBack) => {
      // Arrange: sem o evento `storage`, que a página guardada não recebe
      const amounts = TestBed.inject(HiddenAmounts);
      view.localStorage.setItem(KEY, '1');

      // Act
      comeBack();

      // Assert
      expect(amounts.hidden()).toBe(true);
    });

    it.each(returns)('no %s, a chave apagada enquanto ela estava fora não mostra os valores', (_name, comeBack) => {
      // Arrange
      view.localStorage.setItem(KEY, '1');
      const amounts = TestBed.inject(HiddenAmounts);
      view.localStorage.removeItem(KEY);

      // Act
      comeBack();

      // Assert
      expect(amounts.hidden()).toBe(true);
      expect(amounts.unsaved()).toBe('shown-elsewhere');
    });

    it('depois de destruído, não escuta mais nada', () => {
      // Arrange
      const amounts = TestBed.inject(HiddenAmounts);
      TestBed.resetTestingModule();

      // Act
      saveElsewhere();
      for (const [, comeBack] of returns) comeBack();

      // Assert
      expect(amounts.hidden()).toBe(false);
    });
  });

  describe('provideHiddenAmounts()', () => {
    it('liga o token ao serviço', () => {
      // Arrange
      TestBed.configureTestingModule({ providers: [provideHiddenAmounts()] });

      // Act
      TestBed.inject(HiddenAmounts).set(true);

      // Assert
      expect(TestBed.inject(AMOUNTS_HIDDEN)()).toBe(true);
    });

    it('cria o serviço com o app: a aba que ainda não mostrou valor nenhum já leu a escolha (T-445)', () => {
      // Arrange: o app nasce com a escolha ligada, e outra aba a desliga antes de alguém pedir o valor
      view.localStorage.setItem(KEY, '1');
      TestBed.configureTestingModule({ providers: [provideHiddenAmounts()] });
      TestBed.inject(ApplicationRef);
      eraseElsewhere();

      // Act e Assert
      expect(TestBed.inject(HiddenAmounts).hidden()).toBe(true);
    });

    it('sem ele, nada fica escondido', () => {
      // Arrange
      view.localStorage.setItem(KEY, '1');

      // Act e Assert
      expect(TestBed.inject(AMOUNTS_HIDDEN)()).toBe(false);
    });
  });
});
