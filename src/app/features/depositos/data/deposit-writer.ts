import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { components } from '../../../api/schema';
import { Observable } from 'rxjs';

type CreatePositionSchema = components['schemas']['CreatePositionRequest'];
// A spec W4, seção “Campo de dinheiro”: “Os decimais podem ir como string JSON: a API usa os padrões Web do ASP.NET Core, que leem número de string.”
export type CreateDepositRequest = Omit<CreatePositionSchema, 'investedAmount'> & { investedAmount: string };

/** Grava um depósito e devolve a resposta desembrulhada pelo interceptor. */
@Injectable()
export class DepositWriter {
  private readonly http = inject(HttpClient);

  create(request: CreateDepositRequest): Observable<components['schemas']['PositionResponse']> {
    return this.http.post<components['schemas']['PositionResponse']>('/api/Positions', request);
  }
}
