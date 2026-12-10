import { httpResource, HttpResourceRef } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { readInvestmentAssets, InvestmentAsset } from './asset.models';

/** Lista os títulos disponíveis para as páginas que cadastram e registram investimentos. */
@Injectable()
export class AssetsApi {
  readonly list: HttpResourceRef<InvestmentAsset[] | undefined> = httpResource(() => ({ url: '/api/Assets' }), {
    parse: readInvestmentAssets,
  });
}
