import { Routes } from '@angular/router';
import projectNumbers from './data/project-numbers.json';
import { PROJECT_NUMBERS } from './data/project-numbers';
import { AboutPage } from './pages/about-page';

// O JSON é gerado antes de cada build (`npm run numbers`) e é importado só aqui: entra no pedaço desta rota, nunca no
// bundle inicial.
export const ABOUT_ROUTES: Routes = [
  {
    path: '',
    component: AboutPage,
    title: 'Sobre o projeto — Rende',
    providers: [{ provide: PROJECT_NUMBERS, useValue: projectNumbers }],
  },
];
