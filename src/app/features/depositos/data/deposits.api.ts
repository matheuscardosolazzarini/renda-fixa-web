import { httpResource, HttpResourceRef } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { components } from '../../../api/schema';
import { ApiError, GENERIC_ERROR_MESSAGE } from '../../../core/http/api-error';
import { requireFields } from '../../../core/http/require-fields';
import { WithRequired } from '../../../core/portfolio/portfolio.models';

type ApiPosition = components['schemas']['PositionResponse'];
const POSITION_REQUIRED_FIELDS = ['id', 'assetId', 'investedAmount', 'applicationDate'] as const;
export type Deposit = WithRequired<ApiPosition, (typeof POSITION_REQUIRED_FIELDS)[number]>;

function readDeposits(value: unknown): Deposit[] {
  if (!Array.isArray(value)) {
    throw new ApiError(0, GENERIC_ERROR_MESSAGE);
  }
  return value.map((item) => requireFields<Deposit>(item, POSITION_REQUIRED_FIELDS));
}

/** Lê os depósitos da página; a ordenação cabe à própria página. */
@Injectable()
export class DepositsApi {
  readonly list: HttpResourceRef<Deposit[] | undefined> = httpResource(() => ({ url: '/api/Positions' }), {
    parse: readDeposits,
  });
}
