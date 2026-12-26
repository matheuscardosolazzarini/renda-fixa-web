import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { EntryDestination } from './entry-destination';
import { Session } from './session';

/**
 * As telas da conta: espera a retomada. Fora da sessão, vai para `/entrar` levando o endereço pedido. Sem saber
 * (`unavailable`), deixa passar: a porta do shell mostra o aviso no lugar da página, e o endereço não muda.
 */
export const accountGuard: CanActivateFn = async (_route, state) => {
  const session = inject(Session);
  const router = inject(Router);
  await session.resume();
  return session.status() !== 'signed-out' || router.createUrlTree(['/entrar'], { queryParams: { voltar: state.url } });
};

/** Entrar e criar conta: quem já está dentro vai para o app. */
export const guestGuard: CanActivateFn = async (_route, state) => {
  const session = inject(Session);
  const router = inject(Router);
  const destination = inject(EntryDestination);
  await session.resume();
  return session.status() !== 'active' || router.parseUrl(destination.after(state.url));
};
