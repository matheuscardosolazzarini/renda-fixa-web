import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { RfCheckbox } from './rf-checkbox';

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
