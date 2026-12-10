import { ApplicationRef, Component, inject } from '@angular/core';
import { DialogModule } from '@angular/cdk/dialog';
import { OverlayContainer } from '@angular/cdk/overlay';
import { TestBed } from '@angular/core/testing';
import { RfConfirm } from './rf-confirm-dialog';

@Component({
  selector: 'rf-confirm-test-host',
  imports: [],
  template: '<button type="button" (click)="open()">Abrir confirmação</button>',
})
class ConfirmTestHost {
  private readonly confirm = inject(RfConfirm);
  result: boolean | undefined;
  completed = false;

  open(): void {
    this.confirm
      .open({
        title: 'Excluir investimento?',
        message: 'O investimento sai da sua lista.',
        confirmLabel: 'Excluir investimento',
        cancelLabel: 'Cancelar',
      })
      .subscribe({
        next: (value) => (this.result = value),
        complete: () => (this.completed = true),
      });
  }
}

describe('RfConfirm', () => {
  function create(): {
    fixture: ReturnType<typeof TestBed.createComponent<ConfirmTestHost>>;
    host: ConfirmTestHost;
    root: HTMLElement;
    overlay: HTMLElement;
  } {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [DialogModule, ConfirmTestHost] });
    const fixture = TestBed.createComponent(ConfirmTestHost);
    fixture.detectChanges();
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    return { fixture, host: fixture.componentInstance, root: fixture.nativeElement as HTMLElement, overlay };
  }

  async function settle(fixture: ReturnType<typeof TestBed.createComponent<ConfirmTestHost>>): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(ApplicationRef).whenStable();
    // O CDK aplica autoFocus depois da renderização.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }

  async function open(
    root: HTMLElement,
    fixture: ReturnType<typeof TestBed.createComponent<ConfirmTestHost>>,
  ): Promise<void> {
    (root.querySelector('button') as HTMLButtonElement).click();
    await settle(fixture);
  }

  it('expõe título e mensagem no alertdialog com as relações acessíveis (T-180)', async () => {
    // Arrange
    const { fixture, root, overlay } = create();

    // Act
    await open(root, fixture);
    const dialog = overlay.querySelector('.cdk-dialog-container[role="alertdialog"]');

    // Assert
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    const titleId = dialog?.getAttribute('aria-labelledby');
    const messageId = dialog?.getAttribute('aria-describedby');
    if (!titleId || !messageId) {
      throw new Error('O alertdialog precisa apontar para o título e a mensagem.');
    }
    expect(overlay.querySelector(`#${titleId}`)?.textContent).toBe('Excluir investimento?');
    expect(overlay.querySelector(`#${messageId}`)?.textContent).toBe('O investimento sai da sua lista.');
    expect(overlay.querySelectorAll('[role="alertdialog"]')).toHaveLength(1);
  });

  it('usa ids distintos para o título e a mensagem de cada diálogo aberto (T-180)', async () => {
    // Arrange
    const { fixture, root, overlay } = create();

    // Act
    await open(root, fixture);
    await open(root, fixture);

    // Assert
    const dialogs = overlay.querySelectorAll<HTMLElement>('.cdk-dialog-container[role="alertdialog"]');
    expect(dialogs).toHaveLength(2);
    const titleIds = Array.from(dialogs, (dialog) => dialog.getAttribute('aria-labelledby'));
    const messageIds = Array.from(dialogs, (dialog) => dialog.getAttribute('aria-describedby'));
    expect(new Set(titleIds).size).toBe(2);
    expect(new Set(messageIds).size).toBe(2);
    for (const [index, dialog] of Array.from(dialogs).entries()) {
      const titleId = titleIds[index];
      const messageId = messageIds[index];
      if (!titleId || !messageId) {
        throw new Error('Cada diálogo precisa apontar para o próprio título e mensagem.');
      }
      expect(overlay.querySelector(`#${titleId}`)?.textContent).toBe('Excluir investimento?');
      expect(overlay.querySelector(`#${messageId}`)?.textContent).toBe('O investimento sai da sua lista.');
      expect(dialog.getAttribute('aria-modal')).toBe('true');
    }
  });

  it('foca Cancelar ao abrir e cria as âncoras do focus trap (T-181)', async () => {
    // Arrange
    const { fixture, root, overlay } = create();
    await open(root, fixture);

    // Act
    const cancel = overlay.querySelector<HTMLButtonElement>('[data-confirm-cancel]');

    // Assert
    expect(document.activeElement).toBe(cancel);
    expect(cancel).not.toBeNull();
    const anchors = overlay.querySelectorAll<HTMLElement>('.cdk-focus-trap-anchor');
    expect(anchors).toHaveLength(2);
    // Tab e Shift+Tab pelas âncoras são cobertos por T-183 no Playwright, pois jsdom não tem layout.
  });

  it('emite false ao cancelar por Esc ou backdrop, true ao confirmar e completa restaurando o foco (T-182)', async () => {
    // Arrange
    const escapeCase = create();
    const opener = escapeCase.root.querySelector('button') as HTMLButtonElement;
    opener.focus();
    await open(escapeCase.root, escapeCase.fixture);
    const pane = escapeCase.overlay.querySelector<HTMLElement>('.cdk-overlay-pane');

    // Act
    const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    Object.defineProperty(escapeEvent, 'keyCode', { get: () => 27 });
    pane?.dispatchEvent(escapeEvent);
    await settle(escapeCase.fixture);

    // Assert
    expect(escapeCase.host.result).toBe(false);
    expect(escapeCase.host.completed).toBe(true);
    expect(document.activeElement).toBe(opener);

    // Arrange
    const backdropCase = create();
    await open(backdropCase.root, backdropCase.fixture);
    const backdrop = backdropCase.overlay.querySelector<HTMLElement>('.cdk-overlay-backdrop');

    // Act
    backdrop?.click();
    await settle(backdropCase.fixture);

    // Assert
    expect(backdropCase.host.result).toBe(false);
    expect(backdropCase.host.completed).toBe(true);

    // Arrange
    const confirmCase = create();
    await open(confirmCase.root, confirmCase.fixture);
    const confirm = confirmCase.overlay.querySelector<HTMLButtonElement>('[data-confirm-accept]');

    // Act
    confirm?.click();
    await settle(confirmCase.fixture);

    // Assert
    expect(confirmCase.host.result).toBe(true);
    expect(confirmCase.host.completed).toBe(true);
  });
});
