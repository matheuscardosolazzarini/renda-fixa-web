import { PRIMARY_OUTLET, type ActivatedRouteSnapshot, type Routes, type UrlTree } from '@angular/router';

/** `account`: só com sessão; `guest`: só sem sessão (entrar e criar conta); `public`: para qualquer um. */
export type RouteAccess = 'account' | 'guest' | 'public';

export const ACCOUNT_ROUTE_DATA = { access: 'account' } as const;
export const GUEST_ROUTE_DATA = { access: 'guest' } as const;

/** O acesso da rota ativa, lido do `data` de cada nível. */
export function accessOfRoute(root: ActivatedRouteSnapshot): RouteAccess {
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    const access: unknown = route.data['access'];
    if (access === 'account' || access === 'guest') return access;
  }
  return 'public';
}

/** O acesso que a URL vai pedir, antes de o roteador casar a rota: decide pela rota do primeiro segmento. */
export function accessOfUrl(routes: Routes, url: UrlTree): RouteAccess {
  const first = firstSegment(url);
  const access: unknown = routes.find((route) => route.path === first)?.data?.['access'];
  return access === 'account' || access === 'guest' ? access : 'public';
}

/** O primeiro trecho do caminho; `undefined` na raiz. */
export function firstSegment(url: UrlTree): string | undefined {
  return isRootUrl(url) ? undefined : url.root.children[PRIMARY_OUTLET].segments.at(0)?.path;
}

/** A raiz (`/`), com ou sem consulta e fragmento. */
export function isRootUrl(url: UrlTree): boolean {
  return !(PRIMARY_OUTLET in url.root.children);
}
