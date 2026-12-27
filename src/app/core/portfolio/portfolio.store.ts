import { HttpClient, HttpParams } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, map, of, pipe, switchMap, tap } from 'rxjs';
import { ApiError, toApiError } from '../http/api-error';
import { Session } from '../session/session';
import { buildInvestments, InvestmentSummary, PortfolioSummary, readPortfolioSummary } from './portfolio.models';

const SUMMARY_URL = '/api/Portfolio/summary';

export type PortfolioStatus = 'idle' | 'loading' | 'loaded' | 'error';

export interface PortfolioState {
  /** Data pedida (`aaaa-mm-dd`); `null` é o padrão da API (hoje). */
  referenceDate: string | null;
  /** Resposta já validada; `null` antes da primeira e depois de um erro. */
  summary: PortfolioSummary | null;
  /**
   * A data pedida que gerou o `summary` (`null` = padrão da API). Difere de `referenceDate` durante uma troca de data:
   * o `summary` ainda é o da data anterior, e quem decide pela data pedida precisa saber de qual pedido ele veio.
   */
  summaryRequestedDate: string | null;
  /** Um item por `byAsset`, já cruzado com `positions`. Vazio quando `summary` é `null`. */
  investments: InvestmentSummary[];
  status: PortfolioStatus;
  error: ApiError | null;
}

const initialState: PortfolioState = {
  referenceDate: null,
  summary: null,
  summaryRequestedDate: null,
  investments: [],
  status: 'idle',
  error: null,
};

interface LoadResult {
  summary: PortfolioSummary;
  investments: InvestmentSummary[];
}

/**
 * Estado compartilhado da carteira (D-04): data de referência, consolidado e a lista de investimentos. Nenhum cálculo
 * de dinheiro: os valores vêm da API.
 */
export const PortfolioStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ summary, investments }) => ({
    usedDate: computed(() => summary()?.referenceDate ?? null),
    isEmpty: computed(() => {
      const current = summary();
      return current !== null && (current.positions ?? []).length === 0;
    }),
    isProjected: computed(() => summary()?.isProjected ?? false),
    isEstimated: computed(() => investments().some((item) => item.isEstimated)),
    estimatedNames: computed(() =>
      investments()
        .filter((item) => item.isEstimated)
        .map((item) => item.asset.name),
    ),
  })),
  withMethods((store, http = inject(HttpClient)) => {
    const load = rxMethod<string | null>(
      pipe(
        tap((referenceDate) => {
          patchState(store, { referenceDate, status: 'loading', error: null });
        }),
        switchMap((referenceDate) => {
          const params =
            referenceDate === null ? new HttpParams() : new HttpParams().set('referenceDate', referenceDate);
          return http.get<unknown>(SUMMARY_URL, { params }).pipe(
            // Validação e cruzamento antes do patchState: nada que lance exceção chega ao withComputed.
            map((body): LoadResult => {
              const summary = readPortfolioSummary(body);
              return { summary, investments: buildInvestments(summary) };
            }),
            tap(({ summary, investments }) => {
              patchState(store, {
                summary,
                investments,
                summaryRequestedDate: referenceDate,
                status: 'loaded',
                error: null,
              });
            }),
            catchError((error: unknown) => {
              patchState(store, {
                summary: null,
                summaryRequestedDate: null,
                investments: [],
                status: 'error',
                error: toApiError(error),
              });
              return of(null);
            }),
          );
        }),
      ),
    );

    return {
      /** Pede o consolidado da data (`null` = padrão da API). Com um signal, repete a cada mudança dele. */
      load,
      /** Repete o pedido com a data atual. A W4 chama depois de gravar (D-04). */
      reload(): void {
        load(store.referenceDate());
      },
    };
  }),
  // O store se inscreve na sessão, e não o contrário: assim ele fica fora do bundle inicial.
  withHooks({
    onInit(store) {
      inject(Session)
        .ended.pipe(takeUntilDestroyed())
        .subscribe(() => {
          patchState(store, initialState);
        });
    },
  }),
);
