import { Routes } from '@angular/router';
import { InvestmentCreatePage } from './pages/investment-create-page';
import { InvestmentDetailPage } from './pages/investment-detail-page';
import { InvestmentEditPage } from './pages/investment-edit-page';
import { InvestmentsPage } from './pages/investments-page';

export const INVESTMENTS_ROUTES: Routes = [
  { path: '', component: InvestmentsPage, title: 'Meus investimentos — Rende' },
  { path: 'novo', component: InvestmentCreatePage, title: 'Cadastrar investimento — Rende' },
  { path: ':id', component: InvestmentDetailPage, title: 'Detalhe do investimento — Rende' },
  { path: ':id/editar', component: InvestmentEditPage, title: 'Editar investimento — Rende' },
];
