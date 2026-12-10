import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RfButton } from '../rf-button/rf-button';
import { RfNotice } from './rf-notice';

@Component({
  selector: 'rf-error-host',
  imports: [RfNotice, RfButton],
  template: `
    <rf-notice tone="error">
      Não conseguimos carregar seus investimentos. Seus dados continuam salvos.
      <button rf-button rfNoticeAction variant="secondary" type="button">Tentar de novo</button>
    </rf-notice>
  `,
})
class ErrorHost {}

@Component({
  selector: 'rf-info-host',
  imports: [RfNotice],
  template: `<rf-notice tone="info" [announce]="announce">Investimento salvo.</rf-notice>`,
})
class InfoHost {
  announce = false;
}

@Component({
  selector: 'rf-silent-host',
  imports: [RfNotice],
  template: `<rf-notice tone="info">O IOF não incide depois de 30 dias.</rf-notice>`,
})
class SilentHost {}

@Component({
  selector: 'rf-focusable-notice-host',
  imports: [RfNotice],
  template: `<rf-notice focusable tone="error">Falha ao salvar.</rf-notice>`,
})
class FocusableHost {}

describe('RfNotice', () => {
  let announce: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    announce = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: LiveAnnouncer, useValue: { announce } }] });
  });

  it('no erro, o role="alert" fica só no invólucro da mensagem, e a ação projetada fica fora dele (T-39)', async () => {
    // Arrange
    const fixture = TestBed.createComponent(ErrorHost);

    // Act
    await fixture.whenStable();

    // Assert
    const root = fixture.nativeElement as HTMLElement;
    const alerts = root.querySelectorAll('[role="alert"]');
    const action = root.querySelector('button');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].textContent).toContain('Não conseguimos carregar seus investimentos');
    expect(alerts[0].textContent).not.toContain('Tentar de novo');
    expect(action?.closest('[role="alert"]')).toBeNull();
    expect(root.querySelector('rf-notice')?.hasAttribute('role')).toBe(false);
  });

  it('com announce, anuncia o texto da informação uma vez em polite, mesmo depois de outro ciclo de detecção (T-40)', async () => {
    // Arrange
    const fixture = TestBed.createComponent(InfoHost);
    fixture.componentInstance.announce = true;

    // Act
    await fixture.whenStable();
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Investimento salvo.', 'polite');
  });

  it('sem announce, não chama o LiveAnnouncer e não tem role (T-41)', async () => {
    // Arrange
    const fixture = TestBed.createComponent(SilentHost);

    // Act
    await fixture.whenStable();

    // Assert
    const root = fixture.nativeElement as HTMLElement;
    expect(announce).not.toHaveBeenCalled();
    expect(root.querySelector('[role]')).toBeNull();
    expect(root.querySelector('rf-notice')?.textContent).toContain('O IOF não incide depois de 30 dias.');
  });

  it('mostra a ação projetada como elemento focável (T-42)', async () => {
    // Arrange
    const fixture = TestBed.createComponent(ErrorHost);
    await fixture.whenStable();
    const action = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button');

    // Act
    action?.focus();

    // Assert
    expect(action?.textContent.trim()).toBe('Tentar de novo');
    expect(document.activeElement).toBe(action);
  });

  it('usa ícones de formas diferentes no erro e na informação, os dois escondidos do leitor', async () => {
    // Arrange
    const error = TestBed.createComponent(ErrorHost);
    const info = TestBed.createComponent(SilentHost);

    // Act
    await Promise.all([error.whenStable(), info.whenStable()]);

    // Assert
    const errorIcon = (error.nativeElement as HTMLElement).querySelector('svg');
    const infoIcon = (info.nativeElement as HTMLElement).querySelector('svg');
    expect(errorIcon?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(infoIcon?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(errorIcon?.innerHTML).not.toBe(infoIcon?.innerHTML);
  });
  it('focusable permite focar o invólucro da mensagem (T-184)', async () => {
    // Arrange
    const fixture = TestBed.createComponent(FocusableHost);
    await fixture.whenStable();
    const notice = fixture.debugElement.children[0].componentInstance as RfNotice;
    const message = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');

    // Act
    notice.focus();

    // Assert
    expect(message?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(message);
  });

  it('sem focusable, focus() não altera o foco nem adiciona tabindex', async () => {
    // Arrange
    const fixture = TestBed.createComponent(SilentHost);
    await fixture.whenStable();
    const notice = fixture.debugElement.children[0].componentInstance as RfNotice;
    const message = (fixture.nativeElement as HTMLElement).querySelector('.rf-notice__message');
    const previousFocus = document.activeElement;

    // Act
    notice.focus();

    // Assert
    expect(message?.hasAttribute('tabindex')).toBe(false);
    expect(document.activeElement).toBe(previousFocus);
  });
});
