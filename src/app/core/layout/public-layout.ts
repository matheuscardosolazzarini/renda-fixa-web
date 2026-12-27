import { PRIMARY_OUTLET, type ActivatedRouteSnapshot, type Data, type Routes, type UrlTree } from '@angular/router';

/**
 * O cabeçalho que a rota pede no lugar das abas do app: `presentation`, o da Apresentação (os links da página e "Abrir
 * o Rende", decisão 5 da spec da W5), ou `account`, o das telas de entrar e de criar conta (a marca e o link para a
 * outra tela, W8). Quem declara a rota espalha um dos dois objetos abaixo no `data`.
 */
export type PublicLayout = 'presentation' | 'account';

export const PUBLIC_LAYOUT_DATA = { publicLayout: 'presentation' } as const;
export const ACCOUNT_LAYOUT_DATA = { publicLayout: 'account' } as const;

function layoutIn(data: Data | undefined): PublicLayout | null {
  const layout: unknown = data?.['publicLayout'];
  return layout === 'presentation' || layout === 'account' ? layout : null;
}

/** O cabeçalho público que a rota ativa pede, de cima até a folha; `null` é o do app. Lê o `data` de cada nível. */
export function publicLayoutOf(root: ActivatedRouteSnapshot): PublicLayout | null {
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    const layout = layoutIn(route.data);
    if (layout !== null) {
      return layout;
    }
  }
  return null;
}

/**
 * O cabeçalho certo já no primeiro quadro, antes de o roteador casar a URL (a rota é lazy): a raiz, `/entrar` e
 * `/criar-conta` já nascem sem as abas, pelo `data` da rota com aquele caminho. Sem isso o shell nasceria com as abas e
 * trocaria de cabeçalho quando a página chegasse, empurrando o conteúdo (DESIGN.md, seção 8: nada pula de lugar).
 */
export function startsOnPublicLayout(routes: Routes, url: UrlTree): PublicLayout | null {
  const segments = PRIMARY_OUTLET in url.root.children ? url.root.children[PRIMARY_OUTLET].segments : [];
  // Essas telas não têm nada abaixo: `/entrar/outra` é a página não encontrada.
  if (segments.length > 1) {
    return null;
  }
  const path = segments.at(0)?.path ?? '';
  return layoutIn(routes.find((route) => route.path === path)?.data);
}
