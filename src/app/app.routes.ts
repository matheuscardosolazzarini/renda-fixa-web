import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadChildren: () => import('./features/apresentacao/apresentacao.routes').then((m) => m.PRESENTATION_ROUTES),
  },
  {
    path: 'inicio',
    loadChildren: () => import('./features/inicio/inicio.routes').then((m) => m.HOME_ROUTES),
  },
  {
    path: 'investimentos',
    loadChildren: () => import('./features/investimentos/investimentos.routes').then((m) => m.INVESTMENTS_ROUTES),
  },
  {
    path: 'depositos',
    loadChildren: () => import('./features/depositos/depositos.routes').then((m) => m.DEPOSITS_ROUTES),
  },
  {
    path: 'cdi-e-inflacao',
    loadChildren: () =>
      import('./features/cdi-e-inflacao/cdi-e-inflacao.routes').then((m) => m.CDI_AND_INFLATION_ROUTES),
  },
  {
    path: 'sobre-o-projeto',
    loadChildren: () => import('./features/sobre/sobre.routes').then((m) => m.ABOUT_ROUTES),
  },
  // Qualquer outra URL: a página não encontrada, sem redirecionar (P10). Tem de ficar por último.
  {
    path: '**',
    loadComponent: () => import('./core/layout/not-found/not-found-page').then((m) => m.NotFoundPage),
    title: 'Página não encontrada — Rende',
  },
];
