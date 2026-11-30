import { TestBed } from '@angular/core/testing';
import { RfColorsFoundation } from './colors-foundation';

describe('RfColorsFoundation', () => {
  async function render(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(RfColorsFoundation);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function names(root: HTMLElement, section: string): string[] {
    return Array.from(root.querySelectorAll(`[data-section="${section}"] .colors__name`)).map((element) =>
      element.textContent.trim(),
    );
  }

  it('lista os 16 primitivos da tabela 4.1 pelo nome do token', async () => {
    // Arrange e Act
    const root = await render();

    // Assert
    const primitives = names(root, 'primitives');
    expect(primitives).toHaveLength(16);
    expect(primitives).toContain('--palette-ink-950');
    expect(primitives).toContain('--palette-coral-800');
  });

  it('lista os papéis semânticos com o nome do token e a descrição', async () => {
    // Arrange e Act
    const root = await render();

    // Assert
    const semantic = names(root, 'semantic');
    expect(semantic).toHaveLength(22);
    expect(semantic).toContain('--color-bg');
    expect(semantic).toContain('--color-pulse-secondary');
    const cards = root.querySelectorAll('[data-section="semantic"] .colors__card');
    for (const card of Array.from(cards)) {
      expect(card.querySelector('.colors__role')?.textContent.trim()).not.toBe('');
    }
  });

  it('tem uma amostra por token, escondida do leitor de tela, com a classe do próprio token', async () => {
    // Arrange e Act
    const root = await render();

    // Assert
    const swatches = Array.from(root.querySelectorAll('.colors__swatch'));
    expect(swatches).toHaveLength(38);
    for (const swatch of swatches) {
      expect(swatch.getAttribute('aria-hidden')).toBe('true');
    }
    expect(root.querySelector('.colors__swatch--palette-ink-950')).not.toBeNull();
    expect(root.querySelector('.colors__swatch--color-pulse-secondary')).not.toBeNull();
  });

  it('não traz a tabela de contraste, que fica no check:contrast', async () => {
    // Arrange e Act
    const root = await render();

    // Assert
    expect(root.querySelector('table')).toBeNull();
  });
});
