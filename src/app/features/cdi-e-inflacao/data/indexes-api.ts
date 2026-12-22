import { httpResource, HttpResourceRef } from '@angular/common/http';
import { computed, effect, Injectable, linkedSignal, ResourceStatus, Signal, signal } from '@angular/core';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { IndexAccumulation, IndexKind, IndexMonthly, readIndexAccumulation, readIndexMonthly } from './index.models';
import type { IndexPeriod } from './period';

/** O que a tela mostra de um indicador: carregando (primeira leitura), dados, vazio (CA-23) ou erro. */
export type IndexStatus = 'loading' | 'data' | 'empty' | 'error';

/**
 * O estado de um indicador (CDI ou inflação) para o período pedido.
 *
 * - `loading`: ainda sem nada para mostrar (primeira leitura, ou depois de um vazio ou erro). Sem dados.
 * - `data`: `monthly` e `accumulation` são sempre **do mesmo período**. Com `busy`, são os do período anterior, que ficam
 *   até os dois do período novo responderem.
 * - `empty`: o período não tem cotação (`monthly` sem meses) ou é vazio (`from` igual a `to`, sem leitura: `monthly`
 *   nulo). `accumulation` fica nulo e o 400 do acumulado nunca aparece aqui.
 * - `error`: o mês a mês falhou, ou trouxe meses e o acumulado falhou. `error` guarda o `ApiError` (400, 500 ou
 *   `connection`).
 */
export interface IndexView {
  readonly status: IndexStatus;
  readonly monthly: IndexMonthly | null;
  readonly accumulation: IndexAccumulation | null;
  readonly error: ApiError | null;
  /** Uma leitura do período novo ou uma releitura está em andamento sobre um par que continua na tela (`aria-busy`). */
  readonly busy: boolean;
}

interface IndexPair {
  monthly: IndexMonthly;
  accumulation: IndexAccumulation;
}

/** O que as duas leituras do período corrente dizem, antes de guardar o par anterior. */
type Reading =
  | { kind: 'loading' }
  | { kind: 'data'; pair: IndexPair }
  | { kind: 'empty'; monthly: IndexMonthly | null }
  | { kind: 'error'; error: ApiError };

interface PeriodWindow {
  from: string;
  to: string;
}

type Route = 'monthly' | 'accumulated';

const LOADING: IndexView = { status: 'loading', monthly: null, accumulation: null, error: null, busy: false };

/** Pares de recurso de um indicador: o mês a mês e o acumulado. */
interface IndexResources {
  monthly: HttpResourceRef<IndexMonthly | undefined>;
  accumulated: HttpResourceRef<IndexAccumulation | undefined>;
}

/**
 * As leituras da tela de CDI e inflação, em `httpResource`. Declarado em `providers` da página (não em `root`), para os
 * recursos acabarem junto com ela (D-04). Nenhuma conta: só entrega o que a API devolve (D-07).
 *
 * Para o CDI e o IPCA, o serviço lê o `/monthly` e o `/accumulated` do período e expõe o estado de cada indicador
 * (`cdi` e `inflation`), com o **par do mesmo período**: na troca de período, o par anterior continua exposto, com
 * `busy`, até os dois do período novo responderem (CA-21). O vazio vale assim que o `/monthly` chega sem meses, sem
 * esperar o `/accumulated` (que então é um 400) e sem expor o erro dele (CA-23).
 *
 * Com `from` igual a `to` nada é lido: os dois indicadores ficam vazios ("Este ano" em 1º de janeiro).
 */
@Injectable()
export class IndexesApi {
  private readonly source = signal<Signal<IndexPeriod> | null>(null);
  private readonly period = computed(() => this.source()?.() ?? null);

  /** As datas pedidas; só muda quando `from` ou `to` mudam (o mesmo período devolvido de novo não refaz as leituras). */
  private readonly window = computed<PeriodWindow | null>(
    () => {
      const period = this.period();
      return period === null || period.from === period.to ? null : { from: period.from, to: period.to };
    },
    { equal: (left, right) => left?.from === right?.from && left?.to === right?.to },
  );

  /** Período sem dias (`from` igual a `to`): vazio, sem pedir nada à API. */
  private readonly emptyPeriod = computed(() => {
    const period = this.period();
    return period !== null && period.from === period.to;
  });

  private readonly resources: Record<IndexKind, IndexResources> = {
    Cdi: this.createResources('Cdi'),
    Ipca: this.createResources('Ipca'),
  };

  /** O CDI para o período pedido. */
  readonly cdi: Signal<IndexView> = this.createView('Cdi');

  /** A inflação (IPCA) para o período pedido. */
  readonly inflation: Signal<IndexView> = this.createView('Ipca');

  // O par guardado (`held`) só acompanha as leituras que alguém lê: este efeito as lê a cada mudança, para um vazio ou um
  // erro nunca passar sem descartar o par antigo e um par completo nunca deixar de ser guardado.
  private readonly keepViewsInStep = effect(() => {
    this.cdi();
    this.inflation();
  });

  /** Os dois indicadores falharam sem resposta (rede ou proxy): a tela mostra um aviso só (UI-04). */
  readonly noResponse: Signal<boolean> = computed(
    () => this.cdi().error?.connection === true && this.inflation().error?.connection === true,
  );

  /** A página diz qual período ela mostra; os recursos reagem a cada mudança. */
  connect(period: Signal<IndexPeriod>): void {
    this.source.set(period);
  }

  /** "Tentar de novo" de um indicador: repete o mês a mês e o acumulado dele. */
  reload(indexType: IndexKind): void {
    this.resources[indexType].monthly.reload();
    this.resources[indexType].accumulated.reload();
  }

  /** "Tentar de novo" do aviso dos dois indicadores: repete as quatro leituras. */
  reloadAll(): void {
    this.reload('Cdi');
    this.reload('Ipca');
  }

  private createResources(indexType: IndexKind): IndexResources {
    return {
      monthly: this.createResource(indexType, 'monthly', readIndexMonthly),
      accumulated: this.createResource(indexType, 'accumulated', readIndexAccumulation),
    };
  }

  private createResource<T>(
    indexType: IndexKind,
    route: Route,
    parse: (value: unknown) => T,
  ): HttpResourceRef<T | undefined> {
    return httpResource(
      () => {
        const window = this.window();
        return window === null
          ? undefined
          : { url: `/api/Indexes/${indexType}/${route}`, params: { from: window.from, to: window.to } };
      },
      { parse },
    );
  }

  /** As duas leituras do período corrente, pela regra da tela (sem o par anterior). */
  private read(indexType: IndexKind): Reading {
    if (this.emptyPeriod()) {
      return { kind: 'empty', monthly: null };
    }
    const { monthly, accumulated } = this.resources[indexType];
    const monthlyStatus = monthly.status();
    if (monthlyStatus === 'error') {
      return { kind: 'error', error: toApiError(monthly.error()) };
    }
    if (!isSettled(monthlyStatus) || !monthly.hasValue()) {
      return { kind: 'loading' };
    }
    const monthlyValue = monthly.value();
    if (monthlyValue.months.length === 0) {
      return { kind: 'empty', monthly: monthlyValue };
    }
    const accumulatedStatus = accumulated.status();
    if (accumulatedStatus === 'error') {
      return { kind: 'error', error: toApiError(accumulated.error()) };
    }
    if (!isSettled(accumulatedStatus) || !accumulated.hasValue()) {
      return { kind: 'loading' };
    }
    return { kind: 'data', pair: { monthly: monthlyValue, accumulation: accumulated.value() } };
  }

  private createView(indexType: IndexKind): Signal<IndexView> {
    const reading = computed(() => this.read(indexType));
    // Guarda o último par completo, para a troca de período não trocar o conteúdo por um esqueleto. Vazio e erro o
    // descartam: depois deles, o período seguinte carrega do zero.
    const held = linkedSignal<Reading, IndexPair | null>({
      source: reading,
      computation: (current, previous) => {
        switch (current.kind) {
          case 'data':
            return current.pair;
          case 'loading':
            return previous?.value ?? null;
          default:
            return null;
        }
      },
    });
    return computed((): IndexView => {
      // Lê o par guardado antes de tudo, para ele acompanhar cada leitura que a tela observa.
      const pair = held();
      const current = reading();
      switch (current.kind) {
        case 'data':
          return {
            status: 'data',
            monthly: current.pair.monthly,
            accumulation: current.pair.accumulation,
            error: null,
            busy: false,
          };
        case 'empty':
          return { status: 'empty', monthly: current.monthly, accumulation: null, error: null, busy: false };
        case 'error':
          return { status: 'error', monthly: null, accumulation: null, error: current.error, busy: false };
        case 'loading':
          return pair === null
            ? LOADING
            : { status: 'data', monthly: pair.monthly, accumulation: pair.accumulation, error: null, busy: true };
      }
    });
  }
}

/** Resposta chegada para o pedido corrente (`reloading` e `loading` ainda esperam). */
function isSettled(status: ResourceStatus): boolean {
  return status === 'resolved' || status === 'local';
}
