import { inputBinding, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HiddenAmountsNote } from './hidden-amounts-note';
import { amountsHiddenAs, reservedNote, visibleNote } from './testing/hidden-amounts-checks';

describe('HiddenAmountsNote (T-468)', () => {
  async function render(initially: boolean, reserved = false) {
    const hidden = signal(initially);
    TestBed.configureTestingModule({ providers: [amountsHiddenAs(hidden)] });
    const fixture = TestBed.createComponent(HiddenAmountsNote, {
      bindings: [inputBinding('reserved', () => reserved)],
    });
    await fixture.whenStable();
    return { hidden, fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('com os valores escondidos diz como mostrar, sem se anunciar', async () => {
    // Arrange e Act
    const { root } = await render(true);

    // Assert
    expect(visibleNote(root)?.textContent.trim()).toBe(
      'Valores escondidos. Para mostrar, abra Conta e desligue Esconder valores.',
    );
    expect(root.querySelector('[role], [aria-live]')).toBeNull();
  });

  it('com os valores à mostra não põe nada na tela, e some na hora quando eles voltam', async () => {
    // Arrange
    const { root, hidden, fixture } = await render(true);

    // Act
    hidden.set(false);
    await fixture.whenStable();

    // Assert
    expect(root.childElementCount).toBe(0);
    expect(root.textContent).toBe('');
  });

  it('no esqueleto só reserva o lugar', async () => {
    // Arrange e Act
    const { root } = await render(true, true);

    // Assert
    expect(visibleNote(root)).toBeNull();
    expect(reservedNote(root)).not.toBeNull();
  });
});
