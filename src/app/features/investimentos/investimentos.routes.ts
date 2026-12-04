import { Routes } from '@angular/router';
import { InvestmentCreatePage } from './pages/investment-create-page';
import { InvestmentDetailPage } from './pages/investment-detail-page';
import { InvestmentEditPage } from './pages/investment-edit-page';
import { InvestmentsPage } from './pages/investments-page';

export const INVESTMENTS_ROUTES: Routes = [
  { path: '', component: InvestmentsPage, title: 'Meus investimentos — Rende' },
  { path: 'novo', component: InvestmentCreatePage, title: 'Cadastrar investimento — Rende' },
  // Sem `title` fixo: a página põe o título da aba (o nome do investimento), e o `TitleStrategy` o reporia a cada troca de data.
  { path: ':id', component: InvestmentDetailPage },
  { path: ':id/editar', component: InvestmentEditPage, title: 'Editar investimento — Rende' },
];
