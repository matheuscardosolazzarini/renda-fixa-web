import { Routes } from '@angular/router';
import { DepositCreatePage } from './pages/deposit-create-page';
import { DepositsPage } from './pages/deposits-page';

export const DEPOSITS_ROUTES: Routes = [
  { path: '', component: DepositsPage, title: 'Depósitos — Rende' },
  { path: 'novo', component: DepositCreatePage, title: 'Registrar depósito — Rende' },
];
