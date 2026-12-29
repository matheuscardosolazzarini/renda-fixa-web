import { httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { PortfolioStore } from '../portfolio/portfolio.store';
import { readInvestmentAssets, InvestmentAsset } from './asset.models';

/**
 * Lista os títulos disponíveis para as páginas que cadastram e registram investimentos. O que chega também fica no
 * `PortfolioStore`, para o Detalhe abrir já com o nome.
 */
@Injectable()
export class AssetsApi {
  private readonly portfolio = inject(PortfolioStore);
  private readonly startedAt = this.portfolio.readingStarted();

  readonly list: HttpResourceRef<InvestmentAsset[] | undefined> = httpResource(() => ({ url: '/api/Assets' }), {
    parse: (value) => {
      const assets = readInvestmentAssets(value);
      this.portfolio.remember(assets, this.startedAt);
      return assets;
    },
  });
}
