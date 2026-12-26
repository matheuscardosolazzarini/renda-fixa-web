import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormField, form, hidden, submit, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import type { components } from '../../../api/schema';
import { depositAmountError, depositDateError } from '../../../core/deposits/deposit-rules';
import { focusAfterRender } from '../../../core/layout/focus-after-render';
import { parseDecimal, parseMoney } from '../../../shared/format/decimal-input';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfCheckbox } from '../../../shared/ui/rf-checkbox/rf-checkbox';
import { RfChoice, type ChoiceOption } from '../../../shared/ui/rf-choice/rf-choice';
import { RfField, RfFieldControl } from '../../../shared/ui/rf-field/rf-field';
import { CreateInvestmentRequest } from '../data/investment-writer';

export type InvestmentFormMode = 'create' | 'edit';
export type InvestmentFormValue = {
  name: string;
  issuer: string;
  assetType: components['schemas']['AssetType'] | null;
  indexType: components['schemas']['IndexType'] | null;
  rate: string;
  issueDate: string;
  maturityDate: string;
  firstDeposit: boolean;
  investedAmount: string;
  applicationDate: string;
};
export type InvestmentFormSubmission = Omit<CreateInvestmentRequest, 'assetType' | 'indexType'> & {
  assetType?: CreateInvestmentRequest['assetType'];
  indexType?: CreateInvestmentRequest['indexType'];
  investedAmount?: string;
  investedAmountText?: string;
  applicationDate?: string;
};
export type InvestmentExternalError = {
  field: Exclude<keyof InvestmentFormValue, 'firstDeposit'>;
  message: string;
};

const dateOnly = new RfDateOnlyPipe();

const ASSET_TYPES: readonly ChoiceOption[] = [
  { value: 'Cdb', label: 'CDB' },
  { value: 'Lci', label: 'LCI' },
  { value: 'Lca', label: 'LCA' },
  { value: 'TreasuryBond', label: 'Tesouro' },
];
const INDEX_TYPES: readonly ChoiceOption[] = [
  { value: 'Cdi', label: 'Uma porcentagem do CDI' },
  { value: 'Ipca', label: 'Inflação mais uma taxa' },
  { value: 'PreFixed', label: 'Taxa fixa ao ano' },
];

const TAX_FIELDS: Record<
  string,
  { label: string; prefix: string | null; suffix: string; unitLabel: string; hint: string }
> = {
  Cdi: {
    label: 'Quanto do CDI',
    prefix: null,
    suffix: '% do CDI',
    unitLabel: ', em % do CDI',
    hint: 'No extrato aparece como “110% do CDI”.',
  },
  Ipca: {
    label: 'Taxa acima da inflação',
    prefix: 'inflação +',
    suffix: '% ao ano',
    unitLabel: ', em % ao ano acima da inflação',
    hint: 'No extrato aparece como “IPCA + 6%”.',
  },
  PreFixed: {
    label: 'Taxa ao ano',
    prefix: null,
    suffix: '% ao ano',
    unitLabel: ', em % ao ano',
    hint: 'No extrato aparece como “12% a.a.”.',
  },
};

@Component({
  selector: 'rf-investment-form',
  imports: [FormField, RouterLink, RfButton, RfCheckbox, RfChoice, RfField, RfFieldControl],
  templateUrl: './investment-form.html',
  styleUrl: './investment-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvestmentForm {
  readonly mode = input<InvestmentFormMode>('create');
  readonly initialValue = input<Partial<InvestmentFormValue>>({});
  readonly loading = input(false);
  /** Para onde o Cancelar leva: a lista no cadastro, o Detalhe na edição. */
  readonly cancelLink = input('/investimentos');
  readonly submitted = output<InvestmentFormSubmission>();
  /** Toda tentativa de envio, também a que para na validação: a tela limpa o aviso da tentativa anterior. */
  readonly submitAttempted = output();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly attempted = signal(false);
  private readonly model = linkedSignal<InvestmentFormValue>(() => this.createInitialValue());
  private readonly externalErrors = signal<Partial<Record<keyof InvestmentFormValue, string>>>({});
  private readonly assetTypeChoice = viewChild<RfChoice>('assetTypeChoice');
  private readonly indexTypeChoice = viewChild<RfChoice>('indexTypeChoice');
  readonly investmentForm = form(this.model, (path) => {
    validate(path.name, ({ value }) => {
      const serverError = this.validationError('name');
      if (serverError) return serverError;
      const text = value().trim();
      if (!text) return { kind: 'required', message: 'Preencha este campo.' };
      return text.length > 120 ? { kind: 'maxLength', message: 'Use até 120 caracteres.' } : undefined;
    });
    validate(path.issuer, ({ value }) => {
      const serverError = this.validationError('issuer');
      if (serverError) return serverError;
      const text = value().trim();
      if (!text) return { kind: 'required', message: 'Preencha este campo.' };
      return text.length > 120 ? { kind: 'maxLength', message: 'Use até 120 caracteres.' } : undefined;
    });
    validate(path.assetType, ({ value }) => {
      const serverError = this.validationError('assetType');
      return serverError ?? (value() ? undefined : { kind: 'required', message: 'Escolha uma opção.' });
    });
    validate(path.indexType, ({ value }) => {
      const serverError = this.validationError('indexType');
      return serverError ?? (value() ? undefined : { kind: 'required', message: 'Escolha uma opção.' });
    });
    validate(path.rate, ({ value }) => {
      const serverError = this.validationError('rate');
      if (serverError) return serverError;
      const parsed = parseDecimal(value(), 6);
      if (parsed === null) return { kind: 'format', message: 'Digite a taxa, como 110 ou 6,5.' };
      if (!/[1-9]/.test(parsed)) return { kind: 'positive', message: 'A taxa precisa ser maior que zero.' };
      return undefined;
    });
    validate(path.issueDate, ({ value }) => {
      const serverError = this.validationError('issueDate');
      return serverError ?? (value() ? undefined : { kind: 'required', message: 'Preencha a data.' });
    });
    validate(path.maturityDate, ({ value, valueOf }) => {
      const serverError = this.validationError('maturityDate');
      if (serverError) return serverError;
      const maturityDate = value();
      const issueDate = valueOf(path.issueDate);
      if (!maturityDate) return { kind: 'required', message: 'Preencha a data.' };
      if (issueDate && maturityDate <= issueDate) {
        return {
          kind: 'dateOrder',
          message: `O vencimento precisa ser depois da emissão (${dateOnly.transform(issueDate)}).`,
        };
      }
      return undefined;
    });
    hidden(path.investedAmount, { when: ({ valueOf }) => !valueOf(path.firstDeposit) });
    hidden(path.applicationDate, { when: ({ valueOf }) => !valueOf(path.firstDeposit) });
    validate(path.investedAmount, ({ value, valueOf }) => {
      if (!valueOf(path.firstDeposit)) return undefined;
      const serverError = this.validationError('investedAmount');
      const message = serverError?.message ?? depositAmountError(value());
      return message ? { kind: serverError ? 'server' : 'depositAmount', message } : undefined;
    });
    validate(path.applicationDate, ({ value, valueOf }) => {
      if (!valueOf(path.firstDeposit)) return undefined;
      const serverError = this.validationError('applicationDate');
      if (serverError) return serverError;
      const applicationDate = value();
      const issueDate = valueOf(path.issueDate);
      const maturityDate = valueOf(path.maturityDate);
      if (!applicationDate) return { kind: 'required', message: 'Preencha a data.' };
      if (!issueDate || !maturityDate) return undefined;
      const message = depositDateError(applicationDate, issueDate, maturityDate, valueOf(path.name));
      return message ? { kind: 'depositDate', message } : undefined;
    });
  });
  readonly tax = computed(() => {
    const indexType = this.model().indexType;
    return indexType
      ? TAX_FIELDS[indexType]
      : { label: 'Taxa', prefix: null, suffix: '%', unitLabel: ', em %', hint: null };
  });

  protected readonly assetTypes = ASSET_TYPES;
  protected readonly indexTypes = INDEX_TYPES;

  protected assetTypeLabel(): string {
    return ASSET_TYPES.find((option) => option.value === this.model().assetType)?.label ?? '';
  }

  protected indexTypeLabel(): string {
    const labels: Record<string, string> = {
      Cdi: 'uma porcentagem do CDI',
      Ipca: 'inflação mais uma taxa',
      PreFixed: 'taxa fixa ao ano',
    };
    const indexType = this.model().indexType;
    return indexType === null ? '' : (labels[indexType] ?? '');
  }

  protected error(field: keyof InvestmentFormValue): string | null {
    const state = this.investmentForm[field]();
    if (!state.invalid() || (!state.touched() && !this.attempted())) return null;
    return state.errors()[0]?.message ?? null;
  }

  protected async onSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.loading()) return;
    this.submitAttempted.emit();
    this.attempted.set(true);
    this.externalErrors.set({});
    const valid = await submit(this.investmentForm, () => Promise.resolve(undefined));
    if (!valid) {
      this.focusFirstError();
      return;
    }

    const value = this.model();
    const rate = parseDecimal(value.rate, 6);
    if (rate === null) return;
    const payload: InvestmentFormSubmission = {
      name: value.name.trim(),
      issuer: value.issuer.trim(),
      rate,
      issueDate: value.issueDate,
      maturityDate: value.maturityDate,
    };
    if (this.mode() === 'edit') {
      this.submitted.emit(payload);
      return;
    }
    if (!value.assetType || !value.indexType) return;
    payload.assetType = value.assetType;
    payload.indexType = value.indexType;
    if (value.firstDeposit) {
      const investedAmount = parseMoney(value.investedAmount);
      if (investedAmount === null) return;
      payload.investedAmount = investedAmount;
      payload.investedAmountText = value.investedAmount;
      payload.applicationDate = value.applicationDate;
    }
    this.submitted.emit(payload);
  }

  /** O que está nos campos agora. */
  typed(): InvestmentFormValue {
    return this.model();
  }

  /** Mostra cada erro no seu campo e leva o foco ao primeiro. */
  showExternalErrors(errors: readonly InvestmentExternalError[]): void {
    if (errors.length === 0) return;
    this.attempted.set(true);
    this.externalErrors.set(Object.fromEntries(errors.map((error) => [error.field, error.message])));
    this.focusField(errors[0].field);
  }

  protected clearExternalError(field: keyof InvestmentFormValue): void {
    this.externalErrors.update((errors) => {
      if (!(field in errors)) return errors;
      return Object.fromEntries(Object.entries(errors).filter(([key]) => key !== field));
    });
  }

  private createInitialValue(): InvestmentFormValue {
    return {
      name: '',
      issuer: '',
      assetType: null,
      indexType: null,
      rate: '',
      issueDate: '',
      maturityDate: '',
      investedAmount: '',
      applicationDate: '',
      ...this.initialValue(),
      firstDeposit: this.mode() === 'create' ? (this.initialValue().firstDeposit ?? true) : false,
    };
  }

  private focusFirstError(): void {
    const order: (keyof InvestmentFormValue)[] = [
      'name',
      'assetType',
      'issuer',
      'indexType',
      'rate',
      'issueDate',
      'maturityDate',
      'investedAmount',
      'applicationDate',
    ];
    const field = order.find((name) => this.investmentForm[name]().invalid());
    if (field) this.focusField(field);
  }

  private focusField(field: keyof InvestmentFormValue): void {
    focusAfterRender(this.document, this.injector, () => {
      this.focusNow(field);
    });
  }

  private focusNow(field: keyof InvestmentFormValue): void {
    if (field === 'assetType') {
      this.assetTypeChoice()?.focus();
      return;
    }
    if (field === 'indexType') {
      this.indexTypeChoice()?.focus();
      return;
    }
    this.host.querySelector<HTMLElement>(`[data-field="${field}"]`)?.focus();
  }

  private validationError(field: keyof InvestmentFormValue): { kind: string; message: string } | undefined {
    const message = this.externalErrors()[field];
    return message ? { kind: 'server', message } : undefined;
  }
}
