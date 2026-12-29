import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { components } from '../../../api/schema';
import { defer, finalize, map, Observable } from 'rxjs';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';

type CreateAssetSchema = components['schemas']['CreateAssetRequest'];
type UpdateAssetSchema = components['schemas']['UpdateAssetRequest'];
type CreatePositionSchema = components['schemas']['CreatePositionRequest'];

// A spec W4, seção “Campo de dinheiro”: “Os decimais podem ir como string JSON: a API usa os padrões Web do ASP.NET Core, que leem número de string.”
export type CreateInvestmentRequest = Omit<CreateAssetSchema, 'rate'> & { rate: string };
export type UpdateInvestmentRequest = Omit<UpdateAssetSchema, 'rate'> & { rate: string };
export type CreateInvestmentDepositRequest = Omit<CreatePositionSchema, 'investedAmount'> & { investedAmount: string };

/** Escritas de investimento; o interceptor desembrulha o envelope e não repete os pedidos. */
@Injectable()
export class InvestmentWriter {
  private readonly http = inject(HttpClient);
  private readonly portfolio = inject(PortfolioStore);

  create(request: CreateInvestmentRequest): Observable<components['schemas']['AssetResponse']> {
    return this.http.post<components['schemas']['AssetResponse']>('/api/Assets', request);
  }

  update(id: string, request: UpdateInvestmentRequest): Observable<components['schemas']['AssetResponse']> {
    return this.changing(
      id,
      this.http.put<components['schemas']['AssetResponse']>(`/api/Assets/${encodeURIComponent(id)}`, request),
    );
  }

  remove(id: string): Observable<void> {
    return this.changing(id, this.http.delete<null>(`/api/Assets/${encodeURIComponent(id)}`)).pipe(
      map(() => undefined),
    );
  }

  createDeposit(request: CreateInvestmentDepositRequest): Observable<components['schemas']['PositionResponse']> {
    return this.http.post<components['schemas']['PositionResponse']>('/api/Positions', request);
  }

  /**
   * O nome antigo não pode reaparecer: o app esquece o investimento ao enviar e de novo ao terminar, porque uma leitura
   * feita no meio pode ser a de antes. Vale também na falha: sem resposta, não se sabe se gravou.
   */
  private changing<T>(id: string, write: Observable<T>): Observable<T> {
    return defer(() => {
      this.portfolio.forget(id);
      return write.pipe(
        finalize(() => {
          this.portfolio.forget(id);
        }),
      );
    });
  }
}
