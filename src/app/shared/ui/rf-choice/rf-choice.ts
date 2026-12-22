import { ChangeDetectionStrategy, Component, ElementRef, input, model, output, viewChild } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

export type ChoiceMode = 'cards' | 'pills';
/** Só em `pills`: `multiple` são filtros que se ligam e desligam; `single` é uma escolha única, em rádios. */
export type ChoiceSelection = 'multiple' | 'single';

export interface ChoiceOption {
  readonly value: string;
  readonly label: string;
  /** Só em `cards`: texto de apoio, ligado ao rádio por `aria-describedby`. */
  readonly description?: string;
}

let nextChoiceId = 0;

/**
 * Grupo de opções. Em `cards` é uma escolha única (rádios nativos em cartões, dentro de `<fieldset>`); em `pills` são
 * filtros que se ligam e desligam (`<button aria-pressed>`), com várias ligadas ao mesmo tempo. Em `pills` com
 * `selection="single"` é de novo uma escolha única, com rádios nativos em `<fieldset>` e aparência de pílula (clicar na
 * ligada não a desliga; as setas movem a escolha). Com um `value` que não está nas opções, nenhuma fica ligada.
 *
 * O valor vem em dois `model()`: `value` (cartões e pílulas de escolha única, `null` sem escolha) e `values` (pílulas
 * de filtro, a lista dos ligados). O que não é do modo atual fica parado.
 */
@Component({
  selector: 'rf-choice',
  templateUrl: './rf-choice.html',
  styleUrl: './rf-choice.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-choice' },
})
export class RfChoice implements FormValueControl<string | null> {
  /** `cards` (escolha única, em cartões) ou `pills` (filtros em pílula). */
  readonly mode = input<ChoiceMode>('cards');
  /** Só em `pills`: filtros (`multiple`, o padrão) ou escolha única (`single`). */
  readonly selection = input<ChoiceSelection>('multiple');
  /** Nome do grupo: a `<legend>` dos cartões e das pílulas de escolha única; o rótulo dos filtros (`aria-labelledby`). */
  readonly legend = input.required<string>();
  readonly options = input.required<readonly ChoiceOption[]>();
  /** Cartões e pílulas de escolha única: o `value` da opção escolhida. */
  readonly value = model<string | null>(null);
  /** Estado de toque recebido do Signal Forms. */
  readonly touched = input(false);
  /** Emitido quando o foco sai do grupo de rádios (cartões e pílulas de escolha única). */
  readonly touch = output();
  /** Erro para exibir abaixo da legenda do grupo. */
  readonly error = input<string | null>(null);
  /** Pílulas de filtro: os `value` das opções ligadas, na ordem em que foram ligadas. */
  readonly values = model<string[]>([]);

  private readonly uid = `rf-choice-${String(++nextChoiceId)}`;
  /** Mesmo `name` em todos os rádios do grupo. */
  protected readonly groupName = this.uid;
  protected readonly legendId = `${this.uid}-legend`;
  protected readonly errorId = `${this.uid}-error`;
  private readonly fieldset = viewChild<ElementRef<HTMLFieldSetElement>>('fieldset');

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

  /** Foca a opção marcada ou, sem escolha, a primeira opção do grupo. */
  focus(): void {
    const fieldset = this.fieldset()?.nativeElement;
    const radios = fieldset?.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    if (!radios?.length) return;
    (Array.from(radios).find((radio) => radio.checked) ?? radios[0]).focus();
  }

  protected markTouchedWhenLeavingGroup(event: FocusEvent): void {
    const next = event.relatedTarget;
    const fieldset = this.fieldset()?.nativeElement;
    if (fieldset && (!(next instanceof Node) || !fieldset.contains(next))) this.touch.emit();
  }
}
