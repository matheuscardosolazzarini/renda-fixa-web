import { LiveAnnouncer } from '@angular/cdk/a11y';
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
import { Router, RouterLink } from '@angular/router';
import { isTreasuryBeforeMaturity } from '../../../core/portfolio/investment-status';
import {
  estimatedNotice,
  projectedNotice,
  TREASURY_NOTE,
  valuesAnnouncement,
} from '../../../core/portfolio/portfolio-notices';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { parseReferenceDate } from '../../../core/portfolio/reference-date';
import { referenceDateTexts } from '../../../core/portfolio/reference-date-texts';
import { AccountSwitch } from '../../../core/session/account-switch';
import { InterruptedForm } from '../../../core/session/interrupted-form';
import { switchedNotice } from '../../../core/session/interrupted-texts';
import { HiddenAmountsNote } from '../../../core/preferences/hidden-amounts-note';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { RfReferenceDate } from '../../../shared/ui/rf-reference-date/rf-reference-date';
import { HomeBreakdown } from '../components/home-breakdown';
import { HomeSkeleton } from '../components/home-skeleton';
import { HomeSummary } from '../components/home-summary';
import { InvestmentCard } from '../components/investment-card';

const HOME_TITLE = 'Início';
const WELCOME_TITLE = 'Comece pelo seu primeiro investimento';

/**
 * A Início (`/inicio`): quanto a pessoa recebe se resgatar tudo, o que rendeu e a lista de investimentos, numa data
 * (CA-01 a CA-05). Lê o `?data=` da URL e o `PortfolioStore`; os componentes de `components/` só desenham. O `<h1>` e o
 * seletor de data ficam fora dos ramos de estado: são os mesmos elementos em todos eles, para a troca de data não
 * destruir o campo nem tirar o foco dele.
 */
@Component({
  selector: 'rf-home-page',
  imports: [
    HiddenAmountsNote,
    HomeBreakdown,
    HomeSkeleton,
    HomeSummary,
    InvestmentCard,
    RfButton,
    RfDateOnlyPipe,
    RfNotice,
    RfReferenceDate,
    RouterLink,
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly router = inject(Router);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly today = inject(TODAY);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly dateSelector = viewChild(RfReferenceDate);

  protected readonly store = inject(PortfolioStore);
  protected readonly treasuryNote = TREASURY_NOTE;
  /** O e-mail da conta que a aba passou a mostrar, quando ela mudou em outra aba. */
  protected readonly switchedTo = inject(AccountSwitch).take();
  private readonly droppedForm = this.switchedTo === null ? null : inject(InterruptedForm).takeSwitchNote();
  /** O que havia num formulário da conta anterior, para o mesmo aviso. */
  protected readonly droppedNotice = this.droppedForm === null ? '' : switchedNotice(this.droppedForm);

  /** O `?data=` cru da URL, ligado pelo `withComponentInputBinding()`. */
  readonly data = input<string | undefined>();

  /** A data já validada; `null` pede o padrão da API. */
  protected readonly referenceDate = computed(() => parseReferenceDate(this.data()));

  /**
   * Primeira visita (CA-02): a carteira veio vazia de um pedido sem data. Decide pela data do pedido que gerou o
   * `summary` e só com a resposta carregada: na troca "com data" para "sem data" o `summary` ainda é o da data antiga, e
   * a URL já está sem ela; olhar a URL aqui mostraria o convite por um instante e destruiria o seletor (e o foco nele).
   */
  protected readonly welcome = computed(
    () => this.store.status() === 'loaded' && this.store.isEmpty() && this.store.summaryRequestedDate() === null,
  );

  protected readonly view = computed<'error' | 'loading' | 'empty' | 'data'>(() => {
    if (this.store.status() === 'error') {
      return 'error';
    }
    if (this.store.summary() === null) {
      return 'loading';
    }
    return this.store.isEmpty() ? 'empty' : 'data';
  });

  /** Há uma resposta a caminho. No primeiro carregamento aparece o esqueleto; nas trocas, os valores anteriores ficam. */
  protected readonly busy = computed(() => this.store.status() === 'loading' || this.store.status() === 'idle');

  protected readonly title = computed(() => (this.welcome() ? WELCOME_TITLE : HOME_TITLE));

  /** A data que o campo mostra: a da URL ou, sem ela, a que a API usou. */
  protected readonly selectorValue = computed(() => this.referenceDate() ?? this.store.usedDate());

  /** Os textos que dependem da data usada em relação a hoje. */
  protected readonly texts = computed(() => {
    const used = this.store.usedDate();
    return used === null ? null : referenceDateTexts(used, this.today());
  });

  /** Algum valor da resposta é estimado ou projetado (UI-09): "cerca de" no número e no "ficou para você". */
  protected readonly approximate = computed(
    () =>
      this.store.isProjected() ||
      this.store.investments().some((investment) => investment.isEstimated || investment.isProjected),
  );

  /** Algum investimento é Tesouro antes do vencimento (CA-17): asterisco no número e a nota depois da lista. */
  protected readonly hasTreasuryNote = computed(() => {
    const used = this.store.usedDate();
    return used !== null && this.store.investments().some((item) => isTreasuryBeforeMaturity(item.asset, used));
  });

  /** Os avisos de informação (CA-03): estimado e projetado, os dois quando os dois. */
  protected readonly notices = computed<string[]>(() => {
    const used = this.store.usedDate();
    const notices: string[] = [];
    if (this.store.isEstimated()) {
      notices.push(estimatedNotice(this.store.estimatedNames().filter((name): name is string => name !== null)));
    }
    if (used !== null && this.store.isProjected()) {
      notices.push(projectedNotice(used));
    }
    return notices;
  });

  /** O `?data=` atual para os links dos cartões (UI-08); `null` quando a URL não tem data. */
  protected readonly detailQuery = computed(() => {
    const date = this.referenceDate();
    return date === null ? null : { data: date };
  });

  /** Uma troca de data ou um "Tentar de novo" está a caminho: ao terminar, o leitor de tela é avisado. */
  private announceWhenLoaded = false;
  private previousDate: string | null | undefined;

  constructor() {
    // A assinatura do `rxMethod` fica no contexto da página e acaba com ela.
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
      const status = this.store.status();
      untracked(() => {
        const used = this.store.usedDate();
        if (status === 'loaded' && this.announceWhenLoaded && used !== null) {
          void this.announcer.announce(valuesAnnouncement(used, this.notices()), 'polite');
        }
        if (status === 'loaded' && this.announceWhenLoaded && this.welcome()) {
          // O seletor some na primeira visita; o foco, que estava nele, vai para o <h1> em vez de cair no <body>.
          this.focusHeading();
        }
        if (status === 'loaded' || status === 'error') {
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

  /** "Tentar de novo": repete o pedido e leva o foco ao título, porque o botão some e o foco não pode se perder. */
  protected retry(): void {
    this.announceWhenLoaded = true;
    this.store.reload();
    this.focusHeading();
  }

  private focusHeading(): void {
    const heading = this.heading().nativeElement;
    // Focável por script, fora da ordem do Tab; sem anel quando o foco não é `:focus-visible`.
    heading.setAttribute('tabindex', '-1');
    heading.focus();
  }
}
