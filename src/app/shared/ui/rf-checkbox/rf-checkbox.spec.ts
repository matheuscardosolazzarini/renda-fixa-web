import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { RfCheckbox } from './rf-checkbox';

@Component({
  selector: 'rf-switch-host',
  imports: [RfCheckbox],
  template: `<rf-checkbox variant="switch" label="Esconder valores" [describedBy]="note()" [(checked)]="checked" />
    <p id="nota">Vale só nesta aba.</p>`,
})
class SwitchHost {
  readonly checked = signal(false);
  readonly note = signal<string | null>(null);
}

@Component({
  selector: 'rf-checkbox-host',
  imports: [RfCheckbox],
  template: `<rf-checkbox label="Registrar primeiro deposito" [(checked)]="checked" />`,
})
class CheckboxHost {
  readonly checked = signal(false);
}

@Component({
  selector: 'rf-checkbox-form-host',
  imports: [FormField, RfCheckbox],
  template: `<rf-checkbox label="Registrar primeiro deposito" [formField]="depositForm.firstDeposit" />`,
})
class CheckboxFormHost {
  readonly model = signal({ firstDeposit: false });
  readonly depositForm = form(this.model);
}

describe('RfCheckbox', () => {
  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  it('marca e desmarca pelo rótulo clicável (T-251)', async () => {
    // Arrange
    const fixture = TestBed.createComponent(CheckboxHost);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const label = root.querySelector('label');
    const checkbox = root.querySelector<HTMLInputElement>('input[type="checkbox"]');

    // Act
    label?.click();
    await settle();
    label?.click();
    await settle();

    // Assert
    expect(checkbox?.checked).toBe(false);
    expect(fixture.componentInstance.checked()).toBe(false);
  });

  it('mantém o controle nativo ativavel pelo teclado e ligado ao model (T-251)', async () => {
    // Arrange
    const fixture = TestBed.createComponent(CheckboxHost);
    await fixture.whenStable();
    const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type="checkbox"]');

    // Act
    checkbox?.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    checkbox?.click();
    await settle();

    // Assert
    expect(checkbox?.type).toBe('checkbox');
    expect(checkbox?.checked).toBe(true);
    expect(fixture.componentInstance.checked()).toBe(true);
  });

  describe('interruptor (T-451)', () => {
    async function mountSwitch() {
      const fixture = TestBed.createComponent(SwitchHost);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      return { host: fixture.componentInstance, root, input: root.querySelector('input') as HTMLInputElement };
    }

    it('é a mesma caixa nativa, com o papel de interruptor e o rótulo ligado a ela (T-451)', async () => {
      // Arrange e Act
      const { host, root, input } = await mountSwitch();
      root.querySelector('label')?.click();
      await settle();

      // Assert
      expect(input.type).toBe('checkbox');
      expect(input.getAttribute('role')).toBe('switch');
      expect(input.labels?.[0].textContent.trim()).toBe('Esconder valores');
      expect(input.checked).toBe(true);
      expect(host.checked()).toBe(true);
    });

    it('a descrição é ligada só quando existe (T-451)', async () => {
      // Arrange
      const { host, input } = await mountSwitch();
      const before = input.hasAttribute('aria-describedby');

      // Act
      host.note.set('nota');
      await settle();

      // Assert
      expect(before).toBe(false);
      expect(input.getAttribute('aria-describedby')).toBe('nota');
    });

    it('a caixa de marcar continua sem papel nem descrição', async () => {
      // Arrange e Act
      const fixture = TestBed.createComponent(CheckboxHost);
      await fixture.whenStable();
      const input = (fixture.nativeElement as HTMLElement).querySelector('input');

      // Assert
      expect(input?.hasAttribute('role')).toBe(false);
      expect(input?.hasAttribute('aria-describedby')).toBe(false);
    });
  });

  it('sincroniza o checked com o form() do Signal Forms (T-251)', async () => {
    // Arrange
    const fixture = TestBed.createComponent(CheckboxFormHost);
    await fixture.whenStable();
    const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type="checkbox"]');

    // Act
    checkbox?.click();
    await settle();
    checkbox?.dispatchEvent(new FocusEvent('blur'));
    await settle();

    // Assert
    expect(fixture.componentInstance.model().firstDeposit).toBe(true);
    expect(checkbox?.checked).toBe(true);
    expect(fixture.componentInstance.depositForm.firstDeposit().touched()).toBe(true);
  });
});
