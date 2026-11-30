import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export type ChoiceMode = 'cards' | 'pills';

export interface ChoiceOption {
  readonly value: string;
  readonly label: string;
  /** Só em `cards`: texto de apoio, ligado ao rádio por `aria-describedby`. */
  readonly description?: string;
}

let nextChoiceId = 0;

/**
 * Grupo de opções. Em `cards` é uma escolha única (rádios nativos em cartões, dentro de `<fieldset>`); em `pills` são
 * filtros que se ligam e desligam (`<button aria-pressed>`), com várias ligadas ao mesmo tempo.
 *
 * O valor vem em dois `model()`, um por modo: `value` (cartões, `null` sem escolha) e `values` (pílulas, a lista dos
 * ligados). O que não é do modo atual fica parado.
 */
@Component({
  selector: 'rf-choice',
  templateUrl: './rf-choice.html',
  styleUrl: './rf-choice.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-choice' },
})
export class RfChoice {
  /** `cards` (escolha única, em cartões) ou `pills` (filtros em pílula). */
  readonly mode = input<ChoiceMode>('cards');
  /** Nome do grupo: a `<legend>` dos cartões e o rótulo (`aria-labelledby`) das pílulas. */
  readonly legend = input.required<string>();
  readonly options = input.required<readonly ChoiceOption[]>();
  /** Cartões: o `value` da opção escolhida. */
  readonly value = model<string | null>(null);
  /** Pílulas: os `value` das opções ligadas, na ordem em que foram ligadas. */
  readonly values = model<string[]>([]);

  private readonly uid = `rf-choice-${String(++nextChoiceId)}`;
  /** Mesmo `name` em todos os rádios do grupo. */
  protected readonly groupName = this.uid;
  protected readonly legendId = `${this.uid}-legend`;

  protected inputId(index: number): string {
    return `${this.uid}-option-${String(index)}`;
  }

  protected descriptionId(index: number): string {
    return `${this.uid}-description-${String(index)}`;
  }

  protected isPressed(optionValue: string): boolean {
    return this.values().includes(optionValue);
  }

  protected select(optionValue: string): void {
    this.value.set(optionValue);
  }

  protected toggle(optionValue: string): void {
    this.values.update((current) =>
      current.includes(optionValue) ? current.filter((item) => item !== optionValue) : [...current, optionValue],
    );
  }
}
