import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AssetsApi } from '../../../core/assets/assets.api';
import type { InvestmentAsset } from '../../../core/assets/asset.models';
import { ApiError, GENERIC_ERROR_MESSAGE, toApiError } from '../../../core/http/api-error';
import { investmentTypeLabel } from '../../../core/portfolio/investment-description';
import { HiddenAmountsNote } from '../../../core/preferences/hidden-amounts-note';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfMoney } from '../../../shared/ui/rf-money/rf-money';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';
import { RfTable } from '../../../shared/ui/rf-table/rf-table';
import { Deposit, DepositsApi } from '../data/deposits.api';

interface DepositRow {
  deposit: Deposit;
  asset: InvestmentAsset;
  typeLabel: string;
}

/** Lista os depósitos e cruza seus investimentos com a leitura independente de ativos (P9, L-02). */
@Component({
  selector: 'rf-deposits-page',
  imports: [HiddenAmountsNote, RfButton, RfDateOnlyPipe, RfMoney, RfNotice, RfSkeleton, RfTable, RouterLink],
  providers: [DepositsApi, AssetsApi],
  templateUrl: './deposits-page.html',
  styleUrl: './deposits-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepositsPage {
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly depositsApi = inject(DepositsApi);
  protected readonly assetsApi = inject(AssetsApi);

  protected readonly loading = computed(() => this.depositsApi.list.isLoading() || this.assetsApi.list.isLoading());
  protected readonly error = computed<ApiError | null>(() => {
    const depositsError = this.depositsApi.list.error();
    if (depositsError !== undefined) return toApiError(depositsError);

    const assetsError = this.assetsApi.list.error();
    if (assetsError !== undefined) return toApiError(assetsError);

    if (!this.depositsApi.list.hasValue() || !this.assetsApi.list.hasValue()) return null;
    const assetIds = new Set(this.assetsApi.list.value().map((asset) => asset.id));
    return this.depositsApi.list.value().some((deposit) => !assetIds.has(deposit.assetId))
      ? new ApiError(0, GENERIC_ERROR_MESSAGE)
      : null;
  });
  protected readonly assets = computed(() => (this.assetsApi.list.hasValue() ? this.assetsApi.list.value() : []));
  protected readonly empty = computed(
    () =>
      !this.loading() &&
      this.error() === null &&
      this.depositsApi.list.hasValue() &&
      this.depositsApi.list.value().length === 0,
  );
  protected readonly rows = computed<DepositRow[]>(() => {
    if (this.error() !== null || !this.depositsApi.list.hasValue() || !this.assetsApi.list.hasValue()) return [];

    const assetsById = new Map(this.assets().map((asset) => [asset.id, asset]));
    return [...this.depositsApi.list.value()]
      .sort((left, right) => {
        const byDate =
          right.applicationDate < left.applicationDate ? -1 : right.applicationDate > left.applicationDate ? 1 : 0;
        if (byDate !== 0) return byDate;
        return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
      })
      .flatMap((deposit) => {
        const asset = assetsById.get(deposit.assetId);
        return asset === undefined ? [] : [{ deposit, asset, typeLabel: investmentTypeLabel(asset.assetType) }];
      });
  });
  protected readonly countText = computed(() => {
    const count = this.rows().length;
    return count === 1 ? '1 depósito' : `${String(count)} depósitos`;
  });

  protected retry(): void {
    this.depositsApi.list.reload();
    this.assetsApi.list.reload();
    // O botão some com o esqueleto: o foco vai ao título, como em Meus investimentos.
    this.heading().nativeElement.focus();
  }
}
