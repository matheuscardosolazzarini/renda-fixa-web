import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { SectionAnchors } from './section-anchors';

const MOTION_ALLOWED_QUERY = '(prefers-reduced-motion: no-preference)';

describe('SectionAnchors', () => {
  let original: PropertyDescriptor | undefined;
  let host: HTMLElement;
  let scrollIntoView: ReturnType<typeof vi.fn>;

  // O jsdom não tem `matchMedia` nem `scrollIntoView`: cada teste diz se o movimento é permitido.
  function allowMotion(allowed: boolean): void {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: (query: string) => ({ matches: allowed && query === MOTION_ALLOWED_QUERY }),
    });
  }

  function addSection(id: string): HTMLElement {
    const section = document.createElement('section');
    section.id = id;
    section.tabIndex = -1;
    section.scrollIntoView = scrollIntoView as unknown as typeof section.scrollIntoView;
    host.append(section);
    return section;
  }

  beforeEach(() => {
    original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    scrollIntoView = vi.fn();
    host = document.createElement('div');
    document.body.append(host);
  });

  afterEach(() => {
    host.remove();
    if (original) {
      Object.defineProperty(window, 'matchMedia', original);
    } else {
      Reflect.deleteProperty(window, 'matchMedia');
    }
  });

  it('rola até a seção de forma suave e leva o foco a ela quando o movimento é permitido (T-301)', () => {
    // Arrange
    allowMotion(true);
    const section = addSection('como');
    const anchors = TestBed.inject(SectionAnchors);

    // Act
    anchors.go('como');

    // Assert
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(TestBed.inject(DOCUMENT).activeElement).toBe(section);
  });

  it('rola sem animação quando o movimento é reduzido, e o foco vai à seção do mesmo jeito (T-301)', () => {
    // Arrange
    allowMotion(false);
    const section = addSection('duvidas');
    const anchors = TestBed.inject(SectionAnchors);

    // Act
    anchors.go('duvidas');

    // Assert
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
    expect(TestBed.inject(DOCUMENT).activeElement).toBe(section);
  });

  it('numa janela sem matchMedia rola sem animação e não lança (T-301)', () => {
    // Arrange
    Reflect.deleteProperty(window, 'matchMedia');
    addSection('como');
    const anchors = TestBed.inject(SectionAnchors);

    // Act
    anchors.go('como');

    // Assert
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('não faz nada quando a seção não existe na página', () => {
    // Arrange
    allowMotion(true);
    const anchors = TestBed.inject(SectionAnchors);

    // Act
    anchors.go('nao-existe');

    // Assert
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
