import { httpResource, HttpResourceRef } from '@angular/common/http';
import { computed, inject, Injectable, linkedSignal, Signal, signal } from '@angular/core';
import { toApiError } from '../../../core/http/api-error';
import { PortfolioInvestment } from '../../../core/portfolio/portfolio.models';
import { KnownInvestment, PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { readInvestmentAsset } from '../../../core/assets/asset.models';
import { AssetProjection, readAssetProjection } from './investment.models';
import { ChartPlan, MAX_POINT_SLOTS, planChartDates, pointOf, ProjectionPoint } from './projection-points';

/** O que a página pede: qual investimento e qual data (`null` = o padrão da API). */
export interface DetailQuery {
  id: string;
  referenceDate: string | null;
}

/** O identificador do investimento é um GUID (8-4-4-4-12, maiúsculas ou minúsculas), como a API o devolve. */
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A API identifica investimentos por GUID; rotas inválidas não devem gerar uma leitura. */
export function isInvestmentId(value: string): boolean {
  return GUID.test(value);
}

/**
 * O que o gráfico da projeção mostra: nada (sem investimento, com erro no vencimento ou sem depósito), o esqueleto, o erro
 * de alguma leitura, ou os pontos que a API calculou, do primeiro depósito ao vencimento. `rateLimited`: alguma leitura
 * passou do limite da API (429), e repetir só resolve depois de esperar.
 */
export type ChartState =
  | { status: 'hidden' }
  | { status: 'loading' }
  | { status: 'error'; rateLimited: boolean }
  | { status: 'ready'; plan: ChartPlan; points: ProjectionPoint[] };

const CHART_HIDDEN: ChartState = { status: 'hidden' };
const CHART_LOADING: ChartState = { status: 'loading' };

interface Held {
  id: string | null;
  value: AssetProjection | undefined;
  failed: boolean;
}

/**
 * As leituras do Detalhe do investimento, em `httpResource`. Declarado em `providers` da página (não em `root`), para
 * os recursos ficarem no injetor dela e acabarem junto com ela (D-04). Nenhum cálculo: só entrega o que a API devolve.
 *
 * Um `id` que não é GUID nunca vai para a API (ela responderia 400 com texto técnico): `invalidId` fica verdadeiro, nenhum
 * recurso pede nada e a página mostra "não encontrado", o mesmo estado do 404.
 *
 * - `asset`: o investimento (`GET /api/Assets/{id}`);
 * - `today`: a projeção na data da URL, ou na padrão da API;
 * - `maturity`: a projeção no dia do vencimento, pedida assim que o `asset` chega. Não espera a de hoje nem depende da
 *   data da URL.
 *
 * - `points`: as leituras do gráfico da projeção, uma por data (decisão 1 da W5). São `MAX_POINT_SLOTS` vagas fixas, criadas
 *   aqui no construtor: cada uma lê a data da posição dela no plano (`planChartDates`), e a vaga sem data não pede nada.
 *   As datas saem da projeção do vencimento, não da data da URL, então trocar a data do Detalhe não refaz nenhuma vaga.
 *
 * `todayValue` e `maturityValue` guardam a última resposta boa enquanto a seguinte carrega, para a troca de data não
 * trocar os valores por um esqueleto. Quando o recurso falha, ou o investimento muda, o valor guardado é descartado.
 */
@Injectable()
export class InvestmentDetail {
  private readonly portfolio = inject(PortfolioStore);
  private readonly startedAt = this.portfolio.readingStarted();
  private readonly source = signal<Signal<DetailQuery> | null>(null);
  private readonly query = computed(() => this.source()?.() ?? null);
  // Cada recurso lê só o pedaço de que precisa, em `computed` de texto: a troca de data não refaz o pedido do
  // investimento nem o do vencimento, e um `reload()` do investimento não refaz o do vencimento.
  private readonly rawId = computed(() => this.query()?.id ?? null);
  private readonly id = computed(() => {
    const id = this.rawId();
    return id !== null && isInvestmentId(id) ? id : null;
  });

  /** A página recebeu um id que não é GUID: investimento que não existe, sem perguntar à API. */
  readonly invalidId: Signal<boolean> = computed(() => {
    const id = this.rawId();
    return id !== null && !isInvestmentId(id);
  });
  private readonly referenceDate = computed(() => this.query()?.referenceDate ?? null);

  readonly asset: HttpResourceRef<PortfolioInvestment | undefined> = httpResource(
    () => {
      const id = this.id();
      return id === null ? undefined : { url: `/api/Assets/${encodeURIComponent(id)}` };
    },
    {
      parse: (value) => {
        const asset = readInvestmentAsset(value);
        this.portfolio.remember([asset], this.startedAt);
        return asset;
      },
    },
  );

  /** O que uma lista já mostrou deste investimento, para o cabeçalho não esperar a resposta; `null` sem nenhuma. */
  readonly known: Signal<KnownInvestment | null> = computed(() => this.portfolio.known()[this.id() ?? ''] ?? null);

  readonly today: HttpResourceRef<AssetProjection | undefined> = httpResource(
    () => {
      const id = this.id();
      if (id === null) {
        return undefined;
      }
      const url = `/api/Assets/${encodeURIComponent(id)}/projection`;
      const referenceDate = this.referenceDate();
      return referenceDate === null ? { url } : { url, params: { referenceDate } };
    },
    { parse: readAssetProjection },
  );

  /** O vencimento do investimento, quando ele já chegou. `hasValue()` antes de `value()`: recurso em erro lança. */
  private readonly maturityDate = computed(() => (this.asset.hasValue() ? this.asset.value().maturityDate : null));

  readonly maturity: HttpResourceRef<AssetProjection | undefined> = httpResource(
    () => {
      const id = this.id();
      const maturityDate = this.maturityDate();
      if (id === null || maturityDate === null) {
        return undefined;
      }
      return { url: `/api/Assets/${encodeURIComponent(id)}/projection`, params: { referenceDate: maturityDate } };
    },
    { parse: readAssetProjection },
  );

  /** O investimento, quando já chegou; `null` antes disso e em erro. */
  readonly assetValue: Signal<PortfolioInvestment | null> = computed(() =>
    this.asset.hasValue() ? this.asset.value() : null,
  );

  /** A projeção de hoje (ou da data da URL); a anterior fica enquanto a nova carrega. `null` sem nenhuma. */
  readonly todayValue: Signal<AssetProjection | null> = this.holdLast(this.today);

  /** A projeção do vencimento; a anterior fica enquanto a nova carrega. `null` sem nenhuma. */
  readonly maturityValue: Signal<AssetProjection | null> = this.holdLast(this.maturity);

  private readonly chartPlan = computed<ChartPlan | null>(() => {
    const asset = this.assetValue();
    const maturity = this.maturityValue();
    if (asset === null || maturity === null) {
      return null;
    }
    return planChartDates(
      asset.maturityDate,
      (maturity.positions ?? []).map((position) => ({
        date: position.applicationDate,
        amount: position.investedAmount,
      })),
    );
  });

  /** As leituras do gráfico, uma por vaga: a posição `i` lê a data `i` do plano. */
  readonly points: HttpResourceRef<AssetProjection | undefined>[] = [];

  /** O gráfico da projeção: escondido, carregando, com erro ou pronto. Não depende da data da URL (T-298). */
  readonly chart: Signal<ChartState> = computed(() => {
    if (this.assetValue() === null || this.maturity.status() === 'error') {
      return CHART_HIDDEN;
    }
    const maturity = this.maturityValue();
    if (maturity === null) {
      return CHART_LOADING;
    }
    const plan = this.chartPlan();
    if (plan === null) {
      return CHART_HIDDEN;
    }
    const errors = this.points
      .slice(0, plan.slots.length)
      .filter((slot) => slot.status() === 'error')
      .map((slot) => toApiError(slot.error()));
    if (errors.length > 0) {
      return { status: 'error', rateLimited: errors.some((error) => error.status === 429) };
    }
    const points: ProjectionPoint[] = [];
    let pending = false;
    for (let index = 0; index < plan.slots.length; index += 1) {
      const slot = this.points[index];
      if (slot.hasValue()) {
        points.push(pointOf(plan.slots[index], slot.value()));
      } else {
        pending = true;
      }
    }
    if (pending) {
      return CHART_LOADING;
    }
    return { status: 'ready', plan, points: [...points, pointOf(plan.maturity, maturity)] };
  });

  constructor() {
    for (let index = 0; index < MAX_POINT_SLOTS; index += 1) {
      this.points.push(this.createPointSlot(index));
    }
  }

  /** A página diz qual investimento e qual data ela mostra; os recursos reagem a cada mudança. */
  connect(query: Signal<DetailQuery>): void {
    this.source.set(query);
  }

  /** "Tentar de novo" da tela: repete o investimento e a projeção de hoje. */
  reload(): void {
    this.asset.reload();
    this.today.reload();
  }

  /** "Tentar de novo" do cartão do vencimento: só a projeção dele. */
  reloadMaturity(): void {
    this.maturity.reload();
  }

  /** "Tentar de novo" do gráfico: repete só as leituras em erro; as que já chegaram ficam. */
  reloadPoints(): void {
    for (const point of this.points) {
      if (point.status() === 'error') {
        point.reload();
      }
    }
  }

  /**
   * Uma vaga de leitura do gráfico: a posição `index` lê a data `index` do plano. As vagas não dependem da URL (nem do
   * `?data=`): o plano só muda com o investimento e o vencimento (T-298). Por isso a data de "hoje" pode coincidir com a de
   * uma vaga e o pedido se repetir: tirar essa vaga faria as vagas dependerem da data da URL e quebraria o T-298 (trocar
   * a data não refaz as leituras do gráfico).
   */
  private createPointSlot(index: number): HttpResourceRef<AssetProjection | undefined> {
    const date = computed(() => this.chartPlan()?.slots[index] ?? null);
    return httpResource(
      () => {
        const id = this.id();
        const referenceDate = date();
        if (id === null || referenceDate === null) {
          return undefined;
        }
        return { url: `/api/Assets/${encodeURIComponent(id)}/projection`, params: { referenceDate } };
      },
      { parse: readAssetProjection },
    );
  }

  private holdLast(resource: HttpResourceRef<AssetProjection | undefined>): Signal<AssetProjection | null> {
    return linkedSignal<Held, AssetProjection | null>({
      source: () => ({
        id: this.id(),
        value: resource.hasValue() ? resource.value() : undefined,
        failed: resource.status() === 'error',
      }),
      computation: (current, previous) => {
        if (current.failed) {
          return null;
        }
        if (current.value !== undefined) {
          return current.value;
        }
        return previous !== undefined && previous.source.id === current.id ? previous.value : null;
      },
    });
  }
}
