import { DOCUMENT, Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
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
import { isForeignDraft, readDepositDraft, withoutDraft } from '../../../core/deposits/deposit-draft';
import { depositAmountError, depositDateError } from '../../../core/deposits/deposit-rules';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { formFieldsForError } from '../../../core/http/form-fields';
import { writeErrorMessage } from '../../../core/http/write-error-message';
import { AfterWrite } from '../../../core/layout/after-write';
import { focusAfterRender } from '../../../core/layout/focus-after-render';
import { SavedNotice } from '../../../core/layout/saved-notice/saved-notice';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { type FormContent, InterruptedForm, type TypedValues } from '../../../core/session/interrupted-form';
import { recoveredLink, recoveredNotice } from '../../../core/session/interrupted-texts';
import { Session } from '../../../core/session/session';
import { describeInvestment, investmentTypeLabel } from '../../../core/portfolio/investment-description';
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

/** Só os campos com algo; `null` se todos vazios. */
function typedValues(value: Partial<DepositFormValue>): TypedValues | null {
  const entries = Object.entries<string>(value).filter(([, typed]) => typed !== '');
  return entries.length === 0 ? null : Object.fromEntries(entries);
}

/** Os campos do depósito, na ordem em que aparecem na tela. */
const DEPOSIT_FIELDS: readonly DepositField[] = ['assetId', 'investedAmount', 'applicationDate'];

@Component({
  selector: 'rf-deposit-create-page',
  imports: [
    FormField,
    RfButton,
    RfDateOnlyPipe,
    RfField,
    RfFieldControl,
    RfNotice,
    RfSkeleton,
    RouterLink,
    SavedNotice,
  ],
  providers: [AfterWrite, AssetsApi, DepositWriter],
  templateUrl: './deposit-create-page.html',
  styleUrl: './deposit-create-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepositCreatePage {
  protected readonly assetsApi = inject(AssetsApi);
  protected readonly afterWrite = inject(AfterWrite);
  private readonly writer = inject(DepositWriter);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly portfolio = inject(PortfolioStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly session = inject(Session);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly errorNotice = viewChild(RfNotice);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly dateOnly = new RfDateOnlyPipe();

  private readonly incomingAssetId = this.route.snapshot.queryParamMap.get('investimento');
  /** Lido já na criação: depois de a lista carregar, a navegação terminou. */
  private readonly draft = this.readDraft();
  private readonly openForm = inject(InterruptedForm).open(() => this.content());
  /** O que a pessoa tinha preenchido antes de a sessão se perder (T-397 e T-399). */
  private readonly recovered = this.openForm.recover('create-deposit', this.incomingAssetId ?? '');
  /** Some quando um envio sai de verdade: barrado pela validação, o que há para conferir continua valendo. */
  protected readonly recoveredNotice = signal(
    this.recovered === null ? null : recoveredNotice('create-deposit', this.recovered),
  );
  /** Com um envio sem resposta: conferir em outra aba, sem perder o que voltou. */
  protected readonly recoveredLink = signal(
    this.recovered === null ? null : recoveredLink('create-deposit', '', this.recovered),
  );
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
      const recovered = (this.recovered?.values ?? {}) as Partial<DepositFormValue>;
      const chosen = this.assets().find((asset) => asset.id === recovered.assetId);
      this.model.set({
        assetId: chosen?.id ?? this.returnAsset()?.id ?? '',
        investedAmount: recovered.investedAmount ?? this.draft.investedAmount,
        applicationDate: recovered.applicationDate ?? this.draft.applicationDate,
      });
    });
    effect(() => {
      const notice = this.errorNotice();
      if (notice && this.errorMessage()) notice.focus();
    });
  }

  /**
   * O rascunho da navegação ou, quando a porta da sessão cria a página depois de ela terminar, o do histórico. O de outra
   * conta ou de outra sessão (depois de sair ou de recarregar) é ignorado e apagado.
   */
  private readDraft(): ReturnType<typeof readDepositDraft> {
    const accountId = this.session.user()?.id ?? null;
    const sessionMark = this.session.sessionMark();
    const state: unknown = this.router.currentNavigation()?.extras.state ?? this.location.getState();
    if (isForeignDraft(state, accountId, sessionMark)) {
      this.location.replaceState(this.location.path(true), '', withoutDraft(this.location.getState()));
    }
    return readDepositDraft(state, accountId, sessionMark);
  }

  /**
   * Apaga o rascunho da entrada do histórico já no envio, e devolve como repô-lo. Depois de gravado, "Voltar" mostraria de
   * novo o valor, com os valores escondidos ou não. Esperar a resposta não serve: quem sai da tela com o envio em andamento
   * já está em outra entrada. Se o envio falha, só a própria tela o repõe.
   */
  private forgetDraft(): () => void {
    if (typedValues(this.draft) === null) return () => undefined;
    const state = this.location.getState();
    this.location.replaceState(this.location.path(true), '', withoutDraft(state));
    return () => {
      if (!this.destroyRef.destroyed) this.location.replaceState(this.location.path(true), '', state);
    };
  }

  /** O que esta tela tem a guardar se a sessão se perder agora. */
  private content(): FormContent {
    const target = this.incomingAssetId ?? '';
    const url = target === '' ? '/depositos/novo' : `/depositos/novo?investimento=${encodeURIComponent(target)}`;
    let values: TypedValues | null;
    if (this.initializedFromQuery) {
      const { assetId, investedAmount, applicationDate } = this.model();
      // Só o investimento que já veio escolhido pelo endereço não é nada digitado.
      const untouched = !investedAmount && !applicationDate && assetId === (this.returnAsset()?.id ?? '');
      values = untouched ? null : typedValues({ assetId, investedAmount, applicationDate });
    } else {
      // A lista ainda não chegou: vale o que veio para preencher.
      values = this.recovered?.values ?? typedValues(this.draft);
    }
    return { screen: 'create-deposit', target, url, values, investmentSaved: this.recovered?.investmentSaved };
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
    this.recoveredNotice.set(null);
    this.saving.set(true);
    const restoreDraft = this.forgetDraft();
    try {
      await this.openForm.send('create-deposit', 'POST', '/api/Positions', () =>
        firstValueFrom(
          this.writer.create({
            assetId: value.assetId,
            investedAmount,
            applicationDate: value.applicationDate,
          }),
        ),
      );
    } catch (error: unknown) {
      restoreDraft();
      this.saving.set(false);
      const apiError = toApiError(error);
      const fields = formFieldsForError(apiError, DEPOSIT_FIELDS);
      if (fields.length > 0) {
        this.externalErrors.set(Object.fromEntries(fields.map((field) => [field, apiError.message])));
        this.focusField(fields[0]);
      } else {
        this.errorMessage.set(writeErrorMessage(apiError, 'create-deposit'));
      }
      return;
    }
    // Gravado: `saving` fica ligado, e nada mais é enviado daqui.
    this.openForm.saved(`/investimentos/${encodeURIComponent(value.assetId)}`);
    if (this.portfolio.summary() !== null) this.portfolio.reload();
    await this.afterWrite.open({
      kind: 'deposit',
      commands: ['/investimentos', value.assetId],
      confirmation: 'Depósito registrado.',
    });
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
