import { Location } from '@angular/common';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { AssetsApi } from '../../../core/assets/assets.api';
import type { InvestmentAsset } from '../../../core/assets/asset.models';
import { describeGain } from '../../../core/portfolio/gain';
import { describeInvestment } from '../../../core/portfolio/investment-description';
import { isMatured, isTreasuryBeforeMaturity } from '../../../core/portfolio/investment-status';
import { TREASURY_NOTE } from '../../../core/portfolio/portfolio-notices';
import type { InvestmentSummary } from '../../../core/portfolio/portfolio.models';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { parseReferenceDate } from '../../../core/portfolio/reference-date';
import { referenceDateTexts } from '../../../core/portfolio/reference-date-texts';
import { HiddenAmountsNote } from '../../../core/preferences/hidden-amounts-note';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfChoice, type ChoiceOption } from '../../../shared/ui/rf-choice/rf-choice';
import { RfMoney } from '../../../shared/ui/rf-money/rf-money';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { RfReferenceDate } from '../../../shared/ui/rf-reference-date/rf-reference-date';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';
import { RfTable } from '../../../shared/ui/rf-table/rf-table';
import { consumeConfirmation } from '../data/confirmation';
import { Session } from '../../../core/session/session';

interface InvestmentRow {
  asset: InvestmentAsset;
  investment: InvestmentSummary | null;
  description: string;
  maturity: string;
  matured: boolean;
  gain: ReturnType<typeof describeGain> | null;
  approximate: boolean;
  treasuryNote: boolean;
}

const FILTER_OPTIONS: readonly ChoiceOption[] = [
  { value: 'taxExempt', label: 'Sem Imposto de Renda' },
  { value: 'inflationProtected', label: 'Protege da inflação' },
];
const CURRENCY_LABEL = 'Você colocou';

/** Lista e filtra os títulos da API, combinando os valores prontos do consolidado da carteira (P6, D-04). */
@Component({
  selector: 'rf-investments-page',
  imports: [
    HiddenAmountsNote,
    RfButton,
    RfChoice,
    RfDateOnlyPipe,
    RfMoney,
    RfNotice,
    RfReferenceDate,
    RfSkeleton,
    RfTable,
    RouterLink,
  ],
  providers: [AssetsApi],
  templateUrl: './investments-page.html',
  styleUrl: './investments-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvestmentsPage {
  private readonly router = inject(Router);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly today = inject(TODAY);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly dateSelector = viewChild(RfReferenceDate);

  protected readonly store = inject(PortfolioStore);
  protected readonly assetsApi = inject(AssetsApi);
  protected readonly filters = signal<string[]>([]);
  protected readonly filterOptions = FILTER_OPTIONS;
  protected readonly currencyLabel = CURRENCY_LABEL;
  protected readonly confirmation = consumeConfirmation(
    this.router,
    inject(Location),
    undefined,
    inject(Session).user()?.id ?? null,
  );
  protected readonly treasuryNote = TREASURY_NOTE;

  /** O `?data=` cru da URL, ligado pelo `withComponentInputBinding()`. */
  readonly data = input<string | undefined>();
  protected readonly referenceDate = computed(() => parseReferenceDate(this.data()));
  protected readonly usedDate = computed(() => this.store.usedDate());
  protected readonly selectorValue = computed(() => this.referenceDate() ?? this.usedDate());
  protected readonly texts = computed(() => {
    const used = this.usedDate();
    return used === null ? null : referenceDateTexts(used, this.today());
  });
  protected readonly isToday = computed(() => this.usedDate() === this.today());

  protected readonly assets = computed(() => (this.assetsApi.list.hasValue() ? this.assetsApi.list.value() : []));
  protected readonly assetsError = computed<ApiError | null>(() => {
    const error = this.assetsApi.list.error();
    return error === undefined ? null : toApiError(error);
  });
  protected readonly portfolioError = computed(() => this.store.error());
  protected readonly loading = computed(
    () => this.assetsApi.list.isLoading() || this.store.status() === 'idle' || this.store.status() === 'loading',
  );
  protected readonly empty = computed(
    () =>
      !this.loading() && this.assetsError() === null && this.portfolioError() === null && this.assets().length === 0,
  );
  protected readonly rows = computed<InvestmentRow[]>(() => {
    const used = this.usedDate() ?? this.referenceDate() ?? this.today();
    const investments = this.store.investments();
    return this.assets().map((asset) => {
      const investment = investments.find((item) => item.asset.id === asset.id) ?? null;
      return {
        asset,
        investment,
        description: describeInvestment(asset),
        maturity: asset.maturityDate,
        matured: isMatured(asset.maturityDate, used),
        gain: investment === null ? null : describeGain(investment.totalNetYield),
        approximate: this.store.isProjected() || investment?.isEstimated === true || investment?.isProjected === true,
        treasuryNote: isTreasuryBeforeMaturity(asset, used),
      };
    });
  });
  protected readonly visibleRows = computed(() => {
    const active = this.filters();
    if (active.length === 0) return this.rows();
    return this.rows().filter(({ asset }) => {
      const taxExempt = active.includes('taxExempt') && (asset.assetType === 'Lci' || asset.assetType === 'Lca');
      const inflationProtected = active.includes('inflationProtected') && asset.indexType === 'Ipca';
      return taxExempt || inflationProtected;
    });
  });
  protected readonly valueColumn = computed(() => this.texts()?.column ?? 'Recebe hoje');
  protected readonly hasTreasuryNote = computed(() => this.visibleRows().some((row) => row.treasuryNote));
  protected readonly hasPortfolioData = computed(() => this.store.summary() !== null && this.portfolioError() === null);
  /** Alguma linha à vista tem valor: sem nenhum, não há o que ensinar a mostrar (UI-19). */
  protected readonly hasVisibleAmounts = computed(
    () => this.hasPortfolioData() && this.visibleRows().some((row) => row.investment !== null),
  );
  protected readonly portfolioBusy = computed(
    () => this.assetsApi.list.isLoading() || this.store.status() === 'loading' || this.store.status() === 'idle',
  );

  constructor() {
    this.store.load(this.referenceDate);
    effect(() => {
      if (this.data() !== undefined && this.referenceDate() === null) {
        void this.router.navigate([], {
          queryParams: { data: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }
    });
  }

  protected apply(date: string): void {
    void this.router.navigate([], { queryParams: { data: date }, queryParamsHandling: 'merge' });
  }

  protected showLatest(): void {
    void this.router.navigate([], { queryParams: { data: null }, queryParamsHandling: 'merge' });
  }

  protected chooseAnotherDate(): void {
    this.dateSelector()?.focus();
  }

  protected retry(): void {
    this.assetsApi.list.reload();
    this.store.reload();
    const heading = this.heading().nativeElement;
    heading.setAttribute('tabindex', '-1');
    heading.focus();
  }

  protected announceFilters(values: string[]): void {
    const total = this.rows().length;
    const count = this.visibleRows().length;
    const message =
      count === 0
        ? 'Nenhum investimento com esse filtro.'
        : values.length === 0
          ? total === 1
            ? 'Mostrando 1 investimento'
            : `Mostrando todos os ${String(total)} investimentos`
          : `Mostrando ${String(count)} de ${String(total)} investimentos`;
    void this.announcer.announce(message, 'polite');
  }

  protected clearFilters(): void {
    this.filters.set([]);
    untracked(() =>
      this.element.nativeElement.querySelector<HTMLButtonElement>('.rf-investments__filters button')?.focus(),
    );
    this.announceFilters([]);
  }

  protected countText(): string {
    const count = this.assets().length;
    return count === 1 ? '1 investimento' : `${String(count)} investimentos`;
  }
}
