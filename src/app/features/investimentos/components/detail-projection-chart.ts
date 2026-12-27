import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { estimatedNotice, TREASURY_NOTE } from '../../../core/portfolio/portfolio-notices';
import { AMOUNTS_HIDDEN } from '../../../shared/format/amounts-hidden';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfMoney } from '../../../shared/ui/rf-money/rf-money';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';
import { RfTable } from '../../../shared/ui/rf-table/rf-table';
import type { ChartState } from '../data/investment-detail';
import {
  placePoints,
  withToday,
  type DepositDay,
  type PlacedPoint,
  type ProjectionPoint,
} from '../data/projection-points';

const BASE_NOTE = 'Cada ponto é o que você receberia se resgatasse naquele dia. A linha só liga os pontos.';
const ERROR_MESSAGE = 'Não conseguimos carregar o gráfico.';
const RATE_LIMIT_MESSAGE = 'Muitas consultas em pouco tempo. Espere um minuto e tente de novo.';
const DASHED_NOTE =
  'A parte tracejada supõe que o CDI e a inflação mais recentes se mantêm até o vencimento. É uma estimativa, não uma garantia.';

const dateOnly = new RfDateOnlyPipe();
const list = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' });

interface Segment {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
  dashed: boolean;
}

interface Marker {
  date: string;
  x: string;
  y: string;
  deposit: boolean;
  projected: boolean;
}

interface TodayMark {
  x: string;
  y: string;
  /** A posição horizontal sem unidade, para o rótulo se ancorar nela. */
  at: number;
  label: string;
  /** O valor, sem o "cerca de": o prefixo é texto comum e só o número é mono. */
  value: number;
  /** O asterisco do Tesouro, colado ao número. */
  star: boolean;
  approximate: boolean;
}

/** Um valor de depósito e o que vem antes dele: ", depósitos de ", ", " ou " e ". */
interface DepositPart {
  lead: string;
  amount: number;
}

interface Row {
  date: string;
  deposits: DepositPart[];
  value: number;
  approximate: boolean;
  star: boolean;
}

interface Model {
  ariaLabel: string;
  firstText: string;
  lastText: string;
  maturityValue: number;
  maturityApproximate: boolean;
  segments: Segment[];
  markers: Marker[];
  today: TodayMark | null;
  hasDeposit: boolean;
  rows: Row[];
  projected: boolean;
  estimated: boolean;
  treasury: boolean;
}

function percent(value: number): string {
  return `${String(value)}%`;
}

function isApproximate(point: ProjectionPoint): boolean {
  return point.projected || point.estimated;
}

/**
 * "depósitos de R$ 1.000,00 e R$ 800,00", em partes: cada valor é escrito pelo `rf-money`, que sabe se esconder. A lista é
 * montada só com as posições, para as vírgulas e o "e" serem os do português.
 */
function depositParts(day: DepositDay): DepositPart[] {
  const parts: DepositPart[] = [];
  let lead = `, ${day.amounts.length === 1 ? 'depósito' : 'depósitos'} de `;
  for (const part of list.formatToParts(day.amounts.map((_, index) => String(index)))) {
    if (part.type === 'element') {
      parts.push({ lead, amount: day.amounts[Number(part.value)] });
      lead = '';
    } else {
      lead += part.value;
    }
  }
  return parts;
}

/** A data da linha e, se houve depósito nela, quanto entrou. */
function rowDate(point: ProjectionPoint, depositDays: ReadonlyMap<string, DepositDay>): Pick<Row, 'date' | 'deposits'> {
  const day = depositDays.get(point.date);
  return { date: dateOnly.transform(point.date), deposits: day === undefined ? [] : depositParts(day) };
}

/**
 * O gráfico de projeção do Detalhe (decisão 1 da W5): quanto a pessoa receberia se resgatasse em cada data, do primeiro
 * depósito ao vencimento. Cada ponto é um `totalNetAmount` que a API calculou naquela data; a linha só os liga. A parte
 * projetada ou estimada vem das flags da API (nunca da data): a linha é cheia entre pontos exatos e tracejada quando algum
 * dos dois é projetado. Só desenha e formata: a única conta é a posição dos pontos (decisão 9, em `projection-points.ts`).
 *
 * O SVG é só o desenho (`role="img"`, `aria-label` curto sem valores); os rótulos são texto HTML em `rem`, que cresce com a
 * fonte, em linhas próprias para nunca se sobreporem, e ficam escondidos do leitor de tela porque "Ver em tabela" tem tudo.
 * Sem dica ao passar o mouse: ela não existe no toque nem no teclado.
 */
@Component({
  selector: 'rf-detail-projection-chart',
  imports: [RfButton, RfMoney, RfNotice, RfSkeleton, RfTable],
  templateUrl: './detail-projection-chart.html',
  styleUrl: './detail-projection-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-detail-projection-chart' },
})
export class DetailProjectionChart {
  /** O estado do gráfico, como o `InvestmentDetail` o entrega. */
  readonly chart = input.required<ChartState>();
  /** O ponto da data usada pela página ("hoje" ou a data escolhida), ou `null` quando a página não tem marcador a mostrar. */
  readonly today = input.required<ProjectionPoint | null>();
  /** O dia de hoje de verdade (`aaaa-mm-dd`): o rótulo é "hoje" quando o ponto é dele e "em dd/mm/aaaa" nos outros. */
  readonly todayDate = input.required<string>();
  /** O nome do investimento, para o aviso de estimativa. */
  readonly assetName = input.required<string>();
  /**
   * O investimento é um Tesouro que ainda não venceu na data usada: os pontos antes do vencimento levam o asterisco e a
   * nota (CA-17). Vencido, falso (QA-W5-B02).
   */
  readonly treasury = input.required<boolean>();
  /** Pedido de "Tentar de novo" do gráfico. */
  readonly retry = output();

  private readonly hidden = inject(AMOUNTS_HIDDEN);
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');

  protected readonly baseNote = BASE_NOTE;
  protected readonly dashedNote = DASHED_NOTE;
  protected readonly treasuryNote = TREASURY_NOTE;
  protected readonly status = computed(() => this.chart().status);

  protected readonly errorMessage = computed(() => {
    const chart = this.chart();
    return chart.status === 'error' && chart.rateLimited ? RATE_LIMIT_MESSAGE : ERROR_MESSAGE;
  });

  protected readonly estimatedText = computed(() => estimatedNotice([this.assetName()]));

  protected readonly model = computed<Model | null>(() => {
    const chart = this.chart();
    if (chart.status !== 'ready') {
      return null;
    }
    const { first, maturity, deposits } = chart.plan;
    const today = this.today();
    // O marcador de hoje só existe dentro do eixo: do primeiro depósito até antes do vencimento (T-296).
    const marked = today !== null && today.date >= first && today.date < maturity ? today : null;
    const merged = withToday(chart.points, today);
    const hidden = this.hidden();
    const placed = placePoints(merged, first, maturity, hidden);
    const depositDays = new Map(deposits.map((day) => [day.date, day]));
    const treasury = this.treasury();

    const segments = placed.slice(1).map<Segment>((end, index) => {
      const start = placed[index];
      return {
        x1: percent(start.x),
        y1: percent(start.y),
        x2: percent(end.x),
        y2: percent(end.y),
        dashed: start.projected || end.projected,
      };
    });

    // O ponto de hoje tem o marcador dele: não ganha também um ponto redondo por baixo (um quadrado de depósito, sim).
    const markers = placed
      .filter((point) => !(point.date === marked?.date && !depositDays.has(point.date)))
      .map<Marker>((point) => ({
        date: point.date,
        x: percent(point.x),
        y: percent(point.y),
        deposit: depositDays.has(point.date),
        projected: point.projected,
      }));

    const todayPlaced = marked === null ? undefined : placed.find((point) => point.date === marked.date);
    const star = (point: ProjectionPoint): boolean => treasury && point.date < maturity;

    return {
      ariaLabel: `Gráfico de quanto você receberia ao longo do tempo, de ${dateOnly.transform(first)} ao vencimento em ${dateOnly.transform(maturity)}. Os valores estão ${hidden ? 'escondidos, também ' : ''}em Ver em tabela, logo abaixo.`,
      firstText: dateOnly.transform(first),
      lastText: dateOnly.transform(maturity),
      maturityValue: placed[placed.length - 1].netAmount,
      maturityApproximate: isApproximate(placed[placed.length - 1]),
      segments,
      markers,
      today: todayPlaced === undefined ? null : this.todayMark(todayPlaced, star(todayPlaced)),
      hasDeposit: markers.some((marker) => marker.deposit),
      rows: placed.map<Row>((point) => ({
        ...rowDate(point, depositDays),
        value: point.netAmount,
        approximate: isApproximate(point),
        star: star(point),
      })),
      projected: merged.some((point) => point.projected),
      estimated: merged.some((point) => point.estimated),
      treasury: placed.some(star),
    };
  });

  /** O botão some quando a leitura recomeça: o foco vai ao título antes, para não se perder. */
  protected retryReading(): void {
    this.retry.emit();
    const title = this.title()?.nativeElement;
    if (title) {
      // Focável por script, fora da ordem do Tab; sem anel quando o foco não é `:focus-visible`.
      title.setAttribute('tabindex', '-1');
      title.focus();
    }
  }

  private todayMark(point: PlacedPoint, star: boolean): TodayMark {
    const label = point.date === this.todayDate() ? 'hoje' : `em ${dateOnly.transform(point.date)}`;
    return {
      x: percent(point.x),
      y: percent(point.y),
      at: point.x,
      label,
      value: point.netAmount,
      star,
      approximate: isApproximate(point),
    };
  }
}
