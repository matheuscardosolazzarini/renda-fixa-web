import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import type { FormCheckboxControl } from '@angular/forms/signals';

/** Caixa de marcação nativa com rótulo clicável e integração com Signal Forms. */
@Component({
  selector: 'rf-checkbox',
  templateUrl: './rf-checkbox.html',
  styleUrl: './rf-checkbox.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-checkbox' },
})
export class RfCheckbox implements FormCheckboxControl {
  readonly label = input.required<string>();
  readonly checked = model(false);
  readonly touched = input(false);
  readonly touch = output();

  protected updateChecked(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) this.checked.set(target.checked);
  }
}
