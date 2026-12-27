import { Routes } from '@angular/router';
import { NOT_FOUND_DATA } from './core/layout/not-found-data';
import { ACCOUNT_LAYOUT_DATA, PUBLIC_LAYOUT_DATA } from './core/layout/public-layout';
import { ACCOUNT_ROUTE_DATA, GUEST_ROUTE_DATA } from './core/session/route-access';
import { accountGuard, guestGuard } from './core/session/session.guard';

// Entrar e criar conta: só sem sessão, com o cabeçalho próprio delas.
const ENTRY_DATA = { ...GUEST_ROUTE_DATA, ...ACCOUNT_LAYOUT_DATA };

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    // A Apresentação é pública: cabeçalho com a marca e "Abrir o Rende" no lugar das abas, e rodapé com a recomendação.
    data: PUBLIC_LAYOUT_DATA,
    loadChildren: () => import('./features/apresentacao/apresentacao.routes').then((m) => m.PRESENTATION_ROUTES),
  },
  {
    path: 'inicio',
    canActivate: [accountGuard],
    data: ACCOUNT_ROUTE_DATA,
    loadChildren: () => import('./features/inicio/inicio.routes').then((m) => m.HOME_ROUTES),
  },
  {
    path: 'investimentos',
    canActivate: [accountGuard],
    data: ACCOUNT_ROUTE_DATA,
    loadChildren: () => import('./features/investimentos/investimentos.routes').then((m) => m.INVESTMENTS_ROUTES),
  },
  {
    path: 'depositos',
    canActivate: [accountGuard],
    data: ACCOUNT_ROUTE_DATA,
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
  {
    path: 'entrar',
    canActivate: [guestGuard],
    data: ENTRY_DATA,
    loadChildren: () => import('./features/conta/conta.routes').then((m) => m.SIGN_IN_ROUTES),
  },
  {
    path: 'criar-conta',
    canActivate: [guestGuard],
    data: ENTRY_DATA,
    loadChildren: () => import('./features/conta/conta.routes').then((m) => m.SIGN_UP_ROUTES),
  },
  // Qualquer outra URL: a página não encontrada, sem redirecionar (P10). Tem de ficar por último.
  {
    path: '**',
    data: NOT_FOUND_DATA,
    loadComponent: () => import('./core/layout/not-found/not-found-page').then((m) => m.NotFoundPage),
    title: 'Página não encontrada — Rende',
  },
];
