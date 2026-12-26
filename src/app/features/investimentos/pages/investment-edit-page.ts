import { DOCUMENT } from '@angular/common';
import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  type OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { readInvestmentAsset } from '../../../core/assets/asset.models';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { formFieldsForError } from '../../../core/http/form-fields';
import { writeErrorMessage } from '../../../core/http/write-error-message';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { type FormContent, InterruptedForm, type RecoveredForm } from '../../../core/session/interrupted-form';
import { recoveredLink, recoveredNotice } from '../../../core/session/interrupted-texts';
import { Session } from '../../../core/session/session';
import { formatDecimalInput } from '../../../shared/format/decimal-input';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfConfirm } from '../../../shared/ui/rf-confirm-dialog/rf-confirm-dialog';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';
import { editErrorFields, type EditField } from '../data/edit-error-fields';
import { isInvestmentId } from '../data/investment-detail';
import { InvestmentWriter } from '../data/investment-writer';
import { InvestmentForm, type InvestmentFormSubmission, type InvestmentFormValue } from '../components/investment-form';

const NOT_FOUND_STATUS = 404;
/** Os campos que a edição envia, na ordem em que aparecem; tipo e indexador são só leitura. */
const EDIT_FIELDS: readonly EditField[] = ['name', 'issuer', 'rate', 'issueDate', 'maturityDate'];

@Component({
  selector: 'rf-investment-edit-page',
  imports: [InvestmentForm, RfButton, RfNotice, RfSkeleton, RouterLink],
  providers: [InvestmentWriter],
  templateUrl: './investment-edit-page.html',
  styleUrl: './investment-edit-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvestmentEditPage implements OnInit {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly writer = inject(InvestmentWriter);
  private readonly confirm = inject(RfConfirm);
  private readonly portfolio = inject(PortfolioStore);
  private readonly session = inject(Session);
  private readonly form = viewChild(InvestmentForm);
  private readonly errorNotice = viewChild<RfNotice>('errorNotice');
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly openForm = inject(InterruptedForm).open(() => this.content());
  /** O que a pessoa tinha mudado antes de a sessão se perder (T-397). */
  private readonly recovered = signal<RecoveredForm | null>(null);
  private readonly sent = signal(false);
  /** Some quando um envio sai de verdade: barrado pela validação, o que há para conferir continua valendo. */
  protected readonly recoveredNotice = computed(() => {
    const recovered = this.recovered();
    return recovered === null || this.sent() ? null : recoveredNotice('edit-investment', recovered);
  });

  /** Com um envio sem resposta: conferir em outra aba, sem perder o que voltou. */
  protected readonly recoveredLink = computed(() => {
    const recovered = this.recovered();
    return recovered === null ? null : recoveredLink('edit-investment', this.id(), recovered);
  });

  /** O identificador vindo da rota; a leitura ignora qualquer valor que não seja um GUID. */
  readonly id = input('');

  protected readonly asset = httpResource(
    () => {
      const id = this.id();
      return id && isInvestmentId(id) ? { url: `/api/Assets/${encodeURIComponent(id)}` } : undefined;
    },
    { parse: readInvestmentAsset },
  );
  protected readonly invalidId = computed(() => this.id() !== '' && !isInvestmentId(this.id()));
  protected readonly assetError = computed<ApiError | null>(() => {
    const error = this.asset.error();
    return error === undefined ? null : toApiError(error);
  });
  protected readonly notFound = computed(() => this.invalidId() || this.assetError()?.status === NOT_FOUND_STATUS);
  protected readonly title = computed(() => (this.notFound() ? 'Investimento não encontrado' : 'Editar investimento'));
  /** Ao reler, o `httpResource` guarda o erro anterior: enquanto carrega não há erro, e a tela mostra o esqueleto. */
  protected readonly readError = computed(() => (this.notFound() || this.asset.isLoading() ? null : this.assetError()));
  protected readonly value = computed(() => (this.asset.hasValue() ? this.asset.value() : null));
  /** O que o formulário mostra: o da API e, por cima, o que foi recuperado. */
  protected readonly initialValue = computed<Partial<InvestmentFormValue>>(() => ({
    ...this.loadedValue(),
    ...(this.recovered()?.values as Partial<InvestmentFormValue> | undefined),
  }));
  private readonly loadedValue = computed<Partial<InvestmentFormValue>>(() => {
    const asset = this.value();
    return asset === null
      ? {}
      : {
          name: asset.name ?? '',
          issuer: asset.issuer ?? '',
          assetType: isFormAssetType(asset.assetType) ? asset.assetType : null,
          indexType: isFormIndexType(asset.indexType) ? asset.indexType : null,
          rate: formatDecimalInput(asset.rate),
          issueDate: asset.issueDate,
          maturityDate: asset.maturityDate,
        };
  });

  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly errorStatus = signal<number | null>(null);
  protected readonly deleteErrorMessage = signal<string | null>(null);
  protected readonly deleteErrorStatus = signal<number | null>(null);
  protected readonly view = computed(() => {
    if (this.notFound()) return 'notFound';
    if (this.readError() !== null) return 'error';
    return this.value() === null ? 'loading' : 'data';
  });

  /**
   * O <h1> do carregamento e o do formulário são elementos diferentes (o do formulário fica no espaço do formulário):
   * se o foco estava no primeiro, passa para o segundo, em vez de cair para o <body> (QA-W4-02).
   */
  protected headingFocused = false;

  constructor() {
    effect(() => {
      const notice = this.errorNotice();
      if (notice && this.errorMessage()) notice.focus();
    });
    effect(() => {
      const heading = this.heading()?.nativeElement;
      if (heading === undefined || !this.headingFocused) return;
      const active = this.document.activeElement;
      if (active === heading) return;
      if (active !== null && active !== this.document.body) {
        this.headingFocused = false;
        return;
      }
      heading.setAttribute('tabindex', '-1');
      heading.focus();
    });
  }

  /** O `id` da rota só chega depois da construção. */
  ngOnInit(): void {
    this.recovered.set(this.openForm.recover('edit-investment', this.id()));
  }

  /** Só os campos mudados: o resto é dado da API, que não se guarda. */
  private content(): FormContent {
    const id = this.id();
    const loaded = this.loadedValue();
    const typed = this.form()?.typed();
    let values = this.recovered()?.values ?? null;
    if (this.value() !== null && typed !== undefined) {
      const changed = EDIT_FIELDS.filter((field) => typed[field] !== loaded[field]);
      values = changed.length === 0 ? null : Object.fromEntries(changed.map((field) => [field, typed[field]]));
    }
    return { screen: 'edit-investment', target: id, url: `/investimentos/${encodeURIComponent(id)}/editar`, values };
  }

  /** Foco no <h1> liga a regra; foco em qualquer outro elemento a encerra. Perder o foco por remoção do <h1> não conta. */
  protected trackHeadingFocus(event: FocusEvent): void {
    this.headingFocused = event.target === this.heading()?.nativeElement;
  }

  /** O aviso do topo é da tentativa anterior: cada envio começa sem ele, mesmo o que para na validação do formulário. */
  protected clearWriteError(): void {
    this.errorMessage.set(null);
    this.errorStatus.set(null);
  }

  protected async save(submission: InvestmentFormSubmission): Promise<void> {
    if (this.saving() || this.deleting()) return;
    this.sent.set(true);
    this.saving.set(true);
    try {
      const id = this.id();
      const result = await this.openForm.send('edit-investment', 'PUT', `/api/Assets/${encodeURIComponent(id)}`, () =>
        firstValueFrom(
          this.writer.update(id, {
            name: submission.name,
            issuer: submission.issuer,
            rate: submission.rate,
            issueDate: submission.issueDate,
            maturityDate: submission.maturityDate,
          }),
        ),
      );
      this.openForm.saved(`/investimentos/${encodeURIComponent(id)}`);
      this.reloadPortfolio();
      await this.router.navigate(['/investimentos', result.id ?? this.id()], {
        state: { confirmation: 'Alterações salvas.', accountId: this.session.user()?.id },
      });
    } catch (error: unknown) {
      const apiError = toApiError(error);
      const loadedAsset = this.value();
      const fields =
        loadedAsset === null ? [] : editErrorFields(formFieldsForError(apiError, EDIT_FIELDS), loadedAsset, submission);
      if (fields.length > 0) {
        this.form()?.showExternalErrors(fields.map((field) => ({ field, message: apiError.message })));
      } else {
        this.errorStatus.set(apiError.status);
        this.errorMessage.set(writeErrorMessage(apiError, 'edit-investment'));
      }
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const asset = this.value();
    if (asset === null || this.saving() || this.deleting()) return;
    const name = asset.name ?? 'este investimento';
    const confirmed = await firstValueFrom(
      this.confirm.open({
        title: `Excluir ${name}?`,
        message:
          'O investimento sai da sua lista. Não dá para desfazer. Só é possível excluir um investimento sem depósitos.',
        confirmLabel: 'Excluir investimento',
        cancelLabel: 'Cancelar',
      }),
    );
    if (!confirmed) return;

    this.deleting.set(true);
    this.deleteErrorMessage.set(null);
    try {
      await firstValueFrom(this.writer.remove(this.id()));
      this.openForm.saved('/investimentos');
      this.reloadPortfolio();
      await this.router.navigate(['/investimentos'], {
        state: { confirmation: `O investimento ${name} foi excluído.`, accountId: this.session.user()?.id },
      });
    } catch (error: unknown) {
      const apiError = toApiError(error);
      this.deleteErrorStatus.set(apiError.status);
      this.deleteErrorMessage.set(writeErrorMessage(apiError, 'delete-investment'));
    } finally {
      this.deleting.set(false);
    }
  }

  protected retry(): void {
    this.asset.reload();
    const heading = this.heading()?.nativeElement;
    heading?.setAttribute('tabindex', '-1');
    heading?.focus();
  }

  private reloadPortfolio(): void {
    if (this.portfolio.summary() !== null) this.portfolio.reload();
  }
}

function isFormAssetType(value: string | null): value is NonNullable<InvestmentFormValue['assetType']> {
  return value === 'Cdb' || value === 'Lci' || value === 'Lca' || value === 'TreasuryBond';
}

function isFormIndexType(value: string | null): value is NonNullable<InvestmentFormValue['indexType']> {
  return value === 'Cdi' || value === 'Ipca' || value === 'PreFixed';
}
