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
import { Router } from '@angular/router';
import { readErrorMessage } from '../../../core/http/read-error-message';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { IndexCard } from '../components/index-card/index-card';
import { IndexChart } from '../components/index-chart/index-chart';
import { PeriodPicker } from '../components/period-picker/period-picker';
import { periodAnnouncement } from '../data/index-presentation';
import type { IndexKind } from '../data/index.models';
import { IndexesApi } from '../data/indexes-api';
import { parsePeriod, periodQuery, twelveMonthsPeriod, type IndexPeriod } from '../data/period';

/**
 * CDI e inflação (`/cdi-e-inflacao`): os dois acumulados do período, o mês a mês de cada um e a escolha do período, que
 * fica na URL (D-09). Lê `?periodo`, `?de` e `?ate`; o `IndexesApi` (só desta página, D-04) lê a API e entrega o estado de
 * cada indicador; os componentes de `components/` só desenham. O `<h1>` e a escolha do período ficam fora dos ramos de
 * estado: são os mesmos elementos em todos eles, para a troca de período não tirar o foco do controle usado.
 */
@Component({
  selector: 'rf-cdi-and-inflation-page',
  imports: [IndexCard, IndexChart, PeriodPicker, RfButton, RfNotice],
  providers: [IndexesApi],
  templateUrl: './cdi-and-inflation-page.html',
  styleUrl: './cdi-and-inflation-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CdiAndInflationPage {
  private readonly router = inject(Router);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly today = inject(TODAY);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly picker = viewChild(PeriodPicker);

  protected readonly indexes = inject(IndexesApi);

  /** Os parâmetros crus da URL, ligados pelo `withComponentInputBinding()`. */
  readonly periodo = input<string | undefined>();
  readonly de = input<string | undefined>();
  readonly ate = input<string | undefined>();

  private readonly parsed = computed(() =>
    parsePeriod({ periodo: this.periodo(), de: this.de(), ate: this.ate() }, this.today()),
  );

  /** O período em uso, já validado; a URL inválida vale como "12 meses". */
  protected readonly period = computed(() => this.parsed().period);
  protected readonly todayValue = computed(() => this.today());

  /** Os dois indicadores sem resposta: um aviso só no alto dos cartões (UI-04). */
  protected readonly noResponseMessage = computed(() => {
    const error = this.indexes.cdi().error;
    return this.indexes.noResponse() && error !== null ? readErrorMessage(error, 'indexes') : null;
  });

  private previousKey: string | null = null;

  constructor() {
    this.indexes.connect(this.period);

    // URL com parâmetro inválido: volta ao padrão sem empilhar histórico e sem chamar a API com ele.
    effect(() => {
      if (this.parsed().normalizeUrl) {
        void this.router.navigate([], {
          queryParams: { periodo: null, de: null, ate: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }
    });

    // Qualquer troca de período depois da primeira (atalho, formulário, Voltar e Avançar do navegador).
    effect(() => {
      const period = this.period();
      untracked(() => {
        const key = `${period.from}|${period.to}`;
        if (this.previousKey !== null && this.previousKey !== key) {
          void this.announcer.announce(periodAnnouncement(period), 'polite');
        }
        this.previousKey = key;
      });
    });
  }

  protected changePeriod(period: IndexPeriod): void {
    void this.router.navigate([], {
      queryParams: { periodo: null, de: null, ate: null, ...periodQuery(period) },
      queryParamsHandling: 'merge',
    });
  }

  /** "Ver os últimos 12 meses": o botão some com a troca, então o foco vai ao primeiro atalho. */
  protected useDefaultPeriod(): void {
    this.changePeriod(twelveMonthsPeriod(this.today()));
    this.picker()?.focusShortcuts();
  }

  /** "Escolher outras datas" (400): abre o formulário com o foco no "De". */
  protected chooseOtherDates(): void {
    this.picker()?.openAndFocusFrom();
  }

  protected retry(kind: IndexKind): void {
    this.indexes.reload(kind);
  }

  /** O aviso único some ao recarregar: o foco vai ao título, como na Início, para não cair no `<body>`. */
  protected retryAll(): void {
    this.indexes.reloadAll();
    const heading = this.heading().nativeElement;
    heading.setAttribute('tabindex', '-1');
    heading.focus();
  }
}
