import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { PAGE_RELOAD } from '../page-reload';
import type { SavedKind } from '../whole-load';
import { SavedNotice } from './saved-notice';

const STATE = { confirmation: 'Depósito registrado.', accountId: 'conta-a' };

/** T-471. */
describe('SavedNotice', () => {
  let fixture: ComponentFixture<SavedNotice>;
  let root: HTMLElement;
  let reload: ReturnType<typeof vi.fn<() => void>>;
  let announce: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reload = vi.fn<() => void>();
    announce = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        { provide: PAGE_RELOAD, useValue: reload },
        { provide: LiveAnnouncer, useValue: { announce } },
      ],
    });
  });

  async function show(kind: SavedKind, url: string): Promise<void> {
    fixture = TestBed.createComponent(SavedNotice);
    fixture.componentRef.setInput('saved', { kind, url, state: STATE });
    root = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    await fixture.whenStable();
  }

  afterEach(() => {
    root.remove();
  });

  const link = (): HTMLAnchorElement => root.querySelector('a') as HTMLAnchorElement;

  it.each([
    [
      'deposit',
      'Depósito registrado',
      'O depósito foi registrado, mas não conseguimos abrir a próxima tela.',
      'Abrir o investimento',
    ],
    [
      'investment',
      'Investimento salvo',
      'O investimento foi salvo, mas não conseguimos abrir a próxima tela.',
      'Abrir o investimento',
    ],
    [
      'deletion',
      'Investimento excluído',
      'O investimento foi excluído, mas não conseguimos abrir a próxima tela.',
      'Abrir Meus investimentos',
    ],
  ] as const)(
    'de %s, mostra e anuncia o que foi gravado, com o foco no título',
    async (kind, title, message, label) => {
      // Act
      await show(kind, '/investimentos');

      // Assert
      expect(root.querySelector('h1')?.textContent).toBe(title);
      expect(TestBed.inject(Title).getTitle()).toBe(`${title} — Rende`);
      expect(document.activeElement).toBe(root.querySelector('h1'));
      expect(root.querySelector('.rf-notice__message')?.textContent.trim()).toBe(message);
      expect(link().textContent.trim()).toBe(label);
      expect(link().getAttribute('href')).toBe('/investimentos');
      // O que deu certo não é alerta.
      expect(root.querySelector('[role="alert"]')).toBeNull();
      expect(announce).toHaveBeenCalledWith(message, 'polite');
    },
  );

  function click(init: MouseEventInit = {}): MouseEvent {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    link().dispatchEvent(event);
    return event;
  }

  it('o clique carrega o destino por inteiro, no lugar desta entrada, com a confirmação', async () => {
    // Arrange
    await show('deposit', '/investimentos/1');

    // Act
    const event = click();

    // Assert
    expect(event.defaultPrevented).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(Location).path()).toBe('/investimentos/1');
    expect(TestBed.inject(Location).getState()).toEqual({ ...STATE, rfReloaded: true });
  });

  it.each([{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }])(
    'com %o, deixa o navegador seguir o link',
    async (init) => {
      // Arrange
      await show('deposit', '/investimentos/1');
      let followed = false;
      root.addEventListener('click', (event) => {
        followed = !event.defaultPrevented;
        // O jsdom não navega.
        event.preventDefault();
      });

      // Act
      click(init);

      // Assert
      expect(followed).toBe(true);
      expect(reload).not.toHaveBeenCalled();
    },
  );

  it('se o navegador recusa o histórico, segue o link', async () => {
    // Arrange
    await show('deposit', '/investimentos/1');
    vi.spyOn(TestBed.inject(Location), 'replaceState').mockImplementation(() => {
      throw new DOMException('recusado', 'SecurityError');
    });
    let followed = false;
    root.addEventListener('click', (event) => {
      followed = !event.defaultPrevented;
      event.preventDefault();
    });

    // Act
    click();

    // Assert
    expect(followed).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });
});
