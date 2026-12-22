import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormField, form, submit, validate } from '@angular/forms/signals';
import { RfDateOnlyPipe } from '../../../../shared/format/rf-date-only.pipe';
import { RfButton } from '../../../../shared/ui/rf-button/rf-button';
import { RfChoice, type ChoiceOption } from '../../../../shared/ui/rf-choice/rf-choice';
import { RfField, RfFieldControl } from '../../../../shared/ui/rf-field/rf-field';
import {
  customPeriod,
  thisYearPeriod,
  twelveMonthsPeriod,
  validatePeriodDraft,
  type IndexPeriod,
} from '../../data/period';

const SHORTCUTS: readonly ChoiceOption[] = [
  { value: 'twelve-months', label: '12 meses' },
  { value: 'this-year', label: 'Este ano' },
];

interface PeriodDraftValue {
  from: string;
  to: string;
}

/**
 * A escolha do período da tela de CDI e inflação: os atalhos "12 meses" e "Este ano" (escolha única; com período escolhido
 * à mão nenhum fica ligado) e o botão "Escolher datas", que abre o formulário com "De" e "Até" (D-08). Burro: recebe o
 * período em uso e devolve o pedido de troca; com período escolhido à mão diz ao lado do botão qual período vale, para os
 * estados vazio e de erro não esconderem a escolha; quem atualiza a URL é a página. O foco fica no controle usado, e o formulário
 * continua aberto depois de "Ver o período".
 */
@Component({
  selector: 'rf-period-picker',
  imports: [FormField, RfButton, RfChoice, RfDateOnlyPipe, RfField, RfFieldControl],
  templateUrl: './period-picker.html',
  styleUrl: './period-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-period-picker' },
})
export class PeriodPicker {
  /** O período em uso. */
  readonly period = input.required<IndexPeriod>();
  /** "Hoje" (`aaaa-mm-dd`): o máximo dos campos e a base dos atalhos. */
  readonly today = input.required<string>();
  /** Pedido de troca de período. */
  readonly periodChange = output<IndexPeriod>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly shortcutChoice = viewChild(RfChoice);

  protected readonly shortcuts = SHORTCUTS;
  protected readonly formId = 'rf-period-picker-form';
  protected readonly expanded = signal(false);
  private readonly attempted = signal(false);

  /** O atalho ligado: nenhum com período escolhido à mão. */
  protected readonly shortcut = computed(() => {
    const kind = this.period().kind;
    return kind === 'custom' ? null : kind;
  });

  /** O que está nos campos: o período em uso, que volta a ser ele a cada troca de período. */
  private readonly draft = linkedSignal<string, PeriodDraftValue>({
    source: () => `${this.period().from}|${this.period().to}`,
    computation: (key) => {
      const [from, to] = key.split('|');
      return { from, to };
    },
  });

  protected readonly periodForm = form(this.draft, (path) => {
    validate(path.from, ({ value, valueOf }) => {
      const message = validatePeriodDraft({ from: value(), to: valueOf(path.to) }).from;
      return message === null ? undefined : { kind: 'period', message };
    });
    validate(path.to, ({ value, valueOf }) => {
      const message = validatePeriodDraft({ from: valueOf(path.from), to: value() }).to;
      return message === null ? undefined : { kind: 'period', message };
    });
  });

  /** Abre o formulário e leva o foco ao "De" (o "Escolher outras datas" do erro 400). */
  openAndFocusFrom(): void {
    this.expanded.set(true);
    afterNextRender(
      () => {
        this.host.querySelector<HTMLElement>('[data-field="from"]')?.focus();
      },
      { injector: this.injector },
    );
  }

  /** Leva o foco ao grupo de atalhos (o "Ver os últimos 12 meses" do estado vazio e do erro, que somem ao trocar). */
  focusShortcuts(): void {
    this.shortcutChoice()?.focus();
  }

  protected chooseShortcut(value: string | null): void {
    if (value === 'this-year') {
      this.periodChange.emit(thisYearPeriod(this.today()));
    } else if (value === 'twelve-months') {
      this.periodChange.emit(twelveMonthsPeriod(this.today()));
    }
  }

  protected toggle(): void {
    this.expanded.update((open) => !open);
  }

  protected error(field: keyof PeriodDraftValue): string | null {
    const state = this.periodForm[field]();
    if (!state.invalid() || (!state.touched() && !this.attempted())) {
      return null;
    }
    return state.errors()[0]?.message ?? null;
  }

  protected async onSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.attempted.set(true);
    const valid = await submit(this.periodForm, () => Promise.resolve(undefined));
    if (!valid) {
      const invalid = this.periodForm.from().invalid() ? 'from' : 'to';
      this.host.querySelector<HTMLElement>(`[data-field="${invalid}"]`)?.focus();
      return;
    }
    this.attempted.set(false);
    const { from, to } = this.draft();
    this.periodChange.emit(customPeriod(from, to));
  }
}
