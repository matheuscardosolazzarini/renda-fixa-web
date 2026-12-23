import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { FormField, form, submit, validate } from '@angular/forms/signals';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AssetsApi } from '../../../core/assets/assets.api';
import type { InvestmentAsset } from '../../../core/assets/asset.models';
import { depositAmountError, depositDateError } from '../../../core/deposits/deposit-rules';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { formFieldsForError } from '../../../core/http/form-fields';
import { writeErrorMessage } from '../../../core/http/write-error-message';
import { focusAfterRender } from '../../../core/layout/focus-after-render';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { describeInvestment, investmentTypeLabel } from '../../../core/portfolio/investment-description';
import { parseReferenceDate } from '../../../core/portfolio/reference-date';
import { parseMoney } from '../../../shared/format/decimal-input';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfField, RfFieldControl } from '../../../shared/ui/rf-field/rf-field';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';
import { DepositWriter } from '../data/deposit-writer';

interface DepositFormValue {
  assetId: string;
  investedAmount: string;
  applicationDate: string;
}

type DepositField = keyof DepositFormValue;

/** Os campos do depósito, na ordem em que aparecem na tela. */
const DEPOSIT_FIELDS: readonly DepositField[] = ['assetId', 'investedAmount', 'applicationDate'];

@Component({
  selector: 'rf-deposit-create-page',
  imports: [FormField, RfButton, RfDateOnlyPipe, RfField, RfFieldControl, RfNotice, RfSkeleton, RouterLink],
  providers: [AssetsApi, DepositWriter],
  templateUrl: './deposit-create-page.html',
  styleUrl: './deposit-create-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepositCreatePage {
  protected readonly assetsApi = inject(AssetsApi);
  private readonly writer = inject(DepositWriter);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly portfolio = inject(PortfolioStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly errorNotice = viewChild(RfNotice);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly dateOnly = new RfDateOnlyPipe();

  private readonly incomingAssetId = this.route.snapshot.queryParamMap.get('investimento');
  private initializedFromQuery = false;
  private readonly attempted = signal(false);
  private readonly externalErrors = signal<Partial<Record<DepositField, string>>>({});
  private readonly model = signal<DepositFormValue>({ assetId: '', investedAmount: '', applicationDate: '' });
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly readError = computed<ApiError | null>(() => {
    const error = this.assetsApi.list.error();
    return error === undefined ? null : toApiError(error);
  });
  protected readonly loading = computed(() => this.assetsApi.list.isLoading());
  protected readonly assets = computed(() => (this.assetsApi.list.hasValue() ? this.assetsApi.list.value() : []));
  protected readonly selectedAsset = computed(
    () => this.assets().find((asset) => asset.id === this.model().assetId) ?? null,
  );
  protected readonly empty = computed(() => this.assetsApi.list.hasValue() && this.assets().length === 0);
  protected readonly returnAsset = computed(
    () => this.assets().find((asset) => asset.id === this.incomingAssetId) ?? null,
  );
  protected readonly returnLink = computed(() => {
    const asset = this.returnAsset();
    return asset === null ? '/depositos' : `/investimentos/${asset.id}`;
  });
  protected readonly returnLabel = computed(() => {
    const asset = this.returnAsset();
    return asset === null ? '← Depósitos' : `← ${asset.name ?? 'Investimento'}`;
  });

  protected readonly depositForm = form(this.model, (path) => {
    validate(path.assetId, ({ value }) => {
      const serverError = this.externalErrors().assetId;
      if (serverError) return { kind: 'server', message: serverError };
      return value() ? undefined : { kind: 'required', message: 'Escolha um investimento.' };
    });
    validate(path.investedAmount, ({ value }) => {
      const serverError = this.externalErrors().investedAmount;
      if (serverError) return { kind: 'server', message: serverError };
      const message = depositAmountError(value());
      return message ? { kind: 'amount', message } : undefined;
    });
    validate(path.applicationDate, ({ value, valueOf }) => {
      const serverError = this.externalErrors().applicationDate;
      if (serverError) return { kind: 'server', message: serverError };
      const applicationDate = value();
      if (!applicationDate) return { kind: 'required', message: 'Preencha a data.' };
      const assetId = valueOf(path.assetId);
      const asset = this.assets().find((item) => item.id === assetId);
      if (!asset?.issueDate || !asset.maturityDate) return undefined;
      const message = depositDateError(applicationDate, asset.issueDate, asset.maturityDate, asset.name ?? '');
      return message ? { kind: 'depositDate', message } : undefined;
    });
  });

  constructor() {
    effect(() => {
      if (!this.assetsApi.list.hasValue() || this.initializedFromQuery) return;
      this.initializedFromQuery = true;
      const params = this.route.snapshot.queryParamMap;
      const requestedId = params.get('investimento') ?? '';
      const assetId = this.assets().some((asset) => asset.id === requestedId) ? requestedId : '';
      const rawAmount = params.get('valor') ?? '';
      const rawDate = params.get('dataDoDeposito') ?? undefined;
      this.model.set({
        assetId,
        investedAmount: parseMoney(rawAmount) === null ? '' : rawAmount,
        applicationDate: parseReferenceDate(rawDate) ?? '',
      });
    });
    effect(() => {
      const notice = this.errorNotice();
      if (notice && this.errorMessage()) notice.focus();
    });
  }

  protected typeLabel(asset: InvestmentAsset): string {
    return investmentTypeLabel(asset.assetType);
  }

  protected description(asset: InvestmentAsset): string {
    return describeInvestment(asset);
  }

  protected error(field: DepositField): string | null {
    const state = this.depositForm[field]();
    if (!state.invalid() || (!state.touched() && !this.attempted())) return null;
    return state.errors()[0]?.message ?? null;
  }

  protected hintDate(): string | null {
    const asset = this.selectedAsset();
    return asset
      ? `Entre ${this.dateOnly.transform(asset.issueDate)} e ${this.dateOnly.transform(asset.maturityDate)}.`
      : null;
  }

  protected clearExternalError(field: DepositField): void {
    this.externalErrors.update((errors) => {
      return { ...errors, [field]: undefined };
    });
  }

  protected async onSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    this.errorMessage.set(null);
    this.attempted.set(true);
    this.externalErrors.set({});
    const valid = await submit(this.depositForm, () => Promise.resolve(undefined));
    if (!valid) {
      this.focusFirstError();
      return;
    }

    const value = this.model();
    const investedAmount = parseMoney(value.investedAmount);
    if (investedAmount === null) return;
    this.saving.set(true);
    try {
      await firstValueFrom(
        this.writer.create({
          assetId: value.assetId,
          investedAmount,
          applicationDate: value.applicationDate,
        }),
      );
      if (this.portfolio.summary() !== null) this.portfolio.reload();
      await this.router.navigate(['/investimentos', value.assetId], {
        state: { confirmation: 'Depósito registrado.' },
      });
    } catch (error: unknown) {
      const apiError = toApiError(error);
      const fields = formFieldsForError(apiError, DEPOSIT_FIELDS);
      if (fields.length > 0) {
        this.externalErrors.set(Object.fromEntries(fields.map((field) => [field, apiError.message])));
        this.focusField(fields[0]);
      } else {
        this.errorMessage.set(writeErrorMessage(apiError, 'create-deposit'));
      }
    } finally {
      this.saving.set(false);
    }
  }

  protected retry(): void {
    this.assetsApi.list.reload();
    // O botão some com o esqueleto: o foco vai ao título, como na edição.
    this.heading().nativeElement.focus();
  }

  private focusFirstError(): void {
    const field = DEPOSIT_FIELDS.find((name) => this.depositForm[name]().invalid());
    if (field) this.focusField(field);
  }

  private focusField(field: DepositField): void {
    const selector: Record<DepositField, string> = {
      assetId: '[data-field="assetId"]',
      investedAmount: '[data-field="investedAmount"]',
      applicationDate: '[data-field="applicationDate"]',
    };
    focusAfterRender(this.document, this.injector, () => {
      this.host.querySelector<HTMLElement>(selector[field])?.focus();
    });
  }
}
