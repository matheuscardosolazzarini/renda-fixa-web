import { DOCUMENT, Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { type DepositDraftState, depositDraftState } from '../../../core/deposits/deposit-draft';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { formFieldsForError } from '../../../core/http/form-fields';
import { writeErrorMessage } from '../../../core/http/write-error-message';
import { AfterWrite } from '../../../core/layout/after-write';
import { SavedNotice } from '../../../core/layout/saved-notice/saved-notice';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { type FormContent, InterruptedForm, type TypedValues } from '../../../core/session/interrupted-form';
import { recoveredLink, recoveredNotice } from '../../../core/session/interrupted-texts';
import { Session } from '../../../core/session/session';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { type CreateInvestmentRequest, InvestmentWriter } from '../data/investment-writer';
import { InvestmentForm, type InvestmentFormSubmission, type InvestmentFormValue } from '../components/investment-form';

/** Os campos do investimento nesta tela, na ordem em que aparecem. */
const ASSET_FIELDS = ['name', 'assetType', 'issuer', 'indexType', 'rate', 'issueDate', 'maturityDate'] as const;

const CONNECTION_MESSAGE =
  'O investimento foi salvo. Não tivemos resposta sobre o depósito: confira no investimento se ele já aparece antes de registrar de novo.';
const GONE_MESSAGE = 'O investimento foi salvo, mas foi excluído antes do registro do depósito.';

/** O investimento que este cadastro já salvou, e o que foi digitado do primeiro depósito. */
interface SavedAsset {
  id: string;
  investedAmount: string;
  applicationDate: string;
  /** Excluído em outra aba: não há mais onde registrar o depósito. */
  gone: boolean;
}

/** Só o que a pessoa digitou ou mudou no cadastro. */
function typedValues(typed: InvestmentFormValue): TypedValues | null {
  const entries = Object.entries(typed).filter(([name, value]) =>
    // A caixa do primeiro depósito já vem marcada: só desmarcá-la é uma escolha.
    name === 'firstDeposit' ? value === false : value !== '' && value !== null,
  ) as [string, string | boolean][];
  return entries.length === 0 ? null : Object.fromEntries(entries);
}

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
  imports: [InvestmentForm, RfButton, RfNotice, RouterLink, SavedNotice],
  providers: [AfterWrite, InvestmentWriter],
  templateUrl: './investment-create-page.html',
  styleUrl: './investment-create-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvestmentCreatePage {
  private readonly document = inject(DOCUMENT);
  private readonly location = inject(Location);
  protected readonly afterWrite = inject(AfterWrite);
  private readonly writer = inject(InvestmentWriter);
  private readonly portfolio = inject(PortfolioStore);
  private readonly session = inject(Session);
  private readonly form = viewChild(InvestmentForm);
  private readonly errorNotice = viewChild(RfNotice);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly openForm = inject(InterruptedForm).open(() => this.content());
  private readonly recovered = this.openForm.recover('create-investment', '');
  private savedAsset: SavedAsset | null = null;

  /** O que a pessoa tinha digitado antes de a sessão se perder (T-397). */
  protected readonly recoveredValues = (this.recovered?.values ?? {}) as Partial<InvestmentFormValue>;
  /** Some quando um envio sai de verdade: barrado pela validação, o que há para conferir continua valendo. */
  protected readonly recoveredNotice = signal(
    this.recovered === null ? null : recoveredNotice('create-investment', this.recovered),
  );
  /** Com um envio sem resposta: conferir em outra aba, sem perder o que voltou. */
  protected readonly recoveredLink = signal(
    this.recovered === null ? null : recoveredLink('create-investment', '', this.recovered),
  );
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
  protected readonly depositLinkState = signal<DepositDraftState>({});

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

  protected onSubmitAttempt(): void {
    this.errorMessage.set(null);
  }

  protected async create(submission: InvestmentFormSubmission): Promise<void> {
    if (this.saving()) return;
    if (submission.assetType === undefined || submission.indexType === undefined) return;
    this.recoveredNotice.set(null);
    this.saving.set(true);
    const assetId = await this.sendAsset({
      name: submission.name,
      issuer: submission.issuer,
      assetType: submission.assetType,
      indexType: submission.indexType,
      rate: submission.rate,
      issueDate: submission.issueDate,
      maturityDate: submission.maturityDate,
    });
    if (assetId === null) {
      this.saving.set(false);
      return;
    }

    const { investedAmount, applicationDate } = submission;
    if (investedAmount === undefined || applicationDate === undefined) {
      await this.finish(assetId, 'Investimento cadastrado.');
      return;
    }

    // A partir daqui, o que se guarda é o depósito deste investimento, nunca o cadastro (T-399).
    this.savedAsset = {
      id: assetId,
      investedAmount: submission.investedAmountText ?? investedAmount,
      applicationDate,
      gone: false,
    };
    try {
      await this.openForm.send('create-deposit', 'POST', '/api/Positions', () =>
        firstValueFrom(this.writer.createDeposit({ assetId, investedAmount, applicationDate })),
      );
    } catch (error: unknown) {
      this.showPartialFailure(toApiError(error), this.savedAsset);
      this.saving.set(false);
      return;
    }
    await this.finish(assetId, 'Investimento cadastrado com o primeiro depósito.');
  }

  /** Cadastra e devolve o id, ou mostra o erro e devolve `null`. */
  private async sendAsset(request: CreateInvestmentRequest): Promise<string | null> {
    try {
      const asset = await this.openForm.send('create-investment', 'POST', '/api/Assets', () =>
        firstValueFrom(this.writer.create(request)),
      );
      if (!asset.id) throw new Error('A resposta da API não trouxe o identificador do investimento.');
      return asset.id;
    } catch (error: unknown) {
      const apiError = toApiError(error);
      const fields = formFieldsForError(apiError, ASSET_FIELDS);
      if (fields.length > 0) {
        this.form()?.showExternalErrors(fields.map((field) => ({ field, message: apiError.message })));
      } else {
        this.errorMessage.set(writeErrorMessage(apiError, 'create-investment'));
      }
      return null;
    }
  }

  /** Tudo gravado: `saving` fica ligado, e nada mais é enviado daqui. */
  private async finish(assetId: string, confirmation: string): Promise<void> {
    this.openForm.saved(`/investimentos/${assetId}`);
    this.reloadPortfolio();
    await this.afterWrite.open({ kind: 'investment', commands: ['/investimentos', assetId], confirmation });
  }

  /** O que esta tela tem a guardar se a sessão se perder agora. */
  private content(): FormContent {
    const saved = this.savedAsset;
    if (saved === null) {
      const typed = this.form()?.typed();
      return {
        screen: 'create-investment',
        target: '',
        url: '/investimentos/novo',
        values: typed === undefined ? null : typedValues(typed),
      };
    }
    const { id: assetId, investedAmount, applicationDate, gone } = saved;
    return {
      screen: 'create-deposit',
      target: assetId,
      url: gone ? '/investimentos' : `/depositos/novo?investimento=${encodeURIComponent(assetId)}`,
      values: gone ? null : { assetId, investedAmount, applicationDate },
      investmentSaved: true,
    };
  }

  private showPartialFailure(error: ApiError, saved: SavedAsset): void {
    const assetId = saved.id;
    saved.gone = !error.connection && error.status === 404;
    this.reloadPortfolio();
    this.depositConnection.set(error.connection);
    this.depositRefused.set(isRefusedWithoutField(error));
    this.investmentGone.set(saved.gone);
    this.depositErrorMessage.set(partialFailureMessage(error));
    this.savedAssetId.set(assetId);
    this.depositLinkState.set(
      depositDraftState(
        { investedAmount: saved.investedAmount, applicationDate: saved.applicationDate },
        this.session.user()?.id ?? null,
        this.session.sessionMark(),
      ),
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
