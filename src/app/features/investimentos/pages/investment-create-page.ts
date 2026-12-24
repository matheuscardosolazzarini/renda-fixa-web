import { DOCUMENT, Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { type DepositDraft, depositDraftState } from '../../../core/deposits/deposit-draft';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { formFieldsForError } from '../../../core/http/form-fields';
import { writeErrorMessage } from '../../../core/http/write-error-message';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { InvestmentWriter } from '../data/investment-writer';
import { InvestmentForm, type InvestmentFormSubmission } from '../components/investment-form';

/** Os campos do investimento nesta tela, na ordem em que aparecem. */
const ASSET_FIELDS = ['name', 'assetType', 'issuer', 'indexType', 'rate', 'issueDate', 'maturityDate'] as const;

const CONNECTION_MESSAGE =
  'O investimento foi salvo. Não tivemos resposta sobre o depósito: confira no investimento se ele já aparece antes de registrar de novo.';
const GONE_MESSAGE = 'O investimento foi salvo, mas foi excluído antes do registro do depósito.';

/** Recusa sem campo (a carteira cheia, por exemplo): nada do que a pessoa digitou resolve, então repetir não adianta. */
function isRefusedWithoutField(error: ApiError): boolean {
  return error.status === 400 && error.fields.length === 0;
}

/** A causa vem antes da instrução: quem lê já sabe o que houve quando chega em "Registre o depósito de novo". */
function partialFailureMessage(error: ApiError): string {
  if (error.connection) return CONNECTION_MESSAGE;
  if (error.status === 404) return GONE_MESSAGE;
  const cause = error.status === 400 ? error.message : writeErrorMessage(error, 'partial-deposit');
  const message = `O investimento foi salvo, mas o depósito não. ${cause}`;
  return isRefusedWithoutField(error) ? message : `${message} Registre o depósito de novo.`;
}

@Component({
  selector: 'rf-investment-create-page',
  imports: [InvestmentForm, RfButton, RfNotice, RouterLink],
  providers: [InvestmentWriter],
  templateUrl: './investment-create-page.html',
  styleUrl: './investment-create-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvestmentCreatePage {
  private readonly document = inject(DOCUMENT);
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly writer = inject(InvestmentWriter);
  private readonly portfolio = inject(PortfolioStore);
  private readonly form = viewChild(InvestmentForm);
  private readonly errorNotice = viewChild(RfNotice);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly partialFailure = signal(false);
  protected readonly depositErrorMessage = signal<string | null>(null);
  protected readonly depositConnection = signal(false);
  /** A API recusou o depósito sem apontar um campo: a tela não oferece registrá-lo de novo. */
  protected readonly depositRefused = signal(false);
  /** O depósito voltou 404: o investimento foi excluído em outra aba, então não há para onde levar o link. */
  protected readonly investmentGone = signal(false);
  protected readonly savedAssetId = signal('');
  /** O valor e a data digitados vão no `state` do link do depósito, e não na URL. */
  protected readonly depositLinkState = signal<Record<string, DepositDraft>>({});

  constructor() {
    effect(() => {
      const notice = this.errorNotice();
      if (notice && this.errorMessage()) notice.focus();
    });
    effect(() => {
      const heading = this.heading();
      if (heading && this.partialFailure()) {
        heading.nativeElement.setAttribute('tabindex', '-1');
        heading.nativeElement.focus();
      }
    });
  }

  protected async create(submission: InvestmentFormSubmission): Promise<void> {
    if (this.saving()) return;
    if (submission.assetType === undefined || submission.indexType === undefined) return;
    this.saving.set(true);
    try {
      const assetRequest = {
        name: submission.name,
        issuer: submission.issuer,
        assetType: submission.assetType,
        indexType: submission.indexType,
        rate: submission.rate,
        issueDate: submission.issueDate,
        maturityDate: submission.maturityDate,
      };
      const asset = await firstValueFrom(this.writer.create(assetRequest));
      if (!asset.id) throw new Error('A resposta da API não trouxe o identificador do investimento.');
      if (submission.investedAmount === undefined || submission.applicationDate === undefined) {
        this.reloadPortfolio();
        await this.router.navigate(['/investimentos', asset.id], {
          state: { confirmation: 'Investimento cadastrado.' },
        });
        return;
      }

      try {
        await firstValueFrom(
          this.writer.createDeposit({
            assetId: asset.id,
            investedAmount: submission.investedAmount,
            applicationDate: submission.applicationDate,
          }),
        );
        this.reloadPortfolio();
        await this.router.navigate(['/investimentos', asset.id], {
          state: { confirmation: 'Investimento cadastrado com o primeiro depósito.' },
        });
      } catch (error: unknown) {
        this.showPartialFailure(toApiError(error), asset.id, submission);
      }
    } catch (error: unknown) {
      const apiError = toApiError(error);
      const fields = formFieldsForError(apiError, ASSET_FIELDS);
      if (fields.length > 0) {
        this.form()?.showExternalErrors(fields.map((field) => ({ field, message: apiError.message })));
      } else {
        this.errorMessage.set(writeErrorMessage(apiError, 'create-investment'));
      }
    } finally {
      this.saving.set(false);
    }
  }

  private showPartialFailure(error: ApiError, assetId: string, submission: InvestmentFormSubmission): void {
    this.reloadPortfolio();
    this.depositConnection.set(error.connection);
    this.depositRefused.set(isRefusedWithoutField(error));
    this.investmentGone.set(!error.connection && error.status === 404);
    this.depositErrorMessage.set(partialFailureMessage(error));
    this.savedAssetId.set(assetId);
    this.depositLinkState.set(
      depositDraftState({
        investedAmount: submission.investedAmountText ?? submission.investedAmount ?? '',
        applicationDate: submission.applicationDate ?? '',
      }),
    );
    this.partialFailure.set(true);
    // F5 e Voltar não podem reabrir o formulário vazio (duplicaria o título): a entrada do histórico passa a apontar
    // para o Detalhe do título salvo, ou para a lista se ele sumiu. A tela visível não muda (QA-W4-03).
    const target = this.investmentGone() ? '/investimentos' : `/investimentos/${assetId}`;
    this.location.replaceState(target, '', this.document.defaultView?.history.state);
  }

  private reloadPortfolio(): void {
    if (this.portfolio.summary() !== null) this.portfolio.reload();
  }
}
