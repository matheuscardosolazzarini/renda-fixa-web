import {
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  Directive,
  ElementRef,
  HostAttributeToken,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';

let nextFieldId = 0;

// A diretiva vem primeiro: o `ɵcmp` do RfField lê `RfFieldControl` na avaliação da classe (consulta de conteúdo),
// enquanto a diretiva só usa `RfField` dentro do construtor (`inject`), depois que os dois existem.
/**
 * Marca o `<input>` ou `<select>` que o `rf-field` envolve. Dá `id` ao controle (respeita o que ele já tiver),
 * acrescenta a dica e o erro ao `aria-describedby` **estático** que ele já tenha e liga `aria-invalid` ao erro.
 *
 * Limite: um `aria-describedby` dinâmico (`[attr.aria-describedby]`) no mesmo elemento disputa o atributo com esta
 * diretiva. Quando o controle precisar de um id próprio e variável, use o `aria-describedby` estático.
 *
 * Com `unitLabel` no `rf-field`, o `aria-label` gerado ("<rótulo><unidade>") substitui um `aria-label` vindo do
 * template. Sem `unitLabel`, o `aria-label` do template é mantido.
 */
@Directive({
  selector: '[rfFieldControl]',
  host: {
    class: 'rf-field__control',
    '[id]': 'id',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-label]': 'ariaLabel()',
    '[attr.aria-invalid]': "field?.invalid() ? 'true' : null",
  },
})
export class RfFieldControl {
  protected readonly field = inject(RfField, { optional: true });
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly existingAriaLabel = inject(new HostAttributeToken('aria-label'), { optional: true });
  private readonly existingDescribedBy = inject(new HostAttributeToken('aria-describedby'), { optional: true });

  /** O `id` do controle: o que veio no template ou um gerado. */
  readonly id = inject(new HostAttributeToken('id'), { optional: true }) ?? `rf-field-control-${String(++nextFieldId)}`;

  protected readonly describedBy = computed(() => {
    const ids = [
      this.existingDescribedBy,
      (this.field?.hint() ?? '') !== '' ? this.field?.hintId : null,
      this.field?.invalid() ? this.field.errorId : null,
    ].filter((id): id is string => id !== null && id !== undefined && id !== '');
    return ids.length > 0 ? ids.join(' ') : null;
  });

  // O texto só para leitor de tela (unitLabel) vai no nome do controle e não dentro do <label>: um filho
  // com position absolute vira bloco no cálculo do nome no Chromium e abre um espaço antes da vírgula.
  protected readonly ariaLabel = computed(() => {
    const unitLabel = this.field?.unitLabel() ?? '';
    return unitLabel === '' ? this.existingAriaLabel : `${this.field?.label() ?? ''}${unitLabel}`;
  });

  focus(): void {
    this.element.focus();
  }
}

/**
 * Marca o botão do fim do campo (o "Mostrar" da senha). Ele fica dentro da moldura, depois do controle, com foco
 * próprio. Use um `<button type="button">`: sem o `type`, ele enviaria o formulário.
 */
@Directive({
  selector: '[rfFieldAction]',
  host: { class: 'rf-field__action' },
})
export class RfFieldAction {}

/**
 * Moldura de um campo de formulário: rótulo, dica, erro, prefixo e sufixo em volta de um `<input>` ou `<select>`
 * nativo projetado e marcado com `rfFieldControl`. Não depende de `@angular/forms`: o controle segue sendo o do
 * navegador (a ligação com Signal Forms é da W4).
 *
 * Usa `ViewEncapsulation.None` porque o controle projetado pertence ao template de quem usa o campo e não recebe o
 * atributo de escopo do componente. Os seletores são todos `.rf-field…` (BEM), então não vazam.
 */
@Component({
  selector: 'rf-field',
  templateUrl: './rf-field.html',
  styleUrl: './rf-field.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-field',
    '[class.rf-field--invalid]': 'invalid()',
    '[class.rf-field--numeric]': 'numeric()',
    '(click)': 'focusFromAffix($event)',
  },
})
export class RfField {
  /** Rótulo visível, ligado ao controle por `for` e `id`. */
  readonly label = input.required<string>();
  /** Texto de apoio abaixo do campo. Entra no `aria-describedby` do controle. */
  readonly hint = input<string | null>(null);
  /** Mensagem de erro (ou `null`). Põe `aria-invalid` no controle, borda coral e a mensagem abaixo. */
  readonly error = input<string | null>(null);
  /** Texto visível antes do controle, por exemplo "R$". Escondido do leitor de tela. */
  readonly prefix = input<string | null>(null);
  /** Texto visível depois do controle, por exemplo "%". Escondido do leitor de tela. */
  readonly suffix = input<string | null>(null);
  /** Texto só para leitor de tela, acrescentado ao rótulo (por exemplo ", em reais"). */
  readonly unitLabel = input<string | null>(null);

  protected readonly control = contentChild(RfFieldControl);
  protected readonly controlId = computed(() => this.control()?.id ?? null);
  /** `true` quando há mensagem de erro (texto vazio não conta). */
  readonly invalid = computed(() => (this.error() ?? '') !== '');
  protected readonly numeric = computed(() => (this.prefix() ?? '') !== '' || (this.suffix() ?? '') !== '');

  private readonly uid = `rf-field-${String(++nextFieldId)}`;
  /** Id do texto da dica, usado no `aria-describedby` do controle. */
  readonly hintId = `${this.uid}-hint`;
  /** Id da mensagem de erro, usado no `aria-describedby` do controle. */
  readonly errorId = `${this.uid}-error`;

  protected focusFromAffix(event: Event): void {
    const target = event.target;
    if (target instanceof Element && target.closest('.rf-field__prefix, .rf-field__suffix') !== null) {
      this.control()?.focus();
    }
  }
}
