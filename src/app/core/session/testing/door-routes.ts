import { Component, inject, input } from '@angular/core';
import { Routes } from '@angular/router';
import { NOT_FOUND_DATA } from '../../layout/not-found-data';
import { PUBLIC_LAYOUT_DATA } from '../../layout/public-layout';
import { AccountSwitch } from '../account-switch';
import { ACCOUNT_ROUTE_DATA, GUEST_ROUTE_DATA } from '../route-access';
import { accountGuard, guestGuard } from '../session.guard';

/** Quantas vezes cada página de mentira foi construída. */
export const BUILDS = new Map<string, number>();

function built(name: string): void {
  BUILDS.set(name, (BUILDS.get(name) ?? 0) + 1);
}

@Component({ selector: 'rf-fake-landing', template: '<h1>Apresentação</h1>' })
export class FakeLanding {}

@Component({
  selector: 'rf-fake-home',
  template: '<h1>Início</h1><p class="data">{{ data() }}</p><p class="switched">{{ switchedTo }}</p>',
})
export class FakeHome {
  readonly data = input<string>();
  protected readonly switchedTo = inject(AccountSwitch).take();
  constructor() {
    built('inicio');
  }
}

@Component({ selector: 'rf-fake-list', template: '<h1>Meus investimentos</h1>' })
export class FakeList {
  constructor() {
    built('investimentos');
  }
}

@Component({ selector: 'rf-fake-rates', template: '<h1>CDI e inflação</h1>' })
export class FakeRates {
  constructor() {
    built('cdi');
  }
}

@Component({ selector: 'rf-fake-sign-in', template: '<h1>Entre na sua conta</h1>' })
export class FakeSignIn {
  constructor() {
    built('entrar');
  }
}

@Component({ selector: 'rf-fake-sign-up', template: '<h1>Crie sua conta</h1>' })
export class FakeSignUp {}

/** As rotas do app em miniatura, com os mesmos guardas e a mesma classificação. */
export const DOOR_ROUTES: Routes = [
  { path: '', pathMatch: 'full', data: PUBLIC_LAYOUT_DATA, component: FakeLanding },
  {
    path: 'inicio',
    canActivate: [accountGuard],
    data: ACCOUNT_ROUTE_DATA,
    component: FakeHome,
    title: 'Início — Rende',
  },
  {
    path: 'investimentos',
    canActivate: [accountGuard],
    data: ACCOUNT_ROUTE_DATA,
    component: FakeList,
    title: 'Meus investimentos — Rende',
  },
  { path: 'cdi-e-inflacao', component: FakeRates },
  { path: 'entrar', canActivate: [guestGuard], data: GUEST_ROUTE_DATA, component: FakeSignIn },
  { path: 'criar-conta', canActivate: [guestGuard], data: GUEST_ROUTE_DATA, component: FakeSignUp },
  { path: '**', data: NOT_FOUND_DATA, component: FakeLanding },
];
