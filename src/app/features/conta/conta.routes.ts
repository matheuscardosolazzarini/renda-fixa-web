import { Routes } from '@angular/router';

export const SIGN_IN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/sign-in-page').then((m) => m.SignInPage),
    title: 'Entrar — Rende',
  },
];

export const SIGN_UP_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/sign-up-page').then((m) => m.SignUpPage),
    title: 'Criar conta — Rende',
  },
];
