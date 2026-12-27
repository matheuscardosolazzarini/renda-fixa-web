import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import type { FormCheckboxControl } from '@angular/forms/signals';

export type CheckboxVariant = 'box' | 'switch';

/**
 * Caixa de marcação nativa com rótulo clicável e integração com Signal Forms. Com `variant="switch"` ela é um interruptor
 * (`role="switch"`), para o que vale na hora, sem enviar nada: a linha inteira é clicável, com o controle à direita.
 */
@Component({
  selector: 'rf-checkbox',
  templateUrl: './rf-checkbox.html',
  styleUrl: './rf-checkbox.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-checkbox' },
})
export class RfCheckbox implements FormCheckboxControl {
  readonly label = input.required<string>();
  readonly variant = input<CheckboxVariant>('box');
  /** `id` do texto que explica o controle, lido depois do rótulo. */
  readonly describedBy = input<string | null>(null);
  readonly checked = model(false);
  readonly touched = input(false);
  readonly touch = output();

  protected updateChecked(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) this.checked.set(target.checked);
  }
}
