import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Location, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { HOME_LINK_LABEL } from '../../../core/layout/navigation-texts';
import { describeInvestment, isTaxExempt } from '../../../core/portfolio/investment-description';
import { isMatured, isTreasuryBeforeMaturity, maturityText } from '../../../core/portfolio/investment-status';
import {
  estimatedNotice,
  maturedNotice,
  projectedNotice,
  valuesAnnouncement,
} from '../../../core/portfolio/portfolio-notices';
import type { PositionProjection } from '../../../core/portfolio/portfolio.models';
import { parseReferenceDate } from '../../../core/portfolio/reference-date';
import { referenceDateTexts } from '../../../core/portfolio/reference-date-texts';
import { HiddenAmountsNote } from '../../../core/preferences/hidden-amounts-note';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { RfReferenceDate } from '../../../shared/ui/rf-reference-date/rf-reference-date';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';
import { DetailDeposits } from '../components/detail-deposits';
import { DetailMaturity, type MaturityError } from '../components/detail-maturity';
import { DetailProjectionChart } from '../components/detail-projection-chart';
import { DetailRuler } from '../components/detail-ruler';
import { DetailSkeleton } from '../components/detail-skeleton';
import { DetailToday } from '../components/detail-today';
import { DetailQuery, InvestmentDetail } from '../data/investment-detail';
import { consumeConfirmation } from '../data/confirmation';
import { Session } from '../../../core/session/session';
import { sortDeposits } from '../data/deposit-texts';
import { pointOf, type ProjectionPoint } from '../data/projection-points';

const DEFAULT_TITLE = 'Investimento';
const NOT_FOUND_TITLE = 'Investimento não encontrado';
const NOT_FOUND_STATUS = 404;

type View = 'notFound' | 'error' | 'loading' | 'empty' | 'data';

/** Algum depósito é estimado (`isEstimated`) ou projetado (`isProjected`): UI-09, "cerca de" e o aviso do caso. */
function anyApproximate(positions: readonly PositionProjection[]): boolean {
  return positions.some((position) => position.isEstimated || position.isProjected);
}

/**
 * O Detalhe do investimento (`/investimentos/:id`): quanto a pessoa recebe na data usada e no vencimento, depósito por
 * depósito, e quando o imposto cai (CA-14 a CA-17). Lê o `?data=` da URL e o `InvestmentDetail`, que é desta página (não
 * `root`). O `<h1>` e o seletor de data ficam fora dos ramos de estado: são os mesmos elementos em todos eles, para a
 * troca de data não destruir o campo nem tirar o foco dele (mesmo padrão da Início).
 */
@Component({
  selector: 'rf-investment-detail-page',
  imports: [
    DetailDeposits,
    DetailMaturity,
    DetailProjectionChart,
    DetailRuler,
    DetailSkeleton,
    DetailToday,
    HiddenAmountsNote,
    RfButton,
    RfDateOnlyPipe,
    RfNotice,
    RfReferenceDate,
    NgTemplateOutlet,
    RfSkeleton,
    RouterLink,
  ],
  providers: [InvestmentDetail],
  templateUrl: './investment-detail-page.html',
  styleUrl: './investment-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvestmentDetailPage {
  private readonly router = inject(Router);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly pageTitle = inject(Title);
  private readonly today = inject(TODAY);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly dateSelector = viewChild(RfReferenceDate);

  protected readonly detail = inject(InvestmentDetail);
  protected readonly confirmation = consumeConfirmation(
    this.router,
    inject(Location),
    undefined,
    inject(Session).user()?.id ?? null,
  );

  /** O `:id` da rota, ligado pelo `withComponentInputBinding()`. */
  readonly id = input.required<string>();
  /** O `?data=` cru da URL, ligado pelo `withComponentInputBinding()`. */
  readonly data = input<string | undefined>();

  /** A data já validada; `null` pede o padrão da API. */
  protected readonly referenceDate = computed(() => parseReferenceDate(this.data()));

  protected readonly homeLinkLabel = HOME_LINK_LABEL;

  protected readonly asset = this.detail.assetValue;
  protected readonly projection = this.detail.todayValue;
  protected readonly maturityProjection = this.detail.maturityValue;

  /** O `?data=` atual para o link da Início; `null` quando a URL não tem data. */
  protected readonly homeQuery = computed(() => {
    const date = this.referenceDate();
    return date === null ? null : { data: date };
  });

  private readonly assetError = computed<ApiError | null>(() => this.toError(this.detail.asset.error()));
  private readonly todayError = computed<ApiError | null>(() => this.toError(this.detail.today.error()));

  /**
   * O erro do cartão do vencimento (CA-14). Um 400 com `referenceDate` é o próprio vencimento fora do período que a API
   * calcula; o resto é falha. A mensagem da API não vai para o cartão, que não tem campo de data.
   *
   * No "Tentar de novo" o `httpResource` guarda o erro anterior até a resposta chegar: enquanto carrega não há erro, o
   * cartão mostra o esqueleto e, numa nova falha, o alerta nasce de novo e o leitor de tela o anuncia.
   */
  protected readonly maturityError = computed<MaturityError | null>(() => {
    const error = this.detail.maturity.isLoading() ? null : this.toError(this.detail.maturity.error());
    if (error === null) {
      return null;
    }
    return error.status === 400 && error.fields.includes('referenceDate') ? 'outOfRange' : 'failed';
  });

  /**
   * O erro da leitura do investimento ou da projeção de hoje (o que o "Tentar de novo" da tela repete). Com uma das duas
   * a caminho não há erro: o `httpResource` guarda o anterior até a resposta chegar, e a tela mostra o esqueleto. Numa
   * nova falha o alerta nasce de novo, e o leitor de tela o anuncia. O "não encontrado" não passa por aqui.
   */
  protected readonly readError = computed(() => (this.busy() ? null : (this.assetError() ?? this.todayError())));

  protected readonly view = computed<View>(() => {
    if (this.detail.invalidId() || this.assetError()?.status === NOT_FOUND_STATUS) {
      return 'notFound';
    }
    if (this.readError() !== null) {
      return 'error';
    }
    const projection = this.projection();
    if (this.asset() === null || projection === null) {
      return 'loading';
    }
    return (projection.positions ?? []).length === 0 ? 'empty' : 'data';
  });

  /** Há uma resposta a caminho. No primeiro carregamento aparece o esqueleto; nas trocas, os valores anteriores ficam. */
  protected readonly busy = computed(() => this.detail.asset.isLoading() || this.detail.today.isLoading());

  /** A data que o campo mostra: a da URL ou, sem ela, a que a API usou. */
  protected readonly selectorValue = computed(() => this.referenceDate() ?? this.projection()?.referenceDate ?? null);

  /** A data usada nos valores: o `referenceDate` da resposta. */
  protected readonly usedDate = computed(() => this.projection()?.referenceDate ?? null);

  /** O que o cabeçalho descreve: a resposta da API e, só enquanto ela não chega, o que uma lista já mostrou. */
  private readonly described = computed(() => this.asset() ?? (this.view() === 'loading' ? this.detail.known() : null));

  protected readonly title = computed(() => {
    switch (this.view()) {
      case 'notFound':
        return NOT_FOUND_TITLE;
      case 'error':
        return DEFAULT_TITLE;
      default:
        return this.described()?.name ?? DEFAULT_TITLE;
    }
  });

  protected readonly deposits = computed(() => sortDeposits(this.projection()?.positions ?? null));
  protected readonly oldestDeposit = computed(() => this.deposits()[0] ?? null);

  /**
   * "CDB · 100% do CDI" e "vence em dd/mm/aaaa · 2 depósitos" (sem os depósitos quando zero). São duas partes porque, onde
   * não cabem numa linha, cada uma tem a sua: a altura não depende do texto, e a chegada dele não empurra o resto.
   */
  protected readonly meta = computed(() => {
    const asset = this.described();
    if (asset === null) {
      return null;
    }
    const used = this.usedDate() ?? this.referenceDate() ?? this.today();
    const count = this.deposits().length;
    const due = maturityText(asset.maturityDate, used);
    const deposits = count === 1 ? '1 depósito' : `${String(count)} depósitos`;
    // LCI e LCA também dizem "sem Imposto de Renda": o texto nunca cabe numa linha só do celular, e quebra onde couber.
    const long = isTaxExempt(asset.assetType);
    return { long, what: describeInvestment(asset), when: count === 0 ? due : `${due} · ${deposits}` };
  });

  /** Os textos que dependem da data usada em relação a hoje. */
  protected readonly texts = computed(() => {
    const used = this.usedDate();
    return used === null ? null : referenceDateTexts(used, this.today());
  });

  protected readonly approximate = computed(() => anyApproximate(this.projection()?.positions ?? []));

  /**
   * Tesouro antes do vencimento (CA-17): asterisco no número e na tabela, e a nota logo depois. O gráfico usa a mesma
   * regra: com o Tesouro já vencido na data usada, nenhum ponto leva asterisco nem a nota (decisão do Matheus,
   * 21/12/2026, QA-W5-B02).
   */
  protected readonly treasuryNote = computed(() => {
    const asset = this.asset();
    const used = this.usedDate();
    return asset !== null && used !== null && isTreasuryBeforeMaturity(asset, used);
  });

  /** Os avisos de informação de hoje: estimado e projetado, os dois quando os dois. */
  protected readonly notices = computed<string[]>(() => {
    const asset = this.asset();
    const used = this.usedDate();
    const positions = this.projection()?.positions ?? [];
    const notices: string[] = [];
    if (asset !== null && positions.some((position) => position.isEstimated)) {
      notices.push(estimatedNotice([asset.name ?? 'este investimento']));
    }
    if (used !== null && positions.some((position) => position.isProjected)) {
      notices.push(projectedNotice(used));
    }
    return notices;
  });

  /** O cartão do vencimento só aparece com a data usada antes do vencimento; depois, é a frase "Venceu em" (RN-02). */
  protected readonly matured = computed(() => {
    const asset = this.asset();
    const used = this.usedDate();
    return asset !== null && used !== null && isMatured(asset.maturityDate, used);
  });

  protected readonly maturedText = computed(() => {
    const asset = this.asset();
    return this.matured() && asset !== null ? maturedNotice(asset.maturityDate) : null;
  });

  protected readonly maturityApproximate = computed(() => anyApproximate(this.maturityProjection()?.positions ?? []));

  /** O gráfico da projeção (decisão 1 da W5): carregando, com erro ou pronto. Não depende da data da URL. */
  protected readonly chart = this.detail.chart;

  /** Com os valores na tela o gráfico fica entre os cartões e os depósitos; sem depósito até a data, só pronto ou com erro. */
  protected readonly chartVisible = computed(() => {
    const status = this.chart().status;
    switch (this.view()) {
      case 'data':
        return status !== 'hidden';
      case 'empty':
        return status === 'ready' || status === 'error';
      default:
        return false;
    }
  });

  /**
   * O ponto de "hoje" do gráfico: o valor da projeção da data usada, com as flags dela. Investimento vencido não tem
   * marcador (a data usada alcançou o vencimento), nem data sem depósito.
   */
  protected readonly chartToday = computed<ProjectionPoint | null>(() => {
    const projection = this.projection();
    if (projection === null || this.matured() || (projection.positions ?? []).length === 0) {
      return null;
    }
    return pointOf(projection.referenceDate, projection);
  });

  /** O dia de hoje de verdade: o rótulo do marcador do gráfico é "hoje" quando a data usada é ele. */
  protected readonly todayDate = computed(() => this.today());

  /** Uma troca de data ou um "Tentar de novo" está a caminho: ao terminar, o leitor de tela é avisado. */
  private announceWhenLoaded = false;
  private previousDate: string | null | undefined;

  constructor() {
    // Os recursos ficam no injetor desta página e acabam com ela.
    this.detail.connect(computed<DetailQuery>(() => ({ id: this.id(), referenceDate: this.referenceDate() })));

    effect(() => {
      if (this.data() !== undefined && this.referenceDate() === null) {
        void this.router.navigate([], {
          queryParams: { data: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }
    });

    // O título da aba acompanha o <h1>: a rota não tem `title` fixo, que o `TitleStrategy` reporia a cada troca de data.
    effect(() => {
      this.pageTitle.setTitle(`${this.title()} — Rende`);
    });

    // Qualquer troca de data depois da primeira (campo, "Ver os valores mais recentes", Voltar e Avançar do navegador).
    effect(() => {
      const date = this.referenceDate();
      untracked(() => {
        if (this.previousDate !== undefined && this.previousDate !== date) {
          this.announceWhenLoaded = true;
        }
        this.previousDate = date;
      });
    });

    effect(() => {
      const status = this.detail.today.status();
      untracked(() => {
        const used = this.usedDate();
        if (status === 'resolved' && this.announceWhenLoaded && used !== null) {
          void this.announcer.announce(valuesAnnouncement(used, this.notices()), 'polite');
        }
        if (status === 'resolved' || status === 'error') {
          this.announceWhenLoaded = false;
        }
      });
    });
  }

  protected apply(date: string): void {
    void this.router.navigate([], { queryParams: { data: date }, queryParamsHandling: 'merge' });
  }

  /** UI-05: um 400 de leitura costuma ser data sem cotação; "Escolher outra data" leva o foco ao campo. */
  protected chooseAnotherDate(): void {
    this.dateSelector()?.focus();
  }

  protected showLatest(): void {
    void this.router.navigate([], { queryParams: { data: null }, queryParamsHandling: 'merge' });
  }

  /** "Tentar de novo": repete os pedidos e leva o foco ao título, porque o botão some e o foco não pode se perder. */
  protected retry(): void {
    this.announceWhenLoaded = true;
    this.detail.reload();
    const heading = this.heading().nativeElement;
    // Focável por script, fora da ordem do Tab; sem anel quando o foco não é `:focus-visible`.
    heading.setAttribute('tabindex', '-1');
    heading.focus();
  }

  protected retryMaturity(): void {
    this.detail.reloadMaturity();
  }

  protected retryChart(): void {
    this.detail.reloadPoints();
  }

  private toError(error: unknown): ApiError | null {
    return error === undefined || error === null ? null : toApiError(error);
  }
}
